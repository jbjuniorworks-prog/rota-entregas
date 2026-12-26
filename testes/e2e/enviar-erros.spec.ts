import type {Page} from '@playwright/test';
import {abrir, aviso, expect, menu, test, type NuvemFalsa} from './apoio';

// O envio dos erros de JavaScript do celular (047), o passo 2 do levantamento de 25/12. O registro (escudo.spec.ts)
// guardava no aparelho; aqui ele chega ao banco, sem atrapalhar o motorista e sem o dado do cliente.
test.use({viewport: {width: 412, height: 915}});

const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
type Enviado = {mensagem: string; vezes: number; origem: string; assinatura: string; dia: string; primeiro: number};
const enviados = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'rpc/registrar_erros').map(p => (p.corpo as {erros_: Enviado[]}).erros_);
const jaEnviados = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-erros-enviados') || '{}') as Record<string, number>);

// A fila anda a cada minuto e quando a rede volta; o teste não espera o minuto.
const redeVoltou = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('online')));
const lancar = (page: Page, mensagem: string) => page.evaluate(m => { setTimeout(() => { throw new Error(m); }); }, mensagem);

test('o erro chega ao banco limpo, e de novo com o acumulado quando se repete', async ({page, nuvem, erros}) => {
  await abrir(page);
  await lancar(page, 'falhou "Rua das Flores 12" no CEP 49000-000');
  await redeVoltou(page);
  await expect.poll(() => enviados(nuvem).length, {timeout: 20_000}).toBe(1);
  const [primeiro] = enviados(nuvem)[0];
  expect(primeiro).toMatchObject({mensagem: 'falhou "…" no CEP #', vezes: 1, origem: 'erro'});
  const cru = JSON.stringify(enviados(nuvem));
  for (const pedaco of ['Flores', '49000']) expect(cru, pedaco).not.toContain(pedaco);
  // o que já chegou não vai de novo
  await expect.poll(async () => Object.values(await jaEnviados(page))).toEqual([1]);
  await redeVoltou(page);
  await page.waitForTimeout(500);
  expect(enviados(nuvem)).toHaveLength(1);

  // repetido, vai com o acumulado e a mesma chave (dia, primeiro, assinatura): o banco fica com o maior
  await lancar(page, 'falhou "Rua das Flores 12" no CEP 49000-000');
  await expect.poll(() => erros.length).toBe(2);
  await redeVoltou(page);
  await expect.poll(() => enviados(nuvem).length, {timeout: 20_000}).toBe(2);
  const [segundo] = enviados(nuvem)[1];
  expect(segundo.vezes).toBe(2);
  expect([segundo.dia, segundo.primeiro, segundo.assinatura]).toEqual([primeiro.dia, primeiro.primeiro, primeiro.assinatura]);
  // os dois erros lançados de propósito
  erros.length = 0;
});

test('sem a 047 no banco, o erro espera no celular sem aviso nem "para enviar"', async ({page, erros}) => {
  let pedidos = 0;
  await page.route('**/rest/v1/rpc/registrar_erros', r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: CORS});
    pedidos++;
    return r.fulfill({status: 404, contentType: 'application/json', headers: CORS,
      body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function public.registrar_erros(erros_) in the schema cache'})});
  });
  await abrir(page);
  await lancar(page, 'antes da migração');
  await redeVoltou(page);
  await expect.poll(() => pedidos, {timeout: 20_000}).toBe(1);
  // só tenta de novo passados 10 min
  await redeVoltou(page);
  await page.waitForTimeout(500);
  expect(pedidos).toBe(1);
  expect(await jaEnviados(page)).toEqual({});
  await expect(page.getByText(/recusou um envio|para enviar/)).toHaveCount(0);
  erros.length = 0;
});

test('o relato do Mais leva os últimos erros do celular', async ({page, nuvem, erros}) => {
  await abrir(page);
  await lancar(page, 'quebrou ao tocar no pino');
  await expect.poll(() => erros.length).toBe(1);
  await menu(page, 'Mandar dúvida ou problema');
  await page.getByLabel('O relato').fill('O app travou no pino');
  await page.getByRole('button', {name: 'Mandar', exact: true}).click();
  await expect(aviso(page)).toContainText('Relato guardado.');
  const relatos = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/relatar').map(p => (p.corpo as {contexto_: {erros: {assinatura: string; vezes: number}[]}}).contexto_);
  await expect.poll(() => relatos().length, {timeout: 20_000}).toBe(1);
  expect(relatos()[0].erros).toEqual([expect.objectContaining({vezes: 1, assinatura: expect.stringContaining('Error: quebrou ao tocar no pino @ ')})]);
  erros.length = 0;
});
