import {abrir, carregar, expect, montar, test, verNoMapa} from './apoio';

// Luan, 19/12, no 518 da Estrada da Jabotiana: duas entregas do mesmo número escritas de jeitos diferentes, entregues
// ali, com a porta no mesmo ponto. No zoom máximo, um pino ficava embaixo do outro e o toque abria só um ("eu aperto
// aqui e só aparece um... está debaixo no mesmo lugar"); afastando, apareciam as duas.
test.use({viewport: {width: 412, height: 915}});
const PORTA = [-10.9800, -37.0600] as const;

test('no zoom máximo, as entregues no mesmo ponto são um pino, e o toque mostra as duas', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  const [a, b] = await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const [a, b] = s.paradas;
    Object.assign(a, {lat: la, lng: ln, entregue: true, entregueEm: Date.now(), texto: 'Estrada da Jabotiana, 518, Ao lado da mercearia, CEP 49095-800'});
    Object.assign(b, {lat: la, lng: ln, entregue: true, entregueEm: Date.now(), texto: 'Rua estrada da Jabotiana, 518, Em frente a barbearia, CEP 49095-800'});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return [a.id as string, b.id as string];
  }, PORTA);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...PORTA, 21);
  // um pino com as duas, e nenhum com só uma delas embaixo
  const comAs = page.locator(`.pino[data-ids*="${a}"]`);
  await expect(comAs).toHaveCount(1);
  await expect(page.locator(`.pino[data-ids*="${b}"]`)).toHaveCount(1);
  expect((await comAs.getAttribute('data-ids'))!.split('+').sort()).toEqual([a, b].sort());
  await comAs.click();
  await expect(page.locator('[data-folha="pino"]')).toContainText('mercearia');
  await expect(page.locator('[data-folha="pino"]')).toContainText('barbearia');
});
