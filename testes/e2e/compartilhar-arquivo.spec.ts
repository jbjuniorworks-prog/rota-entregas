import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, expect, montar, test, ROTA_A, ROTA_B} from './apoio';

// Dono, 30/11, com print do arquivo vindo do WhatsApp: "ao compartilhar o arquivo, fica assim". O Android manda, junto com o
// arquivo, o nome dele como título ("Documento de Jb"), e o app punha o título como uma parada a
// mais, "Não encontrado".
test.use({viewport: {width: 412, height: 915}});

async function compartilhar(page: Page, texto: string) {
  const b64 = readFileSync(ROTA_B).toString('base64');
  await page.evaluate(async ([dados, t]) => {
    const c = await caches.open('compartilhado');
    await c.put('./compartilhado/img0', new Response(new Blob([Uint8Array.from(atob(dados), x => x.charCodeAt(0))],
      {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})));
    await c.put('./compartilhado/texto', new Response(t));
  }, [b64, texto] as const);
  await page.goto('./?compartilhado=1');
}
const textos = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2') || 'null')?.paradas || []).map((p: any) => p.texto as string));

test('a planilha compartilhada entra, e o nome do arquivo que vem junto não vira parada', async ({page}) => {
  await abrir(page);
  await compartilhar(page, 'Documento de Jb');
  await expect.poll(async () => (await textos(page)).length, {timeout: 30_000}).toBeGreaterThan(3);
  expect(await textos(page)).not.toContain('Documento de Jb');
});

// Dono, 07/12: "toda vez que eu compartilho a rota com o app, ele já entra em rota, sem eu poder escolher
// melhor caminho ou sequência". Pelo botão da planilha o app para no cartão de montar; pelo Compartilhar
// ele montava sozinho, na ordem do dia anterior, e já seguia o GPS.
// a ordem de cada área: entrar parada nova só marca as estimativas como velhas, a ordem fica
const ordemDaRota = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2') || 'null')?.rota?.areas.map((a: any) => a.ordem));
const temRota = (page: Page) => page.evaluate(() => !!JSON.parse(localStorage.getItem('rota-entregas-v2') || 'null')?.rota);

test('a planilha compartilhada para no cartão de escolher a ordem, sem montar a rota', async ({page}) => {
  await abrir(page);
  await compartilhar(page, 'Documento de Jb');
  await expect.poll(async () => (await textos(page)).length, {timeout: 30_000}).toBeGreaterThan(3);
  // quem montava sozinho montava logo depois da leitura: dá tempo a ele antes de afirmar que não montou
  await page.waitForTimeout(5000);
  expect(await temRota(page)).toBe(false);
  await expect(page.locator('[data-folha="montar"] [data-montar="sequencia"]')).toBeVisible();
});

test('com a rota já montada, a planilha compartilhada não refaz a rota sozinha', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const n = (await textos(page)).length;
  const antes = await ordemDaRota(page);
  await compartilhar(page, 'Documento de Jb');
  await expect.poll(async () => (await textos(page)).length, {timeout: 30_000}).toBeGreaterThan(n);
  await page.waitForTimeout(5000);
  expect(await ordemDaRota(page)).toEqual(antes);
});

test('um endereço escrito junto com o arquivo continua entrando', async ({page}) => {
  await abrir(page);
  await compartilhar(page, 'Rua das Acácias, 10, Bairro Norte, CEP 49000-101');
  await expect.poll(async () => (await textos(page)).some(t => t.startsWith('Rua das Acácias, 10')), {timeout: 30_000}).toBe(true);
});

// 08/12, no celular de teste, com a rota do dono: compartilhar de novo a mesma planilha (o WhatsApp abre o app
// pelo Compartilhar, e ele não lembra se já mandou) dizia "Não achei endereços…" e levava para o Início, com a
// rota inteira carregada. Pelo botão da planilha o app dizia "0 parada(s) da planilha, N já existia(m)" e ficava.
test('a mesma planilha compartilhada de novo fica na rota e diz que ela já está carregada', async ({page}) => {
  await abrir(page);
  await compartilhar(page, 'Documento de Jb');
  await expect.poll(async () => (await textos(page)).length, {timeout: 30_000}).toBeGreaterThan(3);
  await montar(page);
  const antes = await textos(page);
  await compartilhar(page, 'Documento de Jb');
  await expect(aviso(page)).toContainText('Essa planilha já está carregada', {timeout: 30_000});
  await expect(page.locator('#app')).toHaveClass(/\btela-rota\b/);
  expect(await textos(page)).toEqual(antes);
});
