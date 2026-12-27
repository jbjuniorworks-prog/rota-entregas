import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, expect, montar, test, verNoMapa} from './apoio';

// João, 27/12: a P13 (sem complemento) e a P11 (com a travessa), do mesmo número, num pino só. Ele tocou em Entreguei
// aqui na casa da P11 e entregou as duas, e o cartão entregue não tinha como tirar uma. Planilha inventada (rota-j):
// a P13 a uns 420 m da P11, e o pino na porta verificada da casa da travessa.
test.use({viewport: {width: 412, height: 915}});
const PORTA = [-10.98, -37.08] as const;
const CARTAO = '[data-folha="pino"]';
const P13 = 'BRTESTJ0001', P11 = 'BRTESTJ0002';

type Salva = {id: string; pacotes: string[]; entregue: boolean; lat: number; lng: number; precisao: string; itens?: unknown[]};
const paradas = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Salva[]);
const doPacote = async (page: Page, tn: string) => (await paradas(page)).find(p => p.pacotes.length === 1 && p.pacotes[0] === tn);

async function pinoJuntado(page: Page, entregue = false) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-j.xlsx');
  await montar(page);
  const id = await page.evaluate(([la, ln, ent]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const p = s.paradas.find((x: Salva) => x.itens);
    Object.assign(p, {lat: la, lng: ln, precisao: 'confirmado', exibido: 'Endereço verificado'},
      ent ? {entregue: true, entregueEm: Date.now() - 60000} : {});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return p.id as string;
  }, [...PORTA, entregue] as const);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...PORTA, 18);
  await page.locator(`.pino[data-ids^="${id}"]`).click();
  await expect(page.locator(`${CARTAO} [data-pacotes]`)).toContainText('Os 2 pacotes desta parada');
}
const linha = (page: Page, tn: string) => page.locator(`${CARTAO} [data-pacote="${tn}"]`);

test('o ✓ de um pacote entrega só ele, e a outra vai para o ponto dela na planilha', async ({page}) => {
  await pinoJuntado(page);
  await linha(page, P11).locator('[data-acao="entregue-pacote"]').click();
  await expect(aviso(page)).toContainText('Entregue só a P11. A P13 foi para o ponto dela na planilha, a 42');
  await expect.poll(async () => (await doPacote(page, P11))?.entregue).toBe(true);
  const p13 = (await doPacote(page, P13))!;
  expect(p13).toMatchObject({entregue: false, precisao: 'manual'});
  expect(p13.lat).toBeCloseTo(-10.9838, 4);
  // a da P11 ficou na porta onde foi entregue
  expect((await doPacote(page, P11))!).toMatchObject({lat: PORTA[0], lng: PORTA[1]});
});

test('a P13, no pino dela, tem o Entreguei aqui', async ({page}) => {
  await pinoJuntado(page);
  await linha(page, P11).locator('[data-acao="entregue-pacote"]').click();
  await expect.poll(async () => (await doPacote(page, P13))?.precisao).toBe('manual');
  await page.keyboard.press('Escape');
  const id13 = (await doPacote(page, P13))!.id;
  await verNoMapa(page, -10.9838, -37.08, 18);
  await page.locator(`.pino[data-ids^="${id13}"]`).click();
  await expect(page.locator(`${CARTAO} [data-acao="aqui"]`)).toBeVisible();
});

test('o desfazer do aviso volta a ser um pino com os dois pacotes', async ({page}) => {
  await pinoJuntado(page);
  await linha(page, P11).locator('[data-acao="entregue-pacote"]').click();
  await expect.poll(async () => (await paradas(page)).length).toBe(3);
  await aviso(page).getByRole('button', {name: 'Desfazer', exact: true}).click();
  await expect.poll(async () => (await paradas(page)).length).toBe(2);
  const juntada = (await paradas(page)).find(p => p.itens)!;
  expect(juntada).toMatchObject({entregue: false, lat: PORTA[0], lng: PORTA[1], precisao: 'confirmado', pacotes: [P13, P11]});
  // e o cartão volta a ser o do pino juntado, com os dois pacotes
  await expect(page.locator(`${CARTAO} [data-pacotes]`)).toContainText('Os 2 pacotes desta parada');
});

test('no pino entregue junto, o ✓ marcado desfaz só um, e a nuvem desfaz só o pacote dele', async ({page, nuvem}) => {
  await pinoJuntado(page, true);
  await linha(page, P13).locator('[data-acao="desfazer-pacote"]').click();
  await expect(aviso(page)).toContainText('A P13 voltou para a lista; a outra continua entregue. Foi para o ponto dela na planilha');
  await expect.poll(async () => (await doPacote(page, P13))?.entregue).toBe(false);
  expect((await doPacote(page, P11))!.entregue).toBe(true);
  expect((await doPacote(page, P13))!.lat).toBeCloseTo(-10.9838, 4);
  await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'pacotes' && p.metodo === 'PATCH').map(p => [decodeURIComponent(p.busca).includes(P13), decodeURIComponent(p.busca).includes(P11), (p.corpo as {entregue_em: string | null}).entregue_em])).toEqual([[true, false, null]]);
});

test('o pino entregue mostra a lista dos pacotes, cada um com o ✓ marcado', async ({page}) => {
  await pinoJuntado(page, true);
  await expect(page.locator(`${CARTAO} [data-acao="desfazer-pacote"]`)).toHaveCount(2);
  await expect(page.locator(`${CARTAO} [aria-label="Desfazer só P13"]`)).toBeVisible();
});

// Celular de teste, 27/12: a P13 ia para o ponto dela, e o cartão continuava "Neste pino: 2 entregas", com ela
// dentro, a 423 m dali. O cartão fica com o que está no pino.
test('a que foi para o ponto dela sai do cartão do pino', async ({page}) => {
  await pinoJuntado(page);
  await linha(page, P11).locator('[data-acao="entregue-pacote"]').click();
  await expect.poll(async () => (await doPacote(page, P13))?.precisao).toBe('manual');
  const id13 = (await doPacote(page, P13))!.id, id11 = (await doPacote(page, P11))!.id;
  await expect(page.locator(`${CARTAO} [data-item="${id13}"]`)).toHaveCount(0);
  await expect(page.locator(CARTAO)).not.toContainText('2 entregas');
  await expect(page.locator(`${CARTAO} [data-item="${id11}"]`)).toContainText('Entregue');
});

test('no pino entregue, a desfeita que foi para o ponto dela sai do cartão', async ({page}) => {
  await pinoJuntado(page, true);
  await linha(page, P13).locator('[data-acao="desfazer-pacote"]').click();
  await expect.poll(async () => (await doPacote(page, P13))?.precisao).toBe('manual');
  const id13 = (await doPacote(page, P13))!.id;
  await expect(page.locator(`${CARTAO} [data-item="${id13}"]`)).toHaveCount(0);
  await expect(page.locator(CARTAO)).not.toContainText('2 entregas');
});
