import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, expect, montar, test, ROTA_A} from './apoio';

// A Travessa Cruzeiro do Sul 460 (dono, 12/12): o Entreguei da conta de quem administra gravou a porta a ~600 m da
// casa, e ela passava na frente de tudo. Desde a 042 o banco sabe quais correções saíram do Entreguei (`da_entrega`):
// a de quem administra vale como a de um motorista. As marcas de propósito continuam saindo sem ela.
type Gravada = {id: string; lat: number; lng: number; entregue: boolean};
const estado = (page: Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!) as {paradas: Gravada[]; rota: {areas: {ordem: string[]}[]}});
async function proxima(page: Page): Promise<Gravada> {
  const e = await estado(page);
  const id = e.rota.areas.flatMap(a => a.ordem).find(i => !e.paradas.find(p => p.id === i)!.entregue)!;
  return e.paradas.find(p => p.id === id)!;
}
const aNorte = (p: {lat: number; lng: number}, metros: number) => ({latitude: p.lat + metros / 111320, longitude: p.lng, accuracy: 4});
type Correcao = {chave_lugar: string; lat: number; lng: number; da_entrega?: boolean};
const correcoes = (nuvem: {pedidos: {caminho: string; metodo: string; corpo: unknown}[]}) =>
  nuvem.pedidos.filter(p => p.caminho === 'correcoes' && p.metodo === 'POST').map(p => p.corpo as Correcao);

test.describe('a correção que sai do Entreguei', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 4}});

  test('o Entreguei aqui manda a correção marcada como da entrega', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 10));
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect(aviso(page)).toContainText('com a porta marcada aqui');
    await expect.poll(() => correcoes(nuvem).length).toBe(1);
    expect(correcoes(nuvem)[0]).toMatchObject({da_entrega: true});
  });

  test('o Pino errado? Estou aqui é de propósito: sai sem a marca da entrega', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 10));
    await page.waitForTimeout(5500);
    await page.getByRole('button', {name: 'Pino errado? Estou aqui'}).click();
    await expect.poll(() => correcoes(nuvem).length).toBe(1);
    expect(correcoes(nuvem)[0]).not.toHaveProperty('da_entrega');
  });
});
