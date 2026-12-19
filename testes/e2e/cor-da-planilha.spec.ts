// Cada planilha com a sua cor (dono, 19/12): o Pedro fez três rotas num celular e deu uma cor a cada uma à mão.
// A cor vem da planilha, sem área nova, para a ordem da rota continuar a mesma.
import type {Page} from '@playwright/test';
import {abrir, aviso, expect, montar, test, verNoMapa} from './apoio';

test.use({viewport: {width: 412, height: 915}});

const VERDE = '#16a34a', AMARELO = '#ca8a04';

// a cor que o pino de uma parada mostra: no fundo, ou na borda e no número quando não é verificado
async function corDoPino(page: Page, id: string): Promise<string> {
  const pino = page.locator(`.leaflet-marker-icon .pino[data-ids~="${id}"], .leaflet-marker-icon .pino[data-ids^="${id}+"], .leaflet-marker-icon .pino[data-ids$="+${id}"]`).first();
  const estilo = (await pino.getAttribute('style')) || '';
  return [VERDE, AMARELO].find(c => estilo.includes(c)) || estilo;
}

test('duas planilhas no mesmo celular: cada uma com a sua cor no pino e no número do cartão', async ({page}) => {
  await abrir(page);
  await page.locator('#arquivo').setInputFiles(['testes/planilhas/rota-b.xlsx', 'testes/planilhas/rota-c.xlsx']);
  await expect(aviso(page)).toContainText('2 planilhas na rota, cada uma com a sua cor');
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  // a ordem da rota não muda: continua uma área só
  expect(e.areas).toHaveLength(1);
  const de = (at: string) => e.paradas.find((p: any) => p.rota === at && p.lat != null && Math.abs(p.lat) < 20);
  const b = de('ATTESTE0002'), c = de('ATTESTE0003');
  await verNoMapa(page, b.lat, b.lng, 18);
  await expect.poll(() => corDoPino(page, b.id)).toBe(VERDE);
  await verNoMapa(page, c.lat, c.lng, 18);
  await expect.poll(() => corDoPino(page, c.id)).toBe(AMARELO);

  await montar(page);
  // o número grande do cartão da próxima tem a cor da planilha dela
  const proxima = await page.evaluate(() => {
    const e = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const id = e.rota.areas[0].ordem.find((i: string) => !e.paradas.find((p: any) => p.id === i).entregue);
    return e.paradas.find((p: any) => p.id === id).rota;
  });
  const esperada = proxima === 'ATTESTE0002' ? 'rgb(22, 163, 74)' : 'rgb(202, 138, 4)';
  await expect(page.locator('[data-folha="proxima"] .grande-badge')).toHaveCSS('background-color', esperada);
});
