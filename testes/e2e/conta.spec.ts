import {test, expect, abrir, aviso, carregar, clicarMapa, menu, ROTA_A, type NuvemFalsa} from './apoio';
import type {Page} from '@playwright/test';

test.describe('sem conta', () => {
  test.use({papel: null});

  test('o app pede login antes de mostrar a rota, e senha errada avisa', async ({page, context}) => {
    await context.route('**://hkclzmlcfiksaqqspqsy.supabase.co/auth/v1/token**', r => r.fulfill({
      status: 400, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
      body: JSON.stringify({code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials'}),
    }));
    await page.goto('./');
    await expect(page.getByText('Entre com a conta que o responsável criou para você.')).toBeVisible();
    await expect(page.locator('#app')).toHaveCount(0);
    await page.getByLabel('E-mail').fill('alguem@exemplo.com');
    const senha = page.getByLabel('Senha', {exact: true});
    await senha.fill('errada');
    await expect(senha).toHaveAttribute('type', 'password');
    await page.getByRole('button', {name: 'Mostrar senha'}).click();
    await expect(senha).toHaveAttribute('type', 'text');
    await expect(senha).toHaveValue('errada');
    await page.getByRole('button', {name: 'Esconder senha'}).click();
    await expect(senha).toHaveAttribute('type', 'password');
    await senha.press('Enter');
    await expect(aviso(page)).toHaveText('E-mail ou senha errados.');
    await expect(page.locator('#app')).toHaveCount(0);
  });
});

test('motorista entra direto se já tinha entrado, não vê a aba Admin, e ao sair volta para o login', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await page.getByRole('button', {name: 'Mais', exact: true}).click();
  await expect(page.getByText('Conectado como Você Teste')).toBeVisible();
  await expect(page.locator('.menu').getByRole('button', {name: /^Admin/})).toHaveCount(0);
  await page.getByRole('button', {name: 'Sair'}).click();
  await expect(page.getByText('Entre com a conta que o responsável criou para você.')).toBeVisible();
});

test.describe('administrador', () => {
  test.use({papel: 'admin'});
  const agora = new Date().toISOString(), hoje = agora.slice(0, 10);
  const CHAVE = '49000100|20';

  test('vê motoristas, rotas e pinos corrigidos, e confirma, apaga e desativa', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    nuvem.tabelas = {
      perfis: [{id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true}],
      rotas: [{id: 'r1', dia: hoje, arquivo: 'rota-luan.xlsx', criado_em: agora, motorista_id: 'm1', perfis: {nome: 'Luan'}}],
      pacotes: [
        {rota_id: 'r1', spx_tn: 'BR1', sequencia: 1, endereco: 'Rua das Acácias, 10', bairro: 'Centro', lat: -10.91, lng: -37.05, entregue_em: agora, chave_lugar: '49000100|10'},
        {rota_id: 'r1', spx_tn: 'BR2', sequencia: 2, endereco: 'Rua B, 20', bairro: 'Centro', lat: -10.92, lng: -37.06, entregue_em: null, chave_lugar: CHAVE},
      ],
      correcoes: [
        {chave_lugar: CHAVE, lat: -10.9201, lng: -37.0601, criado_em: agora, motorista_id: 'm1', perfis: {nome: 'Luan', papel: 'motorista'}},
        {chave_lugar: CHAVE, lat: -10.93, lng: -37.07, criado_em: agora, motorista_id: 'm2', perfis: {nome: 'Pedro', papel: 'motorista'}},
      ],
    };
    nuvem.rpc = {
      posicoes: [{chave_lugar: CHAVE, lat: -10.9201, lng: -37.0601, situacao: 'sugestao', motoristas: 1, minha: false}],
      cobertura: [{ruas_com_nome: 3548, trechos_sem_nome: 970, trechos_nossos: 4, passagens: 130, lugares: 96, lugares_confirmados: 21}],
      nomear_ruas: [{trechos: 4, ruas: 2}],
    };

    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.getByText('Motoristas (2)')).toBeVisible();

    await page.getByText('Nossa base de ruas').click();
    await expect(page.getByText(/3548 ruas com nome · 970 trechos ainda sem nome/)).toBeVisible();
    await expect(page.getByText(/130 entregas marcadas na porta, em 96 endereços · 21 já com posição confirmada/)).toBeVisible();
    await page.getByRole('button', {name: 'Nomear ruas com as entregas'}).click();
    await expect(aviso(page)).toContainText('4 trecho(s) ganharam nome, em 2 rua(s).');
    expect(nuvem.pedidos.some(p => p.caminho === 'rpc/nomear_ruas')).toBe(true);

    const rota = page.locator('[data-rota="r1"]');
    await expect(rota).toContainText('Luan · 1/2 entregues');
    await rota.getByRole('button', {name: 'Ver entregas'}).click();
    await expect(rota).toContainText('Rua B, 20');
    await rota.getByRole('button', {name: 'Ver no mapa'}).click();
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(2);

    const lugar = page.locator(`[data-secao="Precisa de você"] [data-lugar="${CHAVE}"]`);
    await expect(lugar).toContainText('Rua B, 20');
    await expect(lugar).toContainText('Sugestão');
    await expect(lugar.locator('[data-marcacao="Luan"]')).toContainText('✓ a que vale');
    await expect(lugar.locator('[data-marcacao="Pedro"]')).toContainText('da que vale');

    await page.route('**/rest/v1/correcoes**', async r => {
      if (r.request().method() === 'POST') await new Promise(ok => setTimeout(ok, 1500));
      await r.fallback();
    });
    const botaoConfirmar = lugar.locator('[data-marcacao="Luan"]').getByRole('button', {name: 'Confirmar'});
    await botaoConfirmar.click();
    await expect(lugar.getByRole('button', {name: 'Confirmando…'})).toBeDisabled();
    await lugar.getByRole('button', {name: 'Confirmando…'}).dispatchEvent('click');
    await lugar.getByRole('button', {name: 'Confirmando…'}).dispatchEvent('click');
    await expect(lugar.locator('[data-marcacao="Pedro"]').getByRole('button', {name: 'Apagar'})).toBeDisabled();
    await expect(aviso(page)).toContainText('Posição confirmada', {timeout: 10_000});
    expect(nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes')).toHaveLength(1);

    expect(nuvem.pedidos.find(p => p.metodo === 'POST' && p.caminho === 'correcoes')?.corpo).toMatchObject({chave_lugar: CHAVE, lat: -10.9201, lng: -37.0601});

    await lugar.locator('[data-marcacao="Pedro"]').getByRole('button', {name: 'Apagar'}).click();
    await expect(aviso(page)).toContainText('Marcação apagada.');
    const apagou = nuvem.pedidos.find(p => p.metodo === 'DELETE' && p.caminho === 'correcoes')!;
    expect(decodeURIComponent(apagou.busca)).toContain('motorista_id=eq.m2');

    await page.getByText('Motoristas (2)').click();
    await page.locator('[data-motorista="Pedro"]').getByRole('button', {name: 'Desativar'}).click();
    await expect(aviso(page)).toContainText('Pedro desativado(a).');
    const mudou = nuvem.pedidos.find(p => p.metodo === 'PATCH' && p.caminho === 'perfis')!;
    expect(mudou.corpo).toEqual({ativo: false});
    expect(mudou.busca).toContain('id=eq.m2');
    await expect(page.locator('[data-motorista="Você Teste"]').getByRole('button')).toHaveCount(0);
  });

  // 11/10: o Admin levava uns 6 s para abrir. A contagem das rotas baixava os 6 mil pacotes de 14
  // dias para contar, e a tela esperava ela para mostrar o que esperava decisão.
  const umaRota = (nuvem: {tabelas: Record<string, Record<string, unknown>[]>; rpc: Record<string, unknown>}) => {
    nuvem.tabelas = {
      rotas: [{id: 'r1', dia: hoje, arquivo: 'rota-luan.xlsx', criado_em: agora, motorista_id: 'm1', perfis: {nome: 'Luan'}}],
      pacotes: [
        {rota_id: 'r1', spx_tn: 'BR1', sequencia: 1, endereco: 'Rua das Acácias, 10', bairro: 'Centro', lat: -10.91, lng: -37.05, entregue_em: agora, chave_lugar: '49000100|10'},
        {rota_id: 'r1', spx_tn: 'BR2', sequencia: 2, endereco: 'Rua B, 20', bairro: 'Centro', lat: -10.92, lng: -37.06, entregue_em: null, chave_lugar: CHAVE},
      ],
      correcoes: [{chave_lugar: CHAVE, lat: -10.9201, lng: -37.0601, criado_em: agora, motorista_id: 'm1', perfis: {nome: 'Luan', papel: 'motorista'}}],
    };
    nuvem.rpc = {posicoes: [{chave_lugar: CHAVE, lat: -10.9201, lng: -37.0601, situacao: 'sugestao', motoristas: 1, minha: false}]};
  };
  // a contagem baixando pede só rota e entrega; o painel do dia também busca os pacotes de hoje, e
  // não é contagem (de dia, com a data de Maceió igual à UTC, ele entrava aqui e o teste falhava)
  const contando = (nuvem: {pedidos: {caminho: string; busca: string}[]}) =>
    nuvem.pedidos.filter(p => p.caminho === 'pacotes' && decodeURIComponent(p.busca).includes('select=rota_id,entregue_em&rota_id=in.'));

  test('com a função do banco, as rotas são contadas numa ida, sem baixar os pacotes', async ({page, nuvem}) => {
    umaRota(nuvem);
    nuvem.rpc.contagem_das_rotas = [{rota_id: 'r1', pacotes: 52, entregues: 40}];
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator('[data-rota="r1"]')).toContainText('Luan · 40/52 entregues');
    expect(nuvem.pedidos.find(p => p.caminho === 'rpc/contagem_das_rotas')?.corpo).toEqual({ids: ['r1']});
    expect(contando(nuvem)).toHaveLength(0);
  });

  test('sem a função no banco, ou sem uma linha para cada rota, conta baixando, como antes', async ({page, nuvem}) => {
    umaRota(nuvem);
    nuvem.rpc.contagem_das_rotas = [{rota_id: 'outra', pacotes: 9, entregues: 9}];
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator('[data-rota="r1"]')).toContainText('Luan · 1/2 entregues');
    expect(contando(nuvem).length).toBeGreaterThan(0);
  });

  test('o que espera decisão aparece sem esperar a contagem das rotas', async ({page, nuvem}) => {
    umaRota(nuvem);
    await page.route('**/rest/v1/rotas**', async r => { await new Promise(ok => setTimeout(ok, 4000)); await r.fallback(); });
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator(`[data-secao="Precisa de você"] [data-lugar="${CHAVE}"]`)).toContainText('Rua B, 20', {timeout: 3000});
    await expect(page.locator('[data-rota="r1"]')).toHaveCount(0);
    await expect(page.locator('[data-rota="r1"]')).toContainText('Luan · 1/2 entregues', {timeout: 10_000});
  });

  // Painel do dia (dono, 19/10): os números de hoje e a situação de cada rota, a parada primeiro.
  test('o painel do dia conta as rotas de hoje e diz qual está parada, na rua ou terminou', async ({page, nuvem}) => {
    const hojeMaceio = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const rota = (id: string, nome: string, dia = hojeMaceio) => ({id, dia, arquivo: id + '.xlsx', criado_em: antes(400), motorista_id: nome, perfis: {nome}});
    const pacote = (rota_id: string, chave_lugar: string | null, entregue_em: string | null, endereco = 'Rua Teste, ' + chave_lugar) =>
      ({rota_id, chave_lugar, endereco, entregue_em, spx_tn: null, sequencia: null, bairro: null, lat: -10.9, lng: -37.0});
    nuvem.tabelas = {
      // a de ontem não entra no painel
      rotas: [rota('r1', 'Teste Na Rua'), rota('r2', 'Teste Terminou'), rota('r3', 'Teste Parada'), rota('r4', 'Teste Ontem', '2026-01-01')],
      pacotes: [
        pacote('r1', '49000100|10', antes(30)), pacote('r1', '49000100|20', antes(10)), pacote('r1', null, null, 'Travessa Teste, Sem N'),
        pacote('r2', '49000100|10', antes(200)), pacote('r2', '49000100|30', antes(190)),
        pacote('r3', '49000100|40', antes(125)), pacote('r3', '49000100|50', null), pacote('r3', '49000100|50', null),
        pacote('r4', '49000100|60', null),
      ],
    };
    nuvem.rpc = {posicoes: [
      {chave_lugar: '49000100|10', lat: -10.9, lng: -37.0, situacao: 'confirmado', motoristas: 2},
      {chave_lugar: '49000100|20', lat: -10.9, lng: -37.0, situacao: 'sugestao', motoristas: 1},
    ]};
    await abrir(page);
    await menu(page, /^Admin/);
    const kpi = (k: string) => page.locator(`[data-kpi="${k}"]`);
    await expect(kpi('rotas')).toContainText('3Rotas hoje1 motorista(s) na rua agora');
    await expect(kpi('entregues')).toContainText('5 de 8');
    // r1: 3 endereços (um sem chave), 1 verificado; r2: 2 e 1; r3: 2 e 0
    await expect(kpi('verificados')).toContainText('2 de 7');
    await expect(kpi('esperando')).toContainText('0');
    const linhas = page.locator('[data-secao="Rotas de hoje"] [data-rota-hoje]');
    await expect(linhas).toHaveCount(3);
    expect(await linhas.locator('[data-situacao]').evaluateAll(es => es.map(e => e.getAttribute('data-situacao')))).toEqual(['parada', 'na rua', 'terminou']);
    await expect(linhas.nth(0)).toContainText(/Teste Parada.*1\/3.*0\/2.*Parada há 2h(?!\d)/);
    await expect(linhas.nth(1)).toContainText(/Teste Na Rua.*2\/3.*1\/3.*Na rua/);
    await expect(linhas.nth(2)).toContainText(/Teste Terminou.*2\/2.*1\/2.*Terminou/);
  });

  // "Por que alguns pinos que eles finalizam a rota toda não ficam verificados" (dono, 29/10): o
  // número de verificados abre o porquê de cada endereço entregue, nas rotas de hoje e nas de 14
  // dias. Os casos medidos em 16 dias de rotas, inventados.
  test('o número de verificados abre o porquê de cada endereço entregue sem a porta verificada', async ({page, nuvem}) => {
    const hojeMaceio = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const pacote = (chave_lugar: string | null, entregue_em: string | null, endereco = 'Rua Teste, ' + chave_lugar) =>
      ({rota_id: 'r1', chave_lugar, endereco, entregue_em, spx_tn: null, sequencia: null, bairro: null, lat: -10.9, lng: -37.0});
    const passagem = (chave_lugar: string, extra: Record<string, unknown>) =>
      ({id: chave_lugar, motorista_id: 'Teste Rua', dia: hojeMaceio, chave_lugar, lat: -10.9, lng: -37.0, criado_em: antes(100), no_pino: false, pendente: false, recusada: false, ...extra});
    nuvem.tabelas = {
      rotas: [{id: 'r1', dia: hojeMaceio, arquivo: 'r1.xlsx', criado_em: antes(400), motorista_id: 'Teste Rua', perfis: {nome: 'Teste Rua'}}],
      pacotes: [
        pacote('49000100|10', antes(120)), pacote('49000100|20', antes(5)), pacote('49000100|30', antes(120)),
        pacote('49000100|40', antes(120)), pacote(null, antes(120), 'Travessa Teste, Sem N'), pacote('49000100|50', null),
      ],
      // a 43 m do pino (0,0001 grau de latitude são uns 11 m), e uma do motorista em conferência
      observacoes: [passagem('49000100|30', {lat: -10.9 + 43 / 111320}), passagem('49000100|40', {pendente: true, no_pino: true})],
    };
    nuvem.rpc = {posicoes: [{chave_lugar: '49000100|10', lat: -10.9, lng: -37.0, situacao: 'confirmado', motoristas: 2}]};
    await abrir(page);
    await menu(page, /^Admin/);
    const hoje = page.locator('[data-secao="Rotas de hoje"]');
    await hoje.locator('[data-porque-abrir="r1"]').click();
    const porque = hoje.locator('[data-porque="r1"]');
    await expect(porque).toContainText('1 de 5 endereço(s) entregue(s) com a porta verificada; 1 ainda por entregar.');
    expect(await porque.locator('[data-motivo]').evaluateAll(es => es.map(e => e.getAttribute('data-motivo')))).toEqual(['aprovar', 'subindo', 'longe', 'sem-chave']);
    await expect(porque.locator('[data-motivo="aprovar"]')).toContainText('Esperando você aprovar (1)');
    await expect(porque.locator('[data-motivo="longe"]')).toContainText('Rua Teste, 49000100|30 · a 43 m do pino');
    await expect(porque.locator('[data-motivo="sem-chave"]')).toContainText('Travessa Teste, Sem N');
    // pedidas só as marcas do motorista da rota, no dia dela
    expect(nuvem.pedidos.filter(p => p.caminho === 'observacoes').map(p => new URLSearchParams(p.busca).get('motorista_id'))).toEqual(['eq.Teste Rua']);
    await hoje.locator('[data-porque-abrir="r1"]').click();
    await expect(porque).toHaveCount(0);

    // a mesma conta nas rotas dos últimos 14 dias
    const naLista = page.locator('[data-rota="r1"]');
    await naLista.getByRole('button', {name: 'Portas verificadas'}).click();
    await expect(naLista.locator('[data-porque="r1"]')).toContainText('1 de 5 endereço(s) entregue(s) com a porta verificada');
  });

  // Os verificados por motorista em 14 dias (comandos do Admin, 29/10): a mesma conta de cada rota,
  // somada; a rota de quem administra fica fora. Inventados.
  test('as portas verificadas de cada motorista nos 14 dias, somando as rotas', async ({page, nuvem}) => {
    const dia = (n: number) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const rota = (id: string, nome: string, d: string, papel = 'motorista') =>
      ({id, dia: d, arquivo: id + '.xlsx', criado_em: antes(600), motorista_id: 'id ' + nome, perfis: {nome, papel}});
    const pacote = (rota_id: string, chave_lugar: string | null, entregue_em: string | null) =>
      ({rota_id, chave_lugar, endereco: 'Rua Teste, ' + chave_lugar, entregue_em, spx_tn: null, sequencia: null, bairro: null, lat: -10.9, lng: -37.0});
    // entregue ao meio-dia de Maceió do dia da rota: a de ontem entregue hoje entraria no painel do dia (rotasDoDia)
    const noDia = (n: number) => dia(n) + 'T15:00:00Z';
    nuvem.tabelas = {
      rotas: [rota('a1', 'Teste A', dia(1)), rota('a2', 'Teste A', dia(3)), rota('b1', 'Teste B', dia(2)), rota('z1', 'Teste Admin', dia(1), 'admin')],
      pacotes: [
        pacote('a1', '49000100|10', noDia(1)), pacote('a1', '49000100|10', noDia(1)), pacote('a1', '49000100|20', noDia(1)),
        pacote('a2', '49000100|30', noDia(3)), pacote('a2', '49000100|40', null),
        pacote('b1', '49000100|50', noDia(2)), pacote('b1', '49000100|60', noDia(2)), pacote('b1', '49000100|70', noDia(2)),
        pacote('z1', '49000100|80', noDia(1)),
      ],
    };
    let perguntou: string[] = [];
    nuvem.rpc = {posicoes: (corpo: {chaves: string[]}) => {
      perguntou.push(...corpo.chaves);
      return corpo.chaves.map(chave_lugar => ({chave_lugar, lat: -10.9, lng: -37.0, situacao: ['49000100|10', '49000100|30', '49000100|50'].includes(chave_lugar) ? 'confirmado' : 'sugestao', motoristas: 1}));
    }};
    await abrir(page);
    await menu(page, /^Admin/);
    perguntou = [];
    await page.locator('[data-verificadas-abrir]').click();
    const linhas = page.locator('[data-verificadas] [data-verificadas-de]');
    // o de menos verificadas primeiro
    await expect(linhas).toHaveCount(2);
    await expect(linhas.nth(0)).toContainText('Teste B · 1 de 3 endereço(s) entregue(s) com a porta verificada (33%), em 1 rota(s)');
    await expect(linhas.nth(1)).toContainText('Teste A · 2 de 3 endereço(s) entregue(s) com a porta verificada (66%), em 2 rota(s)');
    // só as portas entregues, e nenhuma da rota de quem administra
    expect([...new Set(perguntou)].sort()).toEqual(['49000100|10', '49000100|20', '49000100|30', '49000100|50', '49000100|60', '49000100|70']);
  });

  // Painel, parte 2 (19/10): o que tem conserto aparece com o botão que conserta. Inventados.
  test.describe('o que tem conserto no painel', () => {
    const hojeMaceio = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    // o dia no nome da planilha, como a Shopee escreve: o de hoje, não um fixo, que vira "outro dia" à meia-noite
    const planilha = (nome: string) => hojeMaceio().split('-').reverse().join('-') + ' ' + nome + '.xlsx';
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const pacote = (rota_id: string, chave_lugar: string | null, endereco: string, extra: Record<string, unknown> = {}) =>
      ({rota_id, chave_lugar, endereco, entregue_em: null, spx_tn: null, sequencia: null, bairro: 'Bairro Teste', lat: -10.95, lng: -37.05, ...extra});

    test('parada de hoje sem local: o admin marca a porta pelo mapa, e a sem chave diz por quê', async ({page, nuvem}) => {
      nuvem.tabelas = {
        rotas: [{id: 'r1', dia: hojeMaceio(), arquivo: 'Teste.xlsx', criado_em: antes(90), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}}],
        pacotes: [
          pacote('r1', '49000100|5', 'Rua Teste, 5', {entregue_em: antes(20)}),
          pacote('r1', '49000100|77', 'Rua Inventada, 77', {lat: null, lng: null}), pacote('r1', '49000100|77', 'Rua Inventada, 77', {lat: null, lng: null}),
          pacote('r1', null, 'Travessa Inventada, Casa Azul', {lat: null, lng: null}),
          // entregue sem pino: já não é problema
          pacote('r1', '49000100|88', 'Rua Inventada, 88', {lat: null, lng: null, entregue_em: antes(30)}),
        ],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Paradas de hoje sem local"]');
      await expect(secao.locator('summary')).toHaveText('Paradas de hoje sem local (2)');
      await expect(page.locator('[data-kpi="esperando"]')).toContainText('2 paradas sem local');
      await expect(secao.locator('[data-sem-local="Travessa Inventada, Casa Azul"]')).toContainText('Sem número da porta: a porta marcada não fica guardada.');
      await expect(secao.locator('[data-sem-local="Travessa Inventada, Casa Azul"]').getByRole('button')).toHaveCount(0);
      const item = secao.locator('[data-sem-local="49000100|77"]');
      await expect(item).toContainText('Bairro Teste · Teste · 2 pacotes');
      page.on('dialog', d => d.accept());
      await item.getByRole('button', {name: 'Marcar como admin'}).click();
      await expect(page.locator('[data-armado]')).toContainText('Rua Inventada, 77');
      await clicarMapa(page, -10.96, -37.04);
      await expect(aviso(page)).toContainText('Porta estimada gravada.');
      expect(nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo))
        .toEqual([expect.objectContaining({chave_lugar: '49000100|77', lat: -10.96, lng: -37.04})]);
    });

    // Luan, 20/12: "Porque Jeferson está entregando mas não tá aparecendo o mapa dele aqui pro admin?". A planilha
    // aberta ontem e entregue hoje é a rota de hoje; a de ontem sem entrega hoje não.
    test('a rota aberta ontem com entrega hoje aparece no painel de hoje', async ({page, nuvem}) => {
      const ontem = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
      const daPlanilha = ontem.split('-').reverse().join('-');
      nuvem.tabelas = {
        perfis: [{id: 'm1', nome: 'Teste', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Fulano', papel: 'motorista', ativo: true}],
        rotas: [
          {id: 'de-ontem', dia: ontem, arquivo: daPlanilha + ' Teste Inventado.xlsx', criado_em: antes(20 * 60), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}},
          {id: 'ontem-parada', dia: ontem, arquivo: daPlanilha + ' Fulano Inventado.xlsx', criado_em: antes(20 * 60), motorista_id: 'm2', perfis: {nome: 'Fulano', papel: 'motorista'}},
        ],
        pacotes: [
          pacote('de-ontem', '49000100|1', 'Rua Teste, 1', {entregue_em: new Date(Date.now() - 60000).toISOString()}), pacote('de-ontem', '49000100|2', 'Rua Teste, 2'),
          pacote('ontem-parada', '49000100|3', 'Rua Teste, 3'),
        ],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-rota-hoje]')).toHaveCount(1);
      await expect(page.locator('[data-rota-hoje]')).toContainText('Teste');
      await expect(page.locator('[data-kpi="rotas"] .kpi-num')).toHaveText('1');
      await expect(page.locator('[data-kpi="entregues"] .kpi-num')).toHaveText('1 de 2');
    });

    test('rota de outro dia ou de outro motorista fica fora dos números, e se apaga daqui', async ({page, nuvem}) => {
      nuvem.tabelas = {
        perfis: [{id: 'm1', nome: 'Teste', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Fulano', papel: 'motorista', ativo: true}],
        rotas: [
          {id: 'boa', dia: hojeMaceio(), arquivo: planilha('Teste Inventado'), criado_em: antes(300), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}},
          {id: 'dele', dia: hojeMaceio(), arquivo: planilha('Fulano Inventado'), criado_em: antes(200), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}},
          {id: 'velha', dia: hojeMaceio(), arquivo: '01-01-2026 Teste Inventado.xlsx', criado_em: antes(100), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}},
        ],
        pacotes: [
          pacote('boa', '49000100|1', 'Rua Teste, 1', {entregue_em: antes(10)}), pacote('boa', '49000100|2', 'Rua Teste, 2'),
          pacote('dele', '49000100|3', 'Rua Teste, 3'), pacote('velha', '49000100|4', 'Rua Teste, 4'),
        ],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Rotas para conferir"]');
      await expect(secao.locator('summary')).toHaveText('Rotas para conferir (2)');
      await expect(secao.locator('[data-para-conferir="dele"]')).toContainText('"Fulano" no nome do arquivo, na conta de Teste');
      await expect(secao.locator('[data-para-conferir="velha"]')).toContainText('Data 01/01/2026 no nome do arquivo, na conta de Teste');
      // os números e a tabela só com a rota de verdade
      await expect(page.locator('[data-kpi="rotas"] .kpi-num')).toHaveText('1');
      await expect(page.locator('[data-kpi="entregues"] .kpi-num')).toHaveText('1 de 2');
      await expect(page.locator('[data-rota-hoje]')).toHaveCount(1);
      // e o mapa do dia abre só com ela, um pino por endereço
      await expect(page.locator('.mapwrap .pino')).toHaveCount(2);
      // o Atualizar refaz o dia no mapa
      nuvem.tabelas.pacotes.push(pacote('boa', '49000100|5', 'Rua Teste, 5'));
      await page.getByRole('button', {name: '↻ Atualizar'}).click();
      await expect(page.locator('.mapwrap .pino')).toHaveCount(3);

      page.on('dialog', d => d.accept());
      await secao.locator('[data-para-conferir="dele"]').getByRole('button', {name: 'Apagar rota'}).click();
      await expect(aviso(page)).toContainText('Rota apagada.');
      const apagou = nuvem.pedidos.find(p => p.metodo === 'DELETE' && p.caminho === 'rotas');
      expect(apagou?.busca).toContain('id=eq.dele');
    });

    // Dono, 19/10: "minhas rotas só é pra ficar marcado quando eu marcar algum pino na rota
    // (entreguei aqui), de resto é somente eu testando".
    test('rota na conta de quem administra com uma marcação dele entra no painel, e a outra dele sem entrega não', async ({page, nuvem}) => {
      const EU = '00000000-0000-4000-8000-000000000001';
      const minha = (id: string, arquivo: string) => ({id, dia: hojeMaceio(), arquivo, criado_em: antes(100), motorista_id: EU, perfis: {nome: 'Você Teste', papel: 'admin'}});
      nuvem.tabelas = {
        rotas: [
          {id: 'boa', dia: hojeMaceio(), arquivo: 'Teste.xlsx', criado_em: antes(300), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}},
          minha('testando', planilha('Fulano Inventado')), minha('de-verdade', planilha('Ciclano Inventado')),
        ],
        pacotes: [pacote('boa', '49000100|9', 'Rua Teste, 9'), pacote('testando', '49000100|1', 'Rua Teste, 1'), pacote('de-verdade', '49000100|2', 'Rua Teste, 2', {entregue_em: antes(10)})],
        correcoes: [{chave_lugar: '49000100|2', lat: -10.95, lng: -37.05, criado_em: antes(10), motorista_id: EU, perfis: {nome: 'Você Teste', papel: 'admin'}}],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-rota-hoje]')).toHaveCount(2);
      await expect(page.locator('[data-rota-hoje="de-verdade"]')).toContainText('Você Teste');
      await expect(page.locator('[data-rota-hoje="testando"]')).toHaveCount(0);
      // nem para conferir: some do painel inteiro
      await expect(page.locator('[data-secao="Rotas para conferir"]')).toHaveCount(0);
    });

    // Dono, 11/12, rodando a rota dele com 10 entregas e nenhum pino marcado: "minha rota nunca aparece aqui pra revisar".
    test('rota na conta de quem administra entra no painel com uma entrega dele, sem marcação, e dá para revisar', async ({page, nuvem}) => {
      const EU = '00000000-0000-4000-8000-000000000001';
      const minha = (id: string) => ({id, dia: hojeMaceio(), arquivo: 'planilha', criado_em: antes(100), motorista_id: EU, perfis: {nome: 'Você Teste', papel: 'admin'}});
      nuvem.tabelas = {
        rotas: [minha('olhando'), minha('rodando')],
        pacotes: [pacote('olhando', '49000100|1', 'Rua Teste, 1'), pacote('rodando', '49000100|2', 'Rua Teste, 2', {entregue_em: antes(10)}), pacote('rodando', '49000100|3', 'Rua Teste, 3')],
        correcoes: [],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-rota-hoje="rodando"]')).toContainText('Você Teste');
      await expect(page.locator('[data-rota-hoje="rodando"]')).toContainText('1/2');
      await expect(page.locator('[data-rota-hoje]')).toHaveCount(1);
      await expect(page.locator('[data-revisar="rodando"]')).toBeVisible();
    });

    // Dono, 12/12, às 07h com a rota aberta e nenhuma entrega: "minha conta continua sem aparecer no administrador".
    test('rota na conta de quem administra entra no painel desde que abre, e a cópia da de um motorista não', async ({page, nuvem}) => {
      const EU = '00000000-0000-4000-8000-000000000001';
      const minha = (id: string, at_id: string, min: number) => ({id, dia: hojeMaceio(), arquivo: 'planilha', at_id, criado_em: antes(min), motorista_id: EU, perfis: {nome: 'Você Teste', papel: 'admin'}});
      nuvem.tabelas = {
        rotas: [
          {id: 'do-joao', dia: hojeMaceio(), arquivo: planilha('Joao Inventado'), at_id: 'AT-J', criado_em: antes(90), motorista_id: 'm1', perfis: {nome: 'João', papel: 'motorista'}},
          minha('aberta', 'AT-EU', 60), minha('copia', 'AT-J', 30),
        ],
        pacotes: [pacote('do-joao', '49000100|1', 'Rua Teste, 1'), pacote('aberta', '49000100|2', 'Rua Teste, 2'), pacote('copia', '49000100|1', 'Rua Teste, 1')],
        correcoes: [],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-rota-hoje="aberta"]')).toContainText('Você Teste');
      await expect(page.locator('[data-rota-hoje="aberta"]')).toContainText('Não começou');
      await expect(page.locator('[data-revisar="aberta"]')).toBeVisible();
      await expect(page.locator('[data-rota-hoje]')).toHaveCount(2);
      await expect(page.locator('[data-rota-hoje="copia"]')).toHaveCount(0);
    });

    // O César de 19/10 marcou cinco endereços de duas ruas parado num lugar só.
    test('em conferência, avisa quando endereços de ruas diferentes saíram do mesmo ponto', async ({page, nuvem}) => {
      const marca = (chave_lugar: string) => ({motorista_id: 'n1', chave_lugar, lat: -10.95, lng: -37.05, criado_em: antes(30), pendente: true, recusada: false});
      nuvem.tabelas = {observacoes: [marca('49000100|155'), marca('49000100|66'), marca('49000200|60')], correcoes: []};
      nuvem.rpc = {marcas_em_conferencia: [{
        motorista_id: 'n1', nome: 'Novo', chave_lugar: '49000100|155', endereco: 'Rua Inventada, 155', criado_em: antes(30),
        lat: -10.95, lng: -37.05, situacao: 'confirmado', lat_antes: null, lng_antes: null, situacao_antes: null, pino_lat: -10.953, pino_lng: -37.05, no_pino: false,
      }]};
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-conferir="49000100|155"] [data-mesmo-ponto]'))
        .toHaveText('Marcada do mesmo ponto que outros 2 endereços, de 2 ruas diferentes. Confira antes de aprovar.');
    });
  });

  // Dono, 19/10: "a lista gigante" das marcadas pelos motoristas, 342 endereços numa semana. Uma linha
  // por motorista, e a lista dele de 20 em 20. A semana inteira: só as 500 mais novas eram uns 3 dias.
  test('as marcadas pelos motoristas vêm uma linha por motorista, com a semana inteira, e a lista de 20 em 20', async ({page, nuvem}) => {
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const marca = (i: number, motorista_id: string, nome: string) =>
      ({id: motorista_id + i, chave_lugar: `4900${motorista_id === 'm1' ? 1 : 2}${String(i).padStart(3, '0')}|${i}`, lat: -10.9, lng: -37.0, criado_em: antes(60 + i), motorista_id, perfis: {nome, papel: 'motorista'}});
    nuvem.tabelas = {correcoes: [...Array.from({length: 1050}, (_, i) => marca(i, 'm1', 'Pedro')), ...Array.from({length: 3}, (_, i) => marca(i, 'm2', 'Luan'))]};
    await abrir(page);
    await menu(page, /^Admin/);
    const linhas = page.locator('[data-marcadas-de]');
    await expect(linhas).toHaveCount(2, {timeout: 20_000});
    await expect(linhas.nth(0)).toContainText('Pedro · 1050 endereço(s)');
    await expect(linhas.nth(1)).toContainText('Luan · 3 endereço(s)');
    const doPedro = linhas.nth(0);
    // a seção começa fechada desde 08/11: é para conferir quando ele quiser
    await page.locator('[data-secao="Marcadas pelos motoristas nos últimos 7 dias"] > summary').click();
    await doPedro.locator('summary', {hasText: 'Ver a lista (1050)'}).click();
    await expect(doPedro.locator('[data-lugar]')).toHaveCount(20);
    await doPedro.getByRole('button', {name: 'Mostrar mais 20 de 1030'}).click();
    await expect(doPedro.locator('[data-lugar]')).toHaveCount(40);
  });

  // Dono, 19/10: o cartão mostrava a chave no lugar do nome. O pedaço de 100 endereços para nas
  // 1.000 linhas, e um endereço com muitas entregas enchia a resposta. Inventados.
  test('cada marcação tem o nome do endereço, mesmo ao lado de um com mil entregas, e o da rota de vídeo', async ({page, nuvem}) => {
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const marca = (chave_lugar: string) => ({id: chave_lugar, chave_lugar, lat: -10.9, lng: -37.0, criado_em: antes(60), motorista_id: 'm1', perfis: {nome: 'Pedro', papel: 'motorista'}});
    nuvem.tabelas = {
      correcoes: [marca('49000100|1'), marca('49000100|2'), marca('49000100|3'), marca('49000100|4')],
      pacotes: [
        ...Array.from({length: 1000}, () => ({chave_lugar: '49000100|1', endereco: 'Rua Muito Entregue, 1', bairro: 'Bairro Teste'})),
        {chave_lugar: '49000100|2', endereco: 'Rua Pouco Entregue, 2', bairro: 'Bairro Teste'},
      ],
      // rota lida de vídeo não sobe pacote: o nome fica na passagem
      observacoes: [{chave_lugar: '49000100|3', endereco: 'Rua Do Video, 3'}],
    };
    await abrir(page);
    await menu(page, /^Admin/);
    const doPedro = page.locator('[data-marcadas-de="Pedro"]');
    await page.locator('[data-secao="Marcadas pelos motoristas nos últimos 7 dias"] > summary').click();
    await doPedro.locator('summary', {hasText: 'Ver a lista (4)'}).click();
    await expect(doPedro.locator('[data-lugar="49000100|1"] .orig')).toHaveText('Rua Muito Entregue, 1');
    await expect(doPedro.locator('[data-lugar="49000100|2"] .orig')).toHaveText('Rua Pouco Entregue, 2');
    await expect(doPedro.locator('[data-lugar="49000100|3"] .orig')).toHaveText('Rua Do Video, 3');
    // sem nome em lugar nenhum: a chave escrita como endereço, não crua
    await expect(doPedro.locator('[data-lugar="49000100|4"] .orig')).toHaveText('CEP 49000-100, nº 4');
  });

  // Revisão de 19/10: o novo de um motorista não é o do outro no mesmo endereço.
  test('os novos de cada motorista são os que ele marcou depois da última visita', async ({page, context, nuvem}) => {
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const marca = (chave_lugar: string, motorista_id: string, nome: string, min: number) =>
      ({id: chave_lugar + motorista_id, chave_lugar, lat: -10.9, lng: -37.0, criado_em: antes(min), motorista_id, perfis: {nome, papel: 'motorista'}});
    nuvem.tabelas = {correcoes: [marca('49000100|1', 'm1', 'Pedro', 2 * 1440), marca('49000100|1', 'm2', 'Luan', 60), marca('49000100|2', 'm1', 'Pedro', 3 * 1440)]};
    // a visita anterior foi há 12 horas
    await context.addInitScript(t => { if (!localStorage.getItem('rota-entregas-admin-visto')) localStorage.setItem('rota-entregas-admin-visto', t); }, String(Date.now() - 12 * 3600e3));
    await abrir(page);
    await menu(page, /^Admin/);
    // a linha de cada um; o cartão do endereço, lá dentro, continua com o selo de novo
    const linha = (nome: string) => page.locator(`[data-marcadas-de="${nome}"] > div`).first();
    await expect(linha('Luan')).toHaveText('Luan · 1 endereço(s) · 1 novo(s)');
    await expect(linha('Pedro')).toHaveText('Pedro · 2 endereço(s)');
  });

  // Desempenho, revisão de 19/10: o mesmo resultado, com menos coisa antes de a tela servir.
  test.describe('cargas em partes', () => {
    const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
    const hojeMaceio = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};
    const responder = (r: any, corpo: unknown, status = 200) => r.fulfill({status, contentType: 'application/json', headers: CORS, body: JSON.stringify(corpo)});
    const portao = () => { let abrir!: () => void; const p = new Promise<void>(ok => { abrir = ok; }); return {p, abrir}; };
    const K = '49000100|20';
    // uma marcação só do Luan, que espera decisão; sem pacote, o nome dela vem da passagem
    const umaDecisao = (nuvem: any) => {
      nuvem.tabelas = {
        perfis: [{id: 'm3', nome: 'César', papel: 'motorista', ativo: true, conferir: true}],
        correcoes: [{id: 1, chave_lugar: K, lat: -10.92, lng: -37.06, criado_em: antes(60), motorista_id: 'm2', perfis: {nome: 'Luan', papel: 'motorista'}}],
        observacoes: [{chave_lugar: K, endereco: 'Rua Inventada, 20', criado_em: antes(60)}],
      };
      nuvem.rpc = {posicoes: [{chave_lugar: K, lat: -10.92, lng: -37.06, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false}]};
    };
    const cartao = (page: any) => page.locator(`[data-secao="Precisa de você"] [data-lugar="${K}"]`);
    const gravarAvisos = (page: any) => page.addInitScript(() => {
      const vistos: string[] = (window as any).__avisos = [];
      new MutationObserver(() => {
        const t = document.getElementById('status')?.textContent || '';
        if (t && t !== vistos[vistos.length - 1]) vistos.push(t);
      }).observe(document, {subtree: true, childList: true, characterData: true});
    });

    test('as decisões aparecem antes dos nomes, com o endereço escrito pela chave, e o nome que chega é o mesmo', async ({page, nuvem}) => {
      umaDecisao(nuvem);
      const nomes = portao();
      await page.route('**/rest/v1/observacoes**', async r => { await nomes.p; await r.fallback(); });
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page)).toContainText('Só Luan marcou');
      await expect(cartao(page).locator('.orig')).toHaveText('CEP 49000-100, nº 20');
      await expect(cartao(page).locator('.orig')).toHaveClass(/provisorio/);
      // a lista está pronta: o Atualizar já não espera os nomes
      await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
      nomes.abrir();
      await expect(cartao(page).locator('.orig')).toHaveText('Rua Inventada, 20');
      await expect(cartao(page).locator('.orig')).not.toHaveClass(/provisorio/);
    });

    test('a busca de nomes falhando não tira as decisões, e não cobre o aviso de quem acabou de agir', async ({page, nuvem}) => {
      umaDecisao(nuvem);
      await gravarAvisos(page);
      await page.route('**/rest/v1/observacoes**', r => responder(r, {message: 'falhou'}, 500));
      await page.route('**/rest/v1/pacotes**', r => decodeURIComponent(r.request().url()).includes('chave_lugar=in.') ? responder(r, {message: 'falhou'}, 500) : r.fallback());
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page)).toContainText('Só Luan marcou');
      await expect(cartao(page).locator('.orig')).toHaveText('CEP 49000-100, nº 20');
      await expect(page.getByText(/Não consegui carregar/)).toHaveCount(0);
      page.on('dialog', d => d.accept());
      await page.locator('summary', {hasText: /^Motoristas/}).click();
      await page.locator('[data-motorista="César"]').getByRole('button', {name: 'Encerrar conferência'}).click();
      await expect(aviso(page)).toContainText('César: conferência encerrada.');
      // a carga que a ação pediu termina, e os nomes falham de novo, calados
      await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
      await page.waitForTimeout(800);
      const avisos: string[] = await page.evaluate(() => (window as any).__avisos);
      expect(avisos[avisos.length - 1]).toBe('César: conferência encerrada.');
      await expect(cartao(page)).toContainText('Só Luan marcou');
    });

    test('o nome de uma carga anterior, chegando atrasado, não troca o da carga atual', async ({page, nuvem}) => {
      umaDecisao(nuvem);
      const primeira = portao();
      let vez = 0;
      await page.route('**/rest/v1/observacoes**', async r => {
        if (++vez === 1) { await primeira.p; return responder(r, [{chave_lugar: K, endereco: 'Rua Velha, 20'}]); }
        return responder(r, [{chave_lugar: K, endereco: 'Rua Nova, 20'}]);
      });
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.orig')).toHaveText('CEP 49000-100, nº 20');
      await page.getByRole('button', {name: '↻ Atualizar'}).click();
      await expect(cartao(page).locator('.orig')).toHaveText('Rua Nova, 20');
      primeira.abrir();
      await page.waitForTimeout(800);
      await expect(cartao(page).locator('.orig')).toHaveText('Rua Nova, 20');
    });

    test('uma ação no meio da carga recarrega, e a resposta antiga das marcações não volta por cima', async ({page, nuvem}) => {
      umaDecisao(nuvem);
      const B = '49000100|30';
      const marcaDe = (chave_lugar: string) => [{id: 9, chave_lugar, lat: -10.92, lng: -37.06, criado_em: antes(30), motorista_id: 'm2', perfis: {nome: 'Luan', papel: 'motorista'}}];
      nuvem.rpc.posicoes = [
        {chave_lugar: K, lat: -10.92, lng: -37.06, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false},
        {chave_lugar: B, lat: -10.92, lng: -37.06, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false},
      ];
      const primeira = portao();
      // o app também lê as marcações ao abrir, para o selo do botão Mais: só as do Admin contam
      let noAdmin = false, vez = 0;
      await page.route('**/rest/v1/correcoes**', async r => {
        if (!noAdmin || !decodeURIComponent(r.request().url()).includes('criado_em=gte.')) return r.fallback();
        if (++vez === 1) { await primeira.p; return responder(r, marcaDe(K)); }
        return responder(r, marcaDe(B));
      });
      page.on('dialog', d => d.accept());
      await abrir(page);
      await page.waitForLoadState('networkidle');
      noAdmin = true;
      await menu(page, /^Admin/);
      // a primeira carga está presa nas marcações: o Atualizar espera, mas a ação não pode ser perdida
      await expect(page.getByRole('button', {name: 'Buscando…'})).toBeDisabled();
      await page.locator('summary', {hasText: /^Motoristas/}).click();
      await page.locator('[data-motorista="César"]').getByRole('button', {name: 'Encerrar conferência'}).click();
      await expect(page.locator(`[data-secao="Precisa de você"] [data-lugar="${B}"]`)).toBeVisible();
      primeira.abrir();
      await page.waitForTimeout(800);
      await expect(page.locator(`[data-secao="Precisa de você"] [data-lugar="${B}"]`)).toBeVisible();
      await expect(page.locator(`[data-lugar="${K}"]`)).toHaveCount(0);
      await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
    });

    test('os números do dia não esperam a contagem das rotas, e ela não os troca quando chega', async ({page, nuvem}) => {
      nuvem.tabelas = {
        rotas: [{id: 'r1', dia: hojeMaceio(), arquivo: 'Teste.xlsx', criado_em: antes(120), motorista_id: 'm1', perfis: {nome: 'Teste', papel: 'motorista'}}],
        pacotes: [
          {rota_id: 'r1', chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: antes(10), lat: -10.9, lng: -37.0},
          {rota_id: 'r1', chave_lugar: '49000100|2', endereco: 'Rua Teste, 2', entregue_em: null, lat: -10.91, lng: -37.0},
        ],
      };
      const contagem = portao();
      nuvem.rpc.contagem_das_rotas = [{rota_id: 'r1', pacotes: 2, entregues: 1}];
      await page.route('**/rest/v1/rpc/contagem_das_rotas', async r => { await contagem.p; await r.fallback(); });
      await abrir(page);
      await menu(page, /^Admin/);
      const numeros = page.locator('[data-kpi]');
      await expect(page.locator('[data-kpi="entregues"] .kpi-num')).toHaveText('1 de 2');
      await expect(page.locator('[data-rota-hoje="r1"]')).toContainText('1/2');
      await expect(page.locator('[data-rota="r1"]')).toHaveCount(0);
      const enquantoContava = await numeros.allInnerTexts();
      contagem.abrir();
      await expect(page.locator('[data-rota="r1"]')).toContainText('1/2 entregues');
      expect(await numeros.allInnerTexts()).toEqual(enquantoContava);
    });

    test('a base de ruas só conta quando a seção abre, diz que está contando, e o erro tem tentar de novo', async ({page, nuvem}) => {
      nuvem.rpc.cobertura = [{ruas_com_nome: 3548, trechos_sem_nome: 970, trechos_nossos: 4, passagens: 130, lugares: 96, lugares_confirmados: 21}];
      const conta = portao();
      let vez = 0;
      await page.route('**/rest/v1/rpc/cobertura', async r => {
        if (++vez === 1) return responder(r, {message: 'falhou'}, 500);
        await conta.p;
        await r.fallback();
      });
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
      // contado aqui: as respostas deste teste não passam pela nuvem falsa
      expect(vez, 'fechada, não conta').toBe(0);
      const secao = page.locator('[data-secao="Nossa base de ruas"]');
      await secao.locator('summary').click();
      await expect(secao.locator('[data-erro-base]')).toContainText('Não consegui contar a base de ruas');
      await expect(secao).not.toContainText(/\d+ ruas com nome/);
      await secao.getByRole('button', {name: 'Tentar de novo'}).click();
      await expect(secao.locator('[data-contando]')).toHaveText('Contando a base de ruas…');
      await expect(secao).not.toContainText(/\d+ ruas com nome/);
      conta.abrir();
      await expect(secao).toContainText('3548 ruas com nome · 970 trechos ainda sem nome');
      await expect(secao.locator('[data-contando], [data-erro-base]')).toHaveCount(0);
    });
  });

  // "As 500 mais novas" sem buscar de novo o que a semana já trouxe (revisão de 19/10): o conjunto
  // tem de ser o mesmo, nos limites e com horários empatados. Cada marcação num endereço só dela.
  test.describe('as marcações lidas', () => {
    const cep = (n: number) => String(n).padStart(8, '0');
    const semana = (n: number) => Array.from({length: n}, (_, i) => ({id: 10000 + i, chave_lugar: `${cep(49100000 + i)}|1`,
      lat: -10.9, lng: -37.0, criado_em: new Date(Date.now() - (i + 1) * 60000).toISOString(), motorista_id: 'm1', perfis: {nome: 'Pedro', papel: 'motorista'}}));
    // as mais velhas, j = 0 a mais nova; as de `empate` com o mesmo horário
    const velhas = (n: number, empate: number[] = []) => Array.from({length: n}, (_, j) => ({id: 20000 + j, chave_lugar: `${cep(49200000 + j)}|1`,
      lat: -10.9, lng: -37.0, criado_em: new Date(Date.now() - 8 * 864e5 - (empate.includes(j) ? empate[0] : j) * 60000).toISOString(), motorista_id: 'm1', perfis: {nome: 'Pedro', papel: 'motorista'}}));
    const velha = (j: number) => `${cep(49200000 + j)}|1`;
    const antigas = (page: any) => page.locator('[data-secao="Marcações mais antigas"]');

    for (const [nome, n, esperadas] of [['menos de 500', 499, [0]], ['exatamente 500', 500, []], ['mais de 500', 600, []]] as const) {
      test(`com ${nome} na semana`, async ({page, nuvem}) => {
        nuvem.tabelas = {correcoes: [...semana(n), ...velhas(30)]};
        await abrir(page);
        await menu(page, /^Admin/);
        await expect(page.locator('[data-marcadas-de="Pedro"]')).toContainText(`Pedro · ${n} endereço(s)`, {timeout: 20_000});
        if (esperadas.length) {
          await expect(antigas(page).locator('summary')).toHaveText(`Marcações mais antigas (${esperadas.length})`);
          for (const j of esperadas) await expect(antigas(page).locator(`[data-lugar="${velha(j)}"]`)).toHaveCount(1);
        } else {
          await expect(antigas(page)).toHaveCount(0);
          expect(nuvem.pedidos.filter(p => p.caminho === 'correcoes' && decodeURIComponent(p.busca).includes('criado_em=lt.')), 'a semana já tem as 500').toHaveLength(0);
        }
      });
    }

    test('com horários empatados no corte, entram as de id maior, sem repetir nem perder', async ({page, nuvem}) => {
      // faltam 10: as 7 mais novas e 3 das 6 empatadas (7 a 12), as de id maior
      nuvem.tabelas = {correcoes: [...semana(490), ...velhas(30, [7, 8, 9, 10, 11, 12])]};
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(antigas(page).locator('summary')).toHaveText('Marcações mais antigas (10)', {timeout: 20_000});
      for (const j of [0, 1, 2, 3, 4, 5, 6, 10, 11, 12]) await expect(antigas(page).locator(`[data-lugar="${velha(j)}"]`)).toHaveCount(1);
      for (const j of [7, 8, 9, 13]) await expect(page.locator(`[data-lugar="${velha(j)}"]`)).toHaveCount(0);
    });
  });

  // O servidor devolve 1.000 linhas e cala: 30 dias de uso dos botões passam disso no ritmo de
  // outubro, e 14 dias de rotas com uns 70 motoristas por dia.
  test('o Admin lê tudo em partes: uso dos botões e rotas acima de 1.000', async ({page, nuvem}) => {
    // longe de hoje em qualquer fuso, para o painel do dia não buscar os pacotes delas: nem os da rota de até dois dias
    // antes com entrega hoje (rotasDoDia)
    const ontem = new Date(Date.now() - 3 * 864e5).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
    nuvem.tabelas = {
      uso_dos_botoes: Array.from({length: 1200}, (_, i) => ({dia: ontem, botao: 'aqui', antes: '', vezes: 1, motorista_id: 'm' + i})),
      rotas: Array.from({length: 1001}, (_, i) => ({id: 'r' + i, dia: ontem, arquivo: null, criado_em: ontem + 'T12:00:00Z', motorista_id: 'm1', perfis: {nome: 'Teste'}})),
    };
    // a contagem responde só pelas rotas que pediram, e também para em 1.000
    nuvem.rpc = {contagem_das_rotas: (corpo: {ids: string[]}) => corpo.ids.map(id => ({rota_id: id, pacotes: 2, entregues: 1}))};
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator('summary', {hasText: /^Rotas dos últimos 14 dias/})).toHaveText('Rotas dos últimos 14 dias (1001)', {timeout: 15_000});
    await expect(page.locator('[data-rota="r1000"]')).toContainText('1/2 entregues');
    // contou no banco, sem cair em baixar os pacotes. O placar da revisão pede os entregues com o ponto da Shopee: esses
    // são para comparar, não para contar
    const busca = (p: {busca: string}) => decodeURIComponent(p.busca);
    expect(nuvem.pedidos.filter(p => p.caminho === 'pacotes' && busca(p).includes('rota_id=in.') && !busca(p).includes('linha=not.is.null'))).toHaveLength(0);
    await page.locator('summary', {hasText: 'Uso dos botões do cartão'}).click();
    await page.getByRole('button', {name: 'Ver a medição'}).click();
    await expect(page.locator('.item', {hasText: 'Estou aqui'})).toContainText('Estou aqui · 1200 vez(es)');
  });

  // Pedido de 03/10: colar o e-mail e sair com a senha, em vez do terminal. Que a conta entra de
  // verdade com ela, quem garante é o teste @nuvem; aqui é a tela.
  test('cria a conta de um motorista colando o e-mail, e a senha sai pronta para o WhatsApp', async ({page, context, nuvem}) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    nuvem.rpc = {criar_motorista: [{id: 'm9', nome: 'Motorista Inventado', senha: 'Abc23defGhjkmn'}]};
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('summary', {hasText: /^Motoristas/}).click();
    await page.getByLabel('E-mail do motorista').fill('  Motorista.Inventado@Exemplo.com ');
    await page.getByLabel('Nome do motorista').fill('Motorista Inventado');
    await page.getByRole('button', {name: 'Criar conta'}).click();

    await expect(page.locator('[data-senha]')).toHaveText('Abc23defGhjkmn');
    expect(nuvem.pedidos.find(p => p.caminho === 'rpc/criar_motorista')?.corpo)
      .toEqual({email_: 'motorista.inventado@exemplo.com', nome_: 'Motorista Inventado'});
    await expect(page.getByLabel('E-mail do motorista')).toHaveValue('');

    await page.getByRole('button', {name: 'Copiar para o WhatsApp'}).click();
    // a área de transferência do Windows devolve as quebras de linha como \r\n
    const copiado = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(copiado).toMatch(/^Seu acesso ao app de rota:\nhttp\S+\nE-mail: motorista\.inventado@exemplo\.com\nSenha: Abc23defGhjkmn$/);
  });

  // O que era `npm run motoristas -- senha`, `-- admin` e `-- motorista` no computador (29/10).
  test('gera senha nova de motorista e muda o papel pela tela, perguntando antes', async ({page, context, nuvem}) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    nuvem.tabelas = {perfis: [
      {id: 'm1', nome: 'Luan Teste', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Pedro Teste', papel: 'motorista', ativo: true},
      {id: 'm3', nome: 'Ana Teste', papel: 'admin', ativo: true},
    ]};
    nuvem.rpc = {nova_senha: () => 'Xyz23defGhjkmn', mudar_papel: () => null};
    const perguntas: string[] = [];
    page.on('dialog', d => { perguntas.push(d.message()); d.accept(); });
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('summary', {hasText: /^Motoristas/}).click();
    const luan = page.locator('[data-motorista="Luan Teste"]');
    await luan.getByRole('button', {name: 'Senha nova'}).click();
    await expect(luan.locator('[data-senha]')).toHaveText('Xyz23defGhjkmn');
    expect(perguntas.pop()).toContain('Gerar senha nova para Luan Teste?');
    expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/nova_senha').map(p => p.corpo)).toEqual([{motorista: 'm1'}]);
    await luan.getByRole('button', {name: 'Copiar para o WhatsApp'}).click();
    const copiado = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    expect(copiado).toMatch(/^Sua senha nova do app de rota:\nhttp\S+\nSenha: Xyz23defGhjkmn$/);

    await page.locator('[data-motorista="Pedro Teste"]').getByRole('button', {name: 'Tornar administrador'}).click();
    await expect(aviso(page)).toContainText('Pedro Teste agora é administrador.');
    expect(perguntas.pop()).toContain('Tornar Pedro Teste administrador?');
    const ana = page.locator('[data-motorista="Ana Teste"]');
    // de administrador não se gera senha por aqui
    await expect(ana.getByRole('button', {name: 'Senha nova'})).toHaveCount(0);
    await ana.getByRole('button', {name: 'Voltar a motorista'}).click();
    await expect(aviso(page)).toContainText('Ana Teste voltou a ser motorista.');
    expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/mudar_papel').map(p => p.corpo)).toEqual([
      {pessoa: 'm2', papel_: 'admin'}, {pessoa: 'm3', papel_: 'motorista'}]);
    // o próprio papel não se muda por aqui
    await expect(page.locator('[data-motorista="Você Teste"]').getByRole('button')).toHaveCount(0);

    // "Cancelar" não manda nada
    page.removeAllListeners('dialog');
    page.on('dialog', d => d.dismiss());
    await page.locator('[data-motorista="Pedro Teste"]').getByRole('button', {name: 'Senha nova'}).click();
    await page.waitForTimeout(500);
    expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/nova_senha')).toHaveLength(1);
  });

  test('sem a 028 rodada, a senha nova diz o que falta', async ({page, context, nuvem}) => {
    nuvem.tabelas = {perfis: [{id: 'm1', nome: 'Luan Teste', papel: 'motorista', ativo: true}]};
    await context.route('**/rest/v1/rpc/nova_senha', r => r.fulfill({
      status: 404, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
      body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function public.nova_senha(motorista) in the schema cache'}),
    }));
    page.on('dialog', d => d.accept());
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('summary', {hasText: /^Motoristas/}).click();
    await page.locator('[data-motorista="Luan Teste"]').getByRole('button', {name: 'Senha nova'}).click();
    await expect(aviso(page)).toContainText('falta rodar o supabase/028_senha_e_papel.sql');
    await expect(page.locator('[data-senha]')).toHaveCount(0);
  });

  test('sem o SQL da conta rodado, diz o que falta em vez de uma senha', async ({page, context}) => {
    await context.route('**/rest/v1/rpc/criar_motorista', r => r.fulfill({
      status: 404, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
      body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function public.criar_motorista(email_, nome_) in the schema cache'}),
    }));
    await abrir(page);
    await menu(page, /^Admin/);
    await page.locator('summary', {hasText: /^Motoristas/}).click();
    await page.getByLabel('E-mail do motorista').fill('motorista.inventado@exemplo.com');
    await page.getByRole('button', {name: 'Criar conta'}).click();
    await expect(aviso(page)).toContainText('falta rodar o supabase/019_criar_motorista.sql');
    await expect(page.locator('[data-senha]')).toHaveCount(0);
  });

  // Pedido de 28/09: "não faz sentido eu ter que procurar as mudanças que eles pedirem". As
  // marcações ficavam no fim da página, depois de 14 dias de rotas, todas misturadas.
  test.describe('no celular', () => {
    test.use({viewport: {width: 412, height: 915}});

    test('o que espera decisão aparece antes de tudo, e o novo desde a última visita vem marcado', async ({page, nuvem, context}) => {
      const hora = 3600e3, dia = 864e5, antes = (ms: number) => new Date(Date.now() - ms).toISOString();
      const [DECIDIR, PORTA, VELHA] = ['49000100|20', '49000100|30', '49000100|40'];
      const luan = {motorista_id: 'm1', perfis: {nome: 'Luan', papel: 'motorista'}};
      const pedro = {motorista_id: 'm2', perfis: {nome: 'Pedro', papel: 'motorista'}};
      nuvem.tabelas = {
        perfis: [{id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true}],
        rotas: [],
        pacotes: [
          {chave_lugar: DECIDIR, endereco: 'Rua B, 20', bairro: 'Centro'},
          {chave_lugar: PORTA, endereco: 'Rua C, 30', bairro: 'Centro'},
          {chave_lugar: VELHA, endereco: 'Rua D, 40', bairro: 'Centro'},
        ],
        correcoes: [
          {chave_lugar: PORTA, lat: -10.93, lng: -37.07, criado_em: antes(hora), ...pedro},
          {chave_lugar: DECIDIR, lat: -10.92, lng: -37.06, criado_em: antes(dia), ...luan},
          {chave_lugar: VELHA, lat: -10.94, lng: -37.08, criado_em: antes(20 * dia), ...luan},
          {chave_lugar: VELHA, lat: -10.94, lng: -37.08, criado_em: antes(20 * dia), ...pedro},
        ],
      };
      nuvem.rpc = {posicoes: [
        {chave_lugar: DECIDIR, lat: -10.92, lng: -37.06, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false},
        {chave_lugar: PORTA, lat: -10.93, lng: -37.07, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao', minha: false},
        {chave_lugar: VELHA, lat: -10.94, lng: -37.08, situacao: 'confirmado', motoristas: 2, entregas: 0, fonte: 'correcao', minha: false},
      ]};
      // a última vez que ele abriu o Admin foi há 12 horas
      await context.addInitScript(t => { if (!localStorage.getItem('rota-entregas-admin-visto')) localStorage.setItem('rota-entregas-admin-visto', t); }, String(Date.now() - 12 * hora));

      await abrir(page);
      // o aviso chega antes de ele entrar no Admin: o número fica na própria aba
      // o número fica no botão Mais, à vista em toda tela, e de novo no item do Admin
      await expect(page.getByRole('button', {name: 'Mais', exact: true}).locator('[data-selo]')).toHaveText('1');
      await page.getByRole('button', {name: 'Mais', exact: true}).click();
      await expect(page.locator('.menu').getByRole('button', {name: /^Admin/}).locator('[data-selo]')).toHaveText('1');
      await page.locator('.menu').getByRole('button', {name: /^Admin/}).click();
      await expect(page.locator('[data-resumo]')).toContainText('1 esperando você: 1 decisão.');
      await expect(page.locator('[data-resumo]')).toContainText('1 marcação(ões) nova(s) desde');

      // na ordem da tela: primeiro o que espera decisão, depois o que chegou, e o resto por último
      const secoes = await page.locator('#painel details > summary').allInnerTexts();
      expect(secoes.slice(0, 2)).toEqual(['Precisa de você (1)', 'Marcadas pelos motoristas nos últimos 7 dias (1)']);
      expect(secoes.indexOf('Marcações mais antigas (1)')).toBeGreaterThan(secoes.findIndex(s => s.startsWith('Rotas')));

      const decidir = page.locator(`[data-secao="Precisa de você"] [data-lugar="${DECIDIR}"]`);
      await expect(decidir).toContainText('Só Luan marcou, e ninguém entregou nesse ponto ainda.');
      await expect(decidir.getByRole('button', {name: 'Confirmar'})).toBeVisible();
      await expect(decidir).not.toContainText('novo');

      // uma linha por motorista; a lista dele abre de 20 em 20
      const doPedro = page.locator('[data-marcadas-de="Pedro"]');
      await expect(doPedro).toContainText('Pedro · 1 endereço(s) · 1 novo(s)');
      await page.locator('[data-secao="Marcadas pelos motoristas nos últimos 7 dias"] > summary').click();
      await doPedro.locator('summary', {hasText: 'Ver a lista (1)'}).click();
      const porta = page.locator(`[data-secao="Marcadas pelos motoristas nos últimos 7 dias"] [data-lugar="${PORTA}"]`);
      await expect(porta).toContainText('Confirmada na porta, com a entrega');
      await expect(porta).toContainText('novo');
      // a antiga existe, mas guardada: não disputa a vista com o que é de hoje
      await expect(page.locator(`[data-lugar="${VELHA}"]`)).toBeHidden();

      // voltando depois, o que ele já viu deixa de ser novo
      await page.locator('.cabecalho').getByRole('button', {name: 'Voltar'}).click();
      await menu(page, /^Admin/);
      await expect(page.locator('[data-resumo]')).toContainText('Nada novo desde');
      await expect(doPedro).not.toContainText('novo');
      await page.locator('[data-secao="Marcadas pelos motoristas nos últimos 7 dias"] > summary').click();
      await doPedro.locator('summary', {hasText: 'Ver a lista (1)'}).click();
      await expect(porta).toBeVisible();
      await expect(porta).not.toContainText('novo');
    });

    // 15/10: a porta que o Pedro verificou no lugar errado só se arrumava carregando a planilha dele.
    // A chave gravada tem de ser a que uma rota com esse endereço pergunta à nuvem: é por ela que o
    // celular do motorista recebe a porta ("porta verificada depois da rota montada").
    test('procurar um endereço mostra a porta que vale e de onde vem; marcar como admin grava na chave da rota, uma vez só, e cancelar não grava', async ({page, nuvem}) => {
      const FLORES = '49000106|900';
      await abrir(page);
      await carregar(page, ROTA_A);
      await expect.poll(() => nuvem.pedidos.some(p => p.caminho === 'rpc/posicoes' && (p.corpo as any)?.chaves?.includes(FLORES)),
        'a rota com a Rua das Flores, 900 pergunta por esta chave').toBe(true);

      nuvem.tabelas.pacotes = [
        {chave_lugar: FLORES, endereco: 'Rua das Flores, 900', bairro: 'Bairro Norte', cep: '49000-106'},
        {chave_lugar: '49000106|90', endereco: 'Rua das Flores, 90', bairro: 'Bairro Norte', cep: '49000-106'},
        {chave_lugar: '49000101|10', endereco: 'Rua das Acácias, 10', bairro: 'Bairro Norte', cep: '49000-101'},
      ];
      nuvem.rpc = {posicoes: [{chave_lugar: FLORES, lat: -10.963, lng: -37.047, situacao: 'confirmado', motoristas: 0, entregas: 1, fonte: 'entrega', minha: false}]};
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Procurar um endereço"]');
      await secao.getByLabel('Procurar um endereço').fill('flores 900');
      await secao.getByRole('button', {name: 'Procurar'}).click();
      const lugar = secao.locator(`[data-lugar-achado="${FLORES}"]`);
      await expect(lugar).toContainText('Rua das Flores, 900');
      await expect(lugar).toContainText('Verificada');
      await expect(lugar).toContainText('Por 1 entrega(s).');
      await expect(secao.locator('[data-lugar-achado]'), 'nem o 90 da mesma rua, nem outra rua').toHaveCount(1);
      const gravados = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes');

      page.once('dialog', d => d.dismiss());
      await lugar.getByRole('button', {name: 'Marcar como admin'}).click();
      await expect(page.locator('[data-armado]')).toContainText('Toque no mapa, no lugar certo de Rua das Flores, 900.');
      await clicarMapa(page, -10.97, -37.05);
      await expect(aviso(page)).toContainText('Nada gravado.');
      await expect(page.locator('[data-armado]')).toHaveCount(0);
      expect(gravados(), 'cancelar não grava').toHaveLength(0);

      nuvem.rpc = {posicoes: [{chave_lugar: FLORES, lat: -10.97, lng: -37.05, situacao: 'confirmado', motoristas: 1, entregas: 0, fonte: 'admin', minha: true}]};
      // daqui em diante toda pergunta é aceita: se o modo não desarmasse, o segundo toque gravaria
      page.on('dialog', d => d.accept());
      await lugar.getByRole('button', {name: 'Marcar como admin'}).click();
      await clicarMapa(page, -10.97, -37.05);
      await clicarMapa(page, -10.98, -37.06);
      await expect(aviso(page)).toContainText('Porta estimada gravada.');
      await expect(lugar, 'procurou de novo depois de gravar').toContainText('Marcada por quem administra.');
      expect(gravados()).toHaveLength(1);
      expect(gravados()[0].corpo).toMatchObject({chave_lugar: FLORES, lat: -10.97, lng: -37.05});
    });

    // 07/12, dono: "imagine o que você faz por trás para chegar nesses locais, só que agora com um visual para mim".
    // O desenho do 107 dos Náufragos (06/12), com dados inventados: a porta verificada é de um cliente (a entrega
    // antiga, com o complemento dele), e outro cliente do mesmo número tem porta própria a 3,3 km.
    test('o histórico de um endereço mostra cada marca, cada entrega com o complemento, as passagens e os comentários', async ({page, nuvem}) => {
      const FLORES = '49000106|900', PORTA = {lat: -10.963, lng: -37.047}, LONGE = {lat: -10.993, lng: -37.047};
      nuvem.tabelas.perfis = [{id: 'm1', nome: 'Pedro', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Ana', papel: 'motorista', ativo: true}];
      nuvem.tabelas.rotas = [{id: 'r1', motorista_id: 'm1', dia: '2026-10-30'}, {id: 'r2', motorista_id: 'm2', dia: '2026-12-06'}];
      nuvem.tabelas.pacotes = [
        {chave_lugar: FLORES, rota_id: 'r1', endereco: 'Rua das Flores, 900, Borracharia do Zé', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: '2026-10-30T13:00:00Z', criado_em: '2026-10-30T08:00:00Z', ...PORTA},
        {chave_lugar: FLORES, rota_id: 'r2', endereco: 'Rua das Flores, 900, Ao lado da loja azul', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: '2026-12-06T15:00:00Z', criado_em: '2026-12-06T08:00:00Z', ...LONGE},
        {chave_lugar: '49000106|90', rota_id: 'r2', endereco: 'Rua das Flores, 90, Outra casa', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: '2026-12-06T15:10:00Z', criado_em: '2026-12-06T08:00:00Z', ...PORTA},
      ];
      nuvem.tabelas.correcoes = [
        {chave_lugar: FLORES, motorista_id: 'm1', criado_em: '2026-10-30T13:00:00Z', pendente: false, ...PORTA},
        {chave_lugar: FLORES + '|lado da loja azul', motorista_id: 'm2', criado_em: '2026-12-06T15:00:00Z', pendente: true, ...LONGE},
        {chave_lugar: '49000106|90', motorista_id: 'm2', criado_em: '2026-12-06T15:10:00Z', ...PORTA},
      ];
      nuvem.tabelas.observacoes = [{chave_lugar: FLORES, motorista_id: 'm2', criado_em: '2026-12-06T15:00:30Z', precisao_m: 8, ...LONGE}];
      nuvem.rpc = {
        posicoes: [{chave_lugar: FLORES, ...PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao', minha: false}],
        comentarios_dos_lugares: [{id: 1, chave_lugar: FLORES, texto: 'Portão de ferro', quando: '2026-11-02T10:00:00Z', minha: false}],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Procurar um endereço"]');
      await secao.getByLabel('Procurar um endereço').fill('flores 900');
      await secao.getByRole('button', {name: 'Procurar'}).click();
      const lugar = secao.locator(`[data-lugar-achado="${FLORES}"]`);
      await lugar.getByRole('button', {name: 'Ver histórico'}).click();
      const h = lugar.locator('[data-historico]');

      await expect(h.locator('[data-complementos]')).toContainText('2 complementos diferentes neste número');
      const entregas = h.locator('[data-entrega]');
      await expect(entregas).toHaveCount(2);
      await expect(entregas.nth(0)).toContainText('Ana · lado da loja azul · pino a 3,3 km da porta de hoje');
      await expect(entregas.nth(1)).toContainText('Pedro · borracharia do ze · pino a 0 m da porta de hoje');
      const marcas = h.locator('[data-marca]');
      await expect(marcas, 'a do número e a porta própria do complemento; a do 90 é outro número').toHaveCount(2);
      await expect(marcas.nth(0)).toContainText('3,3 km da porta de hoje · porta própria de: lado da loja azul · esperando decisão');
      await expect(marcas.nth(0)).toHaveClass(/longe/);
      await expect(marcas.nth(1)).toContainText('Pedro');
      await expect(marcas.nth(1)).not.toHaveClass(/longe/);
      await expect(h.locator('[data-passagem]')).toContainText('Ana');
      await expect(h.locator('[data-passagem]')).toContainText('GPS ±8 m');
      await expect(h.locator('[data-comentario-historico]')).toContainText('Portão de ferro');

      await h.getByRole('button', {name: 'Ver tudo no mapa'}).click();
      // a porta, as duas marcas, as duas entregas e a passagem
      await expect(page.locator('.leaflet-marker-icon')).toHaveCount(6);
      // a porta de hoje fica por cima da marca e da entrega do mesmo ponto: no print, ela sumia debaixo delas
      const p = page.locator('.leaflet-marker-icon', {hasText: /^P$/});
      const caixa = (await p.boundingBox())!;
      expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.leaflet-marker-icon')?.textContent?.trim(),
        [caixa.x + caixa.width / 2, caixa.y + caixa.height / 2])).toBe('P');
    });

    // 07/12, dono: "quero poder fazer tudo que você pode fazer por lá". A porta de um complemento e o desfazer da
    // separação eram por script. Dados inventados: um número com dois clientes, um deles separado a 3,3 km.
    test('as entradas do número: desfazer a separação chama a 038 e a entrada volta à porta do número; marcar grava na chave da entrada', async ({page, nuvem}) => {
      const FLORES = '49000106|900', AZUL = FLORES + '|lado da loja azul', ZE = FLORES + '|borracharia do ze';
      const PORTA = {lat: -10.963, lng: -37.047}, LONGE = {lat: -10.993, lng: -37.047};
      nuvem.tabelas.perfis = [{id: 'm2', nome: 'Ana', papel: 'motorista', ativo: true}];
      nuvem.tabelas.rotas = [{id: 'r2', motorista_id: 'm2', dia: '2026-12-06'}];
      nuvem.tabelas.pacotes = [
        {chave_lugar: FLORES, rota_id: 'r2', endereco: 'Rua das Flores, 900, Ao lado da loja azul', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: null, criado_em: '2026-12-06T08:00:00Z'},
        {chave_lugar: FLORES, rota_id: 'r2', endereco: 'Rua das Flores, 900, Borracharia do Zé', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: null, criado_em: '2026-12-06T08:00:00Z'},
      ];
      nuvem.tabelas.correcoes = [{chave_lugar: AZUL, motorista_id: 'm2', criado_em: '2026-12-06T15:00:00Z', ...LONGE}];
      let separada = true;
      nuvem.rpc = {
        posicoes: (c: {chaves: string[]}) => [
          {chave_lugar: FLORES, ...PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao', minha: false},
          ...(separada ? [{chave_lugar: AZUL, ...LONGE, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false}] : []),
        ].filter(r => c.chaves.includes(r.chave_lugar)),
        desfazer_separacao: () => { separada = false; return {marcas: 1, passagens: 2}; },
      };
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Procurar um endereço"]');
      await secao.getByLabel('Procurar um endereço').fill('flores 900');
      await secao.getByRole('button', {name: 'Procurar'}).click();
      const lugar = secao.locator(`[data-lugar-achado="${FLORES}"]`);
      await lugar.getByRole('button', {name: 'Ver histórico'}).click();
      const h = lugar.locator('[data-historico]');
      const azul = h.locator('[data-entrada="lado da loja azul"]'), ze = h.locator('[data-entrada="borracharia do ze"]');
      await expect(azul.locator('[data-situacao-entrada]')).toHaveText('Separada: porta própria a 3,3 km da porta do número (sugestão).');
      await expect(ze.locator('[data-situacao-entrada]')).toHaveText('Usa a porta do número.');
      await expect(ze.getByRole('button', {name: 'Desfazer separação'}), 'sem porta própria, nada a desfazer').toHaveCount(0);

      page.on('dialog', d => d.accept());
      await azul.getByRole('button', {name: 'Desfazer separação'}).click();
      await expect(aviso(page)).toContainText('Separação desfeita: "lado da loja azul" volta a usar a porta do número.');
      expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/desfazer_separacao').map(p => p.corpo)).toEqual([{geral: FLORES, entrada: AZUL}]);
      await expect(azul.locator('[data-situacao-entrada]'), 'leu de novo depois de desfazer').toHaveText('Usa a porta do número.');

      const gravados = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo);
      await ze.getByRole('button', {name: 'Marcar a porta desta entrada'}).click();
      await expect(page.locator('[data-armado]')).toContainText('Rua das Flores, 900');
      await clicarMapa(page, -10.98, -37.06);
      await expect.poll(gravados).toHaveLength(1);
      expect(gravados()[0]).toMatchObject({chave_lugar: ZE, lat: -10.98, lng: -37.06});
    });

    // 07/12, dono: apagar com volta. O que eu apagava por script guardando a linha antes, agora no Admin, com a lixeira
    // da 039. A nuvem falsa faz o que a 039 e a 048 fazem: tira a linha da tabela e põe de volta com o mesmo id; a que
    // não entra (o id já usado, ou a passagem do mesmo motorista no mesmo lugar e dia) fica no registro da lixeira.
    function comLixeira(nuvem: NuvemFalsa, lixo = new Map<number, {tabela: string; linhas: any[]; apagado_em: string}>()) {
      nuvem.tabelas.lixeira = [...lixo].map(([id, l]) => ({id, ...l}));
      const ocupada = (tabela: string, x: any) => (nuvem.tabelas[tabela] || []).some((o: any) => o.id === x.id
        || (tabela === 'observacoes' && x.dia && o.dia === x.dia && o.chave_lugar === x.chave_lugar && o.motorista_id === x.motorista_id));
      return {
        apagar_com_volta: (c: {tabela_: string; ids: number[]}) => {
          const linhas = (nuvem.tabelas[c.tabela_] || []).filter((x: any) => c.ids.includes(x.id));
          nuvem.tabelas[c.tabela_] = (nuvem.tabelas[c.tabela_] || []).filter((x: any) => !c.ids.includes(x.id));
          const id = 9 + lixo.size;
          lixo.set(id, {tabela: c.tabela_, linhas, apagado_em: '2026-12-07T20:00:00Z'});
          nuvem.tabelas.lixeira = [...lixo].map(([id, l]) => ({id, ...l}));
          return id;
        },
        devolver_da_lixeira: (c: {lixo: number}) => {
          const l = lixo.get(c.lixo)!;
          const voltam = l.linhas.filter(x => !ocupada(l.tabela, x)), ficam = l.linhas.filter(x => !voltam.includes(x));
          nuvem.tabelas[l.tabela] = [...nuvem.tabelas[l.tabela] || [], ...voltam];
          if (ficam.length) lixo.set(c.lixo, {...l, linhas: ficam}); else lixo.delete(c.lixo);
          nuvem.tabelas.lixeira = [...lixo].map(([id, l]) => ({id, ...l}));
          return voltam.length;
        },
      };
    }
    const RUA_DAS_FLORES = '49000106|900', NA_PORTA = {lat: -10.963, lng: -37.047};
    async function historicoDasFlores(page: Page, nuvem: NuvemFalsa) {
      nuvem.tabelas.perfis = [{id: 'm1', nome: 'Pedro', papel: 'motorista', ativo: true}];
      nuvem.tabelas.pacotes = [{chave_lugar: RUA_DAS_FLORES, rota_id: 'r1', endereco: 'Rua das Flores, 900', bairro: 'Bairro Norte', cep: '49000-106', entregue_em: null, criado_em: '2026-12-06T08:00:00Z'}];
      nuvem.tabelas.correcoes = [{id: 41, chave_lugar: RUA_DAS_FLORES, motorista_id: 'm1', criado_em: '2026-12-06T15:00:00Z', ...NA_PORTA}];
      nuvem.tabelas.observacoes = [{id: 77, chave_lugar: RUA_DAS_FLORES, motorista_id: 'm1', criado_em: '2026-12-06T15:00:30Z', precisao_m: 8, ...NA_PORTA}];
      nuvem.rpc = {posicoes: [{chave_lugar: RUA_DAS_FLORES, ...NA_PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao', minha: false}], ...comLixeira(nuvem)};
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Procurar um endereço"]');
      await secao.getByLabel('Procurar um endereço').fill('flores 900');
      await secao.getByRole('button', {name: 'Procurar'}).click();
      const lugar = secao.locator(`[data-lugar-achado="${RUA_DAS_FLORES}"]`);
      await lugar.getByRole('button', {name: 'Ver histórico'}).click();
      return lugar.locator('[data-historico]');
    }

    test('apagar uma marca no histórico tira ela do banco, e o Desfazer devolve a mesma linha', async ({page, nuvem}) => {
      const h = await historicoDasFlores(page, nuvem);
      await expect(h.locator('[data-marca]')).toHaveCount(1);
      page.on('dialog', d => d.accept());
      await h.locator('[data-marca]').getByRole('button', {name: 'Apagar'}).click();
      await expect(aviso(page)).toContainText('apagada.');
      expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/apagar_com_volta').map(p => p.corpo)).toEqual([{tabela_: 'correcoes', ids: [41]}]);
      await expect(h.locator('[data-marca]'), 'leu de novo: a marca saiu').toHaveCount(0);
      await expect(h.locator('[data-passagem]'), 'a passagem fica').toHaveCount(1);
      await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
      await expect(aviso(page)).toContainText('Devolvida');
      await expect(h.locator('[data-marca]'), 'voltou').toHaveCount(1);
      expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/devolver_da_lixeira').map(p => p.corpo)).toEqual([{lixo: 9}]);
    });

    test('a passagem apagada fica em "Apagadas pelo Admin", e Devolver põe de volta depois do aviso sumir', async ({page, nuvem}) => {
      const h = await historicoDasFlores(page, nuvem);
      page.on('dialog', d => d.accept());
      await h.locator('[data-passagem]').getByRole('button', {name: 'Apagar'}).click();
      await expect(h.locator('[data-passagem]')).toHaveCount(0);
      expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/apagar_com_volta').map(p => p.corpo)).toEqual([{tabela_: 'observacoes', ids: [77]}]);
      const lixeira = page.locator('[data-secao="Apagadas pelo Admin"]');
      await lixeira.locator('summary').click();
      const apagada = lixeira.locator('[data-apagada="9"]');
      await expect(apagada).toContainText('Passagem do GPS · 49000106|900');
      await apagada.getByRole('button', {name: 'Devolver'}).click();
      await expect(aviso(page)).toContainText('Devolvida');
      await expect(lixeira.locator('[data-apagada]'), 'saiu da lixeira').toHaveCount(0);
      expect(nuvem.tabelas.observacoes.map((o: any) => o.id)).toEqual([77]);
    });

    // 26/12 (048): a 039 tirava o registro da lixeira mesmo quando a linha não entrava, e o Desfazer dizia "Devolvida"
    test('o Desfazer que não consegue devolver diz que nada voltou, e a passagem continua na lixeira', async ({page, nuvem}) => {
      const h = await historicoDasFlores(page, nuvem);
      nuvem.tabelas.observacoes[0].dia = '2026-12-06';
      page.on('dialog', d => d.accept());
      await h.locator('[data-passagem]').getByRole('button', {name: 'Apagar'}).click();
      await expect(h.locator('[data-passagem]')).toHaveCount(0);
      // a passagem do mesmo motorista no mesmo lugar e dia, chegada depois da exclusão
      nuvem.tabelas.observacoes.push({id: 78, chave_lugar: RUA_DAS_FLORES, motorista_id: 'm1', dia: '2026-12-06', criado_em: '2026-12-06T16:00:00Z', precisao_m: 5, ...NA_PORTA});
      await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
      await expect(aviso(page)).toContainText('Nada voltou');
      const lixeira = page.locator('[data-secao="Apagadas pelo Admin"]');
      await lixeira.locator('summary').click();
      await expect(lixeira.locator('[data-apagada="9"]'), 'continua na lixeira').toContainText('Passagem do GPS · 49000106|900');
    });

    test('o Devolver que traz só parte diz quantas voltaram, e a que não voltou continua na lixeira', async ({page, nuvem}) => {
      const dia = '2026-12-06';
      const passagem = (id: number, chave: string, criado_em = '2026-12-06T15:00:00Z') =>
        ({id, chave_lugar: chave, motorista_id: 'm1', dia, criado_em, precisao_m: 8, ...NA_PORTA});
      nuvem.tabelas.perfis = [{id: 'm1', nome: 'Pedro', papel: 'motorista', ativo: true}];
      nuvem.tabelas.observacoes = [passagem(90, RUA_DAS_FLORES, '2026-12-06T17:00:00Z')];
      nuvem.rpc = comLixeira(nuvem, new Map([[20, {tabela: 'observacoes', apagado_em: '2026-12-06T16:00:00Z',
        linhas: [passagem(77, RUA_DAS_FLORES), passagem(78, '49000106|950')]}]]));
      await abrir(page);
      await menu(page, /^Admin/);
      const lixeira = page.locator('[data-secao="Apagadas pelo Admin"]');
      await lixeira.locator('summary').click();
      const apagada = lixeira.locator('[data-apagada="20"]');
      await expect(apagada).toContainText('Passagens do GPS (2) · 49000106|900');
      await apagada.getByRole('button', {name: 'Devolver'}).click();
      await expect(aviso(page)).toContainText('Voltou 1 de 2. A outra continua em "Apagadas pelo Admin".');
      await expect(apagada, 'ficou só a que não voltou').toContainText('Passagem do GPS · 49000106|900');
      expect(nuvem.tabelas.observacoes.map((o: any) => o.id).sort()).toEqual([78, 90]);
    });

    test('o histórico procura o endereço no Google Maps, com o bairro e a cidade do CEP, mesmo sem rota aberta', async ({page, nuvem}) => {
      const h = await historicoDasFlores(page, nuvem);
      const link = h.getByRole('link', {name: 'Procurar no Google Maps'});
      const href = await link.getAttribute('href');
      expect(href!.startsWith('https://www.google.com/maps/search/?api=1&query=')).toBe(true);
      expect(decodeURIComponent(href!.split('query=')[1])).toBe('Rua das Flores, 900, Bairro Norte, Aracaju');
      await expect(link).toHaveAttribute('target', '_blank');
    });

    test('sem a 039 rodada, o Apagar das marcações continua apagando, como antes', async ({page, nuvem}) => {
      const agora = new Date().toISOString();
      nuvem.tabelas = {
        perfis: [{id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true}, {id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true}],
        correcoes: [
          {id: 1, chave_lugar: '49000100|20', lat: -10.9201, lng: -37.0601, criado_em: agora, motorista_id: 'm1', perfis: {nome: 'Luan', papel: 'motorista'}},
          {id: 2, chave_lugar: '49000100|20', lat: -10.93, lng: -37.07, criado_em: agora, motorista_id: 'm2', perfis: {nome: 'Pedro', papel: 'motorista'}},
        ],
      };
      nuvem.rpc = {posicoes: [{chave_lugar: '49000100|20', lat: -10.9201, lng: -37.0601, situacao: 'sugestao', motoristas: 1, minha: false}]};
      await page.route('**/rest/v1/rpc/apagar_com_volta', r => r.fulfill({status: 404, contentType: 'application/json', headers: {'access-control-allow-origin': '*'},
        body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function public.apagar_com_volta(ids, tabela_) in the schema cache'})}));
      await abrir(page);
      await menu(page, /^Admin/);
      page.on('dialog', d => d.accept());
      const lugar = page.locator('[data-secao="Precisa de você"] [data-lugar="49000100|20"]');
      await lugar.locator('[data-marcacao="Pedro"]').getByRole('button', {name: 'Apagar'}).click();
      await expect(aviso(page)).toContainText('Marcação apagada.');
      await expect(aviso(page).getByRole('button', {name: 'Desfazer'}), 'sem a lixeira, não promete volta').toHaveCount(0);
      const apagou = nuvem.pedidos.find(p => p.metodo === 'DELETE' && p.caminho === 'correcoes')!;
      expect(decodeURIComponent(apagou.busca)).toContain('motorista_id=eq.m2');
    });

    // 15/10: um dos dois motoristas novos marcou duas portas erradas, e uma já apareceu verificada
    // para todos. Em conferência, o que ele marca ou entrega espera aqui (022).
    test('o motorista em conferência espera o admin: aprova um por um, as do pino de uma vez, apaga, e encerra a conferência', async ({page, nuvem}) => {
      page.on('dialog', d => d.accept());
      const [LONGE, PERTO, PINO1, PINO2, PENDENTE] = ['49000100|1', '49000100|2', '49000100|3', '49000100|4', '49000100|5'];
      const pino = {lat: -10.95, lng: -37.05}, casa = {lat: -10.9185, lng: -37.05};
      // Cada uma com a sua hora: as do pino vêm da mais nova para a mais antiga, e com o relógio da hora de criar a
      // ordem dependia de as duas caírem no mesmo milissegundo (falhou na publicação do #125, 11/12).
      const agora = Date.now();
      const doNovo = (chave: string, extra: Record<string, unknown>, minutosAtras = 0) => ({
        motorista_id: 'm3', nome: 'César', chave_lugar: chave, endereco: `Rua E, ${chave.split('|')[1]}, Centro`, criado_em: new Date(agora - minutosAtras * 60000).toISOString(),
        situacao: 'confirmado', lat_antes: null, lng_antes: null, situacao_antes: null, pino_lat: pino.lat, pino_lng: pino.lng, no_pino: false, ...extra,
      });
      nuvem.tabelas = {
        perfis: [{id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true, conferir: false}, {id: 'm3', nome: 'César', papel: 'motorista', ativo: true, conferir: true}],
        rotas: [],
        pacotes: [{chave_lugar: PENDENTE, endereco: 'Rua E, 5', bairro: 'Centro'}],
        // a marcação dele está no banco, mas pendente: não é uma "só Luan marcou" para decidir
        correcoes: [{chave_lugar: PENDENTE, lat: casa.lat, lng: casa.lng, criado_em: new Date().toISOString(), pendente: true, motorista_id: 'm3', perfis: {nome: 'César', papel: 'motorista'}}],
      };
      nuvem.rpc = {marcas_em_conferencia: [
        doNovo(PERTO, {lat: -10.9502, lng: -37.05}),
        doNovo(LONGE, casa),
        doNovo(PINO1, {...pino, no_pino: true}, 1),
        doNovo(PINO2, {...pino, no_pino: true}, 2),
      ]};

      await abrir(page);
      await expect(page.getByRole('button', {name: 'Mais', exact: true}).locator('[data-selo]')).toHaveText('4');
      await menu(page, /^Admin/);
      await expect(page.locator('[data-resumo]')).toContainText('4 esperando você: 4 marcações em conferência.');
      await expect(page.locator(`[data-lugar="${PENDENTE}"]`), 'a pendente não aparece como marcação comum').toHaveCount(0);

      const secao = page.locator('[data-secao="Em conferência"]');
      await expect(secao.locator('summary').first()).toHaveText('Em conferência (4)');
      // a mais longe do pino primeiro
      await expect(secao.locator('[data-conferencia="César"] > [data-conferir]')).toHaveCount(2);
      const longe = secao.locator('[data-conferencia="César"] > [data-conferir]').first();
      await expect(longe).toHaveAttribute('data-conferir', LONGE);
      await expect(longe).toContainText('A 3,5 km do pino da rota. Aprovada, fica verificada.');

      const decididas = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/decidir_marcas').map(p => p.corpo);
      await longe.getByRole('button', {name: 'Aprovar'}).click();
      await expect(aviso(page)).toContainText('Aprovada: vale para todos os motoristas.');
      await secao.getByRole('button', {name: 'Aprovar as 2 entregues no pino da rota'}).click();
      await expect.poll(() => decididas().length).toBe(2);
      await longe.getByRole('button', {name: 'Apagar'}).click();
      await expect(aviso(page)).toContainText('Apagada: não vale para ninguém.');
      expect(decididas()).toEqual([
        {motorista: 'm3', chaves: [LONGE], aprovar: true},
        {motorista: 'm3', chaves: [PINO1, PINO2], aprovar: true},
        {motorista: 'm3', chaves: [LONGE], aprovar: false},
      ]);

      await page.getByText(/^Motoristas \(/).click();
      await expect(page.locator('[data-motorista="César"] .tag')).toHaveText('em conferência');
      await expect(page.locator('[data-motorista="Luan"] .tag')).toHaveCount(0);
      await expect(page.locator('[data-motorista="Luan"]').getByRole('button', {name: 'Pôr em conferência'})).toBeVisible();
      await page.locator('[data-motorista="César"]').getByRole('button', {name: 'Encerrar conferência'}).click();
      await expect(aviso(page)).toContainText('César: conferência encerrada.');
      const mudou = nuvem.pedidos.find(p => p.metodo === 'PATCH' && p.caminho === 'perfis')!;
      expect(mudou.corpo).toEqual({conferir: false});
      expect(mudou.busca).toContain('id=eq.m3');
    });

    // 16/10: o César chegou com 33 endereços longe do pino, e apagar um por um era um saco.
    test('em conferência, escolhe várias e apaga juntas, numa pergunta só', async ({page, nuvem}) => {
      const chaves = ['49000200|1', '49000200|2', '49000200|3', '49000200|4'];
      const pino = {lat: -10.95, lng: -37.05};
      nuvem.tabelas = {perfis: [{id: 'm3', nome: 'César', papel: 'motorista', ativo: true, conferir: true}], rotas: [], pacotes: [], correcoes: []};
      // a do pino fica de fora: "Escolher as N" pega só as que mudam a porta
      nuvem.rpc = {marcas_em_conferencia: chaves.map((chave, k) => ({
        motorista_id: 'm3', nome: 'César', chave_lugar: chave, endereco: `Rua F, ${k + 1}, Centro`, criado_em: new Date().toISOString(),
        situacao: 'sugestao', lat_antes: null, lng_antes: null, situacao_antes: null, pino_lat: pino.lat, pino_lng: pino.lng,
        ...(k < 3 ? {lat: -10.96 - k / 100, lng: -37.05, no_pino: false} : {...pino, no_pino: true}),
      }))};
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Em conferência"]');
      const doCesar = secao.locator('[data-conferencia="César"]');
      const linha = (chave: string) => doCesar.locator(`[data-conferir="${chave}"]`);
      const lote = doCesar.locator('[data-lote]');
      const decididas = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/decidir_marcas').map(p => p.corpo);
      await expect(lote).toHaveCount(0);

      // tocar no endereço marca; a ordem do pedido é a da lista (a mais longe primeiro), não a dos toques
      await linha(chaves[0]).getByText('Rua F, 1, Centro').click();
      await linha(chaves[2]).getByRole('checkbox').check();
      await expect(lote.getByRole('button', {name: 'Apagar as 2 escolhidas'})).toBeVisible();

      page.once('dialog', d => d.dismiss());
      await lote.getByRole('button', {name: 'Apagar as 2 escolhidas'}).click();
      await expect(lote, 'cancelar não desmarca').toContainText('Apagar as 2 escolhidas');
      expect(decididas(), 'cancelar não apaga').toEqual([]);

      page.once('dialog', d => { expect(d.message()).toContain('Apagar o que César marcou em 2 endereços?'); d.accept(); });
      await lote.getByRole('button', {name: 'Apagar as 2 escolhidas'}).click();
      await expect(aviso(page)).toContainText('Apagadas as 2: não valem para ninguém.');
      expect(decididas()).toEqual([{motorista: 'm3', chaves: [chaves[2], chaves[0]], aprovar: false}]);
      await expect(lote, 'as apagadas saem da escolha').toHaveCount(0);

      await doCesar.locator('[data-escolher-todas]').click();
      await expect(lote.getByRole('button', {name: 'Apagar as 3 escolhidas'})).toBeVisible();
      await expect(linha(chaves[3]).getByRole('checkbox', {includeHidden: true})).not.toBeChecked();
      await lote.getByRole('button', {name: 'Desmarcar'}).click();
      await expect(lote).toHaveCount(0);
      await expect(doCesar.getByRole('checkbox', {checked: true})).toHaveCount(0);
    });

    // 030: marca longe de uma porta verificada, de quem não está em conferência. Aprovar trocaria a
    // porta ou não conforme a contagem; aqui só se define o ponto dela como porta, ou se apaga.
    test('em disputa com a porta verificada: sem aprovar, define a posição dela como porta ou apaga', async ({page, nuvem}) => {
      const [BRIGA, COMUM] = ['49000300|1', '49000300|2'];
      const porta = {lat: -10.95, lng: -37.05}, marca = {lat: -10.9185, lng: -37.05};
      const linha = (chave: string, extra: Record<string, unknown>) => ({
        motorista_id: 'm1', nome: 'Luan', chave_lugar: chave, endereco: `Rua G, ${chave.split('|')[1]}, Centro`, criado_em: new Date().toISOString(),
        situacao: 'confirmado', pino_lat: null, pino_lng: null, no_pino: false, ...extra,
      });
      // a marca dele, de propósito: só a disputa de quem marcou vem para a conferência (23/12)
      const correcoes = [{motorista_id: 'm1', chave_lugar: BRIGA, ...marca, criado_em: new Date().toISOString(), pendente: true, disputa: true}];
      nuvem.tabelas = {perfis: [{id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true, conferir: false}], rotas: [], pacotes: [], correcoes};
      nuvem.rpc = {marcas_em_conferencia: [
        // na disputa a porta com o pendente dele é a mesma de hoje; o ponto dele vem em marca_*
        linha(BRIGA, {...porta, lat_antes: porta.lat, lng_antes: porta.lng, situacao_antes: 'confirmado', disputa: true, marca_lat: marca.lat, marca_lng: marca.lng}),
        linha(COMUM, {lat: -10.96, lng: -37.05, lat_antes: null, lng_antes: null, situacao_antes: null, disputa: false, marca_lat: null, marca_lng: null}),
      ]};
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Em conferência"]');
      await expect(secao.locator('summary').first()).toHaveText('Em conferência (2)');
      const briga = secao.locator(`[data-conferir="${BRIGA}"]`), comum = secao.locator(`[data-conferir="${COMUM}"]`);
      await expect(briga.locator('[data-disputa]')).toHaveText('em disputa');
      // o .tag tem letra branca e o fundo vem de quem usa: sem ele, o selo sumia na tela (07/11,
      // visto no Supabase local), e só o texto era conferido
      await expect(briga.locator('[data-disputa]')).toHaveCSS('background-color', 'rgb(220, 38, 38)');
      await expect(briga.locator('[data-disputa]')).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(briga).toContainText('A porta verificada hoje fica a 3,5 km. Só muda a porta se você definir esta posição como porta.');
      await expect(briga.getByRole('button', {name: 'Aprovar'}), 'na disputa não se aprova').toHaveCount(0);
      await expect(comum.locator('[data-disputa]')).toHaveCount(0);
      await expect(comum.getByRole('button', {name: 'Aprovar'})).toBeVisible();

      const definidas = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes');
      page.once('dialog', d => d.dismiss());
      await briga.getByRole('button', {name: 'Definir esta posição como porta'}).click();
      await expect(briga.getByRole('button', {name: 'Definir esta posição como porta'})).toBeEnabled();
      expect(definidas(), 'cancelar não grava').toEqual([]);

      page.once('dialog', d => { expect(d.message()).toContain('Definir a posição que Luan marcou como a porta de Rua G, 1, Centro?'); d.accept(); });
      await briga.getByRole('button', {name: 'Definir esta posição como porta'}).click();
      await expect(aviso(page)).toContainText('Porta definida: vale para todos os motoristas.');
      // o ponto da marca dele, não a porta de hoje
      expect(definidas().map(p => p.corpo)).toEqual([{chave_lugar: BRIGA, lat: marca.lat, lng: marca.lng}]);

      // a lista desta nuvem falsa não muda: o cartão continua, para conferir o Apagar
      const decididas = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/decidir_marcas').map(p => p.corpo);
      const doDefinir = decididas().length;
      page.once('dialog', d => d.accept());
      await briga.getByRole('button', {name: 'Apagar'}).click();
      await expect(aviso(page)).toContainText('Apagada: não vale para ninguém.');
      expect(decididas().slice(doDefinir)).toEqual([{motorista: 'm1', chaves: [BRIGA], aprovar: false}]);
    });

    // Dono, 23/12: "se a pessoa coloca entreguei, é só pra adiantar e o pino está certo, pq tem que conferir?". O
    // Entregar simples grava só a passagem; longe da porta verificada ela fica pendente no banco, sem contar para a
    // porta, mas o cartão dela não vem: o "Definir" nele punha a porta no GPS do toque (Estrada Sonho Meu, 220).
    test('a disputa de quem só apertou Entregar não vem para a conferência; a de quem marcou vem', async ({page, nuvem}) => {
      const [MARCOU, SO_ENTREGOU] = ['49000300|5', '49000300|6'];
      const porta = {lat: -10.95, lng: -37.05}, gps = {lat: -10.9504, lng: -37.0497};
      const linha = (chave: string) => ({
        motorista_id: 'm2', nome: 'Pedro', chave_lugar: chave, endereco: `Rua G, ${chave.split('|')[1]}, Centro`, criado_em: new Date().toISOString(),
        situacao: 'confirmado', ...porta, lat_antes: porta.lat, lng_antes: porta.lng, situacao_antes: 'confirmado',
        pino_lat: porta.lat, pino_lng: porta.lng, no_pino: false, disputa: true, marca_lat: gps.lat, marca_lng: gps.lng,
      });
      nuvem.tabelas = {
        perfis: [{id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true, conferir: false}], rotas: [], pacotes: [],
        // só o MARCOU tem correção: arrastou o pino ou apertou Entreguei aqui
        correcoes: [{motorista_id: 'm2', chave_lugar: MARCOU, ...gps, criado_em: new Date().toISOString(), pendente: true, disputa: true}],
        observacoes: [MARCOU, SO_ENTREGOU].map(chave => ({motorista_id: 'm2', chave_lugar: chave, ...gps, criado_em: new Date().toISOString(), pendente: true, recusada: false, disputa: true})),
      };
      nuvem.rpc = {marcas_em_conferencia: [linha(MARCOU), linha(SO_ENTREGOU)]};
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Em conferência"]');
      // espera a lista chegar antes de olhar o que falta nela
      await expect(secao.locator(`[data-conferir="${MARCOU}"]`).getByRole('button', {name: 'Definir esta posição como porta'})).toBeVisible();
      await expect(secao.locator('summary').first()).toHaveText('Em conferência (1)');
      await expect(secao.locator(`[data-conferir="${SO_ENTREGOU}"]`), 'o Entregar simples não vira cartão').toHaveCount(0);
    });

    // Dono, 25/11: Pedro marcou a Rua Três, 123 em dois pontos a 249 m (24/11, 09:26 e 09:28), e as
    // duas ficaram em disputa. O Definir gravava a porta no ponto mostrado, a outra marca continuava
    // longe dela, o cartão voltava igual, e cada toque trocava a porta de lado. Esta nuvem falsa faz a
    // conta da 030: a disputa é a marca pendente mais nova longe da porta que vale.
    test('definir tira o endereço da disputa mesmo com duas marcas do motorista em pontos diferentes', async ({page, nuvem}) => {
      const CHAVE = '49000300|3';
      const antiga = {lat: -10.95, lng: -37.05};
      const primeira = {lat: -10.96, lng: -37.05}, segunda = {lat: -10.96, lng: -37.0477};
      let pendentes = [{...primeira, criado_em: '2026-11-24T12:26:00Z'}, {...segunda, criado_em: '2026-11-24T12:28:00Z'}];
      const definidas = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo as {lat: number; lng: number});
      // os pontos deste teste ou são o mesmo ou estão a mais de 200 m
      const perto = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) => Math.abs(a.lat - b.lat) < 0.0003 && Math.abs(a.lng - b.lng) < 0.0003;
      // as duas marcas dele, de propósito: só a disputa de quem marcou vem para a conferência (23/12)
      const correcoes = pendentes.map(m => ({motorista_id: 'm2', chave_lugar: CHAVE, ...m, pendente: true, disputa: true}));
      nuvem.tabelas = {perfis: [{id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true, conferir: false}], rotas: [], pacotes: [], correcoes};
      nuvem.rpc = {
        marcas_em_conferencia: () => {
          const porta = definidas().at(-1) ?? antiga;
          const longe = pendentes.filter(m => !perto(m, porta)).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
          return longe.length ? [{
            motorista_id: 'm2', nome: 'Pedro', chave_lugar: CHAVE, endereco: 'Rua G, 3, Centro', criado_em: pendentes[pendentes.length - 1].criado_em,
            situacao: 'confirmado', lat: porta.lat, lng: porta.lng, lat_antes: porta.lat, lng_antes: porta.lng, situacao_antes: 'confirmado',
            pino_lat: null, pino_lng: null, no_pino: false, disputa: true, marca_lat: longe[0].lat, marca_lng: longe[0].lng,
          }] : [];
        },
        decidir_marcas: (corpo: {motorista: string; chaves: string[]}) => {
          const antes = pendentes.length;
          if (corpo.motorista === 'm2' && corpo.chaves.includes(CHAVE)) pendentes = [];
          return antes - pendentes.length;
        },
      };
      page.on('dialog', d => d.accept());
      await abrir(page);
      await menu(page, /^Admin/);
      const cartao = page.locator(`[data-secao="Em conferência"] [data-conferir="${CHAVE}"]`);
      await cartao.getByRole('button', {name: 'Definir esta posição como porta'}).click();
      await expect(aviso(page)).toContainText('Porta definida: vale para todos os motoristas.');
      // a lista não esvazia enquanto recarrega: o cartão só some quando a resposta nova chega sem ele
      await expect(cartao, 'sai da disputa, em vez de voltar com a outra marca').toHaveCount(0);
      expect(definidas(), 'um toque, uma porta: a marca mais nova').toEqual([{chave_lugar: CHAVE, ...segunda}]);
    });
  });
});

// GitHub, 19/10: sem posição nenhuma no dia, o Admin abria o mapa do dia vazio a cada carga, e o
// "Nada com posição para mostrar" apagava o aviso de quem tinha acabado de agir.
test.describe('o Admin sem entrega com posição no dia', () => {
  test.use({papel: 'admin'});
  test('não avisa nada sobre o mapa ao abrir nem ao atualizar', async ({page}) => {
    await page.addInitScript(() => {
      const vistos: string[] = (window as any).__avisos = [];
      new MutationObserver(() => {
        const t = document.getElementById('status')?.textContent || '';
        if (t && t !== vistos[vistos.length - 1]) vistos.push(t);
      }).observe(document, {subtree: true, childList: true, characterData: true});
    });
    await abrir(page);
    await menu(page, /^Admin/);
    await expect(page.locator('[data-secao="Rotas de hoje"]')).toContainText('Nenhuma rota enviada hoje.');
    await page.getByRole('button', {name: '↻ Atualizar'}).click();
    await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as any).__avisos)).not.toContain('Nada com posição para mostrar.');
  });
});
