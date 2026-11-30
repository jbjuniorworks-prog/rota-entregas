import {abrir, aviso, carregar, expect, menu, montar, test, ROTA_A, type NuvemFalsa} from './apoio';

// Dono, 30/11: "pensar em uma forma dos entregadores te mandarem dúvidas também ou bugs". O motorista
// escreve pelo Mais; vai pela fila (035), e o dono lê no Admin.
test.use({viewport: {width: 412, height: 915}});

const relatados = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.caminho === 'rpc/relatar')
  .map(p => p.corpo as {id_cliente_: string; texto_: string; contexto_: Record<string, unknown>});

test('o motorista manda pelo Mais: o texto chega à nuvem com a tela de onde veio e a versão', async ({page, nuvem}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await menu(page, 'Mandar dúvida ou problema');
  await expect(page.locator('.cabecalho .titulo')).toHaveText('Mandar dúvida ou problema');
  await page.getByLabel('O relato').fill('O mapa girou sozinho parado no sinal');
  await page.getByRole('button', {name: 'Mandar', exact: true}).click();
  await expect(aviso(page)).toContainText('Relato guardado.');
  await expect.poll(() => relatados(nuvem).length, {timeout: 20_000}).toBe(1);
  const r = relatados(nuvem)[0];
  expect(r.texto_).toBe('O mapa girou sozinho parado no sinal');
  expect(r.id_cliente_.length).toBeGreaterThanOrEqual(8);
  expect(r.contexto_.tela).toBe('rota');
  expect(r.contexto_.versao).toBeTruthy();
  expect(JSON.stringify(r.contexto_), 'nada de coordenada').not.toMatch(/-1[01]\.\d{3}|-37\.\d{3}/);
});

test('telefone não sai do celular: o Mandar fica desligado e diz por quê', async ({page, nuvem}) => {
  await abrir(page);
  await menu(page, 'Mandar dúvida ou problema');
  await page.getByLabel('O relato').fill('liga pro cliente 79 99999-1234');
  await expect(page.getByRole('button', {name: 'Mandar', exact: true})).toBeDisabled();
  await expect(page.locator('[data-problema]')).toContainText('Parece telefone');
  expect(relatados(nuvem)).toEqual([]);
});

test.describe('no Admin', () => {
  test.use({papel: 'admin'});

  test('o dono lê os relatos e marca como resolvido', async ({page, nuvem}) => {
    let resolvido = false;
    nuvem.rpc.relatos_recentes = () => [{id: 7, texto: 'O mapa girou sozinho', contexto: {tela: 'rota', versao: 'x1'}, quando: '2026-11-30T15:00:00Z', motorista: 'Luan', resolvido}];
    nuvem.rpc.marcar_relato = (c: {id_: number; resolvido_: boolean}) => { resolvido = c.resolvido_; return null; };
    await abrir(page);
    await menu(page, /^Admin/);
    const secao = page.locator('[data-relatos]');
    await expect(secao.locator('summary')).toHaveText('Relatos dos motoristas (1 sem resolver)');
    await expect(secao.locator('[data-relato-item]')).toContainText('Luan');
    await expect(secao.locator('[data-relato-item]')).toContainText('O mapa girou sozinho');
    await expect(secao.locator('[data-relato-item]')).toContainText('tela rota · versão x1');
    await secao.getByRole('button', {name: 'Resolvido'}).click();
    await expect(secao.getByRole('button', {name: 'Reabrir'})).toBeVisible();
    expect(resolvido).toBe(true);
    await expect(secao.locator('summary')).toHaveText('Relatos dos motoristas');
  });
});
