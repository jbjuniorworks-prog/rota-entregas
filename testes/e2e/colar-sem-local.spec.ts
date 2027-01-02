import {test, expect, abrir, aviso, carregar, clicarMapa, colar, montar, ROTA_A} from './apoio';

// Celular de teste, 22/12: o endereço colado que a busca não achou ficava só no "1" vermelho do Mais. O aviso do fim da
// busca dizia "Pronto! Confira os laranja e os vermelhos", e o topo contava a entrega a mais sem dizer onde ela estava.
test.use({viewport: {width: 412, height: 915}});

// a busca responde, só que sem nada: o caso da rua, não o de sem rede
async function colarUmQueNaoExiste(page: import('@playwright/test').Page) {
  await page.context().route('**://nominatim.openstreetmap.org/**', r => r.fulfill({json: []}));
  await page.context().route('**://viacep.com.br/**', r => r.fulfill({json: {erro: true}}));
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await colar(page);
  await page.getByLabel(/Endereços da área/).fill('Rua Teste Que Nao Existe 7, CEP 49000-999');
  await page.getByRole('button', {name: /^Adicionar em/}).click();
}

test('o aviso do fim da busca diz que uma ficou sem local', async ({page}) => {
  await colarUmQueNaoExiste(page);
  await expect(aviso(page)).toContainText('1 sem local', {timeout: 40_000});
  await expect(aviso(page)).not.toContainText('falharam');
});

test('o Marcar no mapa do aviso arma o pino da que ficou sem local', async ({page}) => {
  await colarUmQueNaoExiste(page);
  await aviso(page).getByRole('button', {name: 'Marcar no mapa'}).click({timeout: 40_000});
  // é o pino dela que fica armado: o aviso diz o endereço
  await expect(page.locator('[data-armado]')).toContainText('Rua Teste Que Nao Existe 7');
});

// Marcada, ela continua fora da ordem até a rota ser refeita (a rota refeita sozinha só olha os pinos que já estão nela,
// logica/reorganizar.ts). O aviso dizia "A sequência continua de pé" (revisão de 22/12).
test('marcada a que ficou sem local, o aviso diz que ela ainda está fora da rota', async ({page}) => {
  await colarUmQueNaoExiste(page);
  await aviso(page).getByRole('button', {name: 'Marcar no mapa'}).click({timeout: 40_000});
  const p0 = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas[0]);
  await clicarMapa(page, p0.lat + 0.003, p0.lng + 0.003);
  await expect(aviso(page)).toContainText('Ela ainda está fora da rota');
});
