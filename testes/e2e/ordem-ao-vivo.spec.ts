import type {BrowserContext, Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// Dono, 30/12, na rua, com a foto do app mandando para a P29 com três pinos do lado dele: "ele ficar preso em um pino
// enquanto você tá do lado de outro é loucura", "estou falando pra aprender ao vivo". Andando, a ordem é refeita de
// onde ele está, no máximo uma vez por minuto (logica/reorganizar.ts, reorganizarDoGps).
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 8}});

interface P {id: string; texto: string; lat: number; lng: number}
interface Guardado {rota: {areas: {ordem: string[]}[]}; paradas: P[]}
const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));
const estado = (page: Page): Promise<Guardado> => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
const ordemDe = async (page: Page): Promise<string[]> => (await estado(page)).rota.areas.flatMap(a => a.ordem);
const cartao = (page: Page) => page.locator('[data-folha="proxima"]');

// o serviço de ruas de mentira: linha reta a 10 m/s, e a linha passando pelos pontos pedidos
async function ruas(context: BrowserContext) {
  await context.route('**://router.project-osrm.org/**', r => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: pts.map(p => [p.lng, p.lat])}}]}});
  });
}

// A rota montada, e ele parado a 50 m da última da ordem: a de lá vira a próxima, se nada impedir.
async function doLadoDaUltima(page: Page, context: BrowserContext) {
  await ruas(context);
  await page.clock.install();
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const e = await estado(page);
  const ordem = e.rota.areas.flatMap(a => a.ordem);
  const parada = (id: string): P => e.paradas.find(x => x.id === id)!;
  const primeira = parada(ordem[0]), ultima = parada(ordem[ordem.length - 1]);
  expect(metros(primeira, ultima), 'a premissa: a última fica longe da primeira').toBeGreaterThan(300);
  await expect(cartao(page).locator('.endereco')).toHaveText(primeira.texto);
  const aqui = {latitude: ultima.lat, longitude: ultima.lng + 50 / 109000, accuracy: 8};
  return {ordem, primeira, ultima, aqui};
}

// O GPS lendo a cada segundo, quase no mesmo lugar, por `s` segundos.
async function parado(page: Page, context: BrowserContext, aqui: {latitude: number; longitude: number; accuracy: number}, s: number) {
  for (let i = 0; i < s; i++) {
    await context.setGeolocation({...aqui, latitude: aqui.latitude + (i % 2) * 1e-6});
    await page.clock.fastForward(1000);
  }
}

test('do lado de outro pino, depois de um minuto a próxima é ele', async ({page, context}) => {
  const {ordem, ultima, aqui} = await doLadoDaUltima(page, context);
  await parado(page, context, aqui, 65);
  await expect(cartao(page).locator('.endereco')).toHaveText(ultima.texto);
  const nova = await ordemDe(page);
  // o número no pino é a posição na ordem nova, e ninguém saiu da rota
  await expect(cartao(page).locator('.grande-badge')).toHaveText(String(nova.indexOf(ultima.id) + 1));
  expect([...nova].sort()).toEqual([...ordem].sort());
});

test('antes de um minuto, a próxima não muda', async ({page, context}) => {
  const {ordem, primeira, aqui} = await doLadoDaUltima(page, context);
  await parado(page, context, aqui, 45);
  await expect(cartao(page).locator('.endereco')).toHaveText(primeira.texto);
  expect(await ordemDe(page)).toEqual(ordem);
});

test('trocada a próxima por ele (o Depois), a nova fica pelo menos um minuto', async ({page, context}) => {
  const {ordem, ultima, aqui} = await doLadoDaUltima(page, context);
  const segunda = (await estado(page)).paradas.find(x => x.id === ordem[1])!;
  await parado(page, context, aqui, 30);
  await cartao(page).getByRole('button', {name: 'Depois', exact: true}).click();
  await expect(cartao(page).locator('.endereco')).toHaveText(segunda.texto);
  // 70 s desde a primeira leitura, 40 s desde o Depois: a conta do minuto recomeçou nele
  await parado(page, context, aqui, 40);
  await expect(cartao(page).locator('.endereco')).toHaveText(segunda.texto);
  await parado(page, context, aqui, 30);
  await expect(cartao(page).locator('.endereco')).toHaveText(ultima.texto);
});

test('com o cartão de um pino aberto, a próxima não muda', async ({page, context}) => {
  const {ordem, ultima, aqui} = await doLadoDaUltima(page, context);
  // o cartão fecha sozinho quando ele se afasta de onde o abriu (cartaoAoAndar): abre já parado ali
  await parado(page, context, aqui, 3);
  await page.locator(`.pino[data-ids~="${ultima.id}"], .pino[data-ids^="${ultima.id}+"], .pino[data-ids$="+${ultima.id}"]`).first().click();
  await expect(page.locator('[data-folha="pino"]')).toBeVisible();
  await parado(page, context, aqui, 65);
  await expect(page.locator('[data-folha="pino"]'), 'a premissa: o cartão continuou aberto').toBeVisible();
  expect(await ordemDe(page)).toEqual(ordem);
});

test('com o "Ir até aqui" escolhido, a ordem não muda', async ({page, context}) => {
  const {ordem, aqui} = await doLadoDaUltima(page, context);
  const escolhida = ordem[2];
  await page.locator(`.pino[data-ids~="${escolhida}"], .pino[data-ids^="${escolhida}+"], .pino[data-ids$="+${escolhida}"]`).first().click();
  await page.locator('[data-acao="ir-ate-aqui"]').first().click();
  await expect(page.locator('[data-indo-ate]')).toBeVisible();
  await parado(page, context, aqui, 65);
  await expect(page.locator('[data-indo-ate]'), 'a premissa: continuou indo até a escolhida').toBeVisible();
  expect(await ordemDe(page)).toEqual(ordem);
});

test('com o app escondido (o Waze na frente, a tela apagada), a próxima não muda', async ({page, context}) => {
  const {ordem, primeira, aqui} = await doLadoDaUltima(page, context);
  // o Waze aberto pela próxima: ele está indo até ela pelo Waze, e o app atrás não pode trocar o destino
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', {configurable: true, get: () => true});
    Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await parado(page, context, aqui, 65);
  expect(await ordemDe(page)).toEqual(ordem);
  await expect(cartao(page).locator('.endereco')).toHaveText(primeira.texto);
});
