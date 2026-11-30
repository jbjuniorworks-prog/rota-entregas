import type {Page} from '@playwright/test';
import {abrir, carregar, expect, garantirMapa, test, zoom, ROTA_A} from './apoio';

// Vídeo do Luan, 30/11: "o zoom para onde quer e fica dando umas travadas". O zoom só parava em número
// inteiro (a pinça que chegava no 16,3 voltava sozinha para o 16, e a pequena voltava para onde estava), e
// os pinos sumiam a cada animação de zoom. Com dedos de verdade, como no celular.
test.use({viewport: {width: 412, height: 915}, hasTouch: true, isMobile: true});

const zoomAgora = (page: Page) => page.evaluate(() => (window as any).rotaTeste.zoomAtual() as number);

async function pincar(page: Page, de: number, para: number) {
  const area = (await page.locator('.mapwrap').boundingBox())!;
  const cx = area.x + area.width / 2, cy = area.y + area.height * 0.4;
  const cdp = await page.context().newCDPSession(page);
  const dedos = (d: number) => [{x: cx - d / 2, y: cy, id: 0}, {x: cx + d / 2, y: cy, id: 1}];
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: dedos(de)});
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: dedos(de + (para - de) * i / 12)});
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await cdp.detach();
}

async function noMapa(page: Page) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await garantirMapa(page);
  await page.waitForTimeout(800);
  await zoom(page, 15);
  await expect.poll(() => zoomAgora(page)).toBe(15);
  await page.waitForTimeout(500);
}

test('a pinça fica onde os dedos soltaram, sem pular para o número inteiro', async ({page}) => {
  await noMapa(page);
  // os dedos se afastam 1,3 vez: o zoom sobe uns 0,38
  await pincar(page, 150, 195);
  await page.waitForTimeout(1200);
  const z = await zoomAgora(page);
  expect(z, 'não voltou para o 15').toBeGreaterThan(15.25);
  expect(z, 'nem pulou para o 16').toBeLessThan(15.6);
});

test('no + do mapa, os pinos continuam à vista durante a animação do zoom', async ({page}) => {
  await noMapa(page);
  // o que cada pino mostra enquanto o mapa anima o zoom
  await page.evaluate(() => {
    const w = window as any, mapa = document.querySelector('#map')!;
    w.__visto = [];
    new MutationObserver(() => {
      if (!mapa.querySelector('.leaflet-zoom-anim')) return;
      for (const el of document.querySelectorAll('.leaflet-marker-icon:has(.pino)')) w.__visto.push(getComputedStyle(el).visibility);
    }).observe(mapa, {attributes: true, attributeFilter: ['class'], subtree: true});
  });
  await page.locator('.leaflet-control-zoom-in').click();
  await expect.poll(() => zoomAgora(page)).toBe(16);
  const visto: string[] = await page.evaluate(() => (window as any).__visto);
  expect(visto.length, 'a animação aconteceu com pinos na tela').toBeGreaterThan(0);
  expect(visto.filter(v => v !== 'visible')).toEqual([]);
});
