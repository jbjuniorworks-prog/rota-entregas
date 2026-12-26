import {abrir, expect, menu, test} from './apoio';

// "Erros do app" no Admin (047): os erros de JavaScript dos celulares, um tipo por linha, somados pelo banco.
test.use({viewport: {width: 412, height: 915}, papel: 'admin'});

const ERRO = {
  assinatura: "TypeError: Cannot read properties of undefined (reading 'replace') @ Lista index-x.js:1:23456",
  nome: 'TypeError', mensagem: "Cannot read properties of undefined (reading 'replace')", origem: 'tela',
  pilha: ['Lista index-x.js:1:23456', 'm index-x.js:1:999'], vezes: 14, motoristas: ['Luan', 'Pedro'],
  versoes: ['mxz2sttq'], telas: ['rota'], dias_com_erro: 2, primeiro: '2026-12-25T12:00:00Z', ultimo: '2026-12-26T15:30:00Z',
};

test('o dono vê cada tipo de erro com as vezes, os motoristas, a versão e a pilha', async ({page, nuvem}) => {
  nuvem.rpc.erros_recentes = () => [ERRO];
  await abrir(page);
  await menu(page, /^Admin/);
  const secao = page.locator('[data-erros]');
  await expect(secao.locator('summary')).toHaveText('Erros do app (1 tipo em 7 dias)');
  await secao.locator('summary').click();
  const item = secao.locator('[data-erro-item]');
  await expect(item).toContainText("TypeError: Cannot read properties of undefined (reading 'replace')");
  await expect(item).toContainText('14 vezes · Luan, Pedro · 2 dias · último 26/12, 12:30');
  await expect(item).toContainText('desenho (escudo) · tela rota · versão mxz2sttq');
  await expect(item.locator('pre')).toHaveText('Lista index-x.js:1:23456\nm index-x.js:1:999');
  expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/erros_recentes').map(p => p.corpo)).toEqual([{dias: 7}]);
});

test('sem a 047, o Admin diz que falta a migração', async ({page}) => {
  await page.route('**/rest/v1/rpc/erros_recentes', r => r.request().method() === 'OPTIONS'
    ? r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}})
    : r.fulfill({status: 404, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
      body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function public.erros_recentes(dias) in the schema cache'})}));
  await abrir(page);
  await menu(page, /^Admin/);
  const secao = page.locator('[data-erros]');
  await secao.locator('summary').click();
  await expect(secao).toContainText('Falta rodar a migração 047_erros_do_celular.sql');
});

test('o relato mostra os erros que o celular tinha quando ele foi mandado', async ({page, nuvem}) => {
  nuvem.rpc.relatos_recentes = () => [{id: 7, texto: 'Travou no pino', quando: '2026-12-26T15:00:00Z', motorista: 'Luan', resolvido: false,
    contexto: {tela: 'rota', versao: 'x1', erros: [{assinatura: 'Error: quebrou ao tocar no pino @ index-x.js:1:2', vezes: 3}]}}];
  await abrir(page);
  await menu(page, /^Admin/);
  await expect(page.locator('[data-relato-erros]')).toHaveText('Erros no celular: Error: quebrou ao tocar no pino (3×)');
});
