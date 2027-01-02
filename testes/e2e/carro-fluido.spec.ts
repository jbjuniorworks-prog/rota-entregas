import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// Dono, 30/11: "tudo fluido, reagindo bem à nossa movimentação, as do carro na rua". Seguindo e andando,
// cada leitura do GPS que chegava antes de o deslize anterior acabar fazia o mapa saltar uns 10 px num
// quadro: o Leaflet encerrava o deslize de antes e o "voltar para ele" recentrava sem animação.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});
test.beforeEach(async ({context}) => {
  await context.addInitScript(() => {
    const vigias = new Map<number, (p: any) => void>();
    let ultima: any = null, n = 0;
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition(cb: (p: any) => void) { const id = ++n; vigias.set(id, cb); if (ultima) setTimeout(() => cb(ultima)); return id; },
      clearWatch(id: number) { vigias.delete(id); },
      getCurrentPosition(cb: (p: any) => void) { if (ultima) setTimeout(() => cb(ultima)); },
    }});
    (window as any).__gps = (lat: number, lng: number, heading: number | null, speed: number | null) => {
      ultima = {coords: {latitude: lat, longitude: lng, accuracy: 8, heading, speed, altitude: null, altitudeAccuracy: null}, timestamp: Date.now()};
      vigias.forEach(cb => cb(ultima));
    };
  });
});
const P = {lat: -10.9605, lng: -37.0455};
const gps = (page: Page, lat: number, lng: number, h: number | null, s: number | null) =>
  page.evaluate(([a, b, c, d]) => (window as any).__gps(a, b, c, d), [lat, lng, h, s] as const);

test('andando, o mapa desliza sem saltar quando a leitura nova chega no meio do deslize', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await gps(page, P.lat, P.lng, null, null);
  await montar(page);
  await expect(page.locator('#btnEu')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  let lng = P.lng;
  const andar = async (ms: number) => { lng += 10 * ms / 1000 / 109300; await gps(page, P.lat, lng, 90, 10); };
  // o ritmo se acerta em leituras de 1 s; depois, umas chegam antes da hora, no meio do deslize
  for (let i = 0; i < 4; i++) { await andar(1000); await page.waitForTimeout(1000); }
  // onde um pino está na tela, quadro a quadro: o mapa andando, ele anda junto, sem pulo
  await page.evaluate(() => {
    const w = window as any; w.__passos = []; w.__gravando = true; let antes: DOMRect | null = null;
    const quadro = () => {
      const r = document.querySelector('.leaflet-marker-icon:has(.pino)')?.getBoundingClientRect() || null;
      if (r && antes) w.__passos.push(Math.hypot(r.left - antes.left, r.top - antes.top));
      antes = r;
      if (w.__gravando) requestAnimationFrame(quadro);
    };
    requestAnimationFrame(quadro);
  });
  for (const ms of [600, 700, 600, 1000, 600, 700]) { await page.waitForTimeout(ms); await andar(ms); }
  await page.waitForTimeout(800);
  const passos: number[] = await page.evaluate(() => { (window as any).__gravando = false; return (window as any).__passos; });
  expect(passos.length, 'gravou quadros').toBeGreaterThan(100);
  expect(passos.reduce((s, d) => s + d, 0), 'o mapa andou').toBeGreaterThan(20);
  // a 10 m/s, no zoom 17, o mapa anda menos de 1 px por quadro: 5 px num quadro é salto
  expect(Math.max(...passos), 'nenhum salto num quadro').toBeLessThan(5);
});

// 31/12, rota de 80 pinos dirigida com GPS falso: 12 quadros por segundo no celular de teste, 55 com a camada dos
// pinos avisada de que se move (estilo.css). O computador do teste não trava, então aqui fica a garantia de que o
// aviso continua lá; o número só se mede no celular.
test('a camada dos pinos sai avisada de que se move, para o mapa andar liso com a rota cheia', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await gps(page, P.lat, P.lng, null, null);
  await montar(page);
  await expect(page.locator('.leaflet-marker-pane .pino').first()).toBeVisible();
  expect(await page.locator('.leaflet-marker-pane').evaluate(el => getComputedStyle(el).willChange)).toBe('transform');
});
