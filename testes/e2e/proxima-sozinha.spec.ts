import {abrir, carregar, expect, paraABase, test, zoom} from './apoio';

// Dono, 30/11, com a foto do "P8+13 ×2" chegando na P8 (a P13 é outra casa, a 16 m): "tem que dividir
// logo os pinos, atrapalha, pensamos que é o mesmo lugar". A próxima parada tem sempre o pino dela.
// Na rota-g, a P7 fica a uns 900 m da P6 (que é a P6 e a P40, a mesma porta): no zoom 12, o desenho
// juntava as três num pino.
test.use({viewport: {width: 412, height: 915}});

const baloes = (page: any) => page.locator('.balao').allInnerTexts().then((t: string[]) => [...new Set(t)].sort());

test('longe do zoom, a próxima não entra no pino de outro endereço; a mesma porta continua junta', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-g.xlsx');
  await paraABase(page);
  await page.locator('[data-montar="sequencia"]').click();
  await expect(page.locator('[data-folha="proxima"]')).toBeVisible({timeout: 20_000});
  // o enquadramento da rota montada termina antes: senão ele desfaz o zoom pedido
  await page.waitForTimeout(800);
  await zoom(page, 12);
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(12);
  await expect.poll(() => baloes(page)).toEqual(['P6+40 ×2', 'P7']);
  await expect(page.locator('#map .pino.alvo')).toHaveCount(1);
});
