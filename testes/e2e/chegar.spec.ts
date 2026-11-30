import type {Page} from '@playwright/test';
import {abrir, carregar, expect, lista, montar, paraABase, test, ROTA_A} from './apoio';

// Dono, 28/11: "precisamos ver qual parada é para pegar os pacotes, igual P4×5, e ao chegar poderia abrir
// a aba onde tem Entreguei, para adiantar".
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});

const cartao = (page: Page) => page.locator('[data-folha="proxima"]');
const proxima = (page: Page) => page.evaluate(() => {
  const e = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
  const ordem: string[] = e.rota.areas.flatMap((a: any) => a.ordem);
  return e.paradas.find((p: any) => p.id === ordem.find(id => !e.paradas.find((x: any) => x.id === id).entregue));
});

async function minimizado(page: Page) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await paraABase(page);
  await page.getByRole('button', {name: 'Minimizar'}).click();
  await expect(cartao(page).locator('.linha-minimizada')).toBeVisible();
}

test('minimizado, o cartão mostra de qual parada pegar os pacotes', async ({page}) => {
  await minimizado(page);
  await expect(cartao(page).locator('[data-etiqueta]')).toHaveText(/^(P\d+|ADS)/);
});

test('chegando na próxima com o cartão minimizado, ele abre sozinho com o Entreguei, uma vez', async ({page, context}) => {
  await minimizado(page);
  const p = await proxima(page);
  // a 200 m: ainda minimizado
  await context.setGeolocation({latitude: p.lat - 200 / 111320, longitude: p.lng, accuracy: 8});
  await page.waitForTimeout(1200);
  await expect(cartao(page).locator('.linha-minimizada')).toBeVisible();
  // a 40 m: abre
  await context.setGeolocation({latitude: p.lat - 40 / 111320, longitude: p.lng, accuracy: 8});
  await expect(cartao(page).getByRole('button', {name: /^Entreguei/}).first()).toBeVisible();
  // minimizou de novo: fica, mesmo com o GPS chegando mais
  await page.getByRole('button', {name: 'Minimizar'}).click();
  await context.setGeolocation({latitude: p.lat - 10 / 111320, longitude: p.lng, accuracy: 8});
  await page.waitForTimeout(1200);
  await expect(cartao(page).locator('.linha-minimizada')).toBeVisible();
});

test('aberto ao chegar, depois de entregar a próxima já vem minimizada', async ({page, context}) => {
  await minimizado(page);
  const p = await proxima(page);
  await context.setGeolocation({latitude: p.lat - 40 / 111320, longitude: p.lng, accuracy: 8});
  await expect(cartao(page).locator('[data-acao="entregue"]').first()).toBeVisible();
  const resumo = await page.locator('.resumo').innerText();
  await cartao(page).locator('[data-acao="entregue"]').first().click();
  await expect(page.locator('.resumo')).not.toHaveText(resumo);
  await expect(cartao(page).locator('.linha-minimizada')).toBeVisible();
});

// Dono, 30/11, com a foto do cartão "Neste pino: 7 Rodovia Ecologista..." sem o P: "o P4, P5 sempre tem que
// estar à vista, porque é ele que vamos atrás no carro para entregar".
test('o cartão do pino mostra a parada da Shopee em cada entrega', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await lista(page);
  await page.locator('[data-folha="lista"] .parada .txt').first().click();
  const pino = page.locator('[data-folha="pino"]');
  await expect(pino).toBeVisible();
  await expect(pino.locator('.entrega').first().locator('[data-etiqueta]')).toHaveText(/^(P\d+|ADS)/);
});
