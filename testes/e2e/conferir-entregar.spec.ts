import {test, expect, abrir, aba, aviso, carregar, montar} from './apoio';

// Entrega fora da ordem achada pela busca do Conferir (97 vezes no uso até 16/12). No celular de teste, 21/12, era
// Estou aqui, Voltar, achar o pino no mapa, Entreguei aqui e fechar o cartão: 8 toques e a digitação.
test.use({viewport: {width: 412, height: 915}});
const ROTA_GRANDE = 'testes/planilhas/rota-d.xlsx';

// a última da ordem: longe da próxima, é a que ele acharia pela busca
async function aUltima(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = e.rota.areas.flatMap((a: any) => a.ordem).at(-1);
    const p = e.paradas.find((x: any) => x.id === id);
    return {id: p.id as string, codigo: p.pacotes[0] as string};
  });
}

const entregue = (page: import('@playwright/test').Page, id: string) => page.evaluate(i =>
  !!JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.id === i).entregue, id);

test('achada pela busca, entrega com um toque e volta para o mapa', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  const alvo = await aUltima(page);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  await expect(page.locator('[data-item]')).toHaveCount(1);
  await page.locator(`[data-item="${alvo.id}"] [data-acao="conferir-aqui"]`).click();
  await expect(aviso(page)).toContainText('Entregue');
  expect(await entregue(page, alvo.id)).toBe(true);
  // de volta à Rota: a busca saiu da tela
  await expect(page.getByLabel('Buscar')).toBeHidden();
  await expect(page.locator('.proxima')).toBeVisible();
});

test('na lista inteira, sem busca, não há Entreguei: rolando, um toque errado entregaria outra', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  await aba(page, '2. Conferir');
  await expect(page.locator('[data-item]').first()).toBeVisible();
  await expect(page.locator('[data-acao^="conferir-"]')).toHaveCount(0);
});

test('a já entregue, achada pela busca, não tem o botão de novo', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  const alvo = await aUltima(page);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  await page.locator(`[data-item="${alvo.id}"] [data-acao="conferir-aqui"]`).click();
  await expect.poll(() => entregue(page, alvo.id)).toBe(true);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  await expect(page.locator(`[data-item="${alvo.id}"] [data-entregue]`)).toBeVisible();
  await expect(page.locator(`[data-item="${alvo.id}"] :is([data-acao="conferir-aqui"], [data-acao="conferir-entregue"])`)).toHaveCount(0);
});

// Passados os 10 s do aviso, desfazer era achar o check dela no fim da lista: 11 telas na rota de 80 (celular de teste,
// 21/12). A busca que acha a entrega para entregar acha também para desfazer.
test('a já entregue, achada pela busca, se desfaz com um toque', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  const alvo = await aUltima(page);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  await page.locator(`[data-item="${alvo.id}"] [data-acao="conferir-aqui"]`).click();
  await expect.poll(() => entregue(page, alvo.id)).toBe(true);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  const item = page.locator(`[data-item="${alvo.id}"]`);
  await item.locator('[data-acao="conferir-desfazer"]').click();
  await expect.poll(() => entregue(page, alvo.id)).toBe(false);
  await expect(aviso(page)).toContainText('Entrega desfeita');
  // fica na busca: a entrega volta a ter o Entreguei aqui, para o caso de ter desfeito a errada
  await expect(item.locator('[data-acao="conferir-aqui"]')).toBeVisible();
});

test('a que falta não tem o Desfazer', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  const alvo = await aUltima(page);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  await expect(page.locator(`[data-item="${alvo.id}"] [data-acao="conferir-aqui"]`)).toBeVisible();
  await expect(page.locator('[data-acao="conferir-desfazer"]')).toHaveCount(0);
});

// Porta confirmada não se marca de novo na rua (28/09): ali é o Entreguei, como no cartão do pino.
test('com a porta confirmada, o botão é o Entreguei, sem marcar a porta', async ({page, nuvem}) => {
  page.on('dialog', d => d.accept());
  nuvem.rpc.posicoes = (c: {chaves: string[]}) => c.chaves.map((k, i) => ({chave_lugar: k, lat: -10.95 - i * 0.001, lng: -37.05,
    situacao: 'confirmado', motoristas: 2, entregas: 2, fonte: 'entrega', minha: false}));
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  const alvo = await aUltima(page);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill(alvo.codigo.slice(-4));
  const item = page.locator(`[data-item="${alvo.id}"]`);
  await expect(item.locator('[data-acao="conferir-aqui"]')).toHaveCount(0);
  await item.locator('[data-acao="conferir-entregue"]').click();
  await expect.poll(() => entregue(page, alvo.id)).toBe(true);
  await expect(page.getByLabel('Buscar')).toBeHidden();
});
