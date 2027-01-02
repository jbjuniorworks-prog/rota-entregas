import type {Page} from '@playwright/test';
import {abrir, carregar, expect, garantirMapa, montar, test, verNoMapa, ROTA_A} from './apoio';

// Dono, 05/12: "não foi lido o resto do endereço da pessoa pra diferenciar dos pinos verificados". A porta
// verificada do número era de outro cliente, e o "Porta errada? Estou aqui" só sabia trocar a do número para
// todos, que vira disputa no Admin. Na porta verificada de uma entrega com complemento, longe dela, o botão
// pergunta qual porta ele está marcando: só a do complemento, ou a do endereço todo. Endereço de exemplo.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});
const PINO = '[data-folha="pino"]';
const PERGUNTA = '[data-qual-porta]';
const COMPLEMENTO = 'Casa de esquina azul';

// metros a leste da porta verificada, em graus de longitude perto do equador de Aracaju (-10,9)
const aLeste = (lat: number, metros: number) => metros / (111320 * Math.cos(lat * Math.PI / 180));

async function naPortaVerificada(page: Page, context: any, {complemento = COMPLEMENTO, metros = 96} = {}) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const alvo = await page.evaluate(c => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = s.rota.areas[0].ordem[0];
    const p = s.paradas.find((x: any) => x.id === id);
    const [rua, numero, ...resto] = p.texto.split(',');
    Object.assign(p, {precisao: 'confirmado', exibido: 'Endereço verificado por 2 motoristas',
      ...(c ? {texto: [rua, numero, ' ' + c, ...resto].join(',')} : {texto: `${rua},${numero}`, bairro: ''})});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return {id: p.id, lat: p.lat, lng: p.lng, texto: p.texto};
  }, complemento);
  await page.reload();
  await abrir(page);
  const gps = {lat: +alvo.lat.toFixed(6), lng: +(alvo.lng + aLeste(alvo.lat, metros)).toFixed(6)};
  await context.setGeolocation({latitude: gps.lat, longitude: gps.lng, accuracy: 8});
  await garantirMapa(page);
  await verNoMapa(page, alvo.lat, alvo.lng, 18);
  await page.locator(`.pino[data-ids*="${alvo.id}"]`).first().click();
  await expect(page.locator(PINO)).toBeVisible();
  return {alvo, gps};
}

const dela = (page: Page, id: string) => page.evaluate(i => {
  const p = JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.id === i);
  return {lat: p.lat, lng: p.lng, precisao: p.precisao, separada: !!p.separada};
}, id);

const correcoes = (nuvem: any) => nuvem.pedidos.filter((p: any) => p.caminho === 'correcoes' && p.metodo === 'POST')
  .flatMap((p: any) => p.corpo as {chave_lugar: string; lat: number; lng: number}[]);

test('longe da porta verificada, com complemento: o "Porta errada" pergunta qual porta, sem caixa do navegador', async ({page, context}) => {
  const caixas: string[] = [];
  page.on('dialog', d => { caixas.push(d.message()); void d.dismiss(); });
  const {alvo} = await naPortaVerificada(page, context);
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  const pergunta = page.locator(PERGUNTA);
  await expect(pergunta).toBeVisible();
  await expect(pergunta.locator('h2')).toHaveText('Qual porta você está marcando?');
  await expect(pergunta).toContainText(/Você está a 9\d m da porta verificada de /);
  await expect(pergunta.locator('[data-so-esta]')).toContainText('Só "casa de esquina azul" fica aqui');
  await expect(pergunta.locator('[data-endereco-todo]')).toContainText('O endereço todo é aqui');
  // de capacete: os três cabem na tela e são grandes o bastante para o dedo
  for (const b of ['[data-so-esta]', '[data-endereco-todo]', '[data-cancelar]']) {
    const caixa = (await pergunta.locator(b).boundingBox())!;
    expect(caixa.y + caixa.height, b).toBeLessThanOrEqual(915);
    expect(caixa.height, b).toBeGreaterThanOrEqual(44);
  }
  expect(caixas, 'a pergunta é a da tela, não a do navegador').toEqual([]);
  expect(await dela(page, alvo.id), 'nada muda antes da resposta').toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
});

test('"Só esta fica aqui": a porta do complemento onde ele está, e nenhuma correção na do número', async ({page, context, nuvem}) => {
  page.on('dialog', d => void d.accept());
  const {alvo, gps} = await naPortaVerificada(page, context);
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await page.locator(`${PERGUNTA} [data-so-esta]`).click();
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: gps.lat, lng: gps.lng, separada: true});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes(nuvem).every((c: any) => c.chave_lugar.endsWith('|casa de esquina azul')), JSON.stringify(correcoes(nuvem))).toBe(true);
  await expect(page.locator('#status')).toContainText('continua a mesma para os outros clientes');
});

test('"O endereço todo é aqui": a correção vai para a porta do número, como antes', async ({page, context, nuvem}) => {
  page.on('dialog', d => void d.accept());
  const {alvo, gps} = await naPortaVerificada(page, context);
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await page.locator(`${PERGUNTA} [data-endereco-todo]`).click();
  await expect.poll(() => dela(page, alvo.id)).toEqual({lat: gps.lat, lng: gps.lng, precisao: 'manual', separada: false});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes(nuvem).some((c: any) => c.chave_lugar.includes('casa de esquina azul')), JSON.stringify(correcoes(nuvem))).toBe(false);
});

test('Cancelar: a porta verificada fica onde estava', async ({page, context}) => {
  const {alvo} = await naPortaVerificada(page, context);
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await page.locator(`${PERGUNTA} [data-cancelar]`).click();
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(await dela(page, alvo.id)).toEqual({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado', separada: false});
});

test('sem complemento não há o que separar: a pergunta de antes', async ({page, context}) => {
  const caixas: string[] = [];
  page.on('dialog', d => { caixas.push(d.message()); void d.dismiss(); });
  await naPortaVerificada(page, context, {complemento: ''});
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await expect.poll(() => caixas.length).toBe(1);
  expect(caixas[0]).toMatch(/^Mudar a porta verificada de /);
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
});

// a 10 m é a mesma casa: ele só está chegando o pino para a frente da porta, como o Luan no José Faustino 66 (16/12)
test('perto da porta verificada: a pergunta de antes', async ({page, context}) => {
  const caixas: string[] = [];
  page.on('dialog', d => { caixas.push(d.message()); void d.dismiss(); });
  await naPortaVerificada(page, context, {metros: 10});
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await expect.poll(() => caixas.length).toBe(1);
  expect(caixas[0]).toMatch(/^Mudar a porta verificada de /);
  await expect(page.locator(PERGUNTA)).toHaveCount(0);
});

// Luan, 16/12, José Faustino 65: o cliente novo morava na casa a 24 m da porta verificada do outro, e até 30 m o app
// trocava a porta do número sem perguntar
test('a 24 m da porta verificada, com complemento: pergunta qual porta', async ({page, context}) => {
  const caixas: string[] = [];
  page.on('dialog', d => { caixas.push(d.message()); void d.dismiss(); });
  await naPortaVerificada(page, context, {metros: 24});
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await expect(page.locator(PERGUNTA)).toContainText(/Você está a 2\d m da porta verificada de /);
  expect(caixas).toEqual([]);
});

// Ele percebe que era outro cliente depois de entregar (Luan, 16/12): a entregue na porta verificada do número
// oferece separar. Se o "Porta errada" do dia tinha mudado a porta do número, ela sai da nuvem.
async function entregueNaVerificada(page: Page, context: any, {complemento, portaErrada = false}: {complemento?: string; portaErrada?: boolean} = {}) {
  const r = await naPortaVerificada(page, context, {metros: 24, ...(complemento != null ? {complemento} : {})});
  if (portaErrada) {
    await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
    await page.locator(`${PERGUNTA} [data-endereco-todo]`).click();
    await expect.poll(() => dela(page, r.alvo.id)).toMatchObject({lat: r.gps.lat, lng: r.gps.lng});
  }
  await page.locator(`${PINO} [data-acao="entregue"]`).click();
  await expect(page.locator('#status')).toContainText('Entregue');
  await verNoMapa(page, r.gps.lat, r.gps.lng, 18);
  await page.locator(`.pino[data-ids*="${r.alvo.id}"]`).first().click();
  await expect(page.locator(PINO)).toContainText('Entregue');
  return r;
}

test('entregue na porta verificada, com complemento: "Era outro cliente?" separa onde ele está', async ({page, context, nuvem}) => {
  page.on('dialog', d => void d.accept());
  const {alvo, gps} = await entregueNaVerificada(page, context);
  await page.locator(`${PINO} [data-outro-cliente]`).click();
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: gps.lat, lng: gps.lng, separada: true});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes(nuvem).every((c: any) => c.chave_lugar.endsWith('|casa de esquina azul')), JSON.stringify(correcoes(nuvem))).toBe(true);
  await expect(page.locator('#status')).toContainText('continua a mesma para os outros clientes');
});

test('"Era outro cliente?" depois do "Porta errada": a porta que ele pôs no número sai da nuvem', async ({page, context, nuvem}) => {
  page.on('dialog', d => void d.accept());
  await entregueNaVerificada(page, context, {portaErrada: true});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  await page.locator(`${PINO} [data-outro-cliente]`).click();
  await expect.poll(() => nuvem.pedidos.filter((p: any) => p.caminho === 'correcoes' && p.metodo === 'DELETE').length, {timeout: 20_000}).toBeGreaterThan(0);
});

test('entregue sem complemento: nada para separar', async ({page, context}) => {
  await entregueNaVerificada(page, context, {complemento: ''});
  await expect(page.locator(`${PINO} [data-outro-cliente]`)).toHaveCount(0);
});

// Dono, 06/12, na rua: o pino era a porta verificada de outro cliente do mesmo número, a 3,4 km. Longe assim o
// "Porta errada" oferece o "Pôr o pino aqui", e esse botão só perguntava "Mudar a porta verificada?": a marca dele
// foi para a porta do número e levou junto a do outro cliente. Com complemento, ele pergunta qual porta, como perto.
async function deLonge(page: Page, context: any) {
  const caixas: string[] = [];
  page.on('dialog', d => { caixas.push(d.message()); void d.accept(); });
  const r = await naPortaVerificada(page, context, {metros: 3400});
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  await page.locator('#status [data-extra]').filter({hasText: 'Pôr o pino aqui'}).click();
  return {...r, caixas};
}

test('a 3,4 km da porta verificada, com complemento: o "Pôr o pino aqui" pergunta qual porta', async ({page, context, nuvem}) => {
  const {alvo, gps, caixas} = await deLonge(page, context);
  const pergunta = page.locator(PERGUNTA);
  await expect(pergunta).toBeVisible();
  await expect(pergunta).toContainText('Você está a 3,4 km da porta verificada de ');
  expect(caixas, 'sem o "Mudar a porta verificada?" do navegador').toEqual([]);
  await pergunta.locator('[data-so-esta]').click();
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: gps.lat, lng: gps.lng, separada: true});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes(nuvem).every((c: any) => c.chave_lugar.endsWith('|casa de esquina azul')), JSON.stringify(correcoes(nuvem))).toBe(true);
});

// A resposta "o endereço todo" de longe põe o pino ali, sem voltar para o aviso de longe demais.
test('a 3,4 km, "O endereço todo é aqui": o pino vai para onde ele está, na porta do número', async ({page, context, nuvem}) => {
  const {alvo, gps} = await deLonge(page, context);
  await page.locator(`${PERGUNTA} [data-endereco-todo]`).click();
  await expect.poll(() => dela(page, alvo.id)).toMatchObject({lat: gps.lat, lng: gps.lng, separada: false});
  await expect.poll(() => correcoes(nuvem).length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes(nuvem).some((c: any) => c.chave_lugar.includes('casa de esquina azul')), JSON.stringify(correcoes(nuvem))).toBe(false);
});
