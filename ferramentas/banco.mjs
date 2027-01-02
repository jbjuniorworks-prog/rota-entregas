import {readFileSync} from 'node:fs';

// Todas as tabelas. Duas vezes o backup disse "todas" e não levou as criadas depois desta lista: de 21/09 a 21/10 os
// lugares e mais três, e até 25/12 as nove da 031 à 046 (a lixeira e as portas separadas entre elas). A 047 entrou
// junto com a tabela: o backup.test.ts cobra.
export const TABELAS = ['perfis', 'rotas', 'pacotes', 'correcoes', 'observacoes', 'ruas',
  'lugares', 'reclamacoes', 'uso_dos_botoes', 'buscas_de_lista',
  'comerciais', 'comentarios', 'relatos', 'desvios', 'caminhos', 'lixeira', 'so_hoje', 'entradas', 'portas_separadas',
  'erros_do_celular'];

// Tabela das migrações que não vai no backup, com o motivo. O teste (backup.test.ts) cobra que toda tabela das
// migrações esteja em TABELAS ou aqui: a próxima tabela esquecida quebra o teste.
export const FORA_DO_BACKUP = {};

const json = v => JSON.stringify(v ?? null);

// As tabelas com id gerado pelo banco (generated always as identity). A restauração as manda pela restaurar_linhas
// (049), que mantém o id de antes, e a conferência compara o id delas também. O backup.test.ts cobra que a lista seja a
// das migrações e a da própria 049: a próxima tabela com id gerado que ficar de fora quebra o teste.
export const COM_ID = ['correcoes', 'observacoes', 'ruas', 'lugares', 'reclamacoes', 'comerciais', 'comentarios', 'relatos',
  'desvios', 'caminhos', 'lixeira', 'so_hoje', 'entradas', 'portas_separadas', 'erros_do_celular'];

// O que a restauração compara em cada tabela: o conteúdo, sem o id da conta, que pode ser outro no destino (a conta
// volta com o mesmo id quando o destino deixa). O id das tabelas de COM_ID a restauração compara à parte.
export const ESSENCIA = {
  rotas: l => [l.at_id, l.dia, l.arquivo].join('|'),
  pacotes: l => [l.spx_tn, l.endereco, l.lat, l.lng, l.chave_lugar].join('|'),
  correcoes: l => [l.chave_lugar, l.lat, l.lng].join('|'),
  observacoes: l => [l.chave_lugar, l.lat, l.lng, l.precisao_m, l.rua_chave].join('|'),
  ruas: l => [l.osm_id, l.nome_chave, l.nome_chave2, l.tipo, l.bairro, l.conjunto, l.cidade].join('|'),
  perfis: l => [l.nome, l.papel, l.ativo, l.conferir].join('|'),
  lugares: l => [l.nome_chave, l.nome, l.cidade, l.lat, l.lng, l.endereco, l.dia, l.pendente].join('|'),
  reclamacoes: l => [l.chave_lugar, l.motivo, l.criado_em].join('|'),
  uso_dos_botoes: l => [l.dia, l.botao, l.antes, l.vezes].join('|'),
  buscas_de_lista: l => [l.id, l.origem, l.buscado_em, l.versao, l.paradas, l.pendentes, l.tempo_ms].join('|'),
  comerciais: l => [l.chave_lugar, l.criado_em].join('|'),
  comentarios: l => [l.chave_lugar, l.texto, l.criado_em].join('|'),
  relatos: l => [l.id_cliente, l.texto, json(l.contexto), l.criado_em, l.resolvido].join('|'),
  desvios: l => [l.id_cliente, l.quando, json(l.evitado), json(l.feito), l.criado_em].join('|'),
  caminhos: l => [l.id_cliente, l.inicio, l.fim, json(l.pontos), l.criado_em].join('|'),
  // as linhas apagadas, inteiras, menos a conta de quem as fez
  lixeira: l => [l.tabela, l.apagado_em, json((l.linhas || []).map(({motorista_id, ...resto}) => resto))].join('|'),
  so_hoje: l => [l.id_cliente, l.chave_lugar, l.chave_unidade, l.metros, l.criado_em].join('|'),
  entradas: l => [l.id_cliente, l.chave_lugar, json(l.trecho), l.criado_em].join('|'),
  erros_do_celular: l => [l.dia, l.primeiro, l.assinatura, l.vezes, l.ultimo, l.tela, l.versao, json(l.pilha)].join('|'),
  // As passagens são ids de observacoes: compara-se também a passagem a que cada id aponta (contexto.passagem), para a
  // conferência dizer qual passagem falta, e não só um número.
  portas_separadas: (l, contexto) => [l.chave_entrada, l.chave_lugar, l.lat, l.lng, l.criado_em, l.juntada_em, !!l.juntada_por,
    (l.passagens || []).map(id => contexto ? contexto.passagem(id) : id).join(',')].join('|'),
};

// As passagens de uma lista de observacoes, por id, para a essência das portas separadas.
export function contextoDe(observacoes) {
  const porId = new Map(observacoes.map(o => [o.id, o]));
  return {passagem: id => { const o = porId.get(id); return o ? [o.chave_lugar, o.dia, o.lat, o.lng].join(';') : 'sem passagem ' + id; }};
}

// A chave de cada tabela, que dá a ordem da leitura. A uso_dos_botoes não tem id (016).
const CHAVE = {uso_dos_botoes: ['motorista_id', 'dia', 'botao', 'antes']};
export const chaveDe = tabela => CHAVE[tabela] || ['id'];

export function ambiente(sufixo = '') {
  const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/).filter(l => /^\w+=/.test(l)).map(l => l.split(/=(.*)/s).slice(0, 2)));
  const url = env['SUPABASE_URL' + sufixo], chave = env['SUPABASE_SERVICE_ROLE_KEY' + sufixo];
  if (!url || !chave) throw new Error(`Faltam SUPABASE_URL${sufixo} e SUPABASE_SERVICE_ROLE_KEY${sufixo} no .env`);
  return {url, chave};
}

export const mesmoBanco = (a, b) => !!a && !!b && (a.url === b.url || a.chave === b.chave);

export function api({url, chave}) {
  return async (caminho, init = {}) => {
    const r = await fetch(url + caminho, {
      ...init,
      headers: {apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', ...(init.headers || {})},
    });
    const texto = await r.text();
    if (!r.ok) throw new Error(`${caminho} → ${r.status}: ${texto.slice(0, 300)}`);
    return texto ? JSON.parse(texto) : null;
  };
}

// Valor entre aspas dentro do or=(...): vírgula, ponto e parêntese são a sintaxe do filtro.
const literal = v => `"${String(v).replace(/[\\"]/g, m => '\\' + m)}"`;

// (a, b, …) > (x, y, …), do jeito que o PostgREST entende.
function depoisDe(chave, ultima) {
  if (chave.length === 1) return `${chave[0]}=gt.${encodeURIComponent(ultima[chave[0]])}`;
  const ramos = chave.map((c, i) => {
    const partes = [...chave.slice(0, i).map(k => `${k}.eq.${literal(ultima[k])}`), `${c}.gt.${literal(ultima[c])}`];
    return partes.length > 1 ? `and(${partes.join(',')})` : partes[0];
  });
  return 'or=' + encodeURIComponent(`(${ramos.join(',')})`);
}

// Cada página começa depois da última linha lida, não num número de linha: contando linhas, uma
// gravada no meio da leitura empurra as seguintes e uma sai duas vezes; uma apagada deixa outra de
// fora. Não é uma fotografia do banco: o gravado antes do ponto já lido, ou numa tabela já lida,
// fica para a próxima leitura.
export async function linhasDe(chamar, tabela, tamanho = 1000) {
  const chave = chaveDe(tabela), ordem = chave.map(c => c + '.asc').join(',');
  const saida = [];
  for (let ultima = null; ;) {
    const parte = await chamar(`/rest/v1/${tabela}?select=*&order=${ordem}${ultima ? '&' + depoisDe(chave, ultima) : ''}&limit=${tamanho}`);
    saida.push(...parte);
    if (parte.length < tamanho) return saida;
    ultima = parte[parte.length - 1];
  }
}

export const usuariosDe = async chamar =>
  (await chamar('/auth/v1/admin/users?per_page=1000')).users.map(u => ({id: u.id, email: u.email, nome: (u.user_metadata || {}).nome || ''}));
