import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// Dono, 30/11: "temos que ensinar com o que estamos rodando" ("obras nas ruas, ficam inacessíveis, temos
// que pegar caminhos absurdos"). Ele larga a linha do app, o caminho é refeito, e o celular manda o trecho
// evitado e o caminho que ele fez no lugar (036). Nada da entrega vai junto.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});

const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));
const tracos = (page: Page): Promise<[number, number][][]> => page.evaluate(() => (window as any).rotaTeste.linhaDaRota());

test('largou a linha: o trecho evitado e o caminho feito vão para a nuvem, sem a entrega', async ({page, context, nuvem}) => {
  await context.route('**://router.project-osrm.org/**', r => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: pts.map(p => [p.lng, p.lat])}}]}});
  });
  await page.clock.install();
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.waitForFunction(() => !!(window as any).rotaTeste);
  // ele está na porta da primeira: o caminho até a segunda sai dali
  const antes = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const primeira = antes.paradas.find((p: any) => p.id === antes.rota.areas[0].ordem[0]);
  await context.setGeolocation({latitude: primeira.lat, longitude: primeira.lng, accuracy: 8});
  await page.clock.fastForward(1000);
  const resumo = await page.locator('.resumo').innerText();
  await page.locator('[data-folha="proxima"] [data-acao="entregue"]').first().click();
  await expect(page.locator('.resumo')).not.toHaveText(resumo);
  await expect.poll(async () => (await tracos(page)).length, 'a premissa: há linha até a próxima').toBe(1);

  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((a: any) => a.ordem);
  const parada = (id: string) => e.paradas.find((p: any) => p.id === id);
  const de = parada(ordem.find(id => parada(id).entregue)!), ate = parada(ordem.find(id => !parada(id).entregue)!);
  const naLinha = (f: number) => ({latitude: de.lat + (ate.lat - de.lat) * f, longitude: de.lng + (ate.lng - de.lng) * f, accuracy: 8});
  // anda na linha uns segundos
  for (const f of [0.1, 0.15, 0.2, 0.25]) { await context.setGeolocation(naLinha(f)); await page.clock.fastForward(1000); }
  // e vira: 300 m para o lado, andando
  const k = 300 / metros(de, ate), cos = Math.cos(de.lat * Math.PI / 180);
  const meio = naLinha(0.25);
  const fora = {lat: meio.latitude + (ate.lng - de.lng) * cos * k, lng: meio.longitude - (ate.lat - de.lat) / cos * k};
  for (let i = 0; i <= 12; i++) { await context.setGeolocation({latitude: fora.lat + i * 1e-5, longitude: fora.lng, accuracy: 8}); await page.clock.fastForward(1000); }
  const desvios = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/registrar_desvio').map(p => p.corpo as any);
  expect(desvios(), 'nada antes do caminho feito').toEqual([]);
  // segue no caminho dele por mais 45 s
  for (let i = 13; i <= 60; i++) { await context.setGeolocation({latitude: fora.lat + i * 1e-5, longitude: fora.lng, accuracy: 8}); await page.clock.fastForward(1000); }
  await expect.poll(() => desvios().length, {timeout: 15_000}).toBe(1);
  const d = desvios()[0];
  expect(Object.keys(d).sort()).toEqual(['evitado_', 'feito_', 'id_cliente_', 'quando_']);
  // o trecho evitado começa na linha, perto de onde ele saiu
  expect(metros({lat: d.evitado_[0][0], lng: d.evitado_[0][1]}, {lat: meio.latitude, lng: meio.longitude})).toBeLessThan(60);
  expect(d.evitado_.length).toBeGreaterThanOrEqual(2);
  // o caminho feito passa por onde ele foi
  expect(d.feito_.some(([la, ln]: [number, number]) => metros({lat: la, lng: ln}, fora) < 30)).toBe(true);
  expect(d.feito_.length).toBeLessThanOrEqual(60);
});
