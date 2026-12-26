import {createHash, randomInt} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ambiente, api, chaveDe, contextoDe, ESSENCIA, linhasDe, mesmoBanco, usuariosDe, TABELAS} from './banco.mjs';

const PADRAO = join(process.env.USERPROFILE || process.env.HOME || '.', 'OneDrive', 'backups', 'rota-entregas');
const alvo = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : ultimoBackup();
const soConferir = process.argv.includes('--so-conferir');
const manter = process.argv.includes('--manter');
const soLimpar = process.argv.includes('--limpar');

function ultimoBackup() {
  const dias = readdirSync(PADRAO).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort();
  if (!dias.length) throw new Error('nenhum backup em ' + PADRAO);
  return join(PADRAO, dias[dias.length - 1]);
}

function ler(nome) {
  const arquivo = join(alvo, nome + '.ndjson.gz');
  if (!existsSync(arquivo)) return [];
  const texto = gunzipSync(readFileSync(arquivo)).toString('utf8');
  const resumo = JSON.parse(readFileSync(join(alvo, 'resumo.json'), 'utf8')).tabelas[nome];
  const sha = createHash('sha256').update(texto).digest('hex');
  if (resumo && resumo.sha256 !== sha) throw new Error(`${nome}: o arquivo do backup está corrompido`);
  return texto ? texto.split('\n').map(l => JSON.parse(l)) : [];
}

const senha = () => Array.from({length: 16}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[randomInt(56)]).join('') + '9Zx';

const deVerdade = ambiente(), destino = ambiente('_DESTINO');
if (mesmoBanco(deVerdade, destino)) {
  throw new Error(`o destino é o banco de verdade (${destino.url}). Esta ferramenta APAGA tudo no destino: aponte SUPABASE_URL_DESTINO e SUPABASE_SERVICE_ROLE_KEY_DESTINO para o projeto de teste.`);
}
const daCasa = api(deVerdade);
const doTeste = api(destino);

async function enviar(tabela, linhas, opcoes = '') {
  for (let i = 0; i < linhas.length; i += 500) {
    await doTeste(`/rest/v1/${tabela}${opcoes}`, {
      method: 'POST', body: JSON.stringify(linhas.slice(i, i + 500)),
      headers: {Prefer: 'return=minimal' + (opcoes.includes('on_conflict') ? ',resolution=merge-duplicates' : '')},
    });
  }
}

// Antes das contas: quase todas apontam para o perfil sem apagar junto, e com elas lá o banco não deixa apagar a conta.
const TABELAS_DE_DADOS = TABELAS.filter(t => t !== 'perfis');

async function limpar(contas) {
  for (const t of TABELAS_DE_DADOS) {
    await doTeste(`/rest/v1/${t}?${chaveDe(t)[0]}=not.is.null`, {method: 'DELETE', headers: {Prefer: 'return=minimal'}});
  }
  const usuariosLa = await usuariosDe(doTeste);
  let apagadas = 0;
  for (const email of contas) {
    const u = usuariosLa.find(x => (x.email || '').toLowerCase() === (email || '').trim().toLowerCase());
    if (u) { await doTeste(`/auth/v1/admin/users/${u.id}`, {method: 'DELETE'}); apagadas++; }
  }
  const sobrou = [];
  for (const t of TABELAS_DE_DADOS) {
    const n = (await linhasDe(doTeste, t)).length;
    if (n) sobrou.push(`${t}: ${n}`);
  }
  console.log(sobrou.length
    ? `\n⚠️ Ainda sobrou no projeto de teste: ${sobrou.join(', ')}`
    : `\n🧹 Projeto de teste limpo: nenhum dado de cliente ficou lá${apagadas ? ` (${apagadas} conta(s) apagada(s))` : ''}.`);
}

if (soLimpar) {
  await limpar(ler('usuarios').map(u => u.email));
  process.exit(0);
}

console.log(`Restaurando ${alvo}\n`);
const usuarios = ler('usuarios');
const jaLa = await usuariosDe(doTeste);
const mapa = new Map();
const criadas = [];
for (const u of usuarios) {
  const existente = jaLa.find(x => (x.email || '').toLowerCase() === (u.email || '').toLowerCase());
  if (existente) { mapa.set(u.id, existente.id); continue; }
  if (soConferir) continue;
  const nova = senha();
  const criado = await doTeste('/auth/v1/admin/users', {
    method: 'POST', body: JSON.stringify({email: u.email, password: nova, email_confirm: true, user_metadata: {nome: u.nome}}),
  });
  mapa.set(u.id, criado.id);
  criadas.push(`${u.email}: ${nova}`);
}
// As colunas com o id de uma conta, que no projeto de teste é outro.
const CONTAS = ['motorista_id', 'apagado_por', 'juntada_por'];
const trocar = linha => {
  const nova = {...linha};
  for (const c of CONTAS) if (nova[c]) nova[c] = mapa.get(nova[c]) || nova[c];
  return nova;
};
const semId = ({id, ...resto}) => resto;

if (!soConferir) {
  for (const p of ler('perfis')) {
    const id = mapa.get(p.id);
    if (id) await doTeste(`/rest/v1/perfis?id=eq.${id}`, {method: 'PATCH', body: JSON.stringify({nome: p.nome, papel: p.papel, ativo: p.ativo})});
  }
  await enviar('rotas', ler('rotas').map(trocar), '?on_conflict=id');
  await enviar('pacotes', ler('pacotes').map(({id, ...resto}) => resto), '?on_conflict=rota_id,spx_tn');
  await enviar('correcoes', ler('correcoes').map(({id, ...resto}) => trocar(resto)));
  await enviar('observacoes', ler('observacoes').map(({id, ...resto}) => trocar(resto)));
  await enviar('ruas', ler('ruas').map(({id, ...resto}) => resto), '?on_conflict=osm_id');
  // o id dos lugares e das reclamações o banco gera (identity), e recusa o que vier junto
  await enviar('lugares', ler('lugares').map(({id, ...resto}) => trocar(resto)), '?on_conflict=nome_chave,cidade,motorista_id,dia');
  await enviar('reclamacoes', ler('reclamacoes').map(({id, ...resto}) => trocar(resto)), '?on_conflict=chave_lugar,motivo,motorista_id');
  await enviar('uso_dos_botoes', ler('uso_dos_botoes').map(trocar), '?on_conflict=motorista_id,dia,botao,antes');
  await enviar('buscas_de_lista', ler('buscas_de_lista').map(trocar), '?on_conflict=id');
  // da 031 em diante, todas com o id gerado pelo banco; as que o celular manda com id_cliente voltam uma vez só
  await enviar('comerciais', ler('comerciais').map(l => trocar(semId(l))));
  await enviar('comentarios', ler('comentarios').map(l => trocar(semId(l))));
  await enviar('relatos', ler('relatos').map(l => trocar(semId(l))), '?on_conflict=id_cliente');
  await enviar('desvios', ler('desvios').map(l => trocar(semId(l))), '?on_conflict=id_cliente');
  await enviar('caminhos', ler('caminhos').map(l => trocar(semId(l))), '?on_conflict=motorista_id,id_cliente');
  await enviar('so_hoje', ler('so_hoje').map(l => trocar(semId(l))), '?on_conflict=id_cliente');
  await enviar('entradas', ler('entradas').map(l => trocar(semId(l))), '?on_conflict=id_cliente');
  await enviar('erros_do_celular', ler('erros_do_celular').map(l => trocar(semId(l))), '?on_conflict=motorista_id,dia,primeiro,assinatura');
  // A lixeira guarda a linha apagada inteira, com o id e a conta de quem a fez: a conta é trocada, o id fica.
  await enviar('lixeira', ler('lixeira').map(l => trocar({...semId(l), linhas: (l.linhas || []).map(trocar)})));
  // As passagens de cada porta separada são ids de observacoes, que voltaram com ids novos: a ponte é a chave única da
  // passagem (chave_lugar, motorista_id, dia; 004). O gatilho da 046 já pode ter separado a entrada ao receber as
  // passagens; o que o backup tem vale por cima (on_conflict na entrada).
  const chavePassagem = o => [o.chave_lugar, o.motorista_id, o.dia].join('|');
  const idNovo = new Map((await linhasDe(doTeste, 'observacoes')).map(o => [chavePassagem(o), o.id]));
  const ponte = new Map(ler('observacoes').map(o => [o.id, idNovo.get(chavePassagem(trocar(o)))]));
  let semPonte = 0;
  const separadas = ler('portas_separadas').map(l => trocar({...semId(l), passagens: (l.passagens || []).map(p => {
    const n = ponte.get(p);
    if (n == null) semPonte++;
    return n ?? p;
  })}));
  await enviar('portas_separadas', separadas, '?on_conflict=chave_entrada');
  if (semPonte) console.log(`⚠️ ${semPonte} passagem(ns) das portas separadas sem par entre as restauradas: ficou o id de antes.`);
}

// O contexto de cada lado: as passagens a que apontam os ids das portas separadas.
const contextoDoBackup = contextoDe(ler('observacoes'));
const contextoDoTeste = contextoDe(await linhasDe(doTeste, 'observacoes'));
const digerir = (tabela, linhas) =>
  createHash('sha256').update(linhas.map(l => ESSENCIA[tabela](l, contextoDoBackup)).sort().join('|')).digest('hex').slice(0, 12);

console.log('tabela            no backup   no teste   conteúdo');
let tudoIgual = true;
for (const t of ['perfis', ...TABELAS.filter(x => x !== 'perfis')]) {
  const doBackup = ler(t);
  const noTeste = await linhasDe(doTeste, t);
  const chavesLa = new Set(noTeste.map(l => ESSENCIA[t](l, contextoDoTeste)));
  const faltando = doBackup.filter(l => !chavesLa.has(ESSENCIA[t](l, contextoDoBackup)));
  const igual = !faltando.length;
  if (!igual) tudoIgual = false;
  const marca = igual
    ? (doBackup.length === noTeste.length ? 'igual (' + digerir(t, doBackup) + ')' : 'tudo presente, e mais ' + (noTeste.length - doBackup.length) + ' que já estavam lá')
    : `FALTAM ${faltando.length}: ` + faltando.slice(0, 2).map(l => ESSENCIA[t](l, contextoDoBackup)).join(' / ').slice(0, 80);
  console.log(`${t.padEnd(18)}${String(doBackup.length).padStart(8)}${String(noTeste.length).padStart(11)}   ${marca}`);
}
const daCasaContagem = await linhasDe(daCasa, 'correcoes');
console.log(`\ncorreções no banco de verdade agora: ${daCasaContagem.length}`);
if (criadas.length) console.log('\nContas criadas no projeto de teste (senhas só valem lá):\n  ' + criadas.join('\n  '));
console.log(tudoIgual ? '\n✅ Restauração conferida: o backup volta inteiro.' : '\n❌ Faltou dado na restauração — olhe as linhas marcadas acima.');
if (manter) console.log('Os dados ficaram lá (--manter). Para apagar: npm run restaurar -- --limpar');
else await limpar(criadas.map(c => c.split(':')[0]));
process.exit(tudoIgual ? 0 : 1);
