import type {Page} from '@playwright/test';
import {abrir, aba, carregar, clicarMapa, garantirMapa, linhaDe, montar, verNoMapa, test, expect, ROTA_A} from './apoio';

// Dono, 15/11: duas casas uma em frente à outra viraram um pino só, e nenhum zoom separava ("pra
// arrumar é um saco"). No zoom máximo, cada endereço tem o seu pino.
const PINO = '[data-folha="pino"]';
const UMA = 'Avenida Central, 1500';
const OUTRA = 'Travessa Um, 45';
const AQUI = [-10.9640, -37.0430] as const;
// a 1,5 m: o pino de uma cobre o da outra até no zoom máximo
const QUASE = [-10.96401, -37.04301] as const;

const idDe = (page: Page, texto: string) => page.evaluate(t =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((p: {texto: string}) => p.texto.startsWith(t)).id as string, texto);

test.describe('no zoom máximo, casa diferente não divide pino', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('duas casas quase no mesmo ponto: um pino em qualquer zoom, e o cartão com cada uma e o seu Arrumar', async ({page}) => {
    // marcar a segunda perto da primeira pergunta se viram uma parada só: aqui são casas diferentes
    page.on('dialog', d => d.message().includes('virarem uma parada só') ? d.dismiss() : d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await aba(page, '2. Conferir');
    await linhaDe(page, UMA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, ...AQUI);
    await linhaDe(page, OUTRA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, ...QUASE);
    await montar(page);
    await garantirMapa(page);
    const [uma, outra] = [await idDe(page, UMA), await idDe(page, OUTRA)];
    const pinoSo = (id: string) => page.locator(`.pino[data-ids="${id}"]`);

    // de longe, um pino com as duas: a tela não vira confusão
    await verNoMapa(page, ...AQUI, 18);
    await expect(page.locator(`.pino[data-ids*="${uma}"][data-ids*="${outra}"]`)).toHaveCount(1);

    // Dono, 02/12: no zoom máximo também um pino só, sem leque ("melhor a lista"). O cartão separa as duas, cada
    // uma com o seu Arrumar: é o que o "pra arrumar é um saco" de 15/11 pedia.
    await verNoMapa(page, ...AQUI, 19);
    await expect(page.locator(`.pino[data-ids*="${uma}"][data-ids*="${outra}"]`)).toHaveCount(1);
    await page.locator(`.pino[data-ids*="${uma}"][data-ids*="${outra}"]`).click();
    await expect(page.locator(PINO)).toContainText(UMA);
    await expect(page.locator(PINO)).toContainText(OUTRA);
    await expect(page.locator(`${PINO} [data-acao=arrumar]`)).toHaveCount(2);
  });
});

// Dono, 05/12: "os pinos juntos ... só libera se segurar a tela no max". O zoom parava no 19, onde os pinos a menos
// de uns 7 m (24 px) ainda se cobrem; passando com a pinça eles se separavam, e soltando o mapa voltava ao 19 e
// juntava de novo. Nas planilhas reais eram 182 pinos assim (2 por rota). Agora o mapa vai até o 21.
const A_4M = [-10.96404, -37.0430] as const;
test.describe('casas a 4 m', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('um pino no zoom 19, um pino cada no 21, sem precisar segurar a pinça', async ({page}) => {
    page.on('dialog', d => d.message().includes('virarem uma parada só') ? d.dismiss() : d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await aba(page, '2. Conferir');
    await linhaDe(page, UMA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, ...AQUI);
    await linhaDe(page, OUTRA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, ...A_4M);
    await montar(page);
    await garantirMapa(page);
    const [uma, outra] = [await idDe(page, UMA), await idDe(page, OUTRA)];
    await verNoMapa(page, ...AQUI, 19);
    await expect(page.locator(`.pino[data-ids*="${uma}"][data-ids*="${outra}"]`)).toHaveCount(1);
    await verNoMapa(page, ...AQUI, 21);
    await expect.poll(() => page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(21);
    await expect(page.locator(`.pino[data-ids="${uma}"]`)).toHaveCount(1);
    await expect(page.locator(`.pino[data-ids="${outra}"]`)).toHaveCount(1);
  });

  // o OpenStreetMap só desenha até o 19: pedir o 20 ou o 21 deixaria o mapa cinza bem onde ele mais precisa
  test('no zoom 21 o mapa pede o desenho do 19', async ({page}) => {
    const zooms: number[] = [];
    page.on('request', r => { const z = r.url().match(/tile[.]openstreetmap[.]org[/](\d+)[/]/); if (z) zooms.push(+z[1]); });
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    await garantirMapa(page);
    await verNoMapa(page, ...AQUI, 21);
    await expect.poll(() => page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(21);
    const antes = zooms.length;
    await page.evaluate(() => (window as any).rotaTeste.irPara(-10.9650, -37.0440, 21));
    await expect.poll(() => zooms.length, 'pediu o desenho do lugar novo').toBeGreaterThan(antes);
    expect(Math.max(...zooms)).toBe(19);
  });

  // a regra das casas (15/11) continua valendo do 19 para cima, e não só no máximo novo: a 9 m (30 px no 19) os
  // pinos não se cobrem, mas os 38 px de juntar de longe os juntariam
  test('casas a 9 m: um pino cada já no zoom 19', async ({page}) => {
    page.on('dialog', d => d.message().includes('virarem uma parada só') ? d.dismiss() : d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await aba(page, '2. Conferir');
    await linhaDe(page, UMA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, ...AQUI);
    await linhaDe(page, OUTRA, 'Marcar no mapa').getByRole('button', {name: 'Marcar no mapa'}).click();
    await clicarMapa(page, -10.96408, -37.0430);
    await montar(page);
    await garantirMapa(page);
    const [uma, outra] = [await idDe(page, UMA), await idDe(page, OUTRA)];
    await verNoMapa(page, ...AQUI, 19);
    await expect.poll(() => page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(19);
    await expect(page.locator(`.pino[data-ids="${uma}"]`)).toHaveCount(1);
    await expect(page.locator(`.pino[data-ids="${outra}"]`)).toHaveCount(1);
  });
});

// Dono, 18/11: as separadas no mesmo ponto abriam em V. Dono, 02/12: "não queremos mais desse tipo; sempre que for
// aparecer assim, melhor a lista". Um pino, e o cartão com cada uma, que abre a dela.
test.describe('as separadas do mesmo ponto', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('um pino só, e a lista com cada uma', async ({page}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, 'testes/planilhas/rota-e.xlsx');
    await montar(page);
    await page.locator('[data-folha="proxima"]').getByRole('button', {name: 'Separar os 4 pacotes'}).click();
    const ids: string[] = await page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as
      {id: string; separada?: boolean}[]).filter(p => p.separada).map(p => p.id));
    expect(ids).toHaveLength(4);
    const pino = page.locator(ids.map(id => `[data-ids*="${id}"]`).join('').replace(/^/, '.pino'));
    await expect(pino).toHaveCount(1);
    await page.getByRole('button', {name: 'Minimizar'}).click();
    await pino.click();
    await expect(page.locator(`${PINO} [data-acao="ver-uma"]`)).toHaveCount(4);
  });
});
