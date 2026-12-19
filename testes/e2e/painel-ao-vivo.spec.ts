// Ao vivo (dono, 19/12: "como fazemos pra deixar 100% atualizado essa parte ao vivo?"). O celular manda cada entrega
// na hora; o Admin só lia ao abrir e no Atualizar. Agora o dia se refaz sozinho a cada 30 s com a tela à vista.
// Motoristas e ruas inventados.
import {abrir, expect, menu, test} from './apoio';

const hojeMaceio = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const LUAN = {id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true};
const rota = {id: 'r-luan', dia: hojeMaceio(), arquivo: 'luan.xlsx', criado_em: antes(120), motorista_id: LUAN.id, perfis: {nome: LUAN.nome, papel: 'motorista'}};
const pacote = (i: number) => ({rota_id: 'r-luan', chave_lugar: `49000100|${i}`, endereco: `Rua Inventada, ${i}`, entregue_em: null as string | null,
  spx_tn: null, sequencia: i, bairro: 'Bairro Teste', lat: -10.95 + i * 0.002, lng: -37.07 + (i % 3) * 0.002});

test.describe('painel do dia ao vivo', () => {
  test.use({papel: 'admin'});

  test('a entrega que chega aparece sozinha em 30 s, sem tocar em Atualizar', async ({page, nuvem}) => {
    const pacotes = [pacote(1), pacote(2), pacote(3)];
    nuvem.tabelas = {perfis: [LUAN], rotas: [rota], pacotes};
    await page.clock.install();
    await abrir(page);
    await menu(page, /^Admin/);
    const linha = page.locator('[data-rota-hoje="r-luan"]');
    await expect(linha).toContainText('0/3');
    await expect(page.locator('[data-dia-em]')).toContainText('Atualiza sozinho a cada 30 s');
    // o celular do Luan manda a entrega
    pacotes[0].entregue_em = new Date().toISOString();
    await page.clock.fastForward(10_000);
    await expect(linha).toContainText('0/3');
    await page.clock.fastForward(21_000);
    await expect(linha).toContainText('1/3');
    await expect(page.locator('[data-kpi="entregues"]')).toContainText('1 de 3');
  });

  test('com o dia no mapa, a atualização redesenha os pinos sem tirar o mapa do zoom em que ele estava', async ({page, nuvem}) => {
    const pacotes = [pacote(1), pacote(2), pacote(3)];
    nuvem.tabelas = {perfis: [LUAN], rotas: [rota], pacotes};
    await page.clock.install();
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator('.mapwrap .pino')).toHaveCount(3);
    await page.waitForFunction(() => !!(window as any).rotaTeste);
    await page.evaluate(() => (window as any).rotaTeste.zoom(12));
    await expect.poll(() => page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(12);
    pacotes[0].entregue_em = new Date().toISOString();
    await page.clock.fastForward(31_000);
    await expect(page.locator('.mapwrap .pino', {hasText: '✓'})).toHaveCount(1);
    expect(await page.evaluate(() => (window as any).rotaTeste.zoomAtual())).toBe(12);
  });
});
