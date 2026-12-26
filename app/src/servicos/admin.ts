import type {SupabaseClient} from '@supabase/supabase-js';
import {lugaresDaBusca, peneiraDaNuvem, peneiraDeChave, textoDaChave, type LugarDaBusca} from '../logica/busca';
import {ehChaveAntigaSn} from '../logica/texto';
import {agruparConferencia, marcadasDoMesmoPonto, semSoEntregar, type MarcaEmConferencia, type MotoristaEmConferencia, type PontoPendente} from '../logica/conferencia';
import {desdeEmMaceio, inicioDeHojeEmMaceio, resumirDia, rotasDeAntes, rotasDoDia, type Dia, type MarcaDoAdmin, type PacoteDoDia} from '../logica/painel';
import type {PacoteDaMarca} from '../logica/outraPorta';
import type {PortaDaNuvem} from '../logica/triagem';
import {porQueNaoVerificou, verificadasPorMotorista, type MarcaDoDia, type PacoteDaRota, type PortasDaRota, type VerificadasDoMotorista} from '../logica/verificacao';
import type {RelatoDaNuvem} from '../logica/relatos';
import {chavesDasEntradas, type DadosDoHistorico} from '../logica/historicoDoLugar';
import {chavesParaRevisar, revisarRota, type EntregaAntiga, type PacoteParaRevisar, type ParaRevisar} from '../logica/revisaoDaRota';
import {placarDaRevisao, type EntregaDoPlacar, type PacoteDoPlacar} from '../logica/placarDaRevisao';
import {tabela} from './ibge';
import {nuvem} from './nuvem';
import {falhou, paginado, pedacos} from './paginado';

export interface Motorista {
  id: string;
  nome: string;
  papel: 'motorista' | 'admin';
  ativo: boolean;
  // em conferência (022): o que marca ou entrega só vale depois que o admin aprova. Sem a 022
  // rodada, não vem.
  conferir?: boolean;
}

export interface RotaResumo {
  id: string;
  dia: string;
  arquivo: string | null;
  criado_em: string;
  motorista: string;
  motorista_id?: string;
  at_id?: string | null;
  // planilha na conta de quem administra é, quase sempre, para ver ou testar
  doAdmin?: boolean;
  pacotes: number;
  entregues: number;
}

export interface PacoteAdmin {
  spx_tn: string | null;
  sequencia: number | null;
  endereco: string;
  bairro: string | null;
  lat: number | null;
  lng: number | null;
  entregue_em: string | null;
  parada?: number | null;
}

export interface Marcacao {
  motorista_id: string;
  nome: string;
  papel: string;
  lat: number;
  lng: number;
  criado_em: string;
  vezes: number;
  // as linhas dele neste endereço, para o Apagar com volta (039)
  ids: number[];
}

export interface LugarCorrigido {
  chave: string;
  endereco: string;
  bairro: string;
  marcacoes: Marcacao[];
  situacao: 'confirmado' | 'sugestao' | 'estimado' | null;
  escolhida: {lat: number; lng: number} | null;
  // de onde veio a confirmação: 'admin', 'correcao' (motoristas) ou 'entrega' (só passagens)
  fonte?: string | null;
  motoristas?: number;
  entregas?: number;
  // o endereço escrito pela chave, enquanto o nome de verdade não chegou (ou não existe)
  nomeProvisorio?: boolean;
}

function cliente(): SupabaseClient {
  const c = nuvem.cliente;
  if (!c || !nuvem.sessao) throw new Error('entre na conta de administrador');
  return c;
}

// Os relatos dos motoristas (035). Sem a migração, a função não existe: volta nulo, e o Admin diz.
export async function relatosRecentes(dias = 30): Promise<RelatoDaNuvem[] | null> {
  const {data, error} = await cliente().rpc('relatos_recentes', {dias});
  if (error) {
    if (/relatos_recentes|function|does not exist|schema cache/i.test(error.message)) return null;
    falhou(error);
  }
  return (data || []) as RelatoDaNuvem[];
}

// Os erros de JavaScript dos celulares (047), um tipo por linha, já somados pelo banco.
export interface ErroDoApp {
  assinatura: string;
  nome: string;
  mensagem: string;
  origem: 'erro' | 'promessa' | 'tela';
  pilha: string[];
  vezes: number;
  motoristas: string[];
  versoes: string[];
  telas: string[];
  dias_com_erro: number;
  primeiro: string;
  ultimo: string;
}

// Sem a migração, a função não existe: volta nulo, e o Admin diz.
export async function errosRecentes(dias = 7): Promise<ErroDoApp[] | null> {
  const {data, error} = await cliente().rpc('erros_recentes', {dias});
  if (error) {
    if (/erros_recentes|function|does not exist|schema cache/i.test(error.message)) return null;
    falhou(error);
  }
  return (data || []) as ErroDoApp[];
}

export async function marcarRelato(id: number, resolvido: boolean) {
  const {error} = await cliente().rpc('marcar_relato', {id_: id, resolvido_: resolvido});
  falhou(error);
}

export async function listarMotoristas(): Promise<Motorista[]> {
  const {data, error} = await cliente().from('perfis').select('*').order('papel').order('nome');
  falhou(error);
  return (data || []) as Motorista[];
}

export interface ContaNova {id: string; nome: string; senha: string}

// A conta nasce no banco, numa função que só quem administra chama: a chave de serviço, que é o
// outro jeito de criar conta, não pode vir para um app público (019_criar_motorista.sql).
export async function criarMotorista(email: string, nome: string): Promise<ContaNova> {
  const {data, error} = await cliente().rpc('criar_motorista', {email_: email, nome_: nome || null});
  if (error) {
    const faltaSql = error.code === 'PGRST202' || /criar_motorista/.test(error.message || '');
    throw new Error(faltaSql ? 'falta rodar o supabase/019_criar_motorista.sql no SQL Editor' : error.message || 'erro no servidor');
  }
  const conta = (data as ContaNova[] | null)?.[0];
  if (!conta?.senha) throw new Error('o banco não devolveu a senha');
  return conta;
}

export async function mudarAtivo(id: string, ativo: boolean) {
  const {error} = await cliente().from('perfis').update({ativo}).eq('id', id);
  falhou(error);
}

export async function mudarConferir(id: string, conferir: boolean) {
  const {error} = await cliente().from('perfis').update({conferir}).eq('id', id);
  falhou(error);
}

// Senha nova e papel pela aba Admin (29/10), como a criação de conta: no banco, sem a chave de
// serviço (028_senha_e_papel.sql).
const FALTA_028 = 'falta rodar o supabase/028_senha_e_papel.sql no SQL Editor';
const semFuncao = (error: {code?: string; message?: string}, nome: string) => error.code === 'PGRST202' || (error.message || '').includes(nome);

export async function novaSenha(id: string): Promise<string> {
  const {data, error} = await cliente().rpc('nova_senha', {motorista: id});
  if (error) throw new Error(semFuncao(error, 'nova_senha') ? FALTA_028 : error.message || 'erro no servidor');
  if (typeof data !== 'string' || !data) throw new Error('o banco não devolveu a senha');
  return data;
}

export async function mudarPapel(id: string, papel: 'motorista' | 'admin') {
  const {error} = await cliente().rpc('mudar_papel', {pessoa: id, papel_: papel});
  if (error) throw new Error(semFuncao(error, 'mudar_papel') ? FALTA_028 : error.message || 'erro no servidor');
}

export type RotaBase = Omit<RotaResumo, 'pacotes' | 'entregues'>;

// A lista de rotas do período, sem contar os pacotes. O painel do dia só precisa dela, e a contagem
// (2,1 s com o admin, 19/10) segurava os números do dia sem que eles a usassem.
export async function listarRotasDoPeriodo(dias = 14): Promise<RotaBase[]> {
  const s = cliente();
  const desde = desdeEmMaceio(dias);
  // em partes: o servidor devolve 1.000 e cala, e 14 dias passam disso com uns 70 motoristas por dia
  const rotas = await paginado<any>((de, ate) => s.from('rotas').select('id, dia, at_id, arquivo, criado_em, motorista_id, perfis(nome, papel)').gte('dia', desde)
    .order('dia', {ascending: false}).order('criado_em', {ascending: false}).order('id').range(de, ate));
  return rotas.map(r => ({id: r.id, dia: r.dia, at_id: r.at_id ?? null, arquivo: r.arquivo, criado_em: r.criado_em, motorista: r.perfis?.nome || '?', motorista_id: r.motorista_id, doAdmin: r.perfis?.papel === 'admin'}));
}

export async function contarRotas(rotas: RotaBase[]): Promise<RotaResumo[]> {
  const s = cliente();
  const ids = rotas.map(r => r.id);
  const contagem = await contarNoBanco(s, ids) || await contarBaixando(s, ids);
  return rotas.map(r => ({...r, ...contagem.get(r.id)!}));
}

export async function listarRotas(dias = 14): Promise<RotaResumo[]> {
  return contarRotas(await listarRotasDoPeriodo(dias));
}

type Contagem = Map<string, {pacotes: number; entregues: number}>;

// Uma ida e uma linha por rota (020_contagem_das_rotas.sql), em vez de baixar os 6 mil pacotes de
// 14 dias só para contar. Sem a função no banco, ou sem uma linha para cada rota, conta baixando.
async function contarNoBanco(s: SupabaseClient, ids: string[]): Promise<Contagem | null> {
  if (!ids.length) return new Map();
  // em pedaços: a resposta da função também para nas 1.000 linhas
  const partes = await Promise.all(pedacos(ids, 500).map(parte => s.rpc('contagem_das_rotas', {ids: parte})));
  if (partes.some(({data, error}) => error || !Array.isArray(data))) return null;
  const contagem: Contagem = new Map(partes.flatMap(({data}) => (data as any[]).map(x => [x.rota_id, {pacotes: x.pacotes, entregues: x.entregues}] as const)));
  return ids.every(id => contagem.has(id)) ? contagem : null;
}

async function contarBaixando(s: SupabaseClient, ids: string[]): Promise<Contagem> {
  const contagem: Contagem = new Map(ids.map(id => [id, {pacotes: 0, entregues: 0}]));
  // os pedaços ao mesmo tempo: um depois do outro, cada ida esperava a anterior
  await Promise.all(pedacos(ids, 50).map(async parte => {
    const pacotes = await paginado<{rota_id: string; entregue_em: string | null}>((de, ate) =>
      s.from('pacotes').select('rota_id, entregue_em').in('rota_id', parte).order('id').range(de, ate));
    for (const p of pacotes) {
      const c = contagem.get(p.rota_id);
      if (!c) continue;
      c.pacotes++;
      if (p.entregue_em) c.entregues++;
    }
  }));
  return contagem;
}

// O painel do dia: os pacotes das rotas de hoje e quais endereços já têm a porta verificada, pela
// mesma `posicoes` que o celular pergunta ao carregar.
export async function resumoDeHoje(rotas: RotaBase[], motoristas: string[], agora = Date.now()): Promise<Dia> {
  const s = cliente();
  // a de dias antes com entrega hoje também é de hoje (rotasDoDia)
  const comEntregaHoje = new Set<string>();
  await Promise.all(pedacos(rotasDeAntes(rotas, agora).map(r => r.id), 50).map(async parte => {
    const xs = await paginado<{rota_id: string}>((de, ate) => s.from('pacotes').select('rota_id').in('rota_id', parte)
      .gte('entregue_em', inicioDeHojeEmMaceio(agora)).order('id').range(de, ate));
    for (const x of xs) comEntregaHoje.add(x.rota_id);
  }));
  const hoje = rotasDoDia(rotas, comEntregaHoje, agora);
  const pacotes: PacoteDoDia[] = [];
  await Promise.all(pedacos(hoje.map(r => r.id), 50).map(async parte => {
    pacotes.push(...await paginado<PacoteDoDia>((de, ate) => s.from('pacotes')
      .select('rota_id, chave_lugar, endereco, bairro, lat, lng, entregue_em').in('rota_id', parte).order('id').range(de, ate)));
  }));
  const chaves = [...new Set(pacotes.map(p => p.chave_lugar).filter((k): k is string => !!k))];
  const confirmadas = new Set<string>(), comPosicao = new Set<string>();
  // a `posicoes` recusa mais de 500 chaves de uma vez
  await Promise.all(pedacos(chaves, 500).map(async parte => {
    const {data, error} = await s.rpc('posicoes', {chaves: parte});
    falhou(error);
    for (const p of (data || []) as {chave_lugar: string; situacao: string}[]) {
      comPosicao.add(p.chave_lugar);
      if (p.situacao === 'confirmado') confirmadas.add(p.chave_lugar);
    }
  }));
  // as marcações de quem administra nos endereços das rotas da conta dele: sem uma nem entrega, a rota é teste
  const doAdmin = hoje.filter(r => r.doAdmin);
  const chavesDoAdmin = [...new Set(pacotes.filter(p => doAdmin.some(r => r.id === p.rota_id)).map(p => p.chave_lugar).filter((k): k is string => !!k))];
  const donos = [...new Set(doAdmin.map(r => r.motorista_id).filter((x): x is string => !!x))];
  const desde = doAdmin.map(r => r.criado_em).sort()[0];
  const marcasDoAdmin: MarcaDoAdmin[] = [];
  if (donos.length && desde) await Promise.all(pedacos(chavesDoAdmin, 100).map(async parte => {
    marcasDoAdmin.push(...await paginado<MarcaDoAdmin>((de, ate) => s.from('correcoes').select('motorista_id, chave_lugar, criado_em')
      .in('chave_lugar', parte).in('motorista_id', donos).gte('criado_em', desde).order('id').range(de, ate)));
  }));
  return resumirDia(hoje.map(r => ({id: r.id, motorista: r.motorista, motorista_id: r.motorista_id, at_id: r.at_id, arquivo: r.arquivo, criado_em: r.criado_em, doAdmin: r.doAdmin})),
    pacotes, confirmadas, {agora, motoristas, marcasDoAdmin, comPosicao});
}

// O porquê de cada endereço entregue sem porta verificada numa rota (29/10): os pacotes dela, a
// `posicoes` de agora e as marcas do motorista no dia da rota. `*` nas marcas: o `pendente` e o
// `recusada` só existem depois da 022, e pedir uma coluna que falta derruba a consulta.
export async function portasDaRota(r: {id: string; dia: string; motorista_id?: string | null}, agora = Date.now()): Promise<PortasDaRota> {
  const s = cliente();
  const pacotes = await paginado<PacoteDaRota>((de, ate) => s.from('pacotes')
    .select('chave_lugar, endereco, lat, lng, entregue_em').eq('rota_id', r.id).order('id').range(de, ate));
  const chaves = [...new Set(pacotes.filter(p => p.entregue_em).map(p => p.chave_lugar).filter((k): k is string => !!k))];
  const confirmadas = new Set<string>();
  await Promise.all(pedacos(chaves, 500).map(async parte => {
    const {data, error} = await s.rpc('posicoes', {chaves: parte});
    falhou(error);
    for (const p of (data || []) as {chave_lugar: string; situacao: string}[]) if (p.situacao === 'confirmado') confirmadas.add(p.chave_lugar);
  }));
  const quem = r.motorista_id;
  if (!quem) return porQueNaoVerificou(pacotes, confirmadas, [], [], agora);
  // o dia da rota em Aracaju, que é UTC-3 o ano todo
  const de = `${r.dia}T03:00:00.000Z`, ate = new Date(Date.parse(de) + 864e5).toISOString();
  const [passagens, correcoes] = await Promise.all([
    paginado<MarcaDoDia>((a, b) => s.from('observacoes').select('*').eq('motorista_id', quem).eq('dia', r.dia).order('id').range(a, b)),
    paginado<MarcaDoDia>((a, b) => s.from('correcoes').select('*').eq('motorista_id', quem).gte('criado_em', de).lt('criado_em', ate).order('id').range(a, b)),
  ]);
  return porQueNaoVerificou(pacotes, confirmadas, passagens, correcoes, agora);
}

// As verificadas de cada motorista nas rotas da lista (as de quem administra ficam fora), com a
// `posicoes` de agora, como o "Portas verificadas" de cada rota.
export async function verificadasDoPeriodo(rotas: RotaResumo[]): Promise<VerificadasDoMotorista[]> {
  const s = cliente();
  const dosMotoristas = rotas.filter(r => !r.doAdmin && r.entregues > 0);
  const pacotes: (PacoteDaRota & {rota_id: string})[] = [];
  await Promise.all(pedacos(dosMotoristas.map(r => r.id), 50).map(async parte => {
    pacotes.push(...await paginado<PacoteDaRota & {rota_id: string}>((de, ate) => s.from('pacotes')
      .select('rota_id, chave_lugar, endereco, lat, lng, entregue_em').in('rota_id', parte).order('id').range(de, ate)));
  }));
  const chaves = [...new Set(pacotes.filter(p => p.entregue_em).map(p => p.chave_lugar).filter((k): k is string => !!k))];
  const confirmadas = new Set<string>();
  await Promise.all(pedacos(chaves, 500).map(async parte => {
    const {data, error} = await s.rpc('posicoes', {chaves: parte});
    falhou(error);
    for (const p of (data || []) as {chave_lugar: string; situacao: string}[]) if (p.situacao === 'confirmado') confirmadas.add(p.chave_lugar);
  }));
  return verificadasPorMotorista(dosMotoristas, pacotes, confirmadas);
}

// Rota sem entrega, de planilha de outro dia, de outro motorista ou aberta de novo (painel do dia).
// Os pacotes vão junto (on delete cascade); marcação e passagem não são da rota e ficam.
export async function apagarRota(id: string): Promise<number> {
  const {data, error} = await cliente().from('rotas').delete().eq('id', id).select('id');
  falhou(error);
  if (!data || !data.length) throw new Error('o servidor não deixou apagar a rota');
  return data.length;
}

export async function pacotesDaRota(id: string): Promise<PacoteAdmin[]> {
  return paginado<PacoteAdmin>((de, ate) => cliente().from('pacotes')
    .select('spx_tn, sequencia, parada, endereco, bairro, lat, lng, entregue_em').eq('rota_id', id)
    .order('sequencia', {nullsFirst: false}).order('id').range(de, ate));
}

export async function listarCorrecoes(limite = 500): Promise<LugarCorrigido[]> {
  const s = cliente();
  // `*` e não a lista: o `pendente` só existe depois da 022, e pedir uma coluna que falta derruba
  // a lista inteira
  // A semana inteira, em partes, e as 500 mais novas para as antigas: só as 500 eram uns 3 dias
  // em outubro, e a lista dos últimos 7 dias contava menos do que havia. Com a semana já com 500 ou
  // mais, as 500 mais novas estão todas dentro dela, e buscá-las de novo só disputava o servidor
  // (revisão de 19/10): agora só se pedem as mais velhas que faltam para dar 500, em ordem fixa.
  const desde = new Date(Date.now() - 7 * 864e5).toISOString();
  const semana = await paginado<any>((de, ate) => s.from('correcoes').select('*, perfis(nome, papel)').gte('criado_em', desde).order('id').range(de, ate));
  let antigas: any[] = [];
  if (semana.length < limite) {
    const {data, error} = await s.from('correcoes').select('*, perfis(nome, papel)').lt('criado_em', desde)
      .order('criado_em', {ascending: false}).order('id', {ascending: false}).limit(limite - semana.length);
    falhou(error);
    antigas = data || [];
  }
  const todas = new Map<string, any>([...semana, ...antigas].map(c => [String(c.id ?? c.chave_lugar + c.motorista_id + c.criado_em), c]));
  const lugares = new Map<string, LugarCorrigido>();
  // a mais nova primeiro: a primeira de cada motorista é a que vale, e as outras contam "vezes"
  // a do motorista em conferência espera em "Em conferência", com o que mudaria se aprovada
  for (const c of [...todas.values()].sort((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em)).filter(c => !c.pendente)) {
    let l = lugares.get(c.chave_lugar);
    if (!l) lugares.set(c.chave_lugar, l = {chave: c.chave_lugar, endereco: '', bairro: '', marcacoes: [], situacao: null, escolhida: null});
    const ja = l.marcacoes.find(m => m.motorista_id === c.motorista_id);
    if (ja) { ja.vezes++; if (c.id != null) ja.ids.push(c.id); continue; }
    l.marcacoes.push({motorista_id: c.motorista_id, nome: c.perfis?.nome || '?', papel: c.perfis?.papel || 'motorista', lat: c.lat, lng: c.lng, criado_em: c.criado_em, vezes: 1,
      ids: c.id != null ? [c.id] : []});
  }
  const chaves = [...lugares.keys()];
  // Os 300 lugares em pedaços de 100, todos ao mesmo tempo: um depois do outro eram 8 idas em fila,
  // 1,7 s só de espera (11/10). Cada pedaço tem chaves só dele, então a ordem de chegada não importa.
  await Promise.all(pedacos(chaves, 100).map(async parte => {
    const [{data: pos, error: e1}, {data: pac, error: e2}] = await Promise.all([
      s.rpc('posicoes', {chaves: parte}),
      s.from('pacotes').select('chave_lugar, endereco, bairro').in('chave_lugar', parte).order('criado_em', {ascending: false}).limit(1000),
    ]);
    // sem posição não há decisão: essa falha para tudo. Sem o nome, não: fica o escrito pela chave,
    // e completarNomes tenta de novo
    falhou(e1);
    for (const p of (pos || []) as any[]) {
      const l = lugares.get(p.chave_lugar);
      if (l) Object.assign(l, {situacao: p.situacao, escolhida: {lat: p.lat, lng: p.lng}, fonte: p.fonte, motoristas: p.motoristas, entregas: p.entregas});
    }
    for (const p of (e2 ? [] : pac || []) as any[]) {
      const l = lugares.get(p.chave_lugar);
      if (l && !l.endereco) { l.endereco = p.endereco; l.bairro = p.bairro || ''; }
    }
  }));
  // As decisões não dependem do nome (a triagem não lê o endereço): o que ficou sem nome sai já
  // legível, escrito pela chave, e completarNomes busca o de verdade depois, sem segurar a lista.
  for (const l of lugares.values()) if (!l.endereco) Object.assign(l, textoDaChave(l.chave), {nomeProvisorio: true});
  return [...lugares.values()];
}

// O cartão mostrava a chave no lugar do nome (dono, 19/10: resolver antes de subir). Medido na
// semana: de 693 endereços, 47 ficavam sem nome, quase todos de rota lida de vídeo ou print, que não
// sobe pacote, e 45 deles têm o nome na passagem. Além disso, o pedaço de 100 para nas 1.000 linhas,
// e um endereço com muitas entregas podia encher a resposta. Ordem: a passagem, os pacotes em
// pedaços menores, um por um se forem poucos, e por fim a própria chave escrita como endereço.
// Devolve uma lista nova, sem mexer na que está na tela; quem não achou nome fica com o escrito
// pela chave. Uma falha aqui sobe para quem chamou, que mantém o provisório.
const UM_POR_UM = 30;
export async function completarNomes(lugares: LugarCorrigido[]): Promise<LugarCorrigido[]> {
  if (!lugares.some(l => l.nomeProvisorio)) return lugares;
  const s = cliente();
  const achados = new Map<string, {endereco: string; bairro: string}>();
  const faltam = () => lugares.filter(l => l.nomeProvisorio && !achados.has(l.chave)).map(l => l.chave);
  const passadas: [string, number][] = [['observacoes', 100], ['pacotes', 10], ['pacotes', 1]];
  for (const [tabela, tamanho] of passadas) {
    const quais = faltam();
    if (!quais.length) break;
    if (tamanho === 1 && quais.length > UM_POR_UM) break;
    await Promise.all(pedacos(quais, tamanho).map(async parte => {
      const consulta = s.from(tabela).select(tabela === 'pacotes' ? 'chave_lugar, endereco, bairro' : 'chave_lugar, endereco')
        .in('chave_lugar', parte).not('endereco', 'is', null).order('criado_em', {ascending: false}).limit(1000);
      const {data, error} = await consulta;
      falhou(error);
      for (const p of (data || []) as any[]) {
        if (p.endereco && !achados.has(p.chave_lugar)) achados.set(p.chave_lugar, {endereco: p.endereco, bairro: p.bairro || ''});
      }
    }));
  }
  return lugares.map(l => !l.nomeProvisorio ? l : {...l, ...(achados.get(l.chave) || textoDaChave(l.chave)), nomeProvisorio: false});
}

export interface Cobertura {
  ruas_com_nome: number;
  trechos_sem_nome: number;
  trechos_nossos: number;
  passagens: number;
  lugares: number;
  lugares_confirmados: number;
}

export interface UsoDoBotao {
  botao: string;
  total: number;
  depois: {botao: string; vezes: number}[];
}

// Soma os dias e os motoristas. Linha com `antes` vazio é o total do botão; com `antes`
// preenchido é "este botão foi tocado logo depois daquele".
export async function usoDosBotoes(dias = 30): Promise<{lista: UsoDoBotao[]; diasComDado: number}> {
  const desde = desdeEmMaceio(dias);
  // em partes: o limit(5000) não passava das 1.000 que o servidor devolve, e 30 dias passam disso
  // no ritmo de outubro (uns 230 por semana)
  const linhas = await paginado<{dia: string; botao: string; antes: string; vezes: number}>((de, ate) => cliente().from('uso_dos_botoes')
    .select('dia, botao, antes, vezes').gte('dia', desde).order('dia').order('motorista_id').order('botao').order('antes').range(de, ate));
  const total = new Map<string, number>();
  const pares = new Map<string, Map<string, number>>();
  for (const l of linhas) {
    if (!l.antes) { total.set(l.botao, (total.get(l.botao) || 0) + l.vezes); continue; }
    if (!pares.has(l.antes)) pares.set(l.antes, new Map());
    const m = pares.get(l.antes)!;
    m.set(l.botao, (m.get(l.botao) || 0) + l.vezes);
  }
  const lista = [...total].sort((a, b) => b[1] - a[1]).map(([botao, t]) => ({
    botao, total: t,
    depois: [...(pares.get(botao) || new Map())].map(([b, v]) => ({botao: b, vezes: v})).sort((a, b) => b.vezes - a.vezes),
  }));
  return {lista, diasComDado: new Set(linhas.map(l => l.dia)).size};
}

export async function cobertura(): Promise<Cobertura | null> {
  const {data, error} = await cliente().rpc('cobertura');
  if (error) throw new Error(error.message);
  return (data && data[0]) || null;
}

export async function nomearRuas(): Promise<{trechos: number; ruas: number}> {
  const {data, error} = await cliente().rpc('nomear_ruas');
  if (error) throw new Error(error.message);
  return (data && data[0]) || {trechos: 0, ruas: 0};
}

export async function criarRuasDasEntregas(): Promise<{gravadas: number; pontos: number}> {
  const {data, error} = await cliente().rpc('criar_ruas_das_entregas');
  if (error) throw new Error(error.message);
  return (data && data[0]) || {gravadas: 0, pontos: 0};
}

export interface LugarAchado extends LugarDaBusca {
  porta: (PortaDaNuvem & {lat: number; lng: number}) | null;
}

// "Procurar um endereço" (15/10): procura nos pacotes das planilhas, que têm o endereço escrito, e
// nas chaves das marcações e passagens, que é onde fica a porta de rota lida de vídeo. A porta que
// vale é a mesma que os celulares recebem, da `posicoes`.
export async function procurarLugares(busca: string): Promise<LugarAchado[]> {
  const s = cliente();
  const texto = peneiraDaNuvem(busca), chave = peneiraDeChave(busca);
  const nada = Promise.resolve({data: [] as any[], error: null});
  const [pac, cor, obs] = await Promise.all([
    texto ? s.from('pacotes').select('chave_lugar, endereco, bairro, cep').or(texto).order('criado_em', {ascending: false}).limit(200) : nada,
    chave ? s.from('correcoes').select('chave_lugar').ilike('chave_lugar', chave).order('criado_em', {ascending: false}).limit(200) : nada,
    chave ? s.from('observacoes').select('chave_lugar').ilike('chave_lugar', chave).order('criado_em', {ascending: false}).limit(200) : nada,
  ]);
  for (const r of [pac, cor, obs]) falhou(r.error);
  const marcadas = [...new Set([...(cor.data || []), ...(obs.data || [])].map((x: any) => x.chave_lugar as string))];
  const lugares = lugaresDaBusca(busca, (pac.data || []) as any[], marcadas);
  if (!lugares.length) return [];
  const {data: pos, error} = await s.rpc('posicoes', {chaves: lugares.map(l => l.chave)});
  falhou(error);
  const porChave = new Map(((pos || []) as any[]).map(p => [p.chave_lugar as string, p]));
  return lugares.map(l => ({...l, porta: porChave.get(l.chave) || null}));
}

// O histórico de um endereço (07/12): o que eu, Claude, lia por script para achar o 107 dos Náufragos, agora na tela.
// As marcas da chave e das portas próprias dos complementos dela (chave|complemento), as passagens, os pacotes
// entregues com o endereço como a planilha escreveu, e os comentários. A porta é a que os celulares recebem.
const like = (s: string) => s.replace(/[\\%_]/g, c => '\\' + c);
export async function historicoDoLugar(chave: string, cidade: string, porta: {lat: number; lng: number} | null): Promise<DadosDoHistorico> {
  const s = cliente();
  const camposMarca = 'id, chave_lugar, lat, lng, motorista_id, criado_em, pendente, disputa';
  const [marcas, deComplemento, passagens, pacotes] = await Promise.all([
    s.from('correcoes').select(camposMarca).eq('chave_lugar', chave).order('criado_em', {ascending: false}).limit(300),
    s.from('correcoes').select(camposMarca).like('chave_lugar', like(chave) + '|%').order('criado_em', {ascending: false}).limit(300),
    s.from('observacoes').select('id, lat, lng, motorista_id, criado_em, precisao_m, pendente, recusada').eq('chave_lugar', chave).order('criado_em', {ascending: false}).limit(300),
    s.from('pacotes').select('rota_id, endereco, bairro, cep, entregue_em, lat, lng').eq('chave_lugar', chave).order('criado_em', {ascending: false}).limit(300),
  ]);
  for (const r of [marcas, deComplemento, passagens, pacotes]) falhou(r.error);
  const todasAsMarcas = [...(marcas.data || []), ...(deComplemento.data || [])] as DadosDoHistorico['marcas'];
  const idsDeRota = [...new Set(((pacotes.data || []) as DadosDoHistorico['pacotes']).filter(p => p.entregue_em).map(p => p.rota_id))];
  const chaves = [chave, ...new Set(todasAsMarcas.map(m => m.chave_lugar).filter(k => k !== chave))];
  const entradas = [...chavesDasEntradas(chave, cidade, (pacotes.data || []) as DadosDoHistorico['pacotes'], todasAsMarcas).keys()].slice(0, 500);
  const [rotas, perfis, comentarios, portas] = await Promise.all([
    idsDeRota.length ? s.from('rotas').select('id, motorista_id, dia').in('id', idsDeRota) : Promise.resolve({data: [], error: null}),
    s.from('perfis').select('id, nome'),
    s.rpc('comentarios_dos_lugares', {chaves}),
    entradas.length ? s.rpc('posicoes', {chaves: entradas}) : Promise.resolve({data: [], error: null}),
  ]);
  falhou(rotas.error);
  falhou(perfis.error);
  falhou(portas.error);
  // sem a 034 os comentários não existem: o resto do histórico vale mesmo assim
  const coms = comentarios.error ? [] : ((comentarios.data || []) as {chave_lugar: string; texto: string; quando: string}[]);
  return {
    chave, cidade, porta, marcas: todasAsMarcas,
    passagens: (passagens.data || []) as DadosDoHistorico['passagens'],
    pacotes: (pacotes.data || []) as DadosDoHistorico['pacotes'],
    rotas: (rotas.data || []) as DadosDoHistorico['rotas'],
    comentarios: coms.map(c => ({chave_lugar: c.chave_lugar, texto: c.texto, quando: c.quando})),
    nomes: Object.fromEntries(((perfis.data || []) as {id: string; nome: string}[]).map(p => [p.id, p.nome])),
    portasDasEntradas: (portas.data || []) as NonNullable<DadosDoHistorico['portasDasEntradas']>,
  };
}

// Desfazer a separação de uma entrada (dono, 07/12): eu apagava por script as marcas da chave|complemento. A porta da
// entrada também nasce das passagens do GPS, que o app não pode mexer: a 038 apaga as marcas e recusa as passagens.
// Sem as duas, a `posicoes` não responde a entrada, e o celular deixa de separá-la.
export async function desfazerSeparacao(chaveGeral: string, chaveDaEntrada: string): Promise<{marcas: number; passagens: number}> {
  // nunca a porta do número: só uma chave que é ela mais o complemento (a 038 confere de novo)
  if (!chaveDaEntrada.startsWith(chaveGeral + '|') || chaveDaEntrada.length <= chaveGeral.length + 1) throw new Error('não é a chave de uma entrada deste endereço');
  const {data, error} = await cliente().rpc('desfazer_separacao', {geral: chaveGeral, entrada: chaveDaEntrada});
  if (error) throw new Error(/desfazer_separacao/.test(error.message || '') ? 'falta rodar o supabase/038_desfazer_separacao.sql' : error.message);
  const r = (data || {}) as {marcas?: number; passagens?: number};
  return {marcas: r.marcas || 0, passagens: r.passagens || 0};
}

// A revisão da rota do dia (dono, 07/12: "só com a nuvem"): os pacotes da rota, as entregas antigas nos mesmos números
// (de outras rotas), a `posicoes` de agora e o censo da cidade para o pino longe do CEP.
export type PortaDaRevisao = PortaDaNuvem & {chave_lugar: string; lat: number; lng: number};
export async function revisaoDaRota(rotaId: string, cidade: string): Promise<{itens: ParaRevisar<PortaDaRevisao>[]; abertas: number}> {
  const s = cliente();
  const pacotes = await paginado<PacoteParaRevisar>((de, ate) => s.from('pacotes')
    .select('chave_lugar, endereco, bairro, cep, lat, lng, precisao, entregue_em, parada, linha').eq('rota_id', rotaId).order('id').range(de, ate));
  return revisarPacotes(pacotes, rotaId, cidade);
}

// A planilha escolhida no Admin, antes de qualquer motorista abri-la: as entregas antigas são todas as da nuvem.
export async function revisaoDaPlanilha(pacotes: PacoteParaRevisar[], cidade: string) {
  return revisarPacotes(pacotes, null, cidade);
}

async function revisarPacotes(pacotes: PacoteParaRevisar[], rotaId: string | null, cidade: string): Promise<{itens: ParaRevisar<PortaDaRevisao>[]; abertas: number}> {
  const s = cliente();
  const chaves = [...new Set(pacotes.map(p => p.chave_lugar).filter((k): k is string => !!k))];
  const antigas: EntregaAntiga[] = [];
  await Promise.all(pedacos(chaves, 100).map(async parte => {
    const linhas = await paginado<EntregaAntiga & {rota_id: string}>((de, ate) => s.from('pacotes').select('chave_lugar, endereco, bairro, cep, rota_id')
      .in('chave_lugar', parte).not('entregue_em', 'is', null).order('id').range(de, ate));
    antigas.push(...linhas.filter(l => l.rota_id !== rotaId));
  }));
  const portas = new Map<string, PortaDaRevisao>();
  await Promise.all(pedacos(chavesParaRevisar(pacotes, antigas, cidade), 500).map(async parte => {
    const {data, error} = await s.rpc('posicoes', {chaves: parte});
    falhou(error);
    for (const p of (data || []) as PortaDaRevisao[]) portas.set(p.chave_lugar, p);
  }));
  // sem o censo, só não avisa do pino longe do CEP
  const censo = await tabela(cidade).catch(() => null);
  return revisarRota(pacotes, portas, antigas, cidade, censo);
}

// O placar dos dias que passaram: os pacotes entregues que guardaram o ponto da Shopee e a passagem de cada entrega,
// que é do motorista da rota no dia dela (uma por endereço por dia, observacoes_por_dia).
export interface Placar extends ReturnType<typeof placarDaRevisao> {
  rotas: Map<string, RotaBase>;
}
export async function placarDoPeriodo(dias = 14): Promise<Placar> {
  const s = cliente();
  const rotas = await listarRotasDoPeriodo(dias);
  const pacotes: PacoteDoPlacar[] = [];
  await Promise.all(pedacos(rotas.map(r => r.id), 50).map(async parte => {
    pacotes.push(...await paginado<PacoteDoPlacar>((de, ate) => s.from('pacotes').select('rota_id, chave_lugar, endereco, lat, lng, precisao, entregue_em, linha')
      .in('rota_id', parte).not('entregue_em', 'is', null).not('linha', 'is', null).order('id').range(de, ate)));
  }));
  const porId = new Map(rotas.map(r => [r.id, r]));
  // uma consulta por motorista e dia, e cada passagem vale para as rotas dele naquele dia
  const dias_ = new Map<string, RotaBase[]>();
  for (const id of new Set(pacotes.map(p => p.rota_id))) {
    const r = porId.get(id);
    if (!r?.motorista_id) continue;
    const k = r.motorista_id + '|' + r.dia;
    dias_.set(k, [...dias_.get(k) || [], r]);
  }
  const entregas: EntregaDoPlacar[] = [];
  await Promise.all([...dias_.values()].map(async rs => {
    const passagens = await paginado<{chave_lugar: string; lat: number; lng: number}>((de, ate) => s.from('observacoes').select('chave_lugar, lat, lng')
      .eq('motorista_id', rs[0].motorista_id!).eq('dia', rs[0].dia).order('id').range(de, ate));
    for (const r of rs) entregas.push(...passagens.map(o => ({...o, rota_id: r.id})));
  }));
  return {...placarDaRevisao(pacotes, entregas), rotas: porId};
}

export async function listarEmConferencia(): Promise<MotoristaEmConferencia[]> {
  const s = cliente();
  const {data, error} = await s.rpc('marcas_em_conferencia');
  if (error) throw new Error(/marcas_em_conferencia/.test(error.message || '') ? 'falta rodar o supabase/022_conferencia.sql' : error.message);
  if (!data || !data.length) return [];
  // o ponto de verdade de cada pendente, para achar os marcados parado num lugar só
  const campos = 'motorista_id, chave_lugar, lat, lng, criado_em';
  const [marcas, passagens] = await Promise.all([
    paginado<PontoPendente>((de, ate) => s.from('correcoes').select(campos).eq('pendente', true).order('id').range(de, ate)),
    paginado<PontoPendente>((de, ate) => s.from('observacoes').select(campos).eq('pendente', true).eq('recusada', false).order('id').range(de, ate)),
  ]);
  return agruparConferencia(semSoEntregar(data as MarcaEmConferencia[], marcas), marcadasDoMesmoPonto([...marcas, ...passagens]));
}

export async function decidirMarcas(motorista: string, chaves: string[], aprovar: boolean): Promise<number> {
  const {data, error} = await cliente().rpc('decidir_marcas', {motorista, chaves, aprovar});
  falhou(error);
  return (data as number) || 0;
}

// Os pacotes do motorista naquele número, na rota mais nova dele com ele (a do pacote cujo endereço
// a conferência mostra, 030), como a planilha os trouxe: o complemento diz qual é a outra porta.
export async function pacotesDaMarca(motorista: string, chave: string): Promise<PacoteDaMarca[]> {
  const c = cliente();
  const {data: ps, error} = await c.from('pacotes').select('endereco,bairro,cep,rota_id,criado_em').eq('chave_lugar', chave).order('criado_em', {ascending: false}).limit(200);
  falhou(error);
  if (!ps?.length) return [];
  const {data: rs, error: e2} = await c.from('rotas').select('id').eq('motorista_id', motorista).in('id', [...new Set(ps.map(p => p.rota_id))]);
  falhou(e2);
  const dele = new Set((rs || []).map(r => r.id));
  const rota = ps.find(x => dele.has(x.rota_id))?.rota_id;
  return ps.filter(x => x.rota_id === rota).map(p => ({endereco: p.endereco, bairro: p.bairro, cep: p.cep}));
}

// devolve o id da marca, para o Desfazer da revisão apagá-la com volta
// "CEP|sn" juntava todo S/N do CEP numa porta só (21/12): desde então nada é gravado nela, nem por quem administra.
// O S/N de uma rota nova tem a chave do complemento; o de antes espera a regravação das chaves antigas.
export const CHAVE_ANTIGA_SN = 'Endereço sem número com a chave de antes de 21/12, que juntava todo S/N do CEP: a porta não é gravada nela. Marque pelo pacote de uma rota nova.';
function recusarAntigaSn(chave: string) {
  if (ehChaveAntigaSn(chave)) throw new Error(CHAVE_ANTIGA_SN);
}

export async function confirmarPosicao(chave: string, lat: number, lng: number): Promise<number | null> {
  recusarAntigaSn(chave);
  const {data, error} = await cliente().from('correcoes').insert({chave_lugar: chave, lat, lng}).select('id');
  falhou(error);
  const id = (data as {id?: number}[] | null)?.[0]?.id;
  return typeof id === 'number' ? id : null;
}

// A porta marcada pelo mapa, de longe (040, dono, 08/12: "essas que estamos na sorte melhor ser diferente"): chega
// aos motoristas como estimada, não verificada. Sem a 040 rodada (a coluna não existe, ou o banco não deixa
// gravá-la), grava como antes e diz que foi como verificada.
export const FALTA_040 = 'falta rodar o supabase/040_porta_estimada.sql: a porta foi como verificada';
export async function estimarPosicao(chave: string, lat: number, lng: number): Promise<{id: number | null; estimada: boolean}> {
  recusarAntigaSn(chave);
  const {data, error} = await cliente().from('correcoes').insert({chave_lugar: chave, lat, lng, estimada: true}).select('id');
  if (error && (error.code === 'PGRST204' || error.code === '42501' || /estimada/.test(error.message || ''))) {
    return {id: await confirmarPosicao(chave, lat, lng), estimada: false};
  }
  falhou(error);
  const id = (data as {id?: number}[] | null)?.[0]?.id;
  return {id: typeof id === 'number' ? id : null, estimada: true};
}

// Apagar com volta (039, dono, 07/12): as linhas vão para a lixeira do banco, inteiras, e voltam com o mesmo id. O
// número devolvido é o da lixeira; null quando já não havia o que apagar.
export type TabelaDaLixeira = 'correcoes' | 'observacoes';
export const FALTA_039 = 'falta rodar o supabase/039_apagar_com_volta.sql';
const semA039 = (e: {message?: string; code?: string}) => e.code === 'PGRST202' || /apagar_com_volta|devolver_da_lixeira|lixeira/.test(e.message || '');
export async function apagarComVolta(tabela: TabelaDaLixeira, ids: number[]): Promise<number | null> {
  const {data, error} = await cliente().rpc('apagar_com_volta', {tabela_: tabela, ids});
  if (error) throw new Error(semA039(error) ? FALTA_039 : error.message);
  return typeof data === 'number' ? data : null;
}
// Com a 048, o que não voltou continua no registro da lixeira: quantas ficaram se lê nele, depois da volta.
// A leitura que falha depois da volta não vira "Não deu certo": a volta já aconteceu, só não se sabe o que ficou.
export interface Devolvidas {voltaram: number; ficaram: number | null}
export async function devolverDaLixeira(lixo: number): Promise<Devolvidas> {
  const {data, error} = await cliente().rpc('devolver_da_lixeira', {lixo});
  if (error) throw new Error(semA039(error) ? FALTA_039 : error.message);
  const voltaram = (data as number) || 0;
  try {
    const resto = await cliente().from('lixeira').select('linhas').eq('id', lixo).maybeSingle();
    if (resto.error) return {voltaram, ficaram: null};
    return {voltaram, ficaram: (resto.data?.linhas as unknown[] | undefined)?.length || 0};
  } catch { /* sem rede depois da volta: a mesma resposta de quando a leitura é recusada */
    return {voltaram, ficaram: null};
  }
}
export function textoDaVolta({voltaram, ficaram}: Devolvidas): string {
  if (ficaram === null) return `Voltaram ${voltaram}. Veja em "Apagadas pelo Admin" se alguma ficou lá.`;
  if (!voltaram) return 'Nada voltou: já existe outra linha no lugar dela (a passagem, do mesmo motorista naquele dia). Continua em "Apagadas pelo Admin".';
  if (!ficaram) return 'Devolvida: voltou como era.';
  return `Voltou ${voltaram} de ${voltaram + ficaram}. ${ficaram === 1 ? 'A outra continua' : 'As outras continuam'} em "Apagadas pelo Admin".`;
}
export interface Apagada {
  id: number;
  tabela: TabelaDaLixeira;
  apagado_em: string;
  linhas: {chave_lugar: string; motorista_id: string; criado_em: string; lat: number; lng: number}[];
}
export async function lixeira(limite = 30): Promise<Apagada[]> {
  const {data, error} = await cliente().from('lixeira').select('id, tabela, apagado_em, linhas').order('id', {ascending: false}).limit(limite);
  if (error) throw new Error(semA039(error) ? FALTA_039 : error.message);
  return (data || []) as Apagada[];
}

// A marcação de um motorista num endereço: com a 039, na lixeira; sem ela, como antes, sem volta.
export async function apagarMarcas(chave: string, m: Marcacao): Promise<number | null> {
  if (m.ids.length) {
    try { return await apagarComVolta('correcoes', m.ids); } catch (err) { if ((err as Error).message !== FALTA_039) throw err; }
  }
  await apagarMarcacao(chave, m.motorista_id);
  return null;
}

export async function apagarMarcacao(chave: string, motoristaId: string) {
  const {data, error} = await cliente().from('correcoes').delete().eq('chave_lugar', chave).eq('motorista_id', motoristaId).select('id');
  falhou(error);
  if (!data || !data.length) throw new Error('o servidor não deixou apagar (rode o supabase/003_admin.sql)');
}
