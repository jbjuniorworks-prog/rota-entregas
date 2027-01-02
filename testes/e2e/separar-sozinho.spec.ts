import type {Page} from '@playwright/test';
import {abrir, expect, menu, montar, test, type NuvemFalsa} from './apoio';

// Dono, 23/12: a entrada entregue duas vezes, em dias diferentes, no mesmo lugar longe da porta do número, o banco
// separa sozinho (046); o celular só reage: manda a chave da entrada junto da passagem, põe a entrega na porta separada
// ao ler a planilha, e o "Juntar à porta do número" desfaz para todos. Nomes, CEP e pontos inventados.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9500, longitude: -37.0500, accuracy: 6}});

const NUMERO = '49000111|50';
const PORTA = {lat: -10.9500, lng: -37.0500};
// ~60 m da porta do número, onde as duas entregas caíram
const SEPARADA = {lat: -10.9505, lng: -37.0500};

type Salva = {lat: number | null; lng: number | null; precisao: string; exibido: string; fonte: string; separada?: boolean};
const parada = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[])[0]);
const passagens = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'observacoes' && p.metodo === 'POST')
  .flatMap(p => (Array.isArray(p.corpo) ? p.corpo : [p.corpo]) as {chave_lugar: string; chave_entrada?: string}[]);

// a porta do número verificada; com `separada`, a entrada desta entrega separada sozinha no banco
function nuvemCom(nuvem: NuvemFalsa, separada: boolean) {
  nuvem.rpc.posicoes = [{chave_lugar: NUMERO, ...PORTA, situacao: 'confirmado', motoristas: 2, entregas: 3, fonte: 'entrega', minha: false}];
  nuvem.rpc.portas_separadas = (c: {chaves: string[]}) => separada
    ? c.chaves.filter(k => k.startsWith(NUMERO + '|')).map(k => ({chave_entrada: k, chave_lugar: NUMERO, ...SEPARADA, criado_em: new Date().toISOString()}))
    : [];
  nuvem.rpc.juntar_separada = 1;
}

async function carregar(page: Page, onde = PORTA) {
  const XLSX = (await import('xlsx')).default;
  const cab = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cab,
    ['AT-TESTE', 1, 1, '', 'Rua Inventada Teste, 50, Casa Azul do Fundo', 'Bairro Inventado', 'Aracaju', '49000-111', onde.lat, onde.lng]]), 'Planilha');
  await abrir(page);
  await page.locator('#arquivo').setInputFiles({name: 'separar.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await expect(page.locator('#status')).toContainText('parada(s) da planilha', {timeout: 30_000});
}

test('a entrega com complemento na porta do número manda a chave da entrada junto da passagem', async ({page, nuvem}) => {
  nuvemCom(nuvem, false);
  await page.clock.install();
  await carregar(page);
  await montar(page);
  await page.locator('.proxima [data-acao="entregue"]').first().click();
  // a passagem espera os 10 minutos do desfazer
  await page.clock.fastForward('11:00');
  await expect.poll(() => passagens(nuvem), {timeout: 15_000}).toHaveLength(1);
  const [o] = passagens(nuvem);
  expect(o.chave_lugar).toBe(NUMERO);
  expect(o.chave_entrada, 'a chave da entrada, do mesmo número').toMatch(/^49000111\|50\|.+/);
});

test('a entrada separada no banco chega separada, com o pino na porta dela e o Juntar no cartão', async ({page, nuvem}) => {
  page.on('dialog', d => d.accept());
  nuvemCom(nuvem, true);
  await carregar(page);
  await expect.poll(async () => (await parada(page)).separada, {timeout: 15_000}).toBe(true);
  await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('estimado');
  expect(await parada(page)).toMatchObject({...SEPARADA, fonte: 'separada sozinha',
    exibido: 'Porta desta entrada: duas entregas em dias diferentes caíram aqui, longe da porta do número'});
  await montar(page);
  const juntar = page.locator('.proxima [data-juntar-numero]');
  await expect(juntar).toContainText('A entrega volta para a porta do número, e a separação desta entrada sai para todos.');
  await juntar.getByRole('button', {name: 'Juntar à porta do número'}).click();
  await expect.poll(async () => { const p = await parada(page); return [p.separada, p.lat, p.lng]; }).toEqual([undefined, PORTA.lat, PORTA.lng]);
  await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'rpc/juntar_separada').map(p => (p.corpo as {entrada: string}).entrada))
    .toEqual([expect.stringMatching(/^49000111\|50\|.+/)]);
  await expect(page.locator('.proxima [data-juntar-numero]'), 'juntada, o botão sai').toHaveCount(0);
});

// Celular, 24/12: o aviso e o cartão chamavam a porta separada sozinha de "estimada por quem administra", e o
// cartão dizia "ninguém entregou aqui ainda", quando foram justamente duas entregas ali.
test('o aviso da planilha diz que é a porta da própria entrada, não a de quem administra', async ({page, nuvem}) => {
  nuvemCom(nuvem, true);
  await carregar(page);
  await expect(page.locator('#status')).toContainText('1 com a porta da própria entrada, onde duas entregas caíram longe da porta do número: confira na porta.', {timeout: 15_000});
  await expect(page.locator('#status')).not.toContainText('quem administra');
});

test('o cartão diz que duas entregas caíram ali, não que quem administra estimou', async ({page, nuvem}) => {
  nuvemCom(nuvem, true);
  await carregar(page);
  await expect.poll(async () => (await parada(page)).separada, {timeout: 15_000}).toBe(true);
  await montar(page);
  await expect(page.locator('.proxima [data-quase]')).toHaveText('Porta desta entrada: duas entregas em dias diferentes caíram aqui, longe da porta do número. Confira na porta.');
});

// Celular, 24/12: na leitura da planilha a entrada é separada antes de as portas chegarem, e a posição de antes era a
// da planilha. Com ela a ~320 m da porta, o Juntar deixava o pino lá, dizendo "Na porta do número".
test('juntada com a planilha longe da porta, o pino vai para a porta do número', async ({page, nuvem}) => {
  page.on('dialog', d => d.accept());
  nuvemCom(nuvem, true);
  await carregar(page, {lat: -10.95213, lng: -37.05187});
  await expect.poll(async () => (await parada(page)).separada, {timeout: 15_000}).toBe(true);
  await montar(page);
  await page.locator('.proxima [data-juntar-numero]').getByRole('button', {name: 'Juntar à porta do número'}).click();
  await expect.poll(async () => { const p = await parada(page); return [p.separada, p.lat, p.lng, p.precisao]; }, {timeout: 15_000})
    .toEqual([undefined, PORTA.lat, PORTA.lng, 'confirmado']);
});

// Dono, 23/12: o Juntar não pode ser desfeito na hora pela mesma dupla de entregas que separou. No banco, a entrada
// juntada não se separa de novo (teste do banco da 046); aqui, a leitura seguinte da planilha não a separa de novo.
test('juntada, a entrada não volta a se separar na planilha seguinte', async ({page, nuvem}) => {
  page.on('dialog', d => d.accept());
  nuvemCom(nuvem, true);
  // como o banco: depois do Juntar, a leitura não devolve mais a separação
  const ler = nuvem.rpc.portas_separadas as (c: {chaves: string[]}) => unknown[];
  let juntada = false;
  nuvem.rpc.portas_separadas = (c: {chaves: string[]}) => juntada ? [] : ler(c);
  nuvem.rpc.juntar_separada = () => { juntada = true; return 1; };
  await carregar(page);
  await expect.poll(async () => (await parada(page)).separada, {timeout: 15_000}).toBe(true);
  await montar(page);
  await page.locator('.proxima [data-juntar-numero]').getByRole('button', {name: 'Juntar à porta do número'}).click();
  await expect.poll(() => juntada, {timeout: 15_000}).toBe(true);
  await expect.poll(async () => { const p = await parada(page); return [p.separada, p.lat, p.lng]; }).toEqual([undefined, PORTA.lat, PORTA.lng]);
  // a segunda planilha do dia, com outra entrega: a leitura das portas roda de novo para a rota inteira
  const XLSX = (await import('xlsx')).default;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'],
    ['AT-TESTE2', 1, 1, '', 'Rua Inventada Teste, 80', 'Bairro Inventado', 'Aracaju', '49000-111', -10.9510, -37.0510]]), 'Planilha');
  const consultas = nuvem.pedidos.filter(p => p.caminho === 'rpc/portas_separadas').length;
  if (!(await page.locator('#arquivo').count())) await menu(page, /Ler mais uma planilha/);
  await page.locator('#arquivo').setInputFiles({name: 'segunda.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.length), {timeout: 15_000}).toBe(2);
  await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'rpc/portas_separadas').length, {timeout: 15_000}).toBeGreaterThan(consultas);
  await expect(page.locator('#status')).not.toContainText('separadas pelo complemento');
  const juntadaDepois = await parada(page);
  expect([juntadaDepois.separada, juntadaDepois.lat, juntadaDepois.lng]).toEqual([undefined, PORTA.lat, PORTA.lng]);
});

test('a entrega já separada manda a passagem na chave dela, sem a chave da entrada', async ({page, nuvem}) => {
  nuvemCom(nuvem, true);
  await page.clock.install();
  await carregar(page);
  await expect.poll(async () => (await parada(page)).separada, {timeout: 15_000}).toBe(true);
  await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('estimado');
  await montar(page);
  await page.locator('.proxima [data-acao="entregue"]').first().click();
  await page.clock.fastForward('11:00');
  await expect.poll(() => passagens(nuvem), {timeout: 15_000}).toHaveLength(1);
  const [o] = passagens(nuvem);
  expect(o.chave_lugar).toMatch(/^49000111\|50\|.+/);
  expect(o.chave_entrada).toBeUndefined();
});
