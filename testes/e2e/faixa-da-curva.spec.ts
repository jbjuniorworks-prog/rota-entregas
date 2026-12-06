import type {Page} from '@playwright/test';
import {abrir, carregar, expect, menu, montar, paraABase, test, ROTA_A} from './apoio';

// Dono, 27/11, com a foto do Google Maps na rua: "↰ 30 m, Av. Principal; depois, ↱". A faixa da
// próxima curva, em cima do mapa, com o caminho até a próxima que o serviço de ruas devolve.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});

const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));
const faixa = (page: Page) => page.locator('[data-faixa]');

// Abre a rota, põe ele na porta da primeira, entrega, e espera a faixa até a segunda.
async function comAFaixa(page: Page, context: any) {
  // O serviço de ruas de mentira: no pedido com as manobras, o caminho vai do primeiro ponto ao
  // segundo com uma curva à esquerda no meio, na Av. Principal.
  let curva = {lat: 0, lng: 0};
  await context.route('**://router.project-osrm.org/**', r => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    if (url.searchParams.get('steps') !== 'true') return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: pts.map(p => [p.lng, p.lat])}}]}});
    const [a, b] = pts;
    curva = {lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2};
    const passo = (p: {lat: number; lng: number}, type: string, modifier?: string, name = '') => ({maneuver: {location: [p.lng, p.lat], type, modifier}, name});
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: [a, curva, b].map(p => [p.lng, p.lat])},
      legs: [{steps: [passo(a, 'depart'), passo(curva, 'turn', 'left', 'Av. Principal'), passo(b, 'arrive')]}]}]}});
  });
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((x: any) => x.ordem);
  const parada = (id: string) => e.paradas.find((p: any) => p.id === id);
  const de = parada(ordem[0]), ate = parada(ordem[1]);
  expect(metros(de, ate), 'a premissa: a curva fica a mais de 50 m').toBeGreaterThan(100);

  // ele está na porta da primeira, e entrega
  await context.setGeolocation({latitude: de.lat, longitude: de.lng, accuracy: 8});
  await expect.poll(() => page.evaluate(() => (window as any).rotaTeste?.eu()?.lat)).toBeCloseTo(de.lat, 6);
  const resumo = await page.locator('.resumo').innerText();
  await page.locator('[data-folha="proxima"] [data-acao="entregue"]').first().click();
  await expect(page.locator('.resumo')).not.toHaveText(resumo);
  await expect(faixa(page)).toBeVisible();
  return {de, ate, curva: () => curva};
}

test('a faixa mostra a curva até a próxima e, feita a curva, a chegada', async ({page, context}) => {
  const {de, ate, curva: c} = await comAFaixa(page, context);
  const curva = c();
  expect(metros(curva, {lat: (de.lat + ate.lat) / 2, lng: (de.lng + ate.lng) / 2}), 'o caminho pedido saiu de onde ele está').toBeLessThan(5);
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Av. Principal');
  await expect(faixa(page)).toContainText('Vire à esquerda');
  const d = metros(de, curva);
  await expect(faixa(page).locator('[data-metros]')).toHaveText(d >= 995 ? (Math.round(d / 100) / 10).toFixed(1).replace('.', ',') + ' km' : `${Math.round(d / 10) * 10} m`);

  // fez a curva: a da vez é a chegada
  await context.setGeolocation({latitude: curva.lat, longitude: curva.lng, accuracy: 8});
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Chegando');
  // e de qual parada pegar os pacotes (dono, 28/11)
  await expect(faixa(page).locator('[data-etiqueta]')).toHaveText(/^(P\d+|ADS)/);
});

// Dono, 06/12, na rua: chegando, ver as próximas paradas da Shopee para já pegar os pacotes delas.
test('chegando, a faixa mostra as paradas seguintes na ordem da rota', async ({page, context}) => {
  const {ate, curva} = await comAFaixa(page, context);
  await context.setGeolocation({latitude: curva().lat, longitude: curva().lng, accuracy: 8});
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Chegando');
  // a seguinte é a primeira da ordem depois da da vez que não está no mesmo pino que ela
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((x: any) => x.ordem);
  const ps = ordem.map(id => e.paradas.find((p: any) => p.id === id));
  const seguinte = ps.slice(ordem.indexOf(ate.id) + 1).find((p: any) => !p.entregue && metros(p, ate) > 10);
  const nome = seguinte.stop ? `P${seguinte.stop}` : 'ADS';
  await expect(faixa(page).locator('[data-proximas]')).toHaveText(new RegExp(String.raw`^Depois: ${nome}( ×\d+)? · (P\d+|ADS)`));
});

test('longe da chegada, a faixa não mostra as paradas seguintes', async ({page, context}) => {
  await comAFaixa(page, context);
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Av. Principal');
  await expect(faixa(page).locator('[data-proximas]')).toHaveCount(0);
});

// Print de 01/12: "6,2 km, vire à direita" com a porta a 20 m. Com a tela apagada, o GPS não chegou perto
// da curva; ele chega na porta por outro lado e a faixa ficava presa nela.
test('chegou na porta sem o GPS ver a curva: a faixa diz que está chegando', async ({page, context}) => {
  const {de, ate, curva: c} = await comAFaixa(page, context);
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Av. Principal');
  // 40 m ao lado da porta, longe da linha e a mais de 60 m da curva
  const cos = Math.cos(ate.lat * Math.PI / 180), k = 40 / metros(de, ate);
  const ao = {latitude: ate.lat + (ate.lng - de.lng) * cos * k, longitude: ate.lng - (ate.lat - de.lat) / cos * k, accuracy: 8};
  expect(metros({lat: ao.latitude, lng: ao.longitude}, c()), 'a premissa: longe da curva').toBeGreaterThan(60);
  await context.setGeolocation(ao);
  await expect.poll(() => page.evaluate(() => (window as any).rotaTeste?.eu()?.lat)).toBeCloseTo(ao.latitude, 6);
  await expect(faixa(page).locator('[data-frase]')).toHaveText('Chegando');
});

// Pedro, pelo dono, 28/11: "gostaria que desse para ativar e desativar aquele guia por cima do mapa".
test('o guia das curvas esconde e volta pelo Mais, e a escolha fica no celular', async ({page, context}) => {
  await comAFaixa(page, context);
  await menu(page, 'Ajustes deste celular');
  await page.locator('[data-chave="guia"]').click();
  await expect(page.locator('[data-chave="guia"]')).toHaveAttribute('aria-checked', 'false');
  await paraABase(page);
  await expect(faixa(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('rota-entregas-guia-das-curvas'))).toBe('false');
  await menu(page, 'Ajustes deste celular');
  await page.locator('[data-chave="guia"]').click();
  await paraABase(page);
  await expect(faixa(page)).toBeVisible();
});
