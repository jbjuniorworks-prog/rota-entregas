import {abrir, carregar, expect, montar, test, verNoMapa, ROTA_A} from './apoio';

// Fotos do dono de 01/12 (o condomínio com sete entregas no mesmo ponto; "P15" em cima de "P15"): "o ideal é
// conseguir clicar em balões que estejam perto, de uma forma agradável". O balão era do Leaflet e não se
// tocava: o dedo nele caía no mapa ou no pino de baixo. Agora ele é parte do pino.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;

// Dono, 02/12, com a foto do condomínio em arco: "não queremos mais desse tipo; sempre que for aparecer assim,
// melhor a lista". As sete do condomínio são um pino só, com um balão, e o toque nele abre a lista com as sete.
test('no condomínio, um pino só com um balão, e o toque nele abre a lista com todas', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  // sete entregas a poucos metros uma da outra, como as do condomínio, todas da P1 da Shopee
  const ids: string[] = await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 7).forEach((p: any, k: number) => { p.lat = la + (k % 3) * 0.00001; p.lng = ln + k * 0.000012; p.stop = '1'; });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return s.paradas.slice(0, 7).map((p: any) => p.id);
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 19);
  const pino = page.locator('.pino' + ids.map(id => `[data-ids*="${id}"]`).join(''));
  await expect(pino).toHaveCount(1);
  // nenhum traço de leque
  await expect(page.locator('#map path.leaflet-interactive, #map .leaflet-overlay-pane path:not(.linha-da-rota)')).toHaveCount(0);
  const balao = page.locator('.leaflet-marker-icon', {has: pino}).locator('.balao');
  await expect(balao).toHaveText(/^P1/);
  await balao.click();
  await expect(page.locator('[data-folha="pino"]')).toContainText('Neste pino: 7 entregas');
  await expect(page.locator('[data-folha="pino"] [data-abas], [data-folha="pino"] .sub-entrega').first()).toBeVisible();
});

// A foto da Rua do Cemitério: pinos vizinhos na mesma rua, todos da P15, os balões um em cima do outro.
test('pinos vizinhos na rua: os balões não se cobrem, e o toque cai sempre no pino certo', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  // três casas a uns 45 px uma da outra no zoom 17 (53 m): pinos separados, balões largos ("P15 ×3")
  await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 3).forEach((p: any, k: number) => { p.lat = la; p.lng = ln + k * 0.000485; p.stop = '15'; p.unidades = 3; });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, AQUI[0], AQUI[1] + 0.000485, 17);
  const ids: string[] = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.slice(0, 3).map((p: any) => p.id));
  for (const id of ids) await expect(page.locator(`.pino[data-ids="${id}"]`), 'a premissa: três pinos separados').toBeVisible();
  const roubados = await page.evaluate(() => {
    const dono = (el: Element) => el.closest('.leaflet-marker-icon');
    const out: string[] = [];
    for (const b of [...document.querySelectorAll('.em-pe .balao')].filter(b => b.textContent!.startsWith('P15'))) {
      const r = b.getBoundingClientRect();
      for (const [x, y] of [[r.left + 3, r.top + r.height / 2], [r.left + r.width / 2, r.top + r.height / 2], [r.right - 3, r.top + r.height / 2]]) {
        const el = document.elementFromPoint(x, y);
        if (!el || dono(el) !== dono(b)) out.push(b.textContent!);
      }
    }
    return out;
  });
  expect(roubados).toEqual([]);
  // e o da próxima, ou o primeiro da rua, continua escrito
  await expect(page.locator('.em-pe .balao', {hasText: 'P15'}).first()).toBeVisible();
});

// Pedro, 02/12, em vídeo: o pino "8+1" (P3+29 ×9), a 37 px do pino da próxima, nunca mostrava o balão: em cima ele
// batia na próxima, e sumia com espaço vazio do outro lado. Agora vai para o lado livre, e o toque nele abre o pino.
test('o balão largo ao lado da próxima vai para o lado livre, e o toque nele abre o pino dele', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const [proxima, vizinha] = await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const [a, b] = s.rota.areas[0].ordem.map((id: string) => s.paradas.find((p: any) => p.id === id));
    Object.assign(a, {lat: la, lng: ln, stop: '3', unidades: 2});
    // 43 m a oeste: uns 37 px no zoom 17
    Object.assign(b, {lat: la, lng: ln - 0.000395, stop: '29', unidades: 9, adicional: true});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return [a.id, b.id];
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, AQUI[0], AQUI[1] - 0.0002, 17);
  const marcador = page.locator('.leaflet-marker-icon').filter({has: page.locator(`.pino[data-ids="${vizinha}"]`)});
  const balao = marcador.locator('.balao');
  await expect(balao).toBeVisible();
  // a caixa do pino (30 px; a gota girada passa um pouco dela)
  const [b, p] = [(await balao.boundingBox())!, (await marcador.boundingBox())!];
  expect(b.x + b.width, 'à esquerda do pino, longe da próxima').toBeLessThanOrEqual(p.x);
  await balao.click();
  await expect(page.locator('[data-folha="pino"]')).toContainText('P29');
  expect(proxima).not.toBe(vizinha);
});

// 02/12, em todas as planilhas: no zoom 17, 70 de 5.498 pinos ficavam sem balão em lugar cheio. Com em cima e os
// lados ocupados, o balão vai para a diagonal, com a setinha no pino.
test('em cima e dos lados ocupados, o balão vai para a diagonal livre, apontando para o pino', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  // no zoom 19, uns 0,29 m por pixel: a do meio e três vizinhas, em pixels (x para a direita, y para baixo)
  const px = 0.29 / 111320, cos = Math.cos(AQUI[0] * Math.PI / 180);
  const onde = (x: number, y: number) => ({lat: AQUI[0] - y * px, lng: AQUI[1] + x * px / cos});
  const ids: string[] = await page.evaluate(([pts]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const ordem: string[] = s.rota.areas.flatMap((a: any) => a.ordem);
    // a do meio primeiro na rota, para o balão dela ser posto antes
    ordem.slice(0, 4).forEach((id, k) => Object.assign(s.paradas.find((p: any) => p.id === id), pts[k], {stop: String(20 + k), unidades: 3}));
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return ordem.slice(0, 4);
  }, [[onde(0, 0), onde(-30, -45), onde(50, 0), onde(-50, 0)]] as const);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, AQUI[0], AQUI[1], 19);
  const marcador = page.locator('.leaflet-marker-icon', {has: page.locator(`.pino[data-ids="${ids[0]}"]`)});
  const balao = marcador.locator('.balao');
  await expect(balao).toHaveClass(/a-cima-direita/);
  // a setinha a uns 8 px à direita do meio do pino: o balão começa logo à esquerda do meio
  const [b, m] = [(await balao.boundingBox())!, (await marcador.boundingBox())!];
  expect(Math.abs(b.x - (m.x + m.width / 2 - 8))).toBeLessThan(3);
  expect(b.y + b.height).toBeLessThan(m.y);
});
