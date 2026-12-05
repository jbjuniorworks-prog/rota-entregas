import {test, expect, abrir, menu} from './apoio';

// Dono, 05/12: "na página de admin está travando o mapa das entregas". Desde 27/11 o GPS fica ligado em
// qualquer tela, e cada leitura (uma por segundo no celular, andando) redesenhava o app inteiro: no Admin,
// centenas de endereços e os pinos do dia. Medido com o volume de 05/12 e o processador 4x mais lento:
// 15 travadas e 2,5 s parados em 15 s, contra nenhuma sem as leituras. A bolinha dele só existe na Rota.
// Dados inventados.
test.use({papel: 'admin', viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.95, longitude: -37.07, accuracy: 8}});

const redesenhos = (page: any) => page.evaluate(() => (window as any).rotaTeste.redesenhos() as number);

test('no Admin, o GPS andando não redesenha a tela', async ({page, context, nuvem}) => {
  nuvem.tabelas = {perfis: [{id: 'm1', nome: 'Motorista Teste', papel: 'motorista', ativo: true}], rotas: [], pacotes: [], correcoes: [], observacoes: []};
  nuvem.rpc = {marcas_em_conferencia: []};
  await abrir(page);
  await menu(page, /^Admin/);
  await expect(page.locator('[data-kpi="esperando"]')).toBeVisible();
  await page.waitForFunction(() => (window as any).rotaTeste?.redesenhos);
  // o que estava chegando ao abrir termina antes de contar
  await page.waitForTimeout(3000);
  const antes = await redesenhos(page);
  for (let s = 1; s <= 4; s++) {
    await context.setGeolocation({latitude: -10.95 + s * 0.0003, longitude: -37.07, accuracy: 8});
    await page.waitForTimeout(700);
  }
  expect(await redesenhos(page) - antes).toBe(0);
});
