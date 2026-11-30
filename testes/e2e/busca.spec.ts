import {test, expect, abrir, aba, carregar, menu, montar, ROTA_A, type NuvemFalsa} from './apoio';

// B.O. numa entrega (pedido de 02/10): achar logo qual foi, pelo código da etiqueta ou pela rua,
// numa lista de 80 que não dá para rolar procurando.
test.use({viewport: {width: 412, height: 915}});
const ROTA_GRANDE = 'testes/planilhas/rota-d.xlsx';

test('acha a entrega pelo fim do código do pacote, e diz a hora em que foi entregue', async ({page}) => {
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await montar(page);
  await page.locator('.proxima [data-acao="entregue"]').first().click();
  const entregue = await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.entregue);
    return {id: p.id, codigo: p.pacotes[0] as string, hora: new Date(p.entregueEm).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'})};
  });

  await aba(page, '2. Conferir');
  const itens = page.locator('[data-item]');
  await expect(itens).toHaveCount(80);
  await page.getByLabel('Buscar').fill(entregue.codigo.slice(-4));
  await expect(itens).toHaveCount(1);
  const cartao = page.locator(`[data-item="${entregue.id}"]`);
  await expect(cartao.locator('[data-pacote]')).toHaveText(`Pacote ${entregue.codigo}`);
  await expect(cartao.locator('[data-entregue]')).toHaveText(`Entregue às ${entregue.hora}`);
});

test('pela rua e o número, sem confundir o 35 com o 135 da mesma avenida', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_GRANDE);
  await aba(page, '2. Conferir');
  const itens = page.locator('[data-item]');
  await page.getByLabel('Buscar').fill('central 35');
  await expect(itens.first()).toBeVisible();
  const achados = await itens.allInnerTexts();
  expect(achados.length).toBeGreaterThan(0);
  for (const t of achados) expect(t).toContain('Avenida Central, 35,');
  // a planilha tem duas Acácias 110, em bairros diferentes: o bairro separa
  await page.getByLabel('Buscar').fill('acácias 110');
  await expect(itens).toHaveCount(2);
  await page.getByLabel('Buscar').fill('acácias 110 leste');
  await expect(itens).toHaveCount(1);
  await expect(itens).toContainText('Rua das Acácias, 110, Bairro Leste');
  await page.getByLabel('Buscar').fill('rua que não existe');
  await expect(itens).toHaveCount(0);
  await expect(page.getByText('Nenhuma entrega da rota de hoje com isso.')).toBeVisible();
});

// O B.O. que chega dias depois, quando o resetar já apagou a rota do celular: só a nuvem lembra.
const EU = '00000000-0000-4000-8000-000000000001';
function entregasAntigas(nuvem: NuvemFalsa, motorista = 'Você Teste') {
  const rota = (dia: string) => ({dia, motorista_id: EU, perfis: {nome: motorista}});
  nuvem.tabelas.pacotes = [
    {spx_tn: 'BRTESTH0077', endereco: 'Rua das Acácias, 77', bairro: 'Bairro Norte', cep: '49000-777', lat: -10.9600, lng: -37.0600,
      chave_lugar: 'k77', entregue_em: '2026-09-28T17:32:00Z', criado_em: '2026-09-28T11:00:00Z', parada: 4, sequencia: 12, rota_id: 'r28', rotas: rota('2026-09-28')},
    // da mesma rota de 28/09: aparece no mapa da entrega antiga, não na busca
    {spx_tn: 'BRTESTH0045', endereco: 'Travessa Um, 45', bairro: 'Bairro Norte', cep: '49000-104', lat: -10.958, lng: -37.048,
      chave_lugar: 'k45', entregue_em: '2026-09-28T16:10:00Z', criado_em: '2026-09-28T11:00:00Z', parada: 2, sequencia: 3, rota_id: 'r28', rotas: rota('2026-09-28')},
    // a nuvem de teste não filtra: quem escolhe é o celular, e esta não pode aparecer
    {spx_tn: 'BRTESTH0005', endereco: 'Avenida Qualquer, 5', bairro: 'Bairro Sul', cep: '49000-555', lat: -10.97, lng: -37.07,
      chave_lugar: 'k5', entregue_em: null, criado_em: '2026-09-27T11:00:00Z', parada: 9, sequencia: 7, rota_id: 'r27', rotas: rota('2026-09-27')},
  ];
  // o GPS de quando ele marcou a entrega, a uns 20 m da posição da planilha
  nuvem.tabelas.observacoes = [{chave_lugar: 'k77', motorista_id: EU, dia: '2026-09-28', lat: -10.9601, lng: -37.0602}];
}

test('acha nos dias anteriores, com a hora e o ponto onde ele marcou a entrega', async ({page, nuvem}) => {
  entregasAntigas(nuvem);
  await abrir(page);
  await carregar(page, ROTA_A);
  await aba(page, '2. Conferir');
  await page.getByLabel('Buscar').fill('0077');
  await expect(page.getByText('Nenhuma entrega da rota de hoje com isso.')).toBeVisible();
  await page.locator('[data-dias-anteriores]').click();
  const antiga = page.locator('[data-antiga]');
  await expect(antiga).toHaveCount(1);
  await expect(antiga).toContainText('Rua das Acácias, 77, Bairro Norte');
  await expect(antiga).toContainText('Pacote BRTESTH0077');
  await expect(antiga.locator('[data-entregue]')).toHaveText('Entregue em 28/09 às 14:32');
  await expect(antiga.getByRole('button', {name: 'Ver no mapa'})).toBeVisible();
  // o motorista só vê as dele: o nome não diz nada
  await expect(antiga.locator('[data-motorista]')).toHaveCount(0);
});

// Dono, 26/11: "o conferir precisa ter como ver no mapa e editar, igual numa rota; queria colocar
// cliente xarope e não conseguia". Antes, só um link para o Google Maps.
test.describe('a entrega de outro dia, no mapa do app', () => {
  test.use({viewport: {width: 412, height: 915}});
  const POSTs = (nuvem: NuvemFalsa, tabela: string) => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === tabela)
    .flatMap(p => Array.isArray(p.corpo) ? p.corpo : [p.corpo]);

  async function abrirNoMapa(page, nuvem: NuvemFalsa) {
    entregasAntigas(nuvem);
    await abrir(page);
    await menu(page, 'Procurar uma entrega');
    await page.getByLabel('Buscar').fill('acacias 77');
    await page.locator('[data-dias-anteriores]').click();
    await page.locator('[data-antiga]').getByRole('button', {name: 'Ver no mapa'}).click();
    await expect(page.locator('[data-folha="antiga"]')).toBeVisible();
    await page.waitForFunction(() => !!(window as any).rotaTeste);
  }

  test('"Ver no mapa" abre o mapa do app no ponto onde a entrega foi marcada', async ({page, nuvem}) => {
    await abrirNoMapa(page, nuvem);
    await expect(page.locator('#map')).toBeVisible();
    await expect(page.locator('.cabecalho .titulo')).toHaveText('Rua das Acácias, 77');
    // enquadra a entrega e o ponto da planilha, a uns 24 m: o meio fica entre os dois
    const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) => 111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));
    await expect.poll(async () => metros(await page.evaluate(() => (window as any).rotaTeste.centro()), {lat: -10.9601, lng: -37.0602}), {timeout: 10_000})
      .toBeLessThan(20);
  });

  // Dono, 30/11: "muito poluída; na rua é só o que já estava, aí faz sentido para o Admin".
  // e: "o motorista que marcou errado e entregou errado precisa da marcação antiga também, para ver qual é a certa"
  test('na rua, a entrega antiga fica como era, mais o ponto da planilha para comparar: sem a rota do dia nem os botões', async ({page, nuvem}) => {
    await abrirNoMapa(page, nuvem);
    const cartao = page.locator('[data-folha="antiga"]');
    await expect(cartao).toContainText('Entregue em 28/09 às 14:32 · pacote BRTESTH0077 · no mapa, onde a entrega foi marcada');
    await expect(cartao.locator('[data-pontos]')).toHaveText(/^✓ onde foi marcada, a 2\d m da planilha \(PL\)\.$/);
    await expect(cartao.locator('[data-dados-antiga]')).toHaveCount(0);
    await expect(cartao.getByRole('link', {name: 'Maps'})).toHaveCount(0);
    await page.waitForTimeout(1000);
    expect((await page.locator('#map .pino').allInnerTexts()).sort()).toEqual(['PL', '✓']);
  });

  test.describe('para quem administra', () => {
    test.use({papel: 'admin'});

  // Dono, 29/11, depois de testar: "quando é pino antigo não dá para ver nada, só vi a posição no pino lá".
  test('a entrega antiga mostra os dados, os dois pontos com a distância e as outras entregas da rota', async ({page, nuvem}) => {
    await abrirNoMapa(page, nuvem);
    const cartao = page.locator('[data-folha="antiga"]');
    await expect(cartao.locator('[data-parada]')).toHaveText('P4');
    await expect(cartao.locator('[data-dados-antiga]')).toContainText('CEP 49000-777');
    await expect(cartao.locator('[data-dados-antiga]')).toContainText('12ª da rota de 28/09');
    await expect(cartao.locator('[data-pontos]')).toContainText(/a 2\d m de onde a planilha punha o pino \(PL\)/);
    await expect(cartao.locator('[data-pontos]')).toContainText('Em cinza, a outra entrega da rota, com a ordem.');
    // no mapa: a entrega, a planilha e a outra entrega da rota, com a ordem dela
    await expect.poll(() => page.locator('#map .pino').allInnerTexts()).toEqual(expect.arrayContaining(['✓', 'PL', '3']));
  });
  });

  test('"Marcar no mapa": o toque no mapa vai para a nuvem como a marcação do motorista, pela chave', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrirNoMapa(page, nuvem);
    await page.locator('[data-folha="antiga"]').getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('[data-armado]')).toContainText('Toque no mapa, no lugar certo de Rua das Acácias, 77');
    await page.evaluate(() => (window as any).rotaTeste.clicarMapa(-10.9603, -37.0604));
    await expect(page.locator('#status')).toContainText('Porta marcada.');
    await expect.poll(() => POSTs(nuvem, 'correcoes'), {timeout: 20_000}).toEqual([{chave_lugar: 'k77', lat: -10.9603, lng: -37.0604}]);
  });

  test('"Cliente xarope" vai para a nuvem pela chave do endereço, e o Desfazer tira', async ({page, nuvem}) => {
    await abrirNoMapa(page, nuvem);
    await page.locator('[data-folha="antiga"] [data-marcar-xarope]').getByRole('button', {name: /deixar com vizinho/}).click();
    await expect(page.locator('#status')).toContainText('Cliente xarope marcado');
    await expect.poll(() => POSTs(nuvem, 'reclamacoes'), {timeout: 20_000}).toEqual([expect.objectContaining({chave_lugar: 'k77', motivo: 'vizinho'})]);
    await page.locator('#status').getByRole('button', {name: 'Desfazer'}).click();
    await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'reclamacoes' && p.metodo === 'DELETE').length, {timeout: 20_000}).toBe(1);
  });

  // Dono, 26/11: "aparecer igual como se estivesse em rota: entregou errado, cliente xarope,
  // comentário, pra o entregador lembrar melhor".
  test('ao abrir, mostra o que já se sabe do endereço: o cliente xarope e o comentário de outro motorista', async ({page, nuvem}) => {
    nuvem.rpc.reclamacoes_dos_lugares = (c: {chaves: string[]}) => c.chaves.filter(k => k === 'k77').map(k => ({chave_lugar: k, motivo: 'vizinho', quando: '2026-11-20T12:00:00Z', minha: false}));
    nuvem.rpc.comentarios_dos_lugares = (c: {chaves: string[]}) => c.chaves.filter(k => k === 'k77').map(k => ({id: 7, chave_lugar: k, texto: 'casa da filha', quando: '2026-11-20T12:00:00Z', minha: false}));
    await abrirNoMapa(page, nuvem);
    const cartao = page.locator('[data-folha="antiga"]');
    await expect(cartao.locator('[data-xarope]')).toContainText('Cliente xarope');
    await expect(cartao.locator('[data-comentario]')).toHaveText('Comentário: casa da filha');
    await expect(cartao).toContainText('Entregue em 28/09 às 14:32');
  });

  test('o comentário escrito ali vai para a nuvem pela chave do endereço', async ({page, nuvem}) => {
    await abrirNoMapa(page, nuvem);
    const cartao = page.locator('[data-folha="antiga"]');
    await cartao.getByRole('button', {name: 'Comentar o lugar'}).click();
    await cartao.getByLabel('Comentário do lugar').fill('portão azul');
    await cartao.getByRole('button', {name: 'Salvar'}).click();
    await expect(cartao.locator('[data-meu]')).toContainText('Seu comentário: portão azul');
    await expect.poll(() => nuvem.pedidos.filter(p => p.caminho === 'rpc/comentar').map(p => p.corpo), {timeout: 20_000})
      .toEqual([{chave: 'k77', texto_: 'portão azul'}]);
  });
});

test.describe('a entrega de outro dia, na porta', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9612, longitude: -37.0611, accuracy: 6}});
  test('"Porta errada? Estou aqui": a posição do GPS vai para a nuvem como a porta, pela chave', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    entregasAntigas(nuvem);
    await abrir(page);
    await menu(page, 'Procurar uma entrega');
    await page.getByLabel('Buscar').fill('acacias 77');
    await page.locator('[data-dias-anteriores]').click();
    await page.locator('[data-antiga]').getByRole('button', {name: 'Ver no mapa'}).click();
    await page.locator('[data-folha="antiga"]').getByRole('button', {name: 'Porta errada? Estou aqui'}).click();
    await expect(page.locator('#status')).toContainText('Porta marcada onde você está.');
    await expect.poll(() => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').flatMap(p => [].concat(p.corpo as any)), {timeout: 20_000})
      .toEqual([{chave_lugar: 'k77', lat: -10.9612, lng: -37.0611}]);
  });
});

test('sem rota no celular, o menu leva à mesma busca', async ({page, nuvem}) => {
  entregasAntigas(nuvem);
  await abrir(page);
  await menu(page, 'Procurar uma entrega');
  await page.getByLabel('Buscar').fill('acacias 77');
  await page.locator('[data-dias-anteriores]').click();
  await expect(page.locator('[data-antiga]')).toHaveCount(1);
});

test('sem internet, diz que precisa dela em vez de dizer que não achou', async ({page, nuvem}) => {
  entregasAntigas(nuvem);
  await abrir(page);
  await page.route('**/rest/v1/pacotes*', r => r.abort());
  await menu(page, 'Procurar uma entrega');
  await page.getByLabel('Buscar').fill('0077');
  await page.locator('[data-dias-anteriores]').click();
  await expect(page.locator('[data-antigas-erro]')).toContainText('Precisa de internet');
  await expect(page.locator('[data-antigas-vazio]')).toHaveCount(0);
});

test.describe('quem administra', () => {
  test.use({papel: 'admin'});

  test('vê qual motorista fez a entrega', async ({page, nuvem}) => {
    entregasAntigas(nuvem, 'Pedro');
    await abrir(page);
    await menu(page, 'Procurar uma entrega');
    await page.getByLabel('Buscar').fill('0077');
    await page.locator('[data-dias-anteriores]').click();
    await expect(page.locator('[data-antiga] [data-motorista]')).toHaveText('Motorista: Pedro');
  });

  // Dono, 29/11: "na parte de administração, tentei achar uma entrega específica, olhar no mapa, pegar a
  // localização de uma planilha que já foi feita, e não dá; tá muita burocracia". A busca morava no Conferir.
  test('acha a entrega pelo Admin, com o motorista, e abre no mapa do app', async ({page, nuvem}) => {
    entregasAntigas(nuvem, 'Pedro');
    await abrir(page);
    await menu(page, /^Admin/);
    await page.getByLabel('Procurar uma entrega').fill('acacias 77');
    await page.locator('[data-procurar-entrega]').getByRole('button', {name: 'Procurar'}).click();
    const antiga = page.locator('[data-procurar-entrega] [data-antiga]');
    await expect(antiga).toHaveCount(1);
    await expect(antiga.locator('[data-motorista]')).toHaveText('Motorista: Pedro');
    await expect(antiga.locator('[data-de-onde]')).toHaveText('Ponto: onde a entrega foi marcada');
    await antiga.getByRole('button', {name: 'Ver no mapa'}).click();
    await expect(page.locator('[data-folha="antiga"]')).toBeVisible();
  });
});

// "Às vezes quero ir na localização para resolver algum problema e não tenho acesso a nada lá" (dono, 29/11)
test.describe('ir até o lugar de uma entrega de outro dia, pelo Admin', () => {
  test.use({permissions: ['clipboard-read', 'clipboard-write'], papel: 'admin'});

  async function achar(page, nuvem: NuvemFalsa) {
    entregasAntigas(nuvem);
    await abrir(page);
    await menu(page, 'Procurar uma entrega');
    await page.getByLabel('Buscar').fill('acacias 77');
    await page.locator('[data-dias-anteriores]').click();
    return page.locator('[data-antiga]');
  }

  test('o Maps e o Waze levam ao ponto onde a entrega foi marcada', async ({page, nuvem}) => {
    const antiga = (await achar(page, nuvem)).locator('[data-lugar="entrega"]');
    await expect(antiga.getByRole('link', {name: 'Maps'})).toHaveAttribute('href', /destination=-10\.9601,-37\.0602/);
    await expect(antiga.getByRole('link', {name: 'Waze'})).toHaveAttribute('href', /ll=-10\.9601,-37\.0602/);
  });

  test('"Copiar localização" põe o link do ponto na área de transferência', async ({page, nuvem}) => {
    const antiga = (await achar(page, nuvem)).locator('[data-lugar="entrega"]');
    await antiga.getByRole('button', {name: 'Copiar localização'}).click();
    await expect(page.locator('#status')).toContainText('Localização copiada');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://www.google.com/maps?q=-10.960100,-37.060200');
  });

  test('aberta no mapa do app, a entrega também tem o Maps, o Waze e o copiar', async ({page, nuvem}) => {
    const antiga = await achar(page, nuvem);
    await antiga.getByRole('button', {name: 'Ver no mapa'}).click();
    const cartao = page.locator('[data-folha="antiga"]');
    await expect(cartao.locator('[data-lugar="entrega"]').getByRole('link', {name: 'Maps'})).toHaveAttribute('href', /destination=-10\.9601,-37\.0602/);
    await expect(cartao.locator('[data-lugar="entrega"]').getByRole('button', {name: 'Copiar localização'})).toBeVisible();
  });

  // Dono, 30/11: "localização da Shopee e da nossa verificada, ou da entrega que precisa resolver; e
  // compartilhar com o WhatsApp tudo que precisar".
  const portaVerificada = (nuvem: NuvemFalsa) => {
    nuvem.rpc.posicoes = (c: {chaves: string[]}) => c.chaves.includes('k77')
      ? [{chave_lugar: 'k77', lat: -10.9621, lng: -37.0602, situacao: 'confirmado', motoristas: 2, fonte: 'admin', minha: false}] : [];
  };

  test('os três lugares, cada um com o seu link: a porta verificada, onde foi entregue e a Shopee', async ({page, nuvem}) => {
    portaVerificada(nuvem);
    const antiga = await achar(page, nuvem);
    await expect(antiga.locator('[data-lugar] > .achado')).toHaveText(['Porta verificada', 'Onde foi entregue', 'Ponto da Shopee']);
    await expect(antiga.locator('[data-lugar="verificada"]').getByRole('link', {name: 'Maps'})).toHaveAttribute('href', /destination=-10\.9621,-37\.0602/);
    await expect(antiga.locator('[data-lugar="shopee"]').getByRole('link', {name: 'Maps'})).toHaveAttribute('href', /destination=-10\.96,-37\.06(&|$)/);
  });

  test('"Mandar no WhatsApp" leva o endereço, o pacote, quem entregou e os links', async ({page, nuvem}) => {
    portaVerificada(nuvem);
    const antiga = await achar(page, nuvem);
    const href = await antiga.locator('[data-whatsapp]').getAttribute('href');
    expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(decodeURIComponent(href!.split('text=')[1]).split('\n')).toEqual([
      'Rua das Acácias, 77, Bairro Norte, CEP 49000-777',
      'Pacote BRTESTH0077 · P4 · rota de 28/09 (Você Teste)',
      'Entregue em 28/09 às 14:32',
      'Porta verificada: https://www.google.com/maps?q=-10.962100,-37.060200',
      'Onde foi entregue: https://www.google.com/maps?q=-10.960100,-37.060200',
      'Ponto da Shopee: https://www.google.com/maps?q=-10.960000,-37.060000',
    ]);
  });

  test('no mapa da entrega, a porta verificada aparece como V', async ({page, nuvem}) => {
    portaVerificada(nuvem);
    const antiga = await achar(page, nuvem);
    await antiga.getByRole('button', {name: 'Ver no mapa'}).click();
    await expect.poll(() => page.locator('#map .pino').allInnerTexts()).toEqual(expect.arrayContaining(['✓', 'PL', 'V']));
    await expect(page.locator('[data-folha="antiga"] [data-pontos]')).toContainText(/V: a porta verificada, a 2\d\d m\./);
  });
});
