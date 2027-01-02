import {readFileSync} from 'node:fs';
import type {Page} from '@playwright/test';
import * as XLSX from 'xlsx';
import {abrir, aviso, expect, menu, montar, test} from './apoio';

// Marcus, 28/12: a planilha baixada cedo veio com "-" em todo Stop, e o app mostrava a rota inteira como ADS. Baixada
// de novo, veio numerada e com só parte dos pacotes; lida por cima, o app pulava todos como repetidos e nada mudava.
// Aqui a rota-d (80 pacotes inventados) faz os dois papéis: toda "-", e depois só 23 linhas, 20 numeradas e 3 "-".
test.use({viewport: {width: 412, height: 915}});
const TIPO = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const wb = XLSX.read(readFileSync('testes/planilhas/rota-d.xlsx'), {type: 'buffer'});
const [CAB, ...LINHAS] = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: ''});
const semNumero = (l: unknown[]) => [l[0], '-', '-', ...l.slice(3)];
const arquivo = (linhas: unknown[][]) => {
  const novo = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(novo, XLSX.utils.aoa_to_sheet([CAB, ...linhas]), 'Planilha');
  return XLSX.write(novo, {type: 'buffer', bookType: 'xlsx'}) as Buffer;
};
const TODA_SEM = arquivo(LINHAS.map(semNumero));
const NUMERADA = arquivo([...LINHAS.slice(0, 20), ...LINHAS.slice(20, 23).map(semNumero)]);

type Salva = {pacotes: string[]; stop?: string | null; adicional?: boolean; semNumero?: boolean};
const paradas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[]);
const lerPeloBotao = async (page: Page, nome: string, buffer: Buffer) => {
  if (!(await page.locator('#arquivo').count())) await menu(page, /Ler mais uma planilha/);
  await page.locator('#arquivo').setInputFiles({name: nome, mimeType: TIPO, buffer});
  await expect(aviso(page)).toContainText('parada(s) da planilha');
};

test('a planilha toda sem número diz isso, e nenhum pino nem a próxima mostram ADS', async ({page}) => {
  await abrir(page);
  await page.locator('#arquivo').setInputFiles({name: 'cedo.xlsx', mimeType: TIPO, buffer: TODA_SEM});
  await expect(aviso(page)).toContainText('A planilha veio sem número de parada');
  await montar(page);
  await expect(page.locator('.pino').first()).toBeVisible();
  // o rótulo do pino fica no balão dele (Mapa.tsx, etiquetaDaParada)
  await expect(page.locator('.balao', {hasText: 'ADS'})).toHaveCount(0);
  await expect(page.locator('[data-rotulo-proxima]')).not.toContainText('ADS');
});

test('relida pelo botão com a numerada: os números entram, os 3 "-" viram ADS e nenhum pacote sai', async ({page}) => {
  await abrir(page);
  await lerPeloBotao(page, 'cedo.xlsx', TODA_SEM);
  const antes = await paradas(page);
  await lerPeloBotao(page, 'tarde.xlsx', NUMERADA);
  await expect(aviso(page)).toContainText('20 pacote(s) receberam o número de parada da planilha nova');
  await expect(aviso(page)).toContainText('3 pacote(s) sem número na planilha nova, que numera as outras: são ADS');
  await page.reload();
  await abrir(page);
  const depois = await paradas(page);
  expect(depois.flatMap(p => p.pacotes).sort()).toEqual(antes.flatMap(p => p.pacotes).sort());
  expect(depois.filter(p => p.stop).length).toBeGreaterThan(0);
  expect(depois.filter(p => p.adicional).length).toBeGreaterThan(0);
  expect(depois.filter(p => p.semNumero).length).toBeGreaterThan(0);
});

test('relida pelo Compartilhar, que diz "já está carregada", o número também fica gravado', async ({page}) => {
  await abrir(page);
  await lerPeloBotao(page, 'cedo.xlsx', TODA_SEM);
  const b64 = NUMERADA.toString('base64');
  await page.evaluate(async dados => {
    const c = await caches.open('compartilhado');
    await c.put('./compartilhado/img0', new Response(new Blob([Uint8Array.from(atob(dados), x => x.charCodeAt(0))],
      {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})));
    await c.put('./compartilhado/texto', new Response('Documento de Jb'));
  }, b64);
  await page.goto('./?compartilhado=1');
  await expect(aviso(page)).toContainText('Essa planilha já está carregada', {timeout: 30_000});
  await expect(aviso(page)).toContainText('20 pacote(s) receberam o número de parada');
  await page.reload();
  await abrir(page);
  expect((await paradas(page)).filter(p => p.stop).length).toBeGreaterThan(0);
});
