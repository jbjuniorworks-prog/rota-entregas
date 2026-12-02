import {abrir, carregar, expect, montar, test, verNoMapa, ROTA_A} from './apoio';

// Fotos do dono de 01/12 (o condomínio com sete entregas no mesmo ponto; "P15" em cima de "P15"): "o ideal é
// conseguir clicar em balões que estejam perto, de uma forma agradável". O balão era do Leaflet e não se
// tocava: o dedo nele caía no mapa ou no pino de baixo. Agora ele é parte do pino.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;

test('no leque do condomínio, nenhum balão toma o toque de outro pino, e o toque nele abre o pino dele', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  // sete entregas a poucos metros uma da outra, como as do condomínio, todas da P1 da Shopee
  await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 7).forEach((p: any, k: number) => { p.lat = la + (k % 3) * 0.00001; p.lng = ln + k * 0.000012; p.stop = '1'; });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 19);
  // os do condomínio: os outros pinos da rota ficam longe, fora da tela
  const baloes = page.locator('.em-pe .balao', {hasText: 'P1'});
  await expect.poll(() => baloes.count(), 'a premissa: o leque abriu com balões').toBeGreaterThanOrEqual(5);

  // nada toma o toque de ninguém: no balão (meio e pontas) e na cabeça de cada pino, o dedo cai no pino dono
  const roubados = await page.evaluate(() => {
    const dono = (el: Element) => el.closest('.leaflet-marker-icon');
    const cai = (x: number, y: number) => { const el = document.elementFromPoint(x, y); return el ? dono(el) : null; };
    // só o que está à vista: entre o topo do mapa e o cartão de baixo
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cartao = document.querySelector('[data-folha]')!.getBoundingClientRect();
    const aVista = (r: DOMRect) => r.top > mapa.top && r.bottom < cartao.top && r.left > 0 && r.right < innerWidth;
    const out: string[] = [];
    for (const b of document.querySelectorAll('.em-pe .balao')) {
      const r = b.getBoundingClientRect(), m = dono(b);
      if (!aVista(r)) continue;
      for (const [x, y] of [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3]])
        if (cai(x, y) !== m) out.push('balão ' + b.textContent);
    }
    for (const p of document.querySelectorAll('.leaflet-marker-icon .pino')) {
      const r = p.getBoundingClientRect();
      if (aVista(r) && cai(r.left + r.width / 2, r.top + r.height / 2) !== dono(p)) out.push('pino ' + p.textContent);
    }
    return out;
  });
  expect(roubados).toEqual([]);

  // o toque em cada balão abre o cartão das entregas do pino dele
  const n = await baloes.count();
  for (let k = 0; k < n; k++) {
    const b = baloes.nth(k);
    const ids = (await b.locator('xpath=ancestor::*[contains(@class,"leaflet-marker-icon")]//*[contains(@class,"pino")]').getAttribute('data-ids'))!;
    const textos: string[] = await page.evaluate(i => {
      const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
      return i.split('+').map((id: string) => s.paradas.find((p: any) => p.id === id).texto.split(',')[0]);
    }, ids);
    await b.click();
    for (const t of textos) await expect(page.locator('[data-folha="pino"]')).toContainText(t);
    await page.locator('[data-folha="pino"]').getByRole('button', {name: 'Fechar'}).click();
    await expect(page.locator('[data-folha="pino"]')).toBeHidden();
  }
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
