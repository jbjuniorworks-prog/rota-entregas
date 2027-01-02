import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, lista, montar, expect, test} from './apoio';

// Moto g54, 01/01: com a lista da rota aberta e o "Instale o app" no alto, a mensagem de uma ação (o Desfeito, o
// Entregue) somava as linhas dela às do convite, e a faixa (#status, que flutua sobre a tira de mapa) cobria o centro
// do "Voltar ao mapa" por uns 3 s: o toque ali caía na faixa. É o mesmo aperto da lista do pino de 27/12.

test.use({viewport: {width: 412, height: 915}});

async function listaComConvite(page: Page) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await page.evaluate(() => {
    const ev = Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
      prompt: () => Promise.resolve(), userChoice: Promise.resolve({outcome: 'dismissed'}),
    });
    window.dispatchEvent(ev);
  });
  await expect(page.getByRole('button', {name: 'Instalar'}), 'a premissa: o convite aparece').toBeVisible();
  await lista(page);
  // a mensagem de uma ação feita na própria lista: entregar a primeira pelo quadrado dela
  await page.locator('[data-folha="lista"]').getByRole('button', {name: 'Entregue', exact: true}).first().click();
  await expect(aviso(page).locator('[data-aviso]'), 'a premissa: a mensagem da ação aparece').toBeVisible();
}

const toqueChega = (page: Page) => page.locator('[data-folha="lista"] .puxador').evaluate(a => {
  const r = a.getBoundingClientRect(), no = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return !!no && a.contains(no);
});

test('com o convite de instalar e uma mensagem no alto, o toque no Voltar ao mapa chega nele', async ({page}) => {
  await listaComConvite(page);
  expect(await toqueChega(page)).toBe(true);
});

// O conserto não pode esconder a mensagem: o Desfazer dela é o que ele acabou de precisar.
test('a mensagem da ação fica inteira à vista, com o Desfazer', async ({page}) => {
  await listaComConvite(page);
  const faixa = (await aviso(page).boundingBox())!;
  const msg = (await aviso(page).locator('[data-aviso]').boundingBox())!;
  expect(msg.y).toBeGreaterThanOrEqual(faixa.y - 1);
  expect(msg.y + msg.height).toBeLessThanOrEqual(faixa.y + faixa.height + 1);
  await expect(aviso(page).getByRole('button', {name: 'Desfazer'})).toBeInViewport();
});

// O convite não some: volta quando a mensagem sai.
test('o convite de instalar volta depois que a mensagem sai', async ({page}) => {
  await listaComConvite(page);
  await aviso(page).locator('[data-fechar-aviso]').click();
  await expect(page.getByRole('button', {name: 'Instalar'})).toBeVisible();
});

// Sem o convite, uma mensagem longa sozinha também passa da tira: a do "Entreguei aqui" longe do pino tem quatro linhas
// e dois botões, e com a letra do sistema aumentada (22 px aqui) chegava ao centro do Voltar ao mapa. A faixa fica na
// tira e rola por dentro.
test.describe('a mensagem longa com letra grande', () => {
  test.use({permissions: ['geolocation'], geolocation: {latitude: -10.95, longitude: -37.06, accuracy: 10}});
  test('não cobre o Voltar ao mapa', async ({page}) => {
    page.on('dialog', d => d.dismiss());
    await abrir(page);
    await page.addStyleTag({content: '#status{font-size:22px !important}'});
    await carregar(page, 'testes/planilhas/rota-d.xlsx');
    await montar(page);
    await page.locator('[data-folha="proxima"]').getByRole('button', {name: 'Entreguei aqui'}).click();
    await expect(aviso(page), 'a premissa: a mensagem longa').toContainText('com a porta marcada aqui');
    await lista(page);
    expect(await toqueChega(page)).toBe(true);
  });
});
