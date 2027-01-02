import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// #192 (25/12): o Sair desmonta o mapa. No meio de uma animação de zoom, o Leaflet 1.9.4 encerra a animação por um
// timer de 250 ms que o remove() não cancela, e o timer lia o painel já apagado: "_leaflet_pos" no console e no
// registro de erros do celular. Quem cobra o erro é a fixture, que não aceita nenhum erro de página.
test.use({viewport: {width: 412, height: 915}});

test('sair no meio de uma animação de zoom não deixa erro de página', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.waitForFunction(() => !!(window as any).rotaTeste && !document.querySelector('.leaflet-zoom-anim'));
  await page.getByRole('button', {name: 'Mais', exact: true}).click();
  // o zoom animado começa no quadro seguinte; o Sair vem antes de ele acabar
  await page.evaluate(() => { const r = (window as any).rotaTeste; r.zoom(r.zoomAtual() - 1); });
  await page.waitForFunction(() => !!document.querySelector('.leaflet-zoom-anim'));
  await page.locator('.menu').getByRole('button', {name: 'Sair'}).click();
  await expect(page.getByText('Entre com a conta que o responsável criou para você.')).toBeVisible();
  // o timer do Leaflet roda 250 ms depois do começo do zoom
  await page.waitForTimeout(600);
});
