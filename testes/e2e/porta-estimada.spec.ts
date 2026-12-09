import {test, expect, abrir, aviso, carregar, clicarMapa, menu, montar, ROTA_A, type NuvemFalsa} from './apoio';

// A porta que quem administra marca pelo mapa chega como estimada, não verificada (dono, 08/12, revisando a rota do
// João em Mosqueiro: "essas assim que estamos 'na sorte' melhor ser diferente mesmo"). Migração 040.

const ESTIMADA = {lat: -10.9612, lng: -37.0461};

test.describe('a porta estimada no celular do motorista', () => {
  test('a nuvem diz estimada: o pino vai para ela, em laranja, sem virar verificada, e a posição de antes fica', async ({page, nuvem}) => {
    let estimada = '';
    nuvem.rpc = {posicoes: (c: {chaves: string[]}) => {
      // a chave de um número (CEP|número), não a de um complemento: essa separaria entregas
      estimada ||= c.chaves.find(k => k.split('|').length === 2) || '';
      return c.chaves.filter(k => k === estimada).map(k => ({chave_lugar: k, ...ESTIMADA, situacao: 'estimado', motoristas: 1, entregas: 0, fonte: 'estimada', minha: false}));
    }};
    await abrir(page);
    await carregar(page, ROTA_A);
    await expect(aviso(page)).toContainText(/\d+ com a porta estimada por quem administra: confira na porta\./);
    const n = Number((await aviso(page).innerText()).match(/(\d+) com a porta estimada/)![1]);
    const paradas = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as {precisao: string; lat: number; lng: number; candidatos: {fonte: string}[]}[]);
    const dela = paradas.filter(p => p.precisao === 'estimado');
    expect(dela, 'as entregas do número, todas na estimada').toHaveLength(n);
    for (const p of dela) expect([p.lat, p.lng]).toEqual([ESTIMADA.lat, ESTIMADA.lng]);
    expect(dela[0].candidatos.map(c => c.fonte), 'a posição de antes, a um toque em Conferir').toContain('original');
    expect(paradas.filter(p => p.precisao === 'confirmado'), 'nenhuma virou verificada').toHaveLength(0);
  });

  test('o cartão da estimada diz que é estimada e mantém o Entreguei aqui e o Pino errado, como porta não verificada', async ({page}) => {
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const texto = await page.locator('.proxima .endereco').innerText();
    await page.evaluate(t => {
      const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
      Object.assign(s.paradas.find((x: {texto: string}) => x.texto === t), {precisao: 'estimado', exibido: 'Estimado por quem administra, pelo mapa'});
      localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    }, texto);
    await page.reload();
    await abrir(page);
    const cartao = page.locator('.proxima');
    await expect(cartao.locator('[data-quase]')).toHaveText('Pino estimado por quem administra, pelo mapa: ninguém entregou aqui ainda. Confira na porta.');
    await expect(cartao.locator('[data-confirmada]')).toHaveCount(0);
    await expect(cartao.getByRole('button', {name: 'Entreguei aqui'})).toBeVisible();
    await expect(cartao.getByRole('button', {name: 'Pino errado? Estou aqui'})).toBeVisible();
    await expect(cartao.locator('[data-acao=pedir-localizacao]')).toBeVisible();
  });
});

test.describe('a porta estimada no Admin', () => {
  test.use({papel: 'admin'});

  const ABERTA = new Date(Date.now() - 200 * 60e3).toISOString();
  function rotaDeHoje(nuvem: NuvemFalsa) {
    const LUAN = {id: '00000000-0000-4000-8000-0000000000aa', nome: 'Luan Inventado', papel: 'motorista', ativo: true};
    const dia = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    nuvem.tabelas = {
      perfis: [LUAN],
      rotas: [{id: 'r-luan', motorista_id: LUAN.id, arquivo: 'Luan Inventado.xlsx', dia, criado_em: ABERTA, perfis: {nome: LUAN.nome, papel: 'motorista'}}],
      pacotes: [{rota_id: 'r-luan', chave_lugar: '49000100|2', endereco: 'Rua Inventada, 2', cep: '49000-100', parada: 2, precisao: 'planilha',
        entregue_em: null, spx_tn: null, sequencia: 1, bairro: 'Bairro Teste', lat: -10.95, lng: -37.07}],
    };
    nuvem.rpc = {posicoes: []};
  }
  async function marcarPelaRevisao(page: import('@playwright/test').Page) {
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('[data-revisar="r-luan"]').click();
    await page.locator('[data-revisao-motivo="sem-porta"] > summary').click();
    page.on('dialog', d => d.accept());
    await page.locator('[data-revisar-item="49000100|2"] [data-revisar-marcar]').click();
    await clicarMapa(page, -10.96, -37.06);
  }
  const gravados = (nuvem: NuvemFalsa) => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo);

  test('marcar pelo mapa grava a porta como estimada', async ({page, nuvem}) => {
    rotaDeHoje(nuvem);
    await marcarPelaRevisao(page);
    await expect(aviso(page)).toContainText('Porta estimada gravada.');
    expect(gravados(nuvem)).toEqual([{chave_lugar: '49000100|2', lat: -10.96, lng: -37.06, estimada: true}]);
  });

  test('sem a 040 rodada, grava como antes e diz que foi como verificada', async ({page, nuvem}) => {
    rotaDeHoje(nuvem);
    await page.route('**/rest/v1/correcoes*', r => {
      const corpo = r.request().postDataJSON() as {estimada?: boolean} | null;
      return r.request().method() === 'POST' && corpo && 'estimada' in corpo
        ? r.fulfill({status: 400, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
          body: JSON.stringify({code: 'PGRST204', message: "Could not find the 'estimada' column of 'correcoes' in the schema cache"})})
        : r.fallback();
    });
    await marcarPelaRevisao(page);
    await expect(aviso(page)).toContainText('falta rodar o supabase/040_porta_estimada.sql: a porta foi como verificada');
    expect(gravados(nuvem), 'a segunda tentativa, sem a coluna').toEqual([{chave_lugar: '49000100|2', lat: -10.96, lng: -37.06}]);
  });
});
