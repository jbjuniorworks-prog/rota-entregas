import {abrir, EU, expect, menu, test} from './apoio';

// Os cortes de "os últimos N dias" eram o dia em UTC (revisão de 25/12): depois das 21h em Aracaju ele já é o dia
// seguinte, e a janela perdia o dia mais antigo. Às 22h de 25/12, o 14º dia para trás é 11/12 e o 30º é 25/11.
const AGORA = new Date('2026-12-25T22:00:00-03:00');

test.describe('as janelas de dias contam no dia de Maceió, também depois das 21h', () => {
  test.use({viewport: {width: 412, height: 915}});

  test.describe('no Admin', () => {
    test.use({papel: 'admin'});

    test('a rota de 14 dias atrás continua nas rotas do período', async ({page, nuvem}) => {
      await page.clock.install({time: AGORA});
      nuvem.tabelas = {rotas: [{id: 'r-11', dia: '2026-12-11', arquivo: null, criado_em: '2026-12-11T12:00:00Z', motorista_id: 'm1', perfis: {nome: 'Teste'}}]};
      nuvem.rpc = {contagem_das_rotas: (corpo: {ids: string[]}) => corpo.ids.map(id => ({rota_id: id, pacotes: 2, entregues: 1}))};
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('summary', {hasText: /^Rotas dos últimos 14 dias/})).toHaveText('Rotas dos últimos 14 dias (1)', {timeout: 15_000});
    });

    test('o uso dos botões de 30 dias atrás continua na medição', async ({page, nuvem}) => {
      await page.clock.install({time: AGORA});
      nuvem.tabelas = {uso_dos_botoes: [{dia: '2026-11-25', botao: 'aqui', antes: '', vezes: 7, motorista_id: 'm1'}]};
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('summary', {hasText: 'Uso dos botões do cartão'}).click();
      await page.getByRole('button', {name: 'Ver a medição'}).click();
      await expect(page.locator('.item', {hasText: 'Estou aqui'})).toContainText('Estou aqui · 7 vez(es)');
    });
  });

  test('a rota de 14 dias atrás continua em Minhas portas verificadas', async ({page, nuvem}) => {
    await page.clock.install({time: AGORA});
    nuvem.tabelas.rotas = [{id: 'r-11', motorista_id: EU.id, dia: '2026-12-11', arquivo: 'antiga.xlsx'}];
    nuvem.tabelas.pacotes = [{rota_id: 'r-11', chave_lugar: '49000-001|10', endereco: 'Rua Inventada A, 10', lat: -10.95, lng: -37.05, entregue_em: '2026-12-11T15:00:00Z'}];
    nuvem.rpc.posicoes = (corpo: {chaves: string[]}) => corpo.chaves.map(k => ({chave_lugar: k, lat: -10.95, lng: -37.05, situacao: 'confirmado', motoristas: 1, minha: false}));
    await abrir(page);
    await menu(page, 'Minhas portas verificadas');
    await expect(page.locator('[data-minhas-portas] [data-rota="r-11"]')).toHaveCount(1);
  });
});
