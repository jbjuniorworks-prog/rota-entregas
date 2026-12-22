import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test} from './apoio';

// Celular de teste, 21/12: o cartão da próxima e as outras telas rolam no mesmo #painel. Rolado o cartão até os links
// de baixo, a próxima parada abria rolada (o endereço e o Entreguei fora da tela), e o Conferir abria com a busca
// escondida em cima, o primeiro passo de quem procura a entrega fora de ordem.
test.use({viewport: {width: 412, height: 915}});
const ROTA_D = 'testes/planilhas/rota-d.xlsx';

async function cartaoRoladoAteOFim(page: Page) {
  await abrir(page);
  await carregar(page, ROTA_D);
  await montar(page);
  await page.evaluate(() => { const p = document.getElementById('painel')!; p.scrollTop = p.scrollHeight; });
  expect(await page.evaluate(() => document.getElementById('painel')!.scrollTop)).toBeGreaterThan(0);
}

test('depois do Depois, a próxima parada abre com o endereço à vista', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_D);
  await montar(page);
  // rolado só até o endereço sair de cima, com o Depois ainda à vista: é o que o dedo faz para ver os botões
  await page.evaluate(() => {
    const p = document.getElementById('painel')!, e = document.querySelector('[data-folha="proxima"] .endereco')!;
    p.scrollTop += e.getBoundingClientRect().bottom - p.getBoundingClientRect().top + 4;
  });
  const cartao = page.locator('[data-folha="proxima"]');
  const depois = cartao.getByRole('button', {name: 'Depois', exact: true});
  await expect(cartao.locator('.endereco')).not.toBeInViewport();
  await expect(depois).toBeInViewport({ratio: 1});
  const antes = await cartao.locator('.endereco').innerText();
  await depois.click();
  await expect(cartao.locator('.endereco')).not.toHaveText(antes);
  await expect(cartao.locator('.endereco')).toBeInViewport({ratio: 1});
});

test('o Conferir abre com a busca à vista, mesmo com o cartão rolado antes', async ({page}) => {
  await cartaoRoladoAteOFim(page);
  await page.getByRole('button', {name: 'Mais', exact: true}).click();
  await page.locator('.menu').getByRole('button', {name: 'Conferir endereços'}).click();
  await expect(page.getByPlaceholder('Rua e número, bairro ou código do pacote')).toBeInViewport({ratio: 1});
});
