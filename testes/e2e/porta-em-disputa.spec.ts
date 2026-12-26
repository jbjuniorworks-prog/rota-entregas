import type {Page} from '@playwright/test';
import {abrir, carregar, expect, garantirMapa, montar, test, verNoMapa, ROTA_A} from './apoio';

// Estrada Aguachuma, 66 (Luan, 18/12): a porta verificada estava a 750 m da casa. Ele tocou "Porta errada? Estou
// aqui" na casa certa e depois "Entreguei aqui", e o aviso disse "Vai para os outros motoristas como porta
// confirmada". Na nuvem a marca de motorista longe da porta verificada é disputa (030): para os outros, a porta
// continuou a de antes até o dono decidir. Endereço de exemplo.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: 0, longitude: 0, accuracy: 8}});
const PINO = '[data-folha="pino"]';
const aLeste = (lat: number, metros: number) => metros / (111320 * Math.cos(lat * Math.PI / 180));

async function entregueAquiDepoisDoPortaErrada(page: Page, context: any) {
  page.on('dialog', d => void d.accept());
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const alvo = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = s.rota.areas[0].ordem[0];
    const p = s.paradas.find((x: any) => x.id === id);
    Object.assign(p, {precisao: 'confirmado', exibido: 'Endereço verificado por 2 motoristas'});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return {id: p.id, lat: p.lat, lng: p.lng};
  });
  await page.reload();
  await abrir(page);
  const gps = {lat: +alvo.lat.toFixed(6), lng: +(alvo.lng + aLeste(alvo.lat, 96)).toFixed(6)};
  await context.setGeolocation({latitude: gps.lat, longitude: gps.lng, accuracy: 8});
  await garantirMapa(page);
  await verNoMapa(page, alvo.lat, alvo.lng, 18);
  await page.locator(`.pino[data-ids*="${alvo.id}"]`).first().click();
  await page.locator(`${PINO} [data-acao="porta-errada"]`).click();
  // com complemento vem a pergunta de qual porta, depois do GPS: a dele é a do endereço todo, como a do Luan
  const lng = () => page.evaluate(i => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.id === i).lng, alvo.id);
  await expect.poll(async () => {
    const todo = page.locator('[data-qual-porta] [data-endereco-todo]');
    if (await todo.isVisible()) await todo.click();
    return lng();
  }).toBe(gps.lng);
  await verNoMapa(page, gps.lat, gps.lng, 18);
  if (!await page.locator(`${PINO} [data-acao="aqui"]`).isVisible()) await page.locator(`.pino[data-ids*="${alvo.id}"]`).first().click();
  await page.locator(`${PINO} [data-acao="aqui"]`).click();
}

test('motorista: o "Entreguei aqui" depois de tirar a porta verificada do lugar diz que vai para o dono conferir', async ({page, context}) => {
  await entregueAquiDepoisDoPortaErrada(page, context);
  await expect(page.locator('#status')).toContainText('Vai para o dono conferir');
  await expect(page.locator('#status')).not.toContainText('porta confirmada');
});

test.describe('quem administra', () => {
  test.use({papel: 'admin'});
  test('a marca dele vale para todos: "porta confirmada", como antes', async ({page, context}) => {
    await entregueAquiDepoisDoPortaErrada(page, context);
    await expect(page.locator('#status')).toContainText('Vai para os outros motoristas como porta confirmada');
  });
});
