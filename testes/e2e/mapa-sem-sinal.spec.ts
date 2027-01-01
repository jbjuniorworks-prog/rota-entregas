import type {Page} from '@playwright/test';
import {abrir, carregar, garantirMapa, test, expect, ROTA_B} from './apoio';

// Celular de teste, 21/12: sem sinal, os pedaços do mapa falharam e ficaram em branco depois que a rede voltou,
// mesmo com zoom e arrasto. O Leaflet não pede de novo o pedaço que falhou.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const comDesenho = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll<HTMLImageElement>('#map .leaflet-tile')].filter(t => t.naturalWidth > 0).length);

test('o mapa que ficou em branco sem sinal volta sozinho quando a rede volta', async ({page}) => {
  let comRede = false;
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}) : r.abort('internetdisconnected'));
  await abrir(page);
  await carregar(page, ROTA_B);
  await garantirMapa(page);
  await expect(page.locator('#map .leaflet-tile').first()).toBeAttached();
  expect(await comDesenho(page)).toBe(0);

  // a rede volta sem o celular avisar (no 4G sem dados ele continua "online"): nada de zoom nem arrasto
  comRede = true;
  await expect.poll(() => comDesenho(page), {timeout: 15_000}).toBeGreaterThan(0);
});

test('quando o celular avisa que a rede voltou, o mapa pede os pedaços na hora', async ({page}) => {
  let comRede = false;
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}) : r.abort('internetdisconnected'));
  await abrir(page);
  await carregar(page, ROTA_B);
  await garantirMapa(page);
  await expect(page.locator('#map .leaflet-tile').first()).toBeAttached();
  comRede = true;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  // antes da primeira tentativa marcada (5 s): veio do aviso de rede
  await expect.poll(() => comDesenho(page), {timeout: 3_000}).toBeGreaterThan(0);
});

// Dono, na rua, 23/12, com print do mapa todo cinza e os pinos por cima ("o mapa está sumindo do nada"; o Luan
// já tinha dito). Pedir de novo o mapa inteiro apagava também o que estava desenhado, e sem sinal nada voltava.
test('sem sinal, o pedaço que falhou não apaga o mapa que já estava desenhado', async ({page}) => {
  let comRede = true;
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}) : r.abort('internetdisconnected'));
  await abrir(page);
  await carregar(page, ROTA_B);
  await garantirMapa(page);
  await expect.poll(() => comDesenho(page)).toBeGreaterThan(0);
  const desenhados = await comDesenho(page);
  // o sinal cai e o mapa anda 150 px, menos da metade da tela: o pedaço novo falha
  comRede = false;
  await page.evaluate(() => { const r = (window as any).rotaTeste; const c = r.centro(); const z = r.zoomAtual(); r.irPara(c.lat, c.lng + 150 * 360 / (256 * 2 ** z), z); });
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('#map .leaflet-tile').length)).toBeGreaterThan(desenhados);
  // passada a primeira tentativa de novo (5 s), o que estava desenhado e continua na tela segue desenhado
  await page.waitForTimeout(7000);
  expect(await comDesenho(page)).toBeGreaterThan(0);
});

test('um pedaço que carrega com a rede de volta traz junto os que tinham falhado', async ({page}) => {
  let comRede = false;
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}) : r.abort('internetdisconnected'));
  await abrir(page);
  await carregar(page, ROTA_B);
  await garantirMapa(page);
  await expect(page.locator('#map .leaflet-tile').first()).toBeAttached();
  // a primeira tentativa (5 s) falha sem rede, e a seguinte fica para 10 s depois
  await page.waitForTimeout(6500);
  expect(await comDesenho(page)).toBe(0);
  // a rede volta sem aviso e o mapa anda: o pedaço novo carrega
  comRede = true;
  await page.evaluate(() => { const r = (window as any).rotaTeste; const c = r.centro(); const z = r.zoomAtual(); r.irPara(c.lat, c.lng + 150 * 360 / (256 * 2 ** z), z); });
  const semDesenho = () => page.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>('#map .leaflet-tile')].filter(t => t.naturalWidth === 0).length);
  await expect.poll(semDesenho, {timeout: 3_000}).toBe(0);
});

// Tablet, 31/12: fechar e abrir o app sem sinal deixava o mapa todo cinza (12 de 12 pedaços), com os pinos por cima.
// Com o app aberto o #179 segura o que está desenhado; reaberto, só o que o sw.js guardou volta.
test.describe('com o service worker', () => {
  test.use({serviceWorkers: 'allow'});
  test('reaberto sem sinal, o mapa mostra os pedaços que ele já tinha visto', async ({page, context}) => {
    // o pedido sai do service worker, que não passa pelas rotas da página: a do contexto pega os dois. Sem rede ela
    // recusa, porque a rota do teste responde mesmo com o navegador desligado da rede
    let comRede = true;
    await context.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', headers: {'access-control-allow-origin': '*'}, body: PNG}) : r.abort('internetdisconnected'));
    await abrir(page);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 30_000});
    // quem usa o app já abriu ele antes: na primeira abertura o service worker ainda não guarda o próprio app
    await page.reload();
    await abrir(page);
    await carregar(page, ROTA_B);
    await garantirMapa(page);
    await expect.poll(() => comDesenho(page), {timeout: 15_000}).toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('mapa-v1')).keys()).length), {timeout: 10_000}).toBeGreaterThan(0);

    comRede = false;
    await context.setOffline(true);
    await page.reload();
    await abrir(page);
    await garantirMapa(page);
    await expect.poll(() => comDesenho(page), {timeout: 15_000, message: 'o mapa reaberto sem sinal tinha de vir do guardado'}).toBeGreaterThan(0);
  });
});
