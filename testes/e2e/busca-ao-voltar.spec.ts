import type {BrowserContext, Page} from '@playwright/test';
import {abrir, aba, aviso, carregar, clicarMapa, colar, expect, linhaDe, test, ROTA_A} from './apoio';

// Dono, 23/12: a parada que ficou "pendente" por falta de rede só se resolvia se alguém tocasse em "Buscar sem posição",
// em Conferir, e é pouco provável que o motorista faça isso depois do dia. Quando a rede volta, o app busca sozinho, com
// limites: só a que ficou pendente porque a busca não respondeu, nunca a porta marcada ou verificada; uma vez por volta
// da rede; poucas tentativas por parada. Endereços inventados.
const COLADA = 'Avenida Inventada das Flores 1500';
const ACHADA = {lat: -10.958, lng: -37.048};
const NAO_EXISTE = 'Rua Inventada Que Não Existe, 5';

test.use({viewport: {width: 412, height: 915}});

// A busca do mapa: fora do ar enquanto `semRede`, e depois responde o endereço ou nada. Conta os pedidos de busca das
// paradas feitos com rede.
function buscaDoMapa(page: Page, resposta: 'acha' | 'vazio' | 'falha') {
  const b = {semRede: false, pedidos: 0};
  void page.route('**://nominatim.openstreetmap.org/**', r => {
    // só a busca das paradas inventadas: o app também pergunta pelo centro de bairro, e isso não é buscar a parada
    if (b.semRede || !/Inventada/.test(new URL(r.request().url()).searchParams.get('q') || '')) return r.abort();
    b.pedidos++;
    if (resposta === 'falha') return r.abort();
    return r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
      body: JSON.stringify(resposta === 'vazio' ? [] : [{lat: String(ACHADA.lat), lon: String(ACHADA.lng), display_name: 'Avenida Inventada das Flores, Aracaju',
        category: 'highway', addresstype: 'road', address: {road: 'Avenida Inventada das Flores', city: 'Aracaju', state: 'Sergipe'}}])});
  });
  return b;
}

async function semRede(context: BrowserContext, b: {semRede: boolean}) {
  b.semRede = true;
  await context.setOffline(true);
}
async function redeDeVolta(context: BrowserContext, b: {semRede: boolean}) {
  b.semRede = false;
  await context.setOffline(false);
}

const parada = (page: Page, inicio: string) => page.evaluate(t => {
  const p = JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: {texto: string}) => x.texto.startsWith(t));
  return p && {lat: p.lat as number | null, lng: p.lng as number | null, precisao: p.precisao as string};
}, inicio);

// o endereço colado sem rede: a busca não responde, e ele fica pendente, sem posição
async function colarSemRede(page: Page, context: BrowserContext, b: {semRede: boolean}) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await semRede(context, b);
  await colar(page);
  await page.getByLabel(/Endereços da área/).fill(COLADA);
  await page.getByRole('button', {name: /^Adicionar em/}).click();
  await expect(aviso(page)).toContainText('falharam', {timeout: 30_000});
  expect(await parada(page, COLADA)).toMatchObject({lat: null, precisao: 'pendente'});
}

// uma entrega com a posição da planilha, editada sem rede: fica pendente, com o pino de antes
async function editarSemRede(page: Page, context: BrowserContext, b: {semRede: boolean}) {
  await abrir(page);
  await carregar(page, ROTA_A);
  const texto = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas
    .find((x: {precisao: string; texto: string}) => x.precisao === 'planilha')!.texto as string);
  const inicio = texto.split(',').slice(0, 2).join(',');
  const antes = (await parada(page, inicio))!;
  await aba(page, '2. Conferir');
  await semRede(context, b);
  page.on('dialog', d => d.type() === 'prompt' ? d.accept(NAO_EXISTE) : d.dismiss());
  await linhaDe(page, inicio, 'Editar').getByRole('button', {name: 'Editar'}).click();
  await expect(aviso(page)).toContainText('Falhou');
  expect(await parada(page, NAO_EXISTE)).toMatchObject({lat: antes.lat, lng: antes.lng, precisao: 'pendente'});
  return antes;
}

test('a colada sem rede é buscada sozinha quando a rede volta, e o pino entra', async ({page, context}) => {
  const b = buscaDoMapa(page, 'acha');
  await colarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await expect.poll(() => parada(page, COLADA), {timeout: 20_000}).toMatchObject({...ACHADA, precisao: expect.not.stringMatching(/^pendente$/)});
});

test('a editada sem rede, buscada sozinha sem achar, fica com o pino de antes e continua pendente', async ({page, context}) => {
  const b = buscaDoMapa(page, 'vazio');
  const antes = await editarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await expect.poll(() => b.pedidos, {timeout: 20_000}).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  expect(await parada(page, NAO_EXISTE)).toEqual({lat: antes.lat, lng: antes.lng, precisao: 'pendente'});
});

test('depois da busca sozinha sem achar, o "Buscar sem posição" continua buscando', async ({page, context}) => {
  const b = buscaDoMapa(page, 'vazio');
  await editarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await expect.poll(() => b.pedidos, {timeout: 20_000}).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  const sozinha = b.pedidos;
  await page.getByRole('button', {name: 'Buscar 1 sem posição'}).click();
  await expect.poll(() => b.pedidos, {timeout: 20_000}).toBeGreaterThan(sozinha);
});

test('a porta marcada pelo motorista, editada sem rede, não é buscada sozinha quando a rede volta', async ({page, context}) => {
  const b = buscaDoMapa(page, 'acha');
  await abrir(page);
  await carregar(page, ROTA_A);
  await aba(page, '2. Conferir');
  await linhaDe(page, 'Rua D, 49', 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
  await clicarMapa(page, -10.9605, -37.0455);
  await expect(aviso(page)).toContainText('Local definido');
  const antes = (await parada(page, 'Rua D, 49'))!;
  expect(antes.precisao).toBe('manual');
  await semRede(context, b);
  page.on('dialog', d => d.type() === 'prompt' ? d.accept(NAO_EXISTE) : d.dismiss());
  await linhaDe(page, 'Rua D, 49', 'Editar').getByRole('button', {name: 'Editar'}).click();
  await expect(aviso(page)).toContainText('Falhou');
  await redeDeVolta(context, b);
  await page.waitForTimeout(9000);
  expect(b.pedidos, 'nenhuma busca sozinha').toBe(0);
  expect(await parada(page, NAO_EXISTE)).toEqual({lat: antes.lat, lng: antes.lng, precisao: 'pendente'});
});

test('o sinal que vai e volta muitas vezes não martela a busca: poucas tentativas por parada', async ({page, context}) => {
  test.setTimeout(120_000);
  const b = buscaDoMapa(page, 'falha');
  await colarSemRede(page, context, b);
  const depois: number[] = [];
  for (let i = 0; i < 5; i++) {
    await redeDeVolta(context, b);
    await page.waitForTimeout(9000);
    depois.push(b.pedidos);
    await semRede(context, b);
  }
  expect(depois[2], 'as primeiras voltas tentam').toBeGreaterThan(depois[1]);
  expect(depois.slice(3), 'passado o limite, não tenta mais').toEqual([depois[2], depois[2]]);
});

test('a rede que oscila depressa conta como uma volta só', async ({page, context}) => {
  const b = buscaDoMapa(page, 'falha');
  await colarSemRede(page, context, b);
  // a primeira volta, sozinha: quantos pedidos dá uma tentativa
  await redeDeVolta(context, b);
  await page.waitForTimeout(9000);
  const umaTentativa = b.pedidos;
  expect(umaTentativa).toBeGreaterThan(0);
  await semRede(context, b);
  // três voltas em um segundo
  for (let i = 0; i < 3; i++) {
    await redeDeVolta(context, b);
    await page.waitForTimeout(150);
    if (i < 2) await semRede(context, b);
  }
  await page.waitForTimeout(9000);
  expect(b.pedidos - umaTentativa).toBe(umaTentativa);
});

test('a colada sem rede, buscada sozinha sem achar, continua pendente para o "Buscar sem posição"', async ({page, context}) => {
  const b = buscaDoMapa(page, 'vazio');
  await colarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await expect.poll(() => b.pedidos, {timeout: 20_000}).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  expect(await parada(page, COLADA)).toEqual({lat: null, lng: null, precisao: 'pendente'});
  await aba(page, '2. Conferir');
  await expect(page.getByRole('button', {name: 'Buscar 1 sem posição'})).toBeVisible();
});

test('a que a busca sozinha não achou não é buscada sozinha de novo na próxima volta da rede', async ({page, context}) => {
  const b = buscaDoMapa(page, 'vazio');
  await colarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await expect.poll(() => b.pedidos, {timeout: 20_000}).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  const depoisDaPrimeira = b.pedidos;
  await semRede(context, b);
  await redeDeVolta(context, b);
  await page.waitForTimeout(9000);
  expect(b.pedidos).toBe(depoisDaPrimeira);
});

test('a rede que volta por 2 s e cai de novo não gasta tentativa: a busca espera a rede firmar', async ({page, context}) => {
  const b = buscaDoMapa(page, 'vazio');
  await colarSemRede(page, context, b);
  await redeDeVolta(context, b);
  await page.waitForTimeout(2000);
  await semRede(context, b);
  await page.waitForTimeout(8000);
  expect(b.pedidos).toBe(0);
});
