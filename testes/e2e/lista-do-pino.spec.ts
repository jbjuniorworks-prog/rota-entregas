import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, verNoMapa} from './apoio';

// Luan, 01/12: "nessa rota vai ter uns quarenta pacotes num pino só, tem que botar uma barra de rolagem para a
// gente ver qual quer dar baixa e qual não"; "caiu quinze para a parada 1 mais trinta para a parada 2". Visto
// na página de 01/12 e aprovado: a lista aberta e, no alto, a barra com as paradas da Shopee.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;
const CARTAO = '[data-folha="pino"]';

// 45 entregas no mesmo condomínio: 15 da P1 e 30 da P2. Blocos de exemplo.
async function condominio(page: Page) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 45).forEach((p: any, k: number) => {
      p.lat = la; p.lng = ln; p.stop = k < 15 ? '1' : '2'; p.adicional = false; p.unidades = 1;
      p.texto = `Rua das Flores, 100, Bloco ${1 + (k % 9)} Ap ${101 + k}, Bairro Norte, CEP 49000-100`;
    });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 17);
  await page.locator('.pino').filter({hasText: /\+44/}).click();
  await expect(page.locator(CARTAO)).toContainText('Neste pino: 45 entregas');
}
const entregues = (page: Page, stop: string) => page.evaluate(s =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.stop === s && p.entregue).length, stop);

test('a barra das paradas: na P2, só as 30 dela, e o Entreguei dela não mexe na P1', async ({page}) => {
  await condominio(page);
  const abas = page.locator(`${CARTAO} [data-abas] [role=tab]`);
  await expect(abas).toHaveText(['Todas45', 'P115', 'P230']);
  await page.locator('[data-aba="P2"]').click();
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toHaveCount(30);
  // dar baixa em muitas pergunta antes, como o Entreguei de sempre
  let pergunta = '';
  page.once('dialog', d => { pergunta = d.message(); void d.accept(); });
  await page.locator('[data-acao="entregue-parada"]').click();
  await expect.poll(() => entregues(page, '2')).toBe(30);
  expect(pergunta).toContain('30 entrega(s)');
  expect(await entregues(page, '1')).toBe(0);
  await expect(page.locator('[data-aba="P2"]')).toHaveText('P20');
  await expect(page.locator('[data-aba="todas"]')).toHaveText('Todas15');
});

test('o ✓ de uma linha dá baixa só nela, e tocar de novo desfaz', async ({page}) => {
  await condominio(page);
  await page.locator('[data-aba="P1"]').click();
  // a última da lista, lá embaixo: a lista rola até ela
  const ultima = page.locator(`${CARTAO} .sub-entrega`).last();
  await ultima.locator('[data-acao="entregue-uma"]').click();
  await expect.poll(() => entregues(page, '1')).toBe(1);
  await expect(page.locator('[data-aba="P1"]')).toHaveText('P114');
  await ultima.locator('[data-acao="desfazer-uma"]').click();
  await expect.poll(() => entregues(page, '1')).toBe(0);
});

test('o cartão fica com quase a tela, e em Todas a lista vem aberta com a parada em cada linha', async ({page}) => {
  await condominio(page);
  const alto = await page.locator('#painel').evaluate(el => el.getBoundingClientRect().height);
  expect(alto, 'o cartão de muitas entregas cresce').toBeGreaterThan(915 * 0.7);
  await expect(page.locator(`${CARTAO} details.do-endereco`)).toHaveAttribute('open', '');
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toHaveCount(45);
  await expect(page.locator(`${CARTAO} .sub-entrega .etiqueta-parada`).first()).toHaveText('P1');
  await expect(page.locator(`${CARTAO} .sub-entrega .etiqueta-parada`).last()).toHaveText('P2');
  // e o Entreguei aqui de sempre, para todas
  await expect(page.locator(`${CARTAO} [data-acao="aqui"], ${CARTAO} [data-acao="entregue"]`).first()).toContainText('as 45');
});
