import type {Session, SupabaseClient} from '@supabase/supabase-js';
import {ErroNuvem, type ClienteNuvem} from '../logica/fila';
import {CHAVES, donoDoAparelho} from '../logica/guarda';
import {chaveDaSessao} from '../logica/sessao';
import type {MarcaDoDia} from '../logica/verificacao';

// O projeto do Supabase que o app publicado usa. A chave é a pública (anon), e está no código de
// propósito: quem protege os dados são as permissões do banco. Para usar outro projeto, troque os
// dois valores e publique de novo (README, "Outro projeto do Supabase").
const SUPA_URL = 'https://hkclzmlcfiksaqqspqsy.supabase.co';
const SUPA_CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrY2x6bWxjZmlrc2FxcXNwcXN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3NzcyNDgsImV4cCI6MjEwNTM1MzI0OH0.dPbu04slxXdKtzbfJtbMcxsUAnIoIxHg0eKAVX4K_h8';

export interface Perfil {
  id: string;
  nome: string;
  papel: 'motorista' | 'admin';
  ativo: boolean;
}

let supa: SupabaseClient | null = null;
let sessao: Session | null = null;
// Sobe a cada entrada e saída feitas por aqui; com o session_id do token, diz em qual sessão um
// cliente nasceu (logica/sessao.ts). Renovar o token não mexe em nenhum dos dois.
let vezDaEntrada = 0;
const sessaoAtual = () => chaveDaSessao(sessao, vezDaEntrada);
let perfil: Perfil | null = null;
let semServidor = false;

export const nuvem = {
  get sessao() { return sessao; },
  get perfil() { return perfil; },
  get semServidor() { return semServidor; },
  get cliente() { return supa; },
  get lembrada() { try { return !!localStorage.getItem(CHAVES.sessao); } catch { return false; } },
};

async function carregarPerfil() {
  if (!supa || !sessao) return;
  const {data} = await supa.from('perfis').select('id, nome, papel, ativo').eq('id', sessao.user.id).maybeSingle();
  perfil = (data as Perfil) || null;
}

// O código do pedido de dados que não saiu por estar sem sessão (chaveDoMotorista). Não é do servidor: conta como
// falta de rede (erro(), abaixo), e o que ia espera na fila.
export const SEM_SESSAO = 'SEM-SESSAO';

// Revisão de 01/01. Com o token vencido e a renovação falhando (sem rede, ou a sessão encerrada no servidor), a
// biblioteca fica sem sessão e manda o pedido com a chave pública (supabase-js, _getAccessToken). O banco recusa
// (42501), e a fila jogava fora a entrega, a correção e a passagem que iam. Nenhum pedido de dados do app é feito
// sem entrar, então o que levaria a chave pública não sai: volta na hora como SEM_SESSAO. É um 401, e não um erro
// de rede, porque a biblioteca repete o GET que falha na rede, e cada repetição tentaria renovar de novo por 25 s.
async function chaveDoMotorista(entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const endereco = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
  const autorizacao = new Headers(init?.headers ?? (entrada instanceof Request ? entrada.headers : undefined)).get('Authorization');
  if (endereco.startsWith(SUPA_URL + '/rest/v1/') && autorizacao === `Bearer ${SUPA_CHAVE}`) {
    return new Response(JSON.stringify({code: SEM_SESSAO, message: 'sem sessão: o pedido espera o motorista entrar'}),
      {status: 401, headers: {'content-type': 'application/json'}});
  }
  return fetch(entrada, init);
}

export async function iniciarNuvem(): Promise<void> {
  try {
    const {createClient} = await import('@supabase/supabase-js');
    // detectSessionInUrl: o padrão da biblioteca aceita a sessão que chega no fragmento da URL, e um link com o token
    // de outra conta trocava a conta do aparelho sem senha (auditoria de 28/12). Aqui só se entra por senha.
    supa = createClient(SUPA_URL, SUPA_CHAVE, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: CHAVES.sessao}, global: {fetch: chaveDoMotorista}});
    sessao = (await supa.auth.getSession()).data.session;
    supa.auth.onAuthStateChange((_evento, s) => { sessao = s; if (!s) perfil = null; });
    await carregarPerfil();
    semServidor = false;
  } catch {
    semServidor = true;
  }
}

export async function entrar(email: string, senha: string): Promise<string> {
  if (!supa) return 'Sem conexão com o servidor. Tente de novo com internet.';
  if (!email || !senha) return 'Preencha o e-mail e a senha.';
  const {data, error} = await supa.auth.signInWithPassword({email, password: senha});
  if (error) return /invalid/i.test(error.message) ? 'E-mail ou senha errados.' : 'Não consegui entrar: ' + error.message;
  vezDaEntrada++;
  sessao = data.session;
  await carregarPerfil();
  return perfil && !perfil.ativo ? 'Sua conta está desativada. Fale com o responsável.' : `Olá, ${perfil ? perfil.nome : email}! Suas rotas vão ser salvas.`;
}

export async function sair() {
  // só este aparelho (decisão de 20/10): trocar de celular ou emprestar não derruba o outro; em caso
  // de roubo, quem administra desativa a conta, e as regras de acesso já não deixam ler nem gravar
  vezDaEntrada++;
  if (supa) await supa.auth.signOut({scope: 'local'});
  sessao = null;
  perfil = null;
}

// Tabela ou função que o servidor não conhece: a migração ainda não rodou (PGRST205 e PGRST202 do
// PostgREST; 42P01 e 42883 do Postgres).
const AUSENTE = new Set(['PGRST205', 'PGRST202', '42P01', '42883']);

function erro(e: {code?: string; message?: string}): ErroNuvem {
  const deRede = !e.code || e.code === 'PGRST301' || e.code === SEM_SESSAO || /fetch|network|timeout/i.test(e.message || '');
  return new ErroNuvem(e.message || e.code || 'erro', deRede, !!e.code && AUSENTE.has(e.code), e.code || '');
}

export function clienteNuvem(): ClienteNuvem | null {
  if (!supa || !sessao || !navigator.onLine) return null;
  const s = supa, uid = sessao.user.id;
  // A fila e o dia guardados são de quem é dono do aparelho. Entre a sessão nova ficar pronta e o
  // dia trocar de dono, o envio de minuto em minuto mandaria o de quem saiu no nome de quem entrou.
  if (donoDoAparelho(localStorage) !== uid) return null;
  // O pedido do comercial leva o token desta sessão, e não o que a biblioteca tiver quando ele sair:
  // o cliente da biblioteca é um só no aparelho e passa a ser de B assim que B entra.
  const token = sessao.access_token;
  // Vale enquanto a sessão for a mesma em que ele nasceu: sair, ou outra entrada (mesmo da mesma
  // conta), invalida de vez; a renovação do token, não.
  const nasceuEm = sessaoAtual();
  return {
    conta: uid,
    vale: () => sessaoAtual() === nasceuEm && donoDoAparelho(localStorage) === uid,
    async rotaExistente(atId) {
      const {data, error} = await s.from('rotas').select('id').eq('at_id', atId).eq('motorista_id', uid).maybeSingle();
      if (error) throw erro(error);
      return data ? data.id : null;
    },
    async criarRota(id, atId, arquivo) {
      const {error} = await s.from('rotas').insert({id, at_id: atId, arquivo});
      if (error) throw erro(error);
    },
    async inserirPacotes(rotaId, pacotes) {
      const {error} = await s.from('pacotes').upsert(pacotes.map(p => ({...p, rota_id: rotaId})), {onConflict: 'rota_id,spx_tn', ignoreDuplicates: true});
      if (error) throw erro(error);
    },
    async marcarEntregue(rotaId, tns, quando) {
      const {error} = await s.from('pacotes').update({entregue_em: quando}).eq('rota_id', rotaId).in('spx_tn', tns);
      if (error) throw erro(error);
    },
    async inserirCorrecao(chave, lat, lng, daEntrega, longe) {
      // só quando é: a correção de propósito sai como sempre saiu
      const {error} = await s.from('correcoes').insert({chave_lugar: chave, lat, lng, ...(daEntrega ? {da_entrega: true} : {}), ...(longe ? {longe: true} : {})});
      if (error) throw erro(error);
    },
    async apagarCorrecao(chave, lat, lng) {
      const {error} = await s.from('correcoes').delete().eq('chave_lugar', chave).eq('lat', lat).eq('lng', lng);
      if (error) throw erro(error);
    },
    async inserirObservacao({chave, lat, lng, precisao, endereco, rua, ruaChave, noPino, chaveEntrada}) {
      // `no_pino` só vai quando é verdade: se a 017 ainda não rodou, o banco recusa o campo e a
      // fila descarta calada — assim ao menos as passagens longe do pino continuam chegando.
      const {error} = await s.from('observacoes').upsert(
        {chave_lugar: chave, lat, lng, precisao_m: precisao, endereco, rua, rua_chave: ruaChave, ...(noPino ? {no_pino: true} : {}), ...(chaveEntrada ? {chave_entrada: chaveEntrada} : {})},
        {onConflict: 'chave_lugar,motorista_id,dia', ignoreDuplicates: true});
      if (error) throw erro(error);
    },
    async registrar(rotaId, semRuas, itens) {
      if (itens.length) {
        const {error} = await s.rpc('registrar_posicoes', {rota: rotaId, itens});
        if (error) throw erro(error);
      }
      const r = await s.from('rotas').update({sem_ruas: semRuas}).eq('id', rotaId);
      if (r.error) throw erro(r.error);
    },
    async inserirLugar({nomeChave, nome, cidade, lat, lng, endereco}) {
      const {error} = await s.from('lugares').upsert(
        {nome_chave: nomeChave, nome, cidade, lat, lng, endereco},
        {onConflict: 'nome_chave,cidade,motorista_id,dia', ignoreDuplicates: true});
      if (error) throw erro(error);
    },
    async contarUso(dia, linhas) {
      if (!linhas.length) return;
      const {error} = await s.rpc('contar_uso', {dia_: dia, linhas});
      if (error) throw erro(error);
    },
    async lugaresConhecidos(palavras, cidade) {
      const {data, error} = await s.rpc('lugares_conhecidos', {palavras, cidade_: cidade});
      if (error) throw erro(error);
      return data || [];
    },
    async posicoes(chaves) {
      const saida = [];
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('posicoes', {chaves: chaves.slice(i, i + 400)});
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      // A entrada separada sozinha (046) chega como a porta estimada da chave dela, para quem pediu essa chave e não
      // tem porta nela: a planilha separa a entrega, e o pino vai para lá. Sem a 046 rodada, fica como era.
      const pedidas = new Set(chaves), comPorta = new Set(saida.map(r => r.chave_lugar));
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('portas_separadas', {chaves: chaves.slice(i, i + 400)});
        if (error) break;
        for (const r of (data || []) as {chave_entrada: string; lat: number; lng: number}[]) {
          if (!pedidas.has(r.chave_entrada) || comPorta.has(r.chave_entrada)) continue;
          comPorta.add(r.chave_entrada);
          saida.push({chave_lugar: r.chave_entrada, lat: r.lat, lng: r.lng, situacao: 'estimado', motoristas: 0, fonte: 'separada', minha: false});
        }
      }
      return saida;
    },
    async juntarSeparada(entrada) {
      const {error} = await s.rpc('juntar_separada', {entrada});
      if (error) throw erro(error);
    },
    async portasSemNumero(ceps) {
      const saida = [];
      for (let i = 0; i < ceps.length; i += 100) {
        const {data, error} = await s.rpc('portas_sem_numero', {ceps: ceps.slice(i, i + 100)});
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      return saida;
    },
    async inserirReclamacao(chave, motivo) {
      const {error} = await s.from('reclamacoes').upsert({chave_lugar: chave, motivo},
        {onConflict: 'chave_lugar,motivo,motorista_id', ignoreDuplicates: true});
      if (error) throw erro(error);
    },
    async tirarReclamacao(chave, motivo) {
      // só a dele: quem administra também passa por aqui, e não pode levar junto a dos outros
      const {error} = await s.from('reclamacoes').delete().eq('chave_lugar', chave).eq('motivo', motivo).eq('motorista_id', uid);
      if (error) throw erro(error);
    },
    async reclamacoes(chaves) {
      const saida = [];
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('reclamacoes_dos_lugares', {chaves: chaves.slice(i, i + 400)});
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      return saida;
    },
    async comentar(chave, texto) {
      const {error} = await s.rpc('comentar', {chave, texto_: texto});
      if (error) throw erro(error);
    },
    async registrarDesvio(id, quando, evitado, feito) {
      const {error} = await s.rpc('registrar_desvio', {id_cliente_: id, quando_: new Date(quando).toISOString(), evitado_: evitado, feito_: feito});
      if (error) throw erro(error);
    },
    async registrarSoHoje(id, chave, unidade, metros) {
      const {error} = await s.rpc('registrar_so_hoje', {id_cliente_: id, chave_lugar_: chave, chave_unidade_: unidade, metros_: metros});
      if (error) throw erro(error);
    },
    async registrarEntrada(id, chave, trecho) {
      const {error} = await s.rpc('registrar_entrada', {id_cliente_: id, chave_lugar_: chave, trecho_: trecho});
      if (error) throw erro(error);
    },
    async entradas(chaves) {
      const saida = [];
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('entradas_dos_lugares', {chaves: chaves.slice(i, i + 400)});
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      return saida;
    },
    async registrarCaminho(id, pontos) {
      const {error} = await s.rpc('registrar_caminho', {id_cliente_: id, pontos_: pontos});
      if (error) throw erro(error);
    },
    async relatar(id, texto, contexto) {
      const {error} = await s.rpc('relatar', {id_cliente_: id, texto_: texto, contexto_: contexto});
      if (error) throw erro(error);
    },
    async comentarios(chaves) {
      const saida = [];
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('comentarios_dos_lugares', {chaves: chaves.slice(i, i + 400)});
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      return saida;
    },
    async marcarComercial(chave) {
      const {error} = await s.from('comerciais').upsert({chave_lugar: chave}, {onConflict: 'chave_lugar,motorista_id', ignoreDuplicates: true})
        .setHeader('Authorization', 'Bearer ' + token);
      if (error) throw erro(error);
    },
    async tirarComercial(chave, todas) {
      // Sem `todas`, só a dele, mesmo para quem administra: tirar a sua não leva a dos outros. Com
      // `todas`, o banco só deixa apagar a dos outros para o admin (031).
      const q = s.from('comerciais').delete().eq('chave_lugar', chave).setHeader('Authorization', 'Bearer ' + token);
      const {error} = await (todas ? q : q.eq('motorista_id', uid));
      if (error) throw erro(error);
    },
    async comerciais(chaves) {
      const saida = [];
      for (let i = 0; i < chaves.length; i += 400) {
        const {data, error} = await s.rpc('comerciais_dos_lugares', {chaves: chaves.slice(i, i + 400)}).setHeader('Authorization', 'Bearer ' + token);
        if (error) throw erro(error);
        saida.push(...(data || []));
      }
      return saida;
    },
    // O id repetido é ignorado pelo banco (a chave da 026), não por aqui: a fila reenvia depois de
    // falha de rede sem saber se a primeira chegou.
    async registrarBusca(e) {
      const {error} = await s.from('buscas_de_lista').upsert(e, {onConflict: 'id', ignoreDuplicates: true});
      if (error) throw erro(error);
    },
    // O banco fica com o maior número de vezes de cada tipo (047): o reenvio não conta em dobro.
    async registrarErros(erros) {
      const {error} = await s.rpc('registrar_erros', {erros_: erros});
      if (error) throw erro(error);
    },
    async abrirLinkDoMapa(link) {
      const {data, error} = await s.rpc('abrir_link_do_mapa', {link});
      if (error) throw erro(error);
      return typeof data === 'string' ? data : null;
    },
    // `*`: o `pendente` e o `recusada` só existem depois da 022. Em partes, que a resposta para
    // nas 1.000 linhas e cala.
    async minhasMarcas(desde) {
      const todas = async (tabela: string) => {
        const saida: MarcaDoDia[] = [];
        for (let de = 0; ; de += 1000) {
          const {data, error} = await s.from(tabela).select('*').eq('motorista_id', uid).gte('criado_em', desde).order('id').range(de, de + 999);
          if (error) throw erro(error);
          saida.push(...(data || []));
          if (!data || data.length < 1000) return saida;
        }
      };
      const [passagens, correcoes] = await Promise.all([todas('observacoes'), todas('correcoes')]);
      return {passagens, correcoes};
    },
  };
}
