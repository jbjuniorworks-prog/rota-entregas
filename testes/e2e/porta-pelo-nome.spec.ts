import type {Page} from '@playwright/test';
import {abrir, aba, aviso, expect, montar, test, type NuvemFalsa} from './apoio';

// Dono, na rua, 23/12, Rua do Cemitério, 50, "Rosa de saron": o pino da Shopee a 523 m da mercearia de mesmo nome, que
// o Pedro tinha entregado e marcado no dia anterior, escrita sem número (portaPeloNome.ts). Nomes, CEP e pontos inventados.
test.use({viewport: {width: 412, height: 915}});

const CEP = '49000111';
const SN = `${CEP}|sn|mercearia lirio campo`;
const NUMERO = `${CEP}|50`;
const PORTA = {lat: -10.9500, lng: -37.0500};
// ~520 m da porta, como os 523 m da Rua do Cemitério; e ~90 m, como os casos de antes, em que a Shopee acertava
const LONGE = {lat: -10.9547, lng: -37.0500};
const PERTO = {lat: -10.9508, lng: -37.0500};

type Salva = {texto: string; lat: number | null; lng: number | null; precisao: string; exibido: string; candidatos: {fonte: string; exibido: string}[]; emprestada?: {nome?: string}};
const parada = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[])[0]);
const correcoes = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'POST')
  .flatMap(p => (Array.isArray(p.corpo) ? p.corpo : [p.corpo]) as {chave_lugar: string; lat: number; lng: number}[]);

// a porta do S/N verificada, e nenhuma do número
function portaDoSn(nuvem: NuvemFalsa) {
  nuvem.rpc.posicoes = [];
  nuvem.rpc.portas_sem_numero = (c: {ceps: string[]}) => c.ceps.includes(CEP)
    ? [{chave_lugar: SN, ...PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'entrega', minha: false}] : [];
}

async function carregar(page: Page, ponto: {lat: number; lng: number}) {
  const XLSX = (await import('xlsx')).default;
  const cab = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cab,
    ['AT-TESTE', 1, 1, '', 'Rua Inventada Teste, 50, Lirio do Campo', 'Bairro Inventado', 'Aracaju', '49000-111', ponto.lat, ponto.lng]]), 'Planilha');
  await abrir(page);
  await page.locator('#arquivo').setInputFiles({name: 'nome.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await expect(page.locator('#status')).toContainText('parada(s) da planilha', {timeout: 30_000});
}

test('a Shopee longe da porta do S/N de mesmo nome: o pino vai para ela, laranja, e o cartão diz de onde veio', async ({page, nuvem}) => {
  portaDoSn(nuvem);
  await carregar(page, LONGE);
  await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
  expect(await parada(page)).toMatchObject({...PORTA, emprestada: {nome: 'mercearia lirio campo'}});
  await expect(aviso(page)).toContainText('1 com o pino na porta de um endereço sem número deste CEP com o mesmo nome: confira na porta.');
  await montar(page);
  const cartao = page.locator('.proxima');
  await expect(cartao.locator('[data-quase]')).toHaveText('Pino na porta de "mercearia lirio campo", sem número neste CEP, pelo nome: ninguém entregou neste número ainda. Confira na porta.');
  await expect(cartao.locator('[data-confirmada]'), 'verificada no banco, aqui nunca').toHaveCount(0);
  await expect(cartao.getByRole('button', {name: 'Entreguei aqui'})).toBeVisible();
  // o ponto da Shopee a um toque, em Conferir
  await aba(page, '2. Conferir');
  await page.locator('[data-item]').filter({hasText: 'Rua Inventada Teste'}).locator('.topo').click();
  await expect(page.getByRole('button', {name: /O ponto que veio na planilha/})).toBeVisible();
});

test('a Shopee perto da porta do S/N de mesmo nome: o pino fica no ponto dela, que é o do número', async ({page, nuvem}) => {
  portaDoSn(nuvem);
  await carregar(page, PERTO);
  await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'rpc/portas_sem_numero').length, {timeout: 15_000}).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  const p = await parada(page);
  expect(p).toMatchObject({...PERTO});
  expect(p.precisao).not.toBe('emprestada');
});

test.describe('o Entreguei aqui na porta do nome', () => {
  test.use({permissions: ['geolocation'], geolocation: {latitude: PORTA.lat, longitude: PORTA.lng, accuracy: 6}});

  test('ensina a porta do número: a próxima planilha com o 50 já chega nela', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaDoSn(nuvem);
    await carregar(page, LONGE);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await montar(page);
    const GPS = {latitude: -10.9502, longitude: -37.0500, accuracy: 6};
    await context.setGeolocation(GPS);
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect.poll(() => correcoes(nuvem).map(c => [c.chave_lugar, c.lat, c.lng])).toEqual([[NUMERO, GPS.latitude, GPS.longitude]]);
  });
});
