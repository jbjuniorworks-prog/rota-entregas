import type {Page} from '@playwright/test';
import {abrir, carregar, expect, garantirMapa, montar, test, verNoMapa, ROTA_A} from './apoio';

// Dono, 01/12: entregou no número de uma porta verificada que era de outro cliente, certa, e a dele ficava
// 96 m adiante ("separa essa que marquei agora, para não perder a outra que é certa"; "é bom termos essa
// função na rua também"). O "Outra porta deste número? Separar aqui" grava a porta do complemento onde ele está
// e deixa a do número. Endereço e complemento de exemplo.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});
const PINO = '[data-folha="pino"]';
const COMPLEMENTO = 'Casa de esquina azul';

async function naOutraPorta(page: Page, context: any) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const alvo = await page.evaluate(c => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = s.rota.areas[0].ordem[0];
    const p = s.paradas.find((x: any) => x.id === id);
    // a porta verificada do número, e um complemento que diz qual é a casa desta entrega
    const [rua, numero, ...resto] = p.texto.split(',');
    Object.assign(p, {precisao: 'confirmado', exibido: 'Endereço verificado por 2 motoristas', texto: [rua, numero, ' ' + c, ...resto].join(',')});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return {id: p.id, lat: p.lat, lng: p.lng, texto: p.texto};
  }, COMPLEMENTO);
  await page.reload();
  await abrir(page);
  // ele está 96 m a leste da porta verificada
  const gps = {lat: +alvo.lat.toFixed(6), lng: +(alvo.lng + 0.00088).toFixed(6)};
  await context.setGeolocation({latitude: gps.lat, longitude: gps.lng, accuracy: 8});
  await garantirMapa(page);
  await verNoMapa(page, alvo.lat, alvo.lng, 18);
  await page.locator(`.pino[data-ids*="${alvo.id}"]`).first().click();
  await expect(page.locator(PINO)).toBeVisible();
  return {alvo, gps};
}

test('separar aqui: a porta do complemento fica onde ele está, e a do número não muda', async ({page, context, nuvem}) => {
  const perguntas: string[] = [];
  page.on('dialog', d => { perguntas.push(d.message()); void d.accept(); });
  const {alvo, gps} = await naOutraPorta(page, context);
  await page.locator(`${PINO} [data-acao="outra-porta"]`).click();
  const dela = () => page.evaluate(i => {
    const p = JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.id === i);
    return {lat: p.lat, lng: p.lng, separada: !!p.separada};
  }, alvo.id);
  await expect.poll(dela).toEqual({lat: gps.lat, lng: gps.lng, separada: true});
  expect(perguntas[0]).toContain(`A entrada "casa de esquina azul"`);
  expect(perguntas[0]).toContain('A porta verificada do número continua a mesma');
  // na nuvem, a correção vai para a chave do complemento; nenhuma para a do número
  const correcoes = () => nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'POST')
    .flatMap(p => p.corpo as {chave_lugar: string; lat: number; lng: number}[]);
  await expect.poll(() => correcoes().length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes().every(c => c.chave_lugar.endsWith('|casa de esquina azul')), JSON.stringify(correcoes())).toBe(true);
  expect(correcoes()[0]).toMatchObject({lat: gps.lat, lng: gps.lng});
});

// A 042 tira o peso de quem administra da correção do Entreguei. O "Separar aqui" é de propósito: sai sem a marca.
test('separar aqui é de propósito: a correção sai sem a marca da entrega', async ({page, context, nuvem}) => {
  page.on('dialog', d => void d.accept());
  await naOutraPorta(page, context);
  await page.locator(`${PINO} [data-acao="outra-porta"]`).click();
  const correcoes = () => nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'POST')
    .flatMap(p => p.corpo as {chave_lugar: string; da_entrega?: boolean}[]);
  await expect.poll(() => correcoes().length, {timeout: 20_000}).toBeGreaterThan(0);
  expect(correcoes()[0]).not.toHaveProperty('da_entrega');
});

test('sem complemento não há outra porta: o botão não aparece', async ({page, context}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const alvo = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = s.rota.areas[0].ordem[0];
    const p = s.paradas.find((x: any) => x.id === id);
    const [rua, numero] = p.texto.split(',');
    Object.assign(p, {precisao: 'confirmado', texto: `${rua},${numero}`, bairro: ''});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return {id: p.id, lat: p.lat, lng: p.lng};
  });
  await page.reload();
  await abrir(page);
  await context.setGeolocation({latitude: alvo.lat, longitude: alvo.lng, accuracy: 8});
  await garantirMapa(page);
  await verNoMapa(page, alvo.lat, alvo.lng, 18);
  await page.locator(`.pino[data-ids*="${alvo.id}"]`).first().click();
  await expect(page.locator(`${PINO} [data-acao="porta-errada"]`)).toBeVisible();
  await expect(page.locator(`${PINO} [data-acao="outra-porta"]`)).toHaveCount(0);
});
