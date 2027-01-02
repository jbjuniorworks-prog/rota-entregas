import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, expect, montar, paraABase, test, ROTA_A, type NuvemFalsa} from './apoio';

// Dono, 09/12: "uma cliente me mandou a localização do trabalho dela". Levar o pino até lá gravava o trabalho
// como a porta do endereço (corrigirPosicao → memoria.lembrar), e o próximo pacote da casa ia para o trabalho.
// Medido em 09/12: pino levado a 300 m ou mais de uma porta verificada, uns 5 por semana na frota toda. Ali o
// app pergunta se é só esta entrega, hoje, ou se a porta do endereço mudou. Abaixo disso, como antes.
// Endereços e pontos de exemplo, da planilha de teste.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});
const PERGUNTA = '[data-so-hoje]';

type Gravada = {id: string; texto: string; lat: number; lng: number; entregue: boolean; precisao: string; soHoje?: unknown};
const estado = (page: Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!) as {paradas: Gravada[]; rota: {areas: {ordem: string[]}[]}});
const dela = async (page: Page, id: string) => (await estado(page)).paradas.find(p => p.id === id)!;
const enviados = (nuvem: NuvemFalsa, caminho: string) => nuvem.pedidos.filter(p => p.caminho === caminho && p.metodo === 'POST');
const lembradas = (page: Page) => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('rota-entregas-posicoes') || '{}')).length);
const aNorte = (p: {lat: number; lng: number}, metros: number) => ({lat: +(p.lat + metros / 111320).toFixed(6), lng: +p.lng.toFixed(6)});

// A próxima da rota com a porta verificada, como a nuvem a entrega.
async function comPortaVerificada(page: Page, {verificada = true} = {}): Promise<Gravada> {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const alvo = await page.evaluate(v => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = s.rota.areas[0].ordem[0];
    const p = s.paradas.find((x: any) => x.id === id);
    if (v) Object.assign(p, {precisao: 'confirmado', exibido: 'Endereço verificado: 2 entregas feitas aqui'});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return p;
  }, verificada);
  await page.reload();
  await abrir(page);
  return alvo;
}

// A localização que a cliente mandou pelo WhatsApp, compartilhada para o app (o caminho do dia 09/12).
async function receberLocal(page: Page, alvo: Gravada, metros: number) {
  page.on('dialog', d => void d.accept());
  const local = aNorte(alvo, metros);
  await page.evaluate(async t => { const c = await caches.open('compartilhado'); await c.put('./compartilhado/texto', new Response(t)); },
    `https://maps.google.com/maps?q=${local.lat}%2C${local.lng}&z=17&hl=pt-BR`);
  await page.goto('./?compartilhado=1');
  await page.locator(`[data-local-recebido] button[data-ids="${alvo.id}"]`).click();
  return local;
}

test('a 500 m da porta verificada, o local recebido pergunta se é só hoje, e nada muda antes da resposta', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  await receberLocal(page, alvo, 500);
  const pergunta = page.locator(PERGUNTA);
  await expect(pergunta).toBeVisible();
  await expect(pergunta).toContainText(/(49\d|50\d) m da porta verificada/);
  for (const b of ['[data-so-hoje-sim]', '[data-mudar-porta]', '[data-cancelar]']) {
    const caixa = (await pergunta.locator(b).boundingBox())!;
    expect(caixa.y + caixa.height, b).toBeLessThanOrEqual(915);
    expect(caixa.height, b).toBeGreaterThanOrEqual(44);
  }
  expect(await dela(page, alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
  await page.waitForTimeout(800);
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
});

test('"Só esta entrega, hoje": o pino vai para o local, e a porta do endereço não sobe nem fica lembrada', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  const local = await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await expect.poll(async () => { const p = await dela(page, alvo.id); return {lat: p.lat, lng: p.lng}; }).toEqual(local);
  await expect(aviso(page)).toContainText('Só hoje');
  await page.waitForTimeout(1500);
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
  expect(await lembradas(page)).toBe(0);
});

// A entrega no trabalho, com o GPS lá, mandava a passagem com a chave da casa: a porta da casa aprendia o trabalho.
test('entregue no lugar de hoje, a passagem não vai para a porta do endereço', async ({page, context, nuvem}) => {
  await page.clock.install();
  const alvo = await comPortaVerificada(page);
  const local = await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await context.setGeolocation({latitude: local.lat, longitude: local.lng, accuracy: 4});
  await page.waitForTimeout(5500);
  // o local recebido abre o cartão do pino dela
  await page.locator('[data-folha="pino"]').getByRole('button', {name: 'Entreguei', exact: true}).click();
  await expect(page.locator('.resumo')).toContainText('1 de 10 entregas');
  await page.clock.fastForward('11:00');
  await page.waitForTimeout(1500);
  expect(enviados(nuvem, 'observacoes')).toEqual([]);
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
});

// Para saber nas próximas semanas quantas vezes por semana, e se a mesma casa pede de novo.
test('"Só hoje" é contado, com a chave do endereço e a distância', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await expect.poll(() => enviados(nuvem, 'rpc/registrar_so_hoje').length, {timeout: 20_000}).toBe(1);
  const corpo = enviados(nuvem, 'rpc/registrar_so_hoje')[0].corpo as Record<string, unknown>;
  expect(corpo.chave_lugar_).toMatch(/^\d{8}\|/);
  expect('chave_unidade_' in corpo).toBe(true);
  expect(corpo.metros_).toBeGreaterThanOrEqual(495);
  expect(corpo.metros_).toBeLessThanOrEqual(505);
});

test('"Mudar a porta do endereço": a correção sobe como antes', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  const local = await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-mudar-porta]`).click();
  await expect.poll(async () => { const p = await dela(page, alvo.id); return {lat: p.lat, lng: p.lng}; }).toEqual(local);
  await expect.poll(() => enviados(nuvem, 'correcoes').length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(enviados(nuvem, 'rpc/registrar_so_hoje')).toEqual([]);
});

test('Cancelar: o pino fica na porta verificada', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-cancelar]`).click();
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await dela(page, alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
});

// Ajuste de portão, de lado da rua: o de todo dia, sem pergunta.
test('a 100 m da porta verificada não pergunta: a correção sobe como antes', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  const local = await receberLocal(page, alvo, 100);
  await expect.poll(async () => { const p = await dela(page, alvo.id); return {lat: p.lat, lng: p.lng}; }).toEqual(local);
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await expect.poll(() => enviados(nuvem, 'correcoes').length, {timeout: 20_000}).toBeGreaterThan(0);
});

// Sem porta verificada não há o que proteger: é o pino da planilha sendo consertado.
test('sem porta verificada não pergunta, nem a 500 m', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page, {verificada: false});
  const local = await receberLocal(page, alvo, 500);
  await expect.poll(async () => { const p = await dela(page, alvo.id); return {lat: p.lat, lng: p.lng}; }).toEqual(local);
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await expect.poll(() => enviados(nuvem, 'correcoes').length, {timeout: 20_000}).toBeGreaterThan(0);
});

// O "Entreguei aqui" marca a porta onde o GPS está: no lugar de hoje, ele levaria o trabalho para a porta da casa.
test('"Entreguei aqui" no lugar de hoje entrega sem marcar a porta', async ({page, context, nuvem}) => {
  await page.clock.install();
  const alvo = await comPortaVerificada(page);
  const local = await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await context.setGeolocation({latitude: local.lat, longitude: local.lng, accuracy: 4});
  await page.waitForTimeout(5500);
  await page.locator('[data-folha="pino"]').getByRole('button', {name: 'Entreguei aqui'}).click();
  await expect(aviso(page)).toContainText('a porta do endereço não muda');
  await page.clock.fastForward('11:00');
  await page.waitForTimeout(1500);
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
  expect(enviados(nuvem, 'observacoes')).toEqual([]);
  expect(await lembradas(page)).toBe(0);
});

// Ajustar o lugar de hoje (a portaria do trabalho, do outro lado) continua sendo só hoje, sem perguntar de novo.
test('mexer de novo no pino de hoje continua só hoje', async ({page, nuvem}) => {
  const alvo = await comPortaVerificada(page);
  await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  const outro = await receberLocal(page, alvo, 900);
  await expect.poll(async () => { const p = await dela(page, alvo.id); return {lat: p.lat, lng: p.lng}; }).toEqual(outro);
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await page.waitForTimeout(1500);
  expect(enviados(nuvem, 'correcoes')).toEqual([]);
  expect(await lembradas(page)).toBe(0);
});

test('o Desfazer do aviso volta o pino para a porta verificada', async ({page}) => {
  const alvo = await comPortaVerificada(page);
  await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await page.locator('#status').getByRole('button', {name: 'Desfazer'}).click();
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
  expect((await dela(page, alvo.id)).soHoje).toBeUndefined();
});

// Revisão de 01/01: o mesmo defeito do #226, no caminho do "Só hoje". Levar o pino a 500 m liga o aviso "Uma posição
// mudou muito", e o Desfazer devolvia o pino à porta e ligava o aviso de novo.
test('o Desfazer do "Só hoje" tira o aviso de posição que o movimento ligou', async ({page}) => {
  const MUITO = 'Uma posição mudou muito depois de montar a rota';
  const alvo = await comPortaVerificada(page);
  const proxima = page.locator('[data-folha="proxima"]');
  await expect(proxima).toContainText(alvo.texto);
  await expect(proxima).not.toContainText(MUITO);
  await receberLocal(page, alvo, 500);
  await page.locator(`${PERGUNTA} [data-so-hoje-sim]`).click();
  await expect(aviso(page)).toContainText('Só hoje');
  await paraABase(page);
  await expect(proxima).toContainText(MUITO);

  await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
  await expect(aviso(page)).toContainText('Pino de volta na porta do endereço.');
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
  await expect(proxima).toContainText(alvo.texto);
  await expect(proxima).not.toContainText(MUITO);
  await expect(proxima).not.toContainText('As posições mudaram depois de montar a rota');
});
