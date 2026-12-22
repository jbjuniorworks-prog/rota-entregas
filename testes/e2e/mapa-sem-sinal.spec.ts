import type {Page} from '@playwright/test';
import {abrir, carregar, garantirMapa, test, expect, ROTA_B} from './apoio';

// Celular de teste, 21/12: sem sinal, os pedaços do mapa falharam e ficaram em branco depois que a rede voltou,
// mesmo com zoom e arrasto. O Leaflet não pede de novo o pedaço que falhou.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const comDesenho = (page: Page) => page.evaluate(() =>
  [...document.querySelectorAll<HTMLImageElement>('#map .leaflet-tile')].filter(t => t.naturalWidth > 0).length);

test('o mapa que ficou em branco sem sinal volta sozinho quando a rede volta', async ({page}) => {
  let comRede = false;
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', body: PNG}) : r.abort('internetdisconnected'));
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
  await page.route('**://tile.openstreetmap.org/**', r => comRede ? r.fulfill({contentType: 'image/png', body: PNG}) : r.abort('internetdisconnected'));
  await abrir(page);
  await carregar(page, ROTA_B);
  await garantirMapa(page);
  await expect(page.locator('#map .leaflet-tile').first()).toBeAttached();
  comRede = true;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  // antes da primeira tentativa marcada (5 s): veio do aviso de rede
  await expect.poll(() => comDesenho(page), {timeout: 3_000}).toBeGreaterThan(0);
});
