import type {Page} from '@playwright/test';
import {aba, abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// A varredura de 30/11 (pedido do dono: "o mapa está responsivo a todas as situações?"): a faixa da curva em
// telas menores e com o celular deitado. Achou três defeitos; cada um ficou com o seu teste.
const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));

async function gpsFalso(context: any) {
  await context.addInitScript(() => {
    const vigias = new Map<number, (p: any) => void>(); let ultima: any = null, n = 0;
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition(cb: (p: any) => void) { const id = ++n; vigias.set(id, cb); if (ultima) setTimeout(() => cb(ultima)); return id; },
      clearWatch(id: number) { vigias.delete(id); }, getCurrentPosition(cb: (p: any) => void) { if (ultima) setTimeout(() => cb(ultima)); },
    }});
    (window as any).__gps = (lat: number, lng: number, heading: number | null, speed: number | null, acc = 8) => {
      ultima = {coords: {latitude: lat, longitude: lng, accuracy: acc, heading, speed, altitude: null, altitudeAccuracy: null}, timestamp: Date.now()};
      vigias.forEach(cb => cb(ultima));
    };
  });
  await context.route('**://router.project-osrm.org/**', (r: any) => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map((s: string) => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map((a: any) => pts.map((b: any) => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map((l: number[]) => l.map(m => m / 10))}});
    }
    const [a, b] = pts, curva = {lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2};
    const passo = (p: any, type: string, modifier?: string, name = '') => ({maneuver: {location: [p.lng, p.lat], type, modifier}, name});
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: [a, curva, ...pts.slice(1)].map((p: any) => [p.lng, p.lat])},
      legs: [{steps: [passo(a, 'depart'), passo(curva, 'turn', 'left', 'Rua Professor Carlos Augusto dos Santos'), passo(b, 'arrive')]}]}]}});
  });
}
const gps = (page: Page, lat: number, lng: number, h: number | null, s: number | null, acc = 8) =>
  page.evaluate(([a, b, c, d, e]) => (window as any).__gps(a, b, c, d, e), [lat, lng, h, s, acc] as const);


async function andando(page: Page, context: any) {
  await gpsFalso(context);
  await abrir(page);
  await carregar(page, ROTA_A);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const p0 = e.paradas[0];
  await gps(page, p0.lat - 0.0004, p0.lng, null, null);
  await montar(page);
  await page.waitForTimeout(3500);
  await gps(page, p0.lat - 0.0001, p0.lng + 0.0003, 70, 9);
  await expect(page.locator('[data-faixa]')).toBeVisible();
}
// o elemento está à vista, por cima do que houver no lugar dele
const aVista = (page: Page, sel: string) => page.locator(sel).first().evaluate(el => {
  const r = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});

test.describe('em tela pequena', () => {
  test.use({viewport: {width: 360, height: 640}, permissions: ['geolocation']});

  test('com o nome da rua em duas linhas, o + do mapa fica abaixo da faixa, à vista', async ({page, context}) => {
    await andando(page, context);
    await expect(page.locator('[data-faixa] [data-frase]')).toHaveText('Rua Professor Carlos Augusto dos Santos');
    // sem a mensagem do topo aberta: com ela, a faixa desce junto e o + também
    if (await page.locator('[data-fechar-aviso]').isVisible()) await page.locator('[data-fechar-aviso]').click();
    await expect(page.locator('#status')).not.toHaveClass(/on/);
    // pela posição: a faixa não recebe toque, e o elementFromPoint passa por ela como se não estivesse lá
    const fimDaFaixa = async () => (await page.locator('[data-faixa]').boundingBox())!.y + (await page.locator('[data-faixa]').boundingBox())!.height;
    await expect.poll(async () => (await page.locator('.leaflet-control-zoom-in').boundingBox())!.y - await fimDaFaixa(), 'o + começa abaixo da faixa').toBeGreaterThanOrEqual(0);
  });

  test('a manobra seguinte sendo a chegada, diz "Depois, chegada", não um ponto', async ({page, context}) => {
    await andando(page, context);
    await expect(page.locator('[data-faixa] [data-depois]')).toHaveText('Depois, chegada');
  });
});

test.describe('com o celular deitado', () => {
  test.use({viewport: {width: 915, height: 412}, permissions: ['geolocation']});

  test('a faixa fica em cima do mapa, e não cobre o Entreguei do cartão', async ({page, context}) => {
    await andando(page, context);
    const f = (await page.locator('[data-faixa]').boundingBox())!, mapa = (await page.locator('.mapwrap').boundingBox())!;
    expect(f.x, 'a faixa começa no mapa').toBeGreaterThanOrEqual(mapa.x);
    expect(await aVista(page, '[data-folha="proxima"] .grande-btn')).toBe(true);
  });
});

// Celular de teste, 21/12: com a lista aberta o mapa fica com 14% da tela, e a faixa, que fica por cima de tudo, descia
// sobre o começo da lista: cobria o aviso amarelo do "Refazer a rota". Abrir o mapa até o fim da faixa faria a lista
// pular a cada mensagem e a cada faixa que aparece ou some, bem na hora do toque no check.
test.describe('com a lista aberta', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});

  test('a faixa não fica por cima da lista', async ({page, context}) => {
    await andando(page, context);
    await page.locator('[data-lista]').click();
    await expect(page.locator('[data-folha="lista"]')).toBeVisible();
    await expect(page.locator('[data-faixa]')).toHaveCount(0);
  });

  test('de volta ao mapa, a faixa volta', async ({page, context}) => {
    await andando(page, context);
    await page.locator('[data-lista]').click();
    await expect(page.locator('[data-folha="lista"]')).toBeVisible();
    await page.getByRole('button', {name: 'Voltar ao mapa'}).click();
    await expect(page.locator('[data-faixa]')).toBeVisible();
  });
});

// Marcando o lugar de uma entrega no mapa ("Arrumar o pino", "Marcar no mapa"), o aviso de "toque no mapa" já ocupa o
// alto da tela, e a faixa vinha logo abaixo: no celular de teste, com o cartão do pino aberto, sobrava do mapa uma tira
// de uns 80 px para o toque (22/12). Parado, marcando um ponto, a curva da vez não serve.
test.describe('marcando um lugar no mapa', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});

  test('a faixa sai de cima do mapa', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await expect(page.locator('[data-faixa]')).toHaveCount(0);
  });

  // Sem a faixa, o + e o − voltavam para o alto do mapa, atrás do aviso de "toque no mapa" (celular de teste, 22/12, depois
  // do #160): aproximar para marcar a casa certa ficava só no pinçar.
  test('o + e o − do mapa ficam à vista, abaixo do aviso', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await expect.poll(() => aVista(page, '.leaflet-control-zoom')).toBe(true);
  });

  test('cancelada a marcação, a faixa volta no mapa', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await page.locator('#status').getByRole('button', {name: 'Cancelar'}).click();
    await aba(page, '3. Rota');
    await expect(page.locator('[data-faixa]')).toBeVisible();
  });
});
