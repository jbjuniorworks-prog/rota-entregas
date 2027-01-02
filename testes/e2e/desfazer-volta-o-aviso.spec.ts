import type {BrowserContext, Page} from '@playwright/test';
import {abrir, aviso, carregar, lista, montar, paraABase, expect, test} from './apoio';

// Revisão de 01/01, eixo da tela. Mover um pino a mais de 300 m liga o aviso "Uma posição mudou muito depois de montar
// a rota", com o "Refazer a rota" (que sem rede deixa a rota em linha reta). O Desfazer desse movimento devolvia o pino
// e deixava o aviso: o cartão dizia "o pino para onde estava" em cima e "uma posição mudou muito" embaixo.

const ROTA_D = 'testes/planilhas/rota-d.xlsx';
// o GPS a uns 600 m da primeira da rota, a Rua das Acácias, 110 da parada 31 (-10.9500013, -37.0545013)
const LONGE = {latitude: -10.95, longitude: -37.06, accuracy: 10};
const MUITO = 'Uma posição mudou muito depois de montar a rota';
const MUDARAM = 'As posições mudaram depois de montar a rota';

test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});

async function rotaMontada(page: Page, context: BrowserContext) {
  await context.setGeolocation(LONGE);
  // "levar as duas para o ponto", "levar todas": não, só esta se move
  page.on('dialog', d => d.dismiss());
  await abrir(page);
  await carregar(page, ROTA_D);
  await montar(page);
  const proxima = page.locator('[data-folha="proxima"]');
  await expect(proxima).toContainText('Rua das Acácias, 110, Bairro Norte');
  await expect(proxima).not.toContainText(MUITO);
  await expect(proxima).not.toContainText(MUDARAM);
  return proxima;
}

test('Entreguei aqui longe do pino, e Desfazer: o aviso de posição sai junto com o pino', async ({page, context}) => {
  const proxima = await rotaMontada(page, context);
  await proxima.getByRole('button', {name: 'Entreguei aqui'}).click();
  await expect(aviso(page)).toContainText('com a porta marcada aqui');
  await expect(proxima).toContainText(MUITO);

  await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
  await expect(aviso(page)).toContainText('Desfeito: a entrega voltou para a lista e o pino para onde estava.');
  await expect(proxima).toContainText('Rua das Acácias, 110, Bairro Norte');
  await expect(proxima).not.toContainText(MUITO);
  await expect(proxima).not.toContainText(MUDARAM);
});

// Fora da ordem, a entrega refaz a sequência, e o Desfazer dela volta a rota de antes (voltarOrdem) antes de voltar a
// porta: a rota que volta tem de levar a contagem do aviso, senão o Desfazer da porta não reconhece a rota e o aviso fica.
test('Entreguei aqui fora da ordem e longe do pino, e Desfazer: a ordem e o aviso voltam', async ({page, context}) => {
  const proxima = await rotaMontada(page, context);
  const estado = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!) as
    {paradas: {id: string; texto: string; lat: number; lng: number}[]; rota: {areas: {ordem: string[]}[]}});
  const metros = (p: {lat: number; lng: number}) =>
    111320 * Math.hypot(p.lat - LONGE.latitude, (p.lng - LONGE.longitude) * Math.cos(p.lat * Math.PI / 180));
  // a mais distante do GPS entre as do fim da ordem: entregue lá, a porta anda mais de 300 m
  const ordem = estado.rota.areas.flatMap(a => a.ordem);
  const alvo = ordem.slice(-10).map(id => estado.paradas.find(p => p.id === id)!).sort((a, b) => metros(b) - metros(a))[0];
  expect(metros(alvo), 'o caso pede a porta a mais de 300 m do pino e a menos de 3 km').toBeGreaterThan(300);
  expect(metros(alvo)).toBeLessThan(3000);

  await lista(page);
  await page.locator(`[data-item="${alvo.id}"] .txt`).click();
  await page.locator('[data-folha="pino"]').getByRole('button', {name: 'Entreguei aqui'}).first().click();
  await expect(aviso(page)).toContainText('Fora da ordem: a sequência agora segue daqui.');
  await expect(aviso(page)).toContainText('com a porta marcada aqui');
  await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
  await expect(aviso(page)).toContainText('Desfeito: a entrega voltou para a lista e o pino para onde estava.');
  await paraABase(page);
  await expect(proxima).toContainText('Rua das Acácias, 110, Bairro Norte');
  await expect(proxima).not.toContainText(MUITO);
  await expect(proxima).not.toContainText(MUDARAM);
});

test('Estou aqui longe do pino, e Desfazer: o aviso de posição sai junto com o pino', async ({page, context}) => {
  const proxima = await rotaMontada(page, context);
  await proxima.getByRole('button', {name: /Estou aqui/}).click();
  await expect(proxima).toContainText(MUITO);

  await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
  await expect(aviso(page)).toContainText('Posição anterior de volta.');
  await expect(proxima).toContainText('Rua das Acácias, 110, Bairro Norte');
  await expect(proxima).not.toContainText(MUITO);
  await expect(proxima).not.toContainText(MUDARAM);
});
