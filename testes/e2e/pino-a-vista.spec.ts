import type {Page} from '@playwright/test';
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
// faixa da curva). Ele desce até o pino e o balão caberem. Com várias paradas no pino o cartão é a lista, que
// ocupa até 80% da tela e deixa um mapa de 130 px; com um aviso na faixa de cima, o pino ia para 111 px acima da
// tela (CI de 06/12).
async function tocarColadoNoAlto(page: Page, varias: boolean, comFaixa = false) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await garantirMapa(page);
  // várias paradas num pino só aparecem de longe: no 17, nesta rota, nenhum pino junta duas; no 14, cinco ou mais,
  // que dão a lista mais alta que metade da tela
  const z = varias ? 14 : 17;
  const ps: {id: string; lat: number; lng: number}[] = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.lat != null));
  // um pino do tipo pedido, achado em volta de algumas paradas
  let id: string | undefined;
  for (const q of ps.slice(0, 40)) {
    await verNoMapa(page, q.lat, q.lng, z);
    id = await page.evaluate(varias => {
      const el = [...document.querySelectorAll('#map .leaflet-marker-icon .pino')].find(p => (p as HTMLElement).dataset.ids!.split('+').length >= 5 === varias && (varias || !(p as HTMLElement).dataset.ids!.includes('+')));
      return (el as HTMLElement | undefined)?.dataset.ids!.split('+')[0];
    }, varias);
    if (id) break;
  }
  expect(id, `a premissa: um pino com ${varias ? 'várias paradas' : 'uma parada'}`).toBeTruthy();
  const q = ps.find(p => p.id === id)!;
  // a parada a 55 px do alto do mapa: o meio do mapa vai para o sul o que falta
  const altura = await page.evaluate(() => document.querySelector('#map')!.getBoundingClientRect().height);
  const grausPorPixel = 360 / (256 * 2 ** z) * Math.cos(q.lat * Math.PI / 180);
  await verNoMapa(page, q.lat - (altura / 2 - 55) * grausPorPixel, q.lng, z);
  const ids = await page.evaluate(id => {
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect();
    const el = [...document.querySelectorAll('#map .leaflet-marker-icon .pino')].find(p => (p as HTMLElement).dataset.ids!.split('+').includes(id));
    const r = el?.getBoundingClientRect();
    return r && r.top > mapa.top - 10 && r.top < mapa.top + 60 ? (el as HTMLElement).dataset.ids! : undefined;
  }, id!);
  expect(ids, 'a premissa: o pino colado no alto do mapa').toBeTruthy();
  expect(ids!.split('+').length >= 5, 'a premissa: o tipo de pino continua o mesmo').toBe(varias);
  // um aviso que fica na faixa de cima depois do toque (como o de sem sinal): com a lista alta, entre ele e o cartão
  // não cabe o pino com o balão, e o pino ficava onde o mapa encolhido o deixou, acima da tela
  if (comFaixa) await page.evaluate(() => {
    const aviso = document.createElement('div');
    aviso.style.height = '59px';
    document.querySelector('.sob-o-topo')!.prepend(aviso);
  });
  await page.locator(`#map .pino[data-ids="${ids}"]`).click({timeout: 5000});
  await expect(page.locator('[data-folha="pino"]')).toBeVisible();
  await expect(page.locator('[data-lista-do-pino]')).toHaveCount(varias ? 1 : 0);
  await page.waitForTimeout(800);
  const onde = await page.evaluate(ids => {
    const p = document.querySelector(`#map .pino[data-ids="${ids}"]`)!.getBoundingClientRect();
    const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha="pino"]')!.getBoundingClientRect();
    return {topo: Math.round(p.top), base: Math.round(p.bottom), mapaTopo: Math.round(mapa.top), cartaoTopo: Math.round(cart.top)};
  }, ids!);
  return onde;
}

test('o pino tocado colado no alto do mapa desce até o balão caber', async ({page}) => {
  const onde = await tocarColadoNoAlto(page, false);
  // o balão fica uns 36 px acima do topo do pino
  expect(onde.topo - 36, `o balão dentro do mapa: ${JSON.stringify(onde)}`).toBeGreaterThanOrEqual(onde.mapaTopo);
});

test('o pino de várias paradas colado no alto continua à vista acima da lista que ele abre', async ({page}) => {
  const onde = await tocarColadoNoAlto(page, true, true);
  // a lista deixa pouco mapa: o pino inteiro à vista, mesmo que o balão não caiba
  expect(onde.topo, `o pino abaixo do alto do mapa: ${JSON.stringify(onde)}`).toBeGreaterThanOrEqual(onde.mapaTopo);
  expect(onde.base, `o pino acima da lista: ${JSON.stringify(onde)}`).toBeLessThanOrEqual(onde.cartaoTopo);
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
