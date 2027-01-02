import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, verNoMapa} from './apoio';

// Luan, 29/12, com a foto do pino "P4+5 ADS ×40": "devia ter um circulozinho também para o ADS, para a gente saber
// qual é o adicionado". A ADS com o mesmo endereço escrito de uma entrega da P5 entrava nela: o cartão tinha as abas
// Todas, P4 e P5, e na lista dos pacotes nada dizia qual era. E ela pode vir com outro endereço. Exemplos.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;
const CARTAO = '[data-folha="pino"]';
const ADS = 'BRTESTADS01';

type Salva = {id: string; pacotes: string[]; entregue: boolean; itens?: unknown[]};
const paradas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[]);

// 45 entregas no mesmo condomínio, 15 da P1 e 30 da P2, e a primeira da P1 com uma ADS juntada nela
async function condominioComAds(page: Page): Promise<{id: string; tn: string}> {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  const r = await page.evaluate(([la, ln, ads]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 45).forEach((p: Record<string, unknown>, k: number) => {
      p.lat = la; p.lng = ln; p.stop = k < 15 ? '1' : '2'; p.adicional = false; p.unidades = 1; delete p.itens;
      p.texto = `Rua das Flores, 100, Bloco ${1 + (k % 9)} Ap ${101 + k}, Bairro Norte, CEP 49000-100`;
    });
    const p = s.paradas[0], tn = p.pacotes[0];
    Object.assign(p, {adicional: true, unidades: 2, pacotes: [tn, ads], itens: [
      {tn, texto: p.texto, ml: null, stop: '1', adicional: false},
      {tn: ads, texto: 'Rua das Flores, 100, Bloco 9 Ap 999, Bairro Norte, CEP 49000-100', ml: null, stop: null, adicional: true},
    ]});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return {id: p.id as string, tn: tn as string};
  }, [...AQUI, ADS] as const);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 17);
  await page.locator('.pino').filter({hasText: /\+44/}).click();
  await expect(page.locator(CARTAO)).toContainText('Neste pino: 45 entregas');
  return r;
}

test('a ADS juntada numa entrega da P1 tem a aba dela, com uma linha só dela', async ({page}) => {
  await condominioComAds(page);
  await expect(page.locator(`${CARTAO} [data-abas] [role=tab]`)).toHaveText(['Todas45', 'P115', 'P230', 'ADS1']);
  await page.locator('[data-aba="ADS"]').click();
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toHaveCount(1);
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toContainText('Ap 999');
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toContainText('junto da P1');
  // o Entreguei da aba entregaria a entrega inteira da P1
  await expect(page.locator(`${CARTAO} [data-acao="entregue-parada"]`)).toHaveCount(0);
});

test('na aba ADS, o ✓ entrega só a ADS, e a entrega da P1 continua aberta', async ({page}) => {
  const {tn} = await condominioComAds(page);
  await page.locator('[data-aba="ADS"]').click();
  await page.locator(`${CARTAO} [data-pacote="${ADS}"] [data-acao="entregue-pacote"]`).click();
  await expect.poll(async () => (await paradas(page)).find(p => p.pacotes.length === 1 && p.pacotes[0] === ADS)?.entregue).toBe(true);
  expect((await paradas(page)).find(p => p.pacotes.includes(tn))!.entregue).toBe(false);
  await expect(page.locator('[data-aba="ADS"]')).toHaveText('ADS0');
});

test('na aba da P1, a entrega com a ADS dentro diz que tem uma', async ({page}) => {
  const {id} = await condominioComAds(page);
  await page.locator('[data-aba="P1"]').click();
  await expect(page.locator(`${CARTAO} [data-item="${id}"]`)).toContainText('2 pacotes · 1 ADS');
});

// João, 27/12 (um-pacote.spec.ts): a P13 e a P11 do mesmo número juntadas num pino. Aqui a P11 é uma ADS.
test('na lista dos pacotes de uma entrega, a ADS leva a marca', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-j.xlsx');
  await montar(page);
  const PORTA = [-10.98, -37.08] as const;
  const id = await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const p = s.paradas.find((x: Salva) => x.itens);
    p.itens[1] = {...p.itens[1], stop: null, adicional: true};
    Object.assign(p, {adicional: true, lat: la, lng: ln, precisao: 'confirmado', exibido: 'Endereço verificado'});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return p.id as string;
  }, PORTA);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...PORTA, 18);
  await page.locator(`.pino[data-ids^="${id}"]`).click();
  await expect(page.locator(`${CARTAO} [data-pacote="BRTESTJ0002"]`)).toContainText('ADS ·');
  await expect(page.locator(`${CARTAO} [data-pacote="BRTESTJ0001"]`)).not.toContainText('ADS');
});
