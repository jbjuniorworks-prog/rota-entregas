import {abrir, carregar, expect, garantirMapa, montar, test, verNoMapa} from './apoio';

// Visto no celular de teste, 05/12: tocando num pino perto do pé do mapa, o cartão do pino sobe, o mapa encolhe
// mantendo o meio, e o pino tocado fica atrás do cartão. Dados de teste do repositório.
test.use({viewport: {width: 412, height: 915}});

test('o pino tocado perto do pé do mapa continua à vista acima do cartão', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await garantirMapa(page);
  const ps = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.lat != null));
  await verNoMapa(page, ps[10].lat, ps[10].lng, 17);
  await page.waitForTimeout(800);
  // um pino no quarto de baixo da parte do mapa que o cartão da próxima deixa à vista
  const alvo = await page.evaluate(() => {
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha]')!.getBoundingClientRect();
    const baixo = Math.min(cart.top, mapa.bottom), alto = mapa.top + (baixo - mapa.top) * 0.75;
    const pinos = [...document.querySelectorAll('#map .leaflet-marker-icon .pino')].map(p => {
      const r = p.getBoundingClientRect();
      return {ids: (p as HTMLElement).dataset.ids!, x: r.left + r.width / 2, y: r.top + r.height / 2, base: r.bottom};
    }).filter(p => p.x > 40 && p.x < innerWidth - 40 && p.y > alto && p.base < baixo - 4);
    return pinos[0];
  });
  expect(alvo, 'a premissa: um pino no pé do mapa').toBeTruthy();
  await page.mouse.click(alvo.x, alvo.y);
  await expect(page.locator('[data-folha="pino"]')).toBeVisible();
  await page.waitForTimeout(800);
  const onde = await page.evaluate(ids => {
    const p = document.querySelector(`#map .pino[data-ids="${ids}"]`)!.getBoundingClientRect();
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha="pino"]')!.getBoundingClientRect();
    return {topo: Math.round(p.top), base: Math.round(p.bottom), mapaTopo: Math.round(mapa.top), cartaoTopo: Math.round(cart.top)};
  }, alvo.ids);
  expect(onde.base, `o pino acima do cartão: ${JSON.stringify(onde)}`).toBeLessThanOrEqual(onde.cartaoTopo);
  expect(onde.topo, `o pino abaixo do alto do mapa: ${JSON.stringify(onde)}`).toBeGreaterThanOrEqual(onde.mapaTopo);
});

// O outro lado: tocado colado no alto do mapa, o balão da parada ficava cortado em cima (ou, navegando, atrás da
// faixa da curva). Ele desce até o pino e o balão caberem.
test('o pino tocado colado no alto do mapa desce até o balão caber', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await garantirMapa(page);
  const ps = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.lat != null));
  let alvo: {ids: string} | undefined;
  for (const q of ps.slice(0, 30)) {
    // põe esta parada a 55 px do alto do mapa (o pino logo abaixo do alto, o balão cortado): o meio do mapa vai
    // para o sul o que falta, no zoom 17
    const altura = await page.evaluate(() => document.querySelector('#map')!.getBoundingClientRect().height);
    const grausPorPixel = 360 / (256 * 2 ** 17) * Math.cos(q.lat * Math.PI / 180);
    await page.evaluate(({lat, lng}) => (window as any).rotaTeste.irPara(lat, lng, 17), {lat: q.lat - (altura / 2 - 55) * grausPorPixel, lng: q.lng});
    await page.waitForTimeout(500);
    alvo = await page.evaluate(id => {
      const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect();
      const el = [...document.querySelectorAll('#map .leaflet-marker-icon .pino')].find(p => (p as HTMLElement).dataset.ids!.split('+').includes(id));
      if (!el) return undefined;
      const r = el.getBoundingClientRect();
      const ok = r.top > mapa.top && r.top < mapa.top + 50 && r.left > 100 && r.right < innerWidth - 100;
      return ok ? {ids: (el as HTMLElement).dataset.ids!} : undefined;
    }, q.id);
    if (alvo) break;
  }
  expect(alvo, 'a premissa: um pino colado no alto do mapa').toBeTruthy();
  // o caminho do pino quadro a quadro, para a mensagem de erro dizer quando ele saiu (só falhava no CI)
  await page.evaluate(ids => {
    const w = window as any, t00 = performance.now();
    let t0 = Infinity;
    w.__trilha = [];
    addEventListener('pointerdown', () => { t0 = performance.now(); w.__trilha.push(['toque', Math.round(t0 - t00)]); }, {capture: true, once: true});
    const passo = () => {
      const p = document.querySelector(`#map .pino[data-ids="${ids}"]`)?.getBoundingClientRect();
      const m = document.querySelector('.mapwrap')!.getBoundingClientRect(), pn = document.getElementById('painel')!;
      w.__trilha.push([Math.round(performance.now() - (t0 === Infinity ? t00 : t0)), p ? Math.round(p.top) : null, Math.round(m.bottom), pn.className + '|' + document.getElementById('app')!.className]);
      if (performance.now() - t0 < 1500) requestAnimationFrame(passo);
      else w.__trilha.push(['fim']);
    };
    passo();
  }, alvo!.ids);
  await page.locator(`#map .pino[data-ids="${alvo!.ids}"]`).click({timeout: 5000});
  await expect(page.locator('[data-folha="pino"]')).toBeVisible();
  await page.waitForTimeout(1600);
  const onde = await page.evaluate(ids => {
    const p = document.querySelector(`#map .pino[data-ids="${ids}"]`)!.getBoundingClientRect();
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect();
    return {topo: Math.round(p.top), mapaTopo: Math.round(mapa.top), lista: !!document.querySelector('[data-lista-do-pino]')};
  }, alvo!.ids);
  // [ms, topo do pino, pé do mapa, classes], só os quadros em que algo mudou
  const trilha = await page.evaluate(() => (window as any).__trilha.filter((q: any[], i: number, a: any[][]) => !i || q[1] !== a[i - 1][1] || q[2] !== a[i - 1][2] || q[3] !== a[i - 1][3]));
  // o balão fica uns 36 px acima do topo do pino
  expect(onde.topo - 36, `o balão dentro do mapa: ${JSON.stringify({...onde, ids: alvo!.ids, trilha})}`).toBeGreaterThanOrEqual(onde.mapaTopo);
});

// No CI de 06/12 o cartão terminou de crescer depois de o pino já estar à vista, e o ajuste ao tamanho novo (que
// mantém o meio) levou o pino para fora. Aqui o cartão cresce de propósito logo depois de abrir.
test('o cartão que cresce depois de abrir não leva o pino tocado para trás dele', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await garantirMapa(page);
  const ps = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.lat != null));
  await verNoMapa(page, ps[10].lat, ps[10].lng, 17);
  await page.waitForTimeout(800);
  const alvo = await page.evaluate(() => {
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha]')!.getBoundingClientRect();
    const baixo = Math.min(cart.top, mapa.bottom), meio = mapa.top + (baixo - mapa.top) * 0.55;
    const pinos = [...document.querySelectorAll('#map .leaflet-marker-icon .pino')].map(p => {
      const r = p.getBoundingClientRect();
      return {ids: (p as HTMLElement).dataset.ids!, y: r.top + r.height / 2, x: r.left + r.width / 2};
    }).filter(p => p.x > 40 && p.x < innerWidth - 40 && p.y > meio && p.y < baixo - 30);
    // o mais baixo: é o que o cartão crescendo alcança
    return pinos.sort((a, b) => b.y - a.y)[0];
  });
  expect(alvo, 'a premissa: um pino abaixo do meio do mapa').toBeTruthy();
  await page.locator(`#map .pino[data-ids="${alvo.ids}"]`).click();
  await expect(page.locator('[data-folha="pino"]')).toBeVisible();
  // o painel do cartão cresce 120 px logo depois de abrir, como o conteúdo chegando numa máquina lenta: o mapa
  // encolhe por baixo e o ajuste ao tamanho novo leva o meio (e o pino) para cima e para baixo
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const painel = document.getElementById('painel')!;
    const h = painel.getBoundingClientRect().height;
    painel.style.maxHeight = 'none';
    painel.style.height = `${h + 120}px`;
  });
  await page.waitForTimeout(1000);
  const onde = await page.evaluate(ids => {
    const p = document.querySelector(`#map .pino[data-ids="${ids}"]`)!.getBoundingClientRect();
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha="pino"]')!.getBoundingClientRect();
    return {topo: Math.round(p.top), base: Math.round(p.bottom), mapaTopo: Math.round(mapa.top), cartaoTopo: Math.round(cart.top)};
  }, alvo.ids);
  expect(onde.base, `o pino acima do cartão: ${JSON.stringify(onde)}`).toBeLessThanOrEqual(onde.cartaoTopo);
  expect(onde.topo - 36, `o balão dentro do mapa: ${JSON.stringify(onde)}`).toBeGreaterThanOrEqual(onde.mapaTopo);
});
