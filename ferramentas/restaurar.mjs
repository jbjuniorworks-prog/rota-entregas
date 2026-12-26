import {createHash, randomInt} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readFileSync, existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {ambiente, api, chaveDe, COM_ID, contextoDe, ESSENCIA, linhasDe, mesmoBanco, usuariosDe, TABELAS} from './banco.mjs';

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

// As tabelas com id gerado vão pela restaurar_linhas (049), que insere com o id de antes e acerta a numeração: sem
// ela o banco renumerava tudo, e a lixeira e as portas separadas apontavam para linhas que não eram as delas.
async function restaurarComId(tabela, linhas) {
  for (let i = 0; i < linhas.length; i += 500) {
    try {
      await doTeste('/rest/v1/rpc/restaurar_linhas', {method: 'POST', body: JSON.stringify({tabela_: tabela, linhas: linhas.slice(i, i + 500)})});
    } catch (err) {
      if (/→ 404:.*PGRST202/.test(err.message)) {
        throw new Error('o destino não tem a função da 049: rode supabase/049_restaurar_com_ids.sql no SQL Editor dele (o banco-inteiro.sql já a traz)', {cause: err});
      }
      throw err;
    }
  }
}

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
  const conta = {email: u.email, password: nova, email_confirm: true, user_metadata: {nome: u.nome}};
  // Com o mesmo id de antes (a API de contas aceita, conferido no Supabase local e na nuvem em 26/12): as linhas
  // voltam apontando para a mesma conta, e o celular reconhece o motorista. Se o destino já usa o id em outra conta,
  // ela nasce com outro, e as linhas dela são trocadas (trocar, abaixo).
  let criado;
  try {
    criado = await doTeste('/auth/v1/admin/users', {method: 'POST', body: JSON.stringify({id: u.id, ...conta})});
  } catch {
    criado = await doTeste('/auth/v1/admin/users', {method: 'POST', body: JSON.stringify(conta)});
    console.log(`⚠️ ${u.email}: o id de antes já é de outra conta no destino; esta voltou com outro id.`);
  }
  mapa.set(u.id, criado.id);
  criadas.push(`${u.email}: ${nova}`);
  // Já aqui, e não só no fim: se a restauração parar no meio, a próxima rodada acha a conta pronta e não cria senha.
  // Numa recuperação de verdade, esta é a senha nova do motorista.
  console.log(`conta criada: ${u.email}: ${nova}`);
}
// As colunas com o id de uma conta, que no projeto de teste é outro.
const CONTAS = ['motorista_id', 'apagado_por', 'juntada_por'];
const trocar = linha => {
  const nova = {...linha};
  for (const c of CONTAS) if (nova[c]) nova[c] = mapa.get(nova[c]) || nova[c];
  return nova;
};

if (!soConferir) {
  for (const p of ler('perfis')) {
    const id = mapa.get(p.id);
    // conferir (022): sem ele, o motorista em conferência voltava confiado, e o que marcasse valia para todos
    if (id) await doTeste(`/rest/v1/perfis?id=eq.${id}`, {method: 'PATCH', body: JSON.stringify({nome: p.nome, papel: p.papel, ativo: p.ativo, conferir: p.conferir ?? false})});
  }
  await enviar('rotas', ler('rotas').map(trocar), '?on_conflict=id');
  await enviar('pacotes', ler('pacotes').map(({id, ...resto}) => resto), '?on_conflict=rota_id,spx_tn');
  await enviar('uso_dos_botoes', ler('uso_dos_botoes').map(trocar), '?on_conflict=motorista_id,dia,botao,antes');
  await enviar('buscas_de_lista', ler('buscas_de_lista').map(trocar), '?on_conflict=id');
  // Com o id de antes. A lixeira guarda a linha apagada inteira, com o id e a conta de quem a fez: a conta é trocada
  // (quando o destino deu outro id a ela), o id fica. As passagens das portas separadas são ids de observacoes, que
  // voltam iguais.
  for (const t of COM_ID) {
    const linhas = ler(t).map(trocar);
    await restaurarComId(t, t === 'lixeira' ? linhas.map(l => ({...l, linhas: (l.linhas || []).map(trocar)})) : linhas);
  }
}

// O contexto de cada lado: as passagens a que apontam os ids das portas separadas.
const contextoDoBackup = contextoDe(ler('observacoes'));
const contextoDoTeste = contextoDe(await linhasDe(doTeste, 'observacoes'));
// Nas tabelas com id gerado, o id entra na comparação: a linha certa com outro número não é a mesma linha.
const essencia = (tabela, l, contexto) => (COM_ID.includes(tabela) ? l.id + '#' : '') + ESSENCIA[tabela](l, contexto);
const digerir = (tabela, linhas) =>
  createHash('sha256').update(linhas.map(l => essencia(tabela, l, contextoDoBackup)).sort().join('|')).digest('hex').slice(0, 12);

console.log('tabela            no backup   no teste   conteúdo');
let tudoIgual = true;
// A conta com outro id no destino: as linhas dela foram trocadas e voltam, mas o celular do motorista não a reconhece
// como a mesma (o que ele guarda é por conta).
const semConta = usuarios.filter(u => !mapa.has(u.id)), outroId = usuarios.filter(u => mapa.has(u.id) && mapa.get(u.id) !== u.id);
if (semConta.length || outroId.length) tudoIgual = false;
console.log(`${'contas'.padEnd(18)}${String(usuarios.length).padStart(8)}${String(usuarios.length - semConta.length).padStart(11)}   ${
  semConta.length ? `FALTAM ${semConta.length}: ${semConta.map(u => u.email).join(', ')}`
    : outroId.length ? `OUTRO ID em ${outroId.length}: ${outroId.map(u => u.email).join(', ')}` : 'igual (mesmo id)'}`);
for (const t of ['perfis', ...TABELAS.filter(x => x !== 'perfis')]) {
  const doBackup = ler(t);
  const noTeste = await linhasDe(doTeste, t);
  const chavesLa = new Set(noTeste.map(l => essencia(t, l, contextoDoTeste)));
  const faltando = doBackup.filter(l => !chavesLa.has(essencia(t, l, contextoDoBackup)));
  const igual = !faltando.length;
  if (!igual) tudoIgual = false;
  const marca = igual
    ? (doBackup.length === noTeste.length ? 'igual (' + digerir(t, doBackup) + ')' : 'tudo presente, e mais ' + (noTeste.length - doBackup.length) + ' que já estavam lá')
    : `FALTAM ${faltando.length}: ` + faltando.slice(0, 2).map(l => essencia(t, l, contextoDoBackup)).join(' / ').slice(0, 80);
  console.log(`${t.padEnd(18)}${String(doBackup.length).padStart(8)}${String(noTeste.length).padStart(11)}   ${marca}`);
}
if (criadas.length) console.log('\nContas criadas no destino (as senhas só valem lá):\n  ' + criadas.join('\n  '));
// Numa recuperação de verdade, o banco de antes pode não responder: é só uma contagem para comparar, e não para a conferência.
const daCasaContagem = await linhasDe(daCasa, 'correcoes').then(l => l.length, () => null);
console.log(daCasaContagem === null ? '\no banco de verdade (SUPABASE_URL) não respondeu: sem a contagem de correções de lá.'
  : `\ncorreções no banco de verdade agora: ${daCasaContagem}`);
console.log(tudoIgual ? '\n✅ Restauração conferida: o backup volta inteiro.' : '\n❌ Faltou dado na restauração — olhe as linhas marcadas acima.');
if (manter) console.log('Os dados ficaram lá (--manter). Para apagar: npm run restaurar -- --limpar');
else await limpar(criadas.map(c => c.split(':')[0]));
process.exit(tudoIgual ? 0 : 1);
