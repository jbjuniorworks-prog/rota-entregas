import type {Page} from '@playwright/test';
import {abrir, aba, aviso, clicarMapa, expect, linhaDe, menu, montar, test, type NuvemFalsa} from './apoio';

// 21/12: a Ed. Reserva Aimoré (S/N) abriu verificada na porta de outro S/N do CEP, a 7,3 km de onde o Luan entregou.
// Desde então a porta do S/N é a do complemento, e a antiga "CEP|sn" só serve de estimativa (portaEmprestada.ts).
// Endereços, CEP e pontos inventados.
test.use({viewport: {width: 412, height: 915}});

const GERAL = '49000123|sn';
const PROPRIA = '49000123|sn|ed teste inventado';
const PORTA = {lat: -10.9500, lng: -37.0500};
// ~200 m e ~1,8 km da porta antiga
const PERTO = {lat: -10.9518, lng: -37.0500};
const LONGE = {lat: -10.9662, lng: -37.0500};
const TEXTO = 'Rua Inventada Teste, S/N, Ed. Teste Inventado';

type Salva = {texto: string; lat: number | null; lng: number | null; precisao: string; exibido: string; candidatos: {fonte: string; exibido: string}[]; emprestada?: {distancia: number | null}};
const parada = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[])[0]);
const correcoes = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'POST')
  .flatMap(p => (Array.isArray(p.corpo) ? p.corpo : [p.corpo]) as {chave_lugar: string; lat: number; lng: number}[]);
const seguradas = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-fila-seguradas') || '[]') as
  {ops: {tipo: string; chave?: string; noPino?: boolean}[]}[]).flatMap(s => s.ops));

// a porta antiga verificada por dois motoristas, como as de antes de 21/12
function portaAntiga(nuvem: NuvemFalsa) {
  nuvem.rpc.posicoes = (c: {chaves: string[]}) => c.chaves.includes(GERAL)
    ? [{chave_lugar: GERAL, ...PORTA, situacao: 'confirmado', motoristas: 2, entregas: 3, fonte: 'entrega', minha: false}] : [];
}

async function carregarSn(page: Page, ponto: {lat: number; lng: number} | null) {
  const XLSX = (await import('xlsx')).default;
  const cab = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cab,
    ['AT-TESTE', 1, 1, '', TEXTO, 'Bairro Inventado', 'Aracaju', '49000-123', ponto?.lat ?? '', ponto?.lng ?? '']]), 'Planilha');
  await abrir(page);
  await page.locator('#arquivo').setInputFiles({name: 'sn.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await expect(page.locator('#status')).toContainText('parada(s) da planilha', {timeout: 30_000});
}

test.describe('a porta antiga do S/N, antes da regravação do banco', () => {
  test('perto do ponto da planilha: o pino vai para ela como estimado, e o cartão diz isso', async ({page, nuvem}) => {
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    expect(await parada(page)).toMatchObject({...PORTA});
    await expect(aviso(page)).toContainText('1 sem número com o pino estimado pela porta de outro endereço sem número do CEP: confira na porta.');
    await montar(page);
    const cartao = page.locator('.proxima');
    await expect(cartao.locator('[data-quase]')).toHaveText('Pino estimado pela porta de outro endereço S/N deste CEP: ninguém entregou neste ainda. Confira na porta.');
    await expect(cartao.locator('[data-confirmada]'), 'verificada no banco, aqui nunca').toHaveCount(0);
    await expect(cartao.getByRole('button', {name: 'Entreguei aqui'})).toBeVisible();
  });

  test('longe do ponto da planilha: o pino fica no ponto dela, e a porta antiga só em Conferir, com a distância', async ({page, nuvem}) => {
    portaAntiga(nuvem);
    await carregarSn(page, LONGE);
    await expect.poll(async () => (await parada(page)).emprestada?.distancia ?? null, {timeout: 15_000}).toBeGreaterThan(1700);
    // o ponto da planilha de um S/N chega como aproximado: o que importa é que fica, e não vira o emprestado
    const p = await parada(page);
    expect(p).toMatchObject({...LONGE});
    expect(p.precisao).not.toBe('emprestada');
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').filter({hasText: 'Rua Inventada Teste'}).locator('.topo').click();
    await expect(page.getByRole('button', {name: /Só em Conferir: a porta de outro endereço S\/N deste CEP, a 1,8 km do ponto da planilha/})).toBeVisible();
  });

  // sem o ponto da Shopee não há com o que comparar: fica o da busca, ou nada, e ela só em Conferir
  test('sem o ponto da planilha, ela não vira o pino, e aparece em Conferir mesmo sendo a única opção', async ({page, nuvem}) => {
    portaAntiga(nuvem);
    await carregarSn(page, null);
    await expect.poll(async () => (await parada(page)).candidatos.map(c => c.fonte), {timeout: 15_000}).toContain('porta emprestada');
    const p = await parada(page);
    expect(p.precisao).not.toBe('emprestada');
    if (p.lat != null) expect([p.lat, p.lng]).not.toEqual([PORTA.lat, PORTA.lng]);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').filter({hasText: 'Rua Inventada Teste'}).locator('.topo').click();
    await expect(page.getByRole('button', {name: /Só em Conferir: a porta de outro endereço S\/N deste CEP/})).toBeVisible();
  });
});

test.describe('a porta emprestada não ensina a porta', () => {
  test.use({permissions: ['geolocation'], geolocation: {latitude: PORTA.lat, longitude: PORTA.lng, accuracy: 6}});

  test('"Entreguei aqui" grava o GPS na chave do complemento, nunca na antiga', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await montar(page);
    const GPS = {latitude: -10.9502, longitude: -37.0500, accuracy: 6};
    await context.setGeolocation(GPS);
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect.poll(() => correcoes(nuvem).map(c => [c.chave_lugar, c.lat, c.lng])).toEqual([[PROPRIA, GPS.latitude, GPS.longitude]]);
  });

  // a passagem no pino emprestado vai, mas sem o "no pino": essa sozinha verificaria a porta (017)
  test('"Entreguei" no pino emprestado guarda a passagem sem "no pino", na chave do complemento', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await montar(page);
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="entregue"]').first().click();
    await expect.poll(async () => (await seguradas(page)).filter(o => o.tipo === 'observacao').map(o => [o.chave, !!o.noPino]))
      .toEqual([[PROPRIA, false]]);
    expect(correcoes(nuvem).map(c => c.chave_lugar)).not.toContain(GERAL);
  });
});

test.describe('arrumar o pino emprestado', () => {
  // o "Arrumar" é de toque: confirmar sem mexer é tocar no próprio pino; mudar é tocar em outro ponto
  async function marcar(page: Page, onde: {lat: number; lng: number}) {
    await aba(page, '2. Conferir');
    await linhaDe(page, 'Rua Inventada Teste', 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, onde.lat, onde.lng);
    await expect.poll(async () => (await parada(page)).precisao).toBe('manual');
  }

  test('tocar no próprio pino não grava nada, nem no celular nem na nuvem', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await marcar(page, {lat: PORTA.lat - 0.00005, lng: PORTA.lng});
    await page.waitForTimeout(1500);
    expect(correcoes(nuvem)).toEqual([]);
    expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('rota-entregas-posicoes') || '{}')))).toEqual([]);
  });

  test('tocar no próprio pino diz que ficou só nesta rota', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await marcar(page, {lat: PORTA.lat - 0.00005, lng: PORTA.lng});
    await expect(aviso(page)).toContainText('Ficou só nesta rota: é a porta de outro endereço sem número, e não vira a porta deste.');
  });

  // 21/12, no celular de teste: depois do toque que não guardou nada, o cartão dizia "Porta marcada por você" e o
  // "Desfazer a porta" mandava apagar na nuvem uma marca que nunca subiu.
  const apagados = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'DELETE');
  const cartaoDela = (page: Page) => page.locator('[data-item]').filter({hasText: 'Rua Inventada Teste'});

  test('tocar no próprio pino: o cartão não diz que marcou a porta, diz que o pino ficou só nesta rota', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await marcar(page, {lat: PORTA.lat - 0.00005, lng: PORTA.lng});
    const desfazer = cartaoDela(page).locator('[data-desfazer-porta]');
    await expect(desfazer).toContainText(/Pino posto só nesta rota às \d\d:\d\d\./);
    await expect(desfazer).not.toContainText('Porta marcada');
    await expect(desfazer.getByRole('button', {name: 'Desfazer a porta'})).toHaveCount(0);
  });

  test('tocar no próprio pino e voltar pelo cartão: o pino volta, sem pedido de apagar na nuvem', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await marcar(page, {lat: PORTA.lat - 0.00005, lng: PORTA.lng});
    await cartaoDela(page).locator('[data-desfazer-porta] button').click();
    await expect.poll(async () => (await parada(page)).precisao).toBe('emprestada');
    await page.waitForTimeout(1500);
    expect(apagados(nuvem)).toEqual([]);
  });

  test('tocar no próprio pino e voltar pelo aviso: o pino volta, sem pedido de apagar na nuvem', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    await marcar(page, {lat: PORTA.lat - 0.00005, lng: PORTA.lng});
    await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
    await expect.poll(async () => (await parada(page)).precisao).toBe('emprestada');
    await page.waitForTimeout(1500);
    expect(apagados(nuvem)).toEqual([]);
  });

  test('tocar em outro ponto grava esse ponto na chave do complemento', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    portaAntiga(nuvem);
    await carregarSn(page, PERTO);
    await expect.poll(async () => (await parada(page)).precisao, {timeout: 15_000}).toBe('emprestada');
    const OUTRO = {lat: -10.9530, lng: -37.0490};
    await marcar(page, OUTRO);
    await expect.poll(() => correcoes(nuvem).map(c => [c.chave_lugar, c.lat, c.lng])).toEqual([[PROPRIA, OUTRO.lat, OUTRO.lng]]);
  });
});

// O pacote de antes de 21/12 tem a chave antiga gravada: quem administra não grava porta nela
test.describe('a chave antiga no Admin', () => {
  test.use({papel: 'admin'});

  test('marcar pela revisão a porta de um S/N com a chave antiga é recusado, com o motivo', async ({page, nuvem}) => {
    const LUAN = {id: '00000000-0000-4000-8000-0000000000aa', nome: 'Luan Inventado', papel: 'motorista', ativo: true};
    const dia = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    nuvem.tabelas = {
      perfis: [LUAN],
      rotas: [{id: 'r-luan', motorista_id: LUAN.id, arquivo: 'Luan Inventado.xlsx', dia, criado_em: new Date(Date.now() - 200 * 60e3).toISOString(),
        perfis: {nome: LUAN.nome, papel: 'motorista'}}],
      pacotes: [{rota_id: 'r-luan', chave_lugar: GERAL, endereco: TEXTO, cep: '49000-123', parada: 2, precisao: 'planilha',
        entregue_em: null, spx_tn: null, sequencia: 1, bairro: 'Bairro Teste', lat: -10.95, lng: -37.07}],
    };
    nuvem.rpc = {posicoes: []};
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('[data-revisar="r-luan"]').click();
    await page.locator('[data-revisao-motivo="sem-porta"] > summary').click();
    page.on('dialog', d => d.accept());
    await page.locator(`[data-revisar-item="${GERAL}"] [data-revisar-marcar]`).click();
    await clicarMapa(page, -10.96, -37.06);
    await expect(aviso(page)).toContainText('a porta não é gravada nela');
    await page.waitForTimeout(1000);
    expect(correcoes(nuvem)).toEqual([]);
  });
});
