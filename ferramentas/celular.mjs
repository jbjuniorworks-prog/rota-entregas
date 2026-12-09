// O celular de teste ligado no PC pelo USB (dono, 04/12: "agora temos um celular pra testar as coisas do
// app ao vivo"). O e2e roda num Chrome do PC com tela de celular; os bugs da rua (toque que cai noutro botão,
// lista que pula, GPS) só aparecem num aparelho de verdade. Precisa da depuração USB ligada no celular.
//
//   npm run celular                 liga os caminhos e abre o app publicado no Chrome do celular
//   npm run celular -- local        abre o build local (npm run build && npx vite preview) em vez do publicado
//   npm run celular -- foto a.png   fotografa a tela do app no celular
//
// Caminhos: a porta 9222 do PC chega no Chrome do celular (o Playwright comanda a página com
// chromium.connectOverCDP('http://127.0.0.1:9222')), e as portas 4173 e 5173 do celular chegam no PC, para
// ele abrir o build local em http://localhost (no localhost o navegador libera o GPS sem HTTPS).
// O build local fala com o banco de produção, como o app publicado (README): entregar ali é entregar de verdade.
// Os caminhos caem quando o cabo sai ou o celular reinicia; rodar de novo os liga.
import {execFileSync} from 'node:child_process';

const PUBLICADO = 'https://jbjuniorworks-prog.github.io/rota-entregas/';
const LOCAL = 'http://localhost:4173/';
const CDP = 'http://127.0.0.1:9222';

const adb = (...args) => execFileSync('adb', args, {encoding: 'utf8'}).trim();

function aparelho() {
  let lista;
  try { lista = adb('devices'); } catch {
    throw new Error('adb não encontrado. Instale o platform-tools (scoop install adb) e rode de novo.');
  }
  const prontos = lista.split(/\r?\n/).slice(1).map(l => l.split(/\s+/)).filter(([, estado]) => estado === 'device');
  if (!prontos.length) {
    const outros = lista.split(/\r?\n/).slice(1).filter(Boolean).join('; ');
    throw new Error(`Nenhum celular pronto.${outros ? ` Visto: ${outros} (desbloqueie e aceite a depuração USB).` : ' Confira o cabo e a depuração USB.'}`);
  }
  return prontos[0][0];
}

async function chromeResponde() {
  try { return (await fetch(`${CDP}/json/version`, {signal: AbortSignal.timeout(3000)})).ok; } catch { return false; }
}

async function ligar(url) {
  const id = aparelho();
  const modelo = adb('-s', id, 'shell', 'getprop', 'ro.product.model');
  adb('-s', id, 'forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
  for (const porta of ['4173', '5173']) adb('-s', id, 'reverse', `tcp:${porta}`, `tcp:${porta}`);
  // Com o mesmo application_id o Chrome abre na aba que ele mesmo abriu da outra vez, em vez de uma nova: cada rodada
  // deixava uma aba a mais do app, e as abas dividem o localStorage, a fila de uma gravava por fora do script (08/12).
  adb('-s', id, 'shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', url,
    '--es', 'com.android.browser.application_id', 'rota-entregas-celular', 'com.android.chrome');
  // o Chrome só abre o soquete de depuração depois de subir
  for (let i = 0; i < 10 && !(await chromeResponde()); i++) await new Promise(r => setTimeout(r, 1000));
  const ok = await chromeResponde();
  console.log(`${modelo} (${id}): Chrome ${ok ? `em ${CDP}` : 'não respondeu na 9222; abra o Chrome no celular e rode de novo'}; celular abre ${url}`);
  if (!ok) { process.exitCode = 1; return; }
  const abas = await abasDoApp();
  if (abas.length > 1) console.log(`Atenção: ${abas.length} abas do app abertas (${abas.join(', ')}). Feche as outras: elas dividem a fila e o localStorage.`);
}

async function abasDoApp() {
  const lista = await (await fetch(`${CDP}/json/list`, {signal: AbortSignal.timeout(3000)})).json();
  return lista.filter(t => t.type === 'page' && /localhost:(4173|5173)|rota-entregas/.test(t.url)).map(t => t.url);
}

async function foto(arquivo) {
  aparelho();
  if (!(await chromeResponde())) throw new Error('O Chrome do celular não responde na 9222: rode "npm run celular" antes.');
  const {chromium} = await import('playwright');
  const b = await chromium.connectOverCDP(CDP);
  try {
    const paginas = b.contexts().flatMap(c => c.pages());
    const p = paginas.find(x => x.url().includes('rota-entregas')) || paginas[0];
    if (!p) throw new Error('Nenhuma aba aberta no Chrome do celular.');
    await p.screenshot({path: arquivo});
    console.log(`${p.url()} → ${arquivo}`);
  } finally {
    // desliga só o Playwright: a aba e o Chrome do celular continuam abertos
    await b.close();
  }
}

const [comando, arg] = process.argv.slice(2);
try {
  if (comando === 'foto') await foto(arg || 'celular.png');
  else await ligar(comando === 'local' ? LOCAL : PUBLICADO);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
