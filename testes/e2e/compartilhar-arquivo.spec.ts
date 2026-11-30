import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
import {abrir, expect, test, ROTA_B} from './apoio';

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

test('um endereço escrito junto com o arquivo continua entrando', async ({page}) => {
  await abrir(page);
  await compartilhar(page, 'Rua das Acácias, 10, Bairro Norte, CEP 49000-101');
  await expect.poll(async () => (await textos(page)).some(t => t.startsWith('Rua das Acácias, 10')), {timeout: 30_000}).toBe(true);
});
