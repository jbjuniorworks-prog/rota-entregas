import {test, expect, abrir, aviso, clicarMapa, menu, type NuvemFalsa} from './apoio';

// Print do dono de 08/11: o cartão "Esperando você" dizia 1, a linha embaixo dizia "Nada esperando
// você", o cartão não levava a lugar nenhum, e a rota para conferir só tinha "Apagar rota".
// Motoristas, ruas e arquivos inventados.
const hojeMaceio = () => new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
const planilha = (nome: string) => hojeMaceio().split('-').reverse().join('-') + ' ' + nome + '.xlsx';
const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
const horaDe = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit', timeZone: 'America/Maceio'});

const LUAN = {id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true};
const PEDRO = {id: 'm2', nome: 'Pedro', papel: 'motorista', ativo: true};
const rota = (id: string, conta: {id: string; nome: string}, arquivo: string, criado_em: string) =>
  ({id, dia: hojeMaceio(), arquivo, criado_em, motorista_id: conta.id, perfis: {nome: conta.nome, papel: 'motorista'}});
const pacote = (rota_id: string, i: number, extra: Record<string, unknown> = {}) => ({rota_id, chave_lugar: `49000100|${i}`, endereco: `Rua Inventada, ${i}`,
  entregue_em: null, spx_tn: null, sequencia: i, bairro: 'Bairro Teste', lat: -10.95 + i * 0.002, lng: -37.07 + (i % 3) * 0.002, ...extra});

const ABERTA_LUAN = antes(200), ABERTA_PEDRO = antes(190);
// o print: a planilha com o nome do Luan aberta na conta do Pedro; a do Luan, na conta dele
function doPrint(nuvem: NuvemFalsa) {
  nuvem.tabelas = {
    perfis: [LUAN, PEDRO],
    rotas: [rota('r-luan', LUAN, planilha('Luan Inventado Teste'), ABERTA_LUAN), rota('r-pedro', PEDRO, planilha('Luan Inventado Teste'), ABERTA_PEDRO)],
    pacotes: [...[1, 2, 3].map(i => pacote('r-luan', i)), ...[1, 2, 3, 4].map(i => pacote('r-pedro', i + 10))],
  };
}

// uma decisão (só o Luan marcou, ninguém entregou), paradas sem local e a rota para conferir
function deTudo(nuvem: NuvemFalsa, semLocal = 1) {
  doPrint(nuvem);
  nuvem.tabelas.pacotes.push(...Array.from({length: semLocal}, (_, i) => pacote('r-luan', 100 + i, {lat: null, lng: null})));
  nuvem.tabelas.correcoes = [{id: 1, chave_lugar: '49000300|20', lat: -10.92, lng: -37.06, criado_em: antes(60), motorista_id: 'm1', perfis: {nome: 'Luan', papel: 'motorista'}}];
  nuvem.tabelas.observacoes = [{chave_lugar: '49000300|20', endereco: 'Rua Decidir, 20', criado_em: antes(60)}];
  nuvem.rpc = {posicoes: [{chave_lugar: '49000300|20', lat: -10.92, lng: -37.06, situacao: 'sugestao', motoristas: 1, entregas: 0, fonte: 'correcao', minha: false}]};
}

const resumo = (page: any) => page.locator('[data-resumo]');
const cartao = (page: any) => page.locator('[data-kpi="esperando"]');
const secao = (page: any, nome: string) => page.locator(`details[data-secao="${nome}"]`);
// a distância do topo da área que rola até o elemento: no celular o painel rola embaixo do mapa
const doAlto = (loc: any) => loc.evaluate((el: HTMLElement) => {
  let p = el.parentElement;
  while (p && !(p.scrollHeight > p.clientHeight && /(auto|scroll)/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
  return el.getBoundingClientRect().top - (p ? p.getBoundingClientRect().top : 0);
});

for (const [tamanho, viewport] of [['celular', {width: 412, height: 915}], ['computador', {width: 1280, height: 900}]] as const) {
  test.describe(`Admin, pendências (${tamanho})`, () => {
    test.use({papel: 'admin', viewport});

    test('o cenário do print: o resumo conta a rota para conferir, como o cartão', async ({page, nuvem}) => {
      doPrint(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('1');
      await expect(resumo(page)).toContainText('1 esperando você: 1 rota para conferir.');
      await expect(resumo(page)).not.toContainText('Nada esperando');
    });

    test('enquanto as rotas do dia não chegam, o resumo não diz "nada"', async ({page, nuvem}) => {
      doPrint(nuvem);
      let abrirRotas!: () => void;
      const rotasChegam = new Promise<void>(ok => { abrirRotas = ok; });
      await page.route('**/rest/v1/rotas**', async r => { await rotasChegam; await r.fallback(); });
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(resumo(page)).toContainText('Contando o que espera você…');
      await expect(cartao(page).locator('.kpi-num')).toHaveText('…');
      abrirRotas();
      await expect(resumo(page)).toContainText('1 esperando você: 1 rota para conferir.');
    });

    // Revisão de 08/11: com o painel do dia em erro, as paradas sem local e as rotas para conferir
    // são desconhecidas, não zero. Só a leitura de pacotes do painel do dia falha; o resto chega.
    const derrubarODia = (page: any) => page.route('**/rest/v1/pacotes**', (r: any) =>
      decodeURIComponent(r.request().url()).includes('select=rota_id,chave_lugar,endereco,bairro,lat,lng,entregue_em')
        ? r.fulfill({status: 500, contentType: 'application/json', headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'},
          body: JSON.stringify({message: 'falha simulada', code: 'XX000'})})
        : r.fallback());

    test('com o painel do dia em erro e nada nas marcações, o total é desconhecido, não zero', async ({page, nuvem}) => {
      doPrint(nuvem);
      await derrubarODia(page);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.getByText('Não consegui montar o painel do dia')).toBeVisible();
      await expect(cartao(page).locator('.kpi-num')).toHaveText('?');
      await expect(cartao(page).locator('[data-incompleto]')).toHaveText('sem o painel do dia, o total está incompleto');
      await expect(cartao(page)).not.toContainText('nada para resolver');
      await expect(resumo(page)).toContainText('Nada nas marcações. O painel do dia não carregou: paradas sem local e rotas para conferir não foram contadas.');
      await expect(resumo(page)).not.toContainText('Nada esperando você');
      await expect(resumo(page)).not.toContainText('Contando');
    });

    test('com o painel do dia em erro e uma decisão, o total é "pelo menos" e a decisão continua a um toque', async ({page, nuvem}) => {
      deTudo(nuvem, 2);
      await derrubarODia(page);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('1+');
      await expect(cartao(page).locator('.kpi-sub button')).toHaveText(['1 decisão']);
      await expect(cartao(page).locator('[data-incompleto]')).toHaveText('; sem o painel do dia, o total está incompleto');
      await expect(resumo(page)).toContainText('Pelo menos 1 esperando você: 1 decisão. O painel do dia não carregou: paradas sem local e rotas para conferir não foram contadas.');
      const decidir = secao(page, 'Precisa de você');
      await decidir.locator('> summary').click();
      await cartao(page).locator('[data-ir="Precisa de você"]').click();
      await expect(decidir).toHaveAttribute('open');
      await expect(decidir.locator('[data-lugar="49000300|20"]')).toBeVisible();
    });

    // Revisão de 08/11: "Em conferência" em erro também é desconhecido, não zero.
    const derrubarAConferencia = (page: any) => page.route('**/rest/v1/rpc/marcas_em_conferencia**', (r: any) => r.fulfill({status: 500, contentType: 'application/json',
      headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify({message: 'falha simulada', code: 'XX000'})}));
    const SEM_CONFERENCIA = '"Em conferência" não carregou: as marcações em conferência não foram contadas.';

    test('com "Em conferência" em erro e nada conhecido, o total é desconhecido e nada diz "nada"', async ({page, nuvem}) => {
      nuvem.tabelas = {perfis: [LUAN], rotas: [rota('r-luan', LUAN, planilha('Luan Inventado Teste'), ABERTA_LUAN)], pacotes: [pacote('r-luan', 1)]};
      await derrubarAConferencia(page);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.getByText('Não consegui ver as marcações em conferência')).toBeAttached();
      await expect(cartao(page).locator('.kpi-num')).toHaveText('?');
      await expect(cartao(page).locator('[data-incompleto]')).toHaveText('sem "Em conferência", o total está incompleto');
      await expect(cartao(page)).not.toContainText('nada para resolver');
      await expect(resumo(page)).toContainText(SEM_CONFERENCIA);
      for (const nada of ['Nada esperando você', 'Nada nas marcações', 'Contando']) await expect(resumo(page)).not.toContainText(nada);
    });

    test('com "Em conferência" em erro e uma rota para conferir, o total é "pelo menos" e a rota continua a um toque', async ({page, nuvem}) => {
      doPrint(nuvem);
      await derrubarAConferencia(page);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('1+');
      await expect(cartao(page).locator('.kpi-sub button')).toHaveText(['1 rota para conferir']);
      await expect(resumo(page)).toContainText('Pelo menos 1 esperando você: 1 rota para conferir. ' + SEM_CONFERENCIA);
      const conferir = secao(page, 'Rotas para conferir');
      await conferir.locator('> summary').click();
      await cartao(page).locator('[data-ir="Rotas para conferir"]').click();
      await expect(conferir).toHaveAttribute('open');
    });

    test('com o painel do dia e "Em conferência" em erro, as duas ausências aparecem e o total não é completo', async ({page, nuvem}) => {
      deTudo(nuvem, 2);
      await derrubarODia(page);
      await derrubarAConferencia(page);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('1+');
      await expect(cartao(page).locator('[data-incompleto]')).toHaveText('; sem o painel do dia e "Em conferência", o total está incompleto');
      await expect(resumo(page)).toContainText('Pelo menos 1 esperando você: 1 decisão. O painel do dia não carregou: paradas sem local e rotas para conferir não foram contadas. ' + SEM_CONFERENCIA);
    });

    // Achado na captura de 08/11: com a leitura das rotas recusada, o dia nunca chegava, nem como erro.
    test('com a leitura das rotas em erro, a tela não fica contando para sempre', async ({page, nuvem}) => {
      deTudo(nuvem, 2);
      await page.route('**/rest/v1/rotas**', (r: any) => r.fulfill({status: 500, contentType: 'application/json',
        headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}, body: JSON.stringify({message: 'falha simulada', code: 'XX000'})}));
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('1+');
      await expect(resumo(page)).toContainText('Pelo menos 1 esperando você: 1 decisão. O painel do dia não carregou');
      await expect(resumo(page)).not.toContainText('Contando');
    });

    test('sem nada pendente, o resumo diz que não há nada e o cartão não é botão', async ({page, nuvem}) => {
      nuvem.tabelas = {perfis: [LUAN], rotas: [rota('r-luan', LUAN, planilha('Luan Inventado Teste'), ABERTA_LUAN)], pacotes: [pacote('r-luan', 1)]};
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('0');
      await expect(cartao(page)).toContainText('nada para resolver');
      await expect(resumo(page)).toHaveText(/^Nada esperando você\./);
      await expect(cartao(page).locator('button')).toHaveCount(0);
    });

    test('com várias partes, o resumo e o cartão dizem cada uma, com o mesmo total', async ({page, nuvem}) => {
      deTudo(nuvem, 2);
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(cartao(page).locator('.kpi-num')).toHaveText('4');
      await expect(resumo(page)).toContainText('4 esperando você: 1 decisão, 2 paradas sem local, 1 rota para conferir.');
      await expect(cartao(page).locator('.kpi-sub button')).toHaveText(['1 decisão', '2 paradas sem local', '1 rota para conferir']);
    });

    test('cada parte do cartão abre a seção dela e rola até ela, mesmo fechada', async ({page, nuvem}) => {
      // 15 paradas sem local empurram a rota para conferir para longe do cartão
      deTudo(nuvem, 15);
      await abrir(page);
      await menu(page, /^Admin/);
      const conferir = secao(page, 'Rotas para conferir');
      await conferir.locator('> summary').click();
      await expect(conferir).not.toHaveAttribute('open');
      await cartao(page).locator('[data-ir="Rotas para conferir"]').click();
      await expect(conferir).toHaveAttribute('open');
      await expect(conferir.locator('> summary')).toBeInViewport();
      await expect(conferir.locator('[data-para-conferir="r-pedro"]')).toBeVisible();

      const decidir = secao(page, 'Precisa de você');
      await decidir.locator('> summary').click();
      await expect(decidir).not.toHaveAttribute('open');
      await cartao(page).locator('[data-ir="Precisa de você"]').click();
      await expect(decidir).toHaveAttribute('open');
      await expect(decidir.locator('> summary')).toBeInViewport();
    });

    test('o número, com várias partes, leva ao bloco das pendências e reabre as fechadas', async ({page, nuvem}) => {
      deTudo(nuvem, 15);
      await abrir(page);
      await menu(page, /^Admin/);
      const conferir = secao(page, 'Rotas para conferir');
      await conferir.locator('> summary').click();
      await expect(conferir).not.toHaveAttribute('open');
      // longe do topo antes do toque
      await page.locator('[data-secao="Nossa base de ruas"]').scrollIntoViewIfNeeded();
      await cartao(page).locator('[data-ir="pendencias"]').click();
      await expect(conferir).toHaveAttribute('open');
      // no alto da tela, não só em algum canto dela: no computador o bloco aparecia embaixo do cartão
      // mesmo sem rolar (sabotagem de 08/11)
      await expect.poll(() => doAlto(page.locator('[data-pendencias]'))).toBeLessThan(60);
    });

    test('o número, com uma parte só, vai direto à seção dela', async ({page, nuvem}) => {
      doPrint(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      const conferir = secao(page, 'Rotas para conferir');
      await conferir.locator('> summary').click();
      await cartao(page).locator('[data-ir="pendencias"]').click();
      await expect(conferir).toHaveAttribute('open');
      await expect.poll(() => doAlto(conferir)).toBeLessThan(60);
    });

    test('a rota para conferir explica o que o nome do arquivo tem e o que se achou na outra conta', async ({page, nuvem}) => {
      doPrint(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      const item = page.locator('[data-para-conferir="r-pedro"]');
      await expect(item).toContainText('"Luan" no nome do arquivo, na conta de Pedro');
      await expect(item).toContainText(`aberta às ${horaDe(ABERTA_PEDRO)} · nenhuma entrega`);
      await expect(item.locator('[data-explicacao]')).toHaveText([
        'O nome do arquivo tem "Luan", e a conta é de Pedro.',
        `Na conta de Luan, hoje, há uma rota com o mesmo nome de arquivo, aberta às ${horaDe(ABERTA_LUAN)}, com nenhuma entrega.`,
        'A comparação é só pelo nome do arquivo.',
      ]);
      // "Ver no mapa" e "Apagar rota" separados
      await expect(item.getByRole('button')).toHaveText(['Ver no mapa', 'Apagar rota']);
    });

    // Luan, 04/12: a rota da tarde chegou como "(2)…", outro AT, e sumiu dos números do dia até a primeira entrega
    test('a segunda rota do dia, com outro AT, fica nas rotas de hoje; o mesmo AT aberto de novo vai para conferir', async ({page, nuvem}) => {
      const manha = antes(400);
      nuvem.tabelas = {
        perfis: [LUAN],
        rotas: [
          {...rota('r-manha', LUAN, planilha('Luan Inventado Teste'), manha), at_id: 'AT20260101AAAAA'},
          {...rota('r-tarde', LUAN, '(2)' + planilha('Luan Inventado Teste'), antes(60)), at_id: 'AT20260101BBBBB'},
          {...rota('r-zap', LUAN, 'DOC-20260101-WA0003.xlsx', antes(50)), at_id: 'AT20260101AAAAA'},
        ],
        pacotes: [pacote('r-manha', 1, {entregue_em: antes(300)}), pacote('r-tarde', 2), pacote('r-zap', 1)],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-rota-hoje="r-tarde"]')).toHaveCount(1);
      await expect(page.locator('[data-para-conferir="r-tarde"]')).toHaveCount(0);
      const zap = page.locator('[data-para-conferir="r-zap"]');
      await expect(zap).toContainText('A mesma rota (mesmo AT) aberta de novo hoje');
      await expect(zap.locator('[data-explicacao]')).toHaveText([`Outra rota de hoje tem o mesmo número de rota (AT): a da conta de Luan, aberta às ${horaDe(manha)}, com 1 entrega(s).`]);
    });

    test('sem a mesma planilha na outra conta, diz que não encontrou', async ({page, nuvem}) => {
      doPrint(nuvem);
      nuvem.tabelas.rotas[0].arquivo = planilha('Outro Nome Inventado');
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('[data-para-conferir="r-pedro"] [data-explicacao]').nth(1))
        .toHaveText('Na conta de Luan, não encontrei hoje uma rota com o mesmo nome de arquivo.');
    });

    test('com o primeiro nome de dois motoristas, mostra a limitação e não escolhe nenhum', async ({page, nuvem}) => {
      doPrint(nuvem);
      nuvem.tabelas.perfis.push({id: 'm3', nome: 'Luan Outro', papel: 'motorista', ativo: true});
      await abrir(page);
      await menu(page, /^Admin/);
      const item = page.locator('[data-para-conferir="r-pedro"]');
      await expect(item).toContainText('Nome de outro motorista no nome do arquivo, na conta de Pedro');
      await expect(item.locator('[data-explicacao]')).toHaveText([
        'O nome do arquivo tem "Luan", primeiro nome de mais de um motorista (Luan e Luan Outro): não dá para dizer de qual é.',
        'Por isso não procurei a mesma planilha na conta de nenhum deles.',
      ]);
    });

    test('ver no mapa mostra os pinos da rota, diz qual é, e não pede nada à nuvem nem muda os números', async ({page, nuvem}) => {
      doPrint(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      const item = page.locator('[data-para-conferir="r-pedro"]');
      await expect(page.locator('.mapwrap .pino')).toHaveCount(3);
      const numeros = await page.locator('[data-kpi]').allInnerTexts();
      const pedidos = nuvem.pedidos.length;
      await item.getByRole('button', {name: 'Ver no mapa'}).click();
      // os 4 endereços da rota do Pedro, no lugar dos 3 do dia
      await expect(page.locator('.mapwrap .pino')).toHaveCount(4);
      await expect(item.locator('[data-mostrando]')).toHaveText(`Mostrando no mapa: planilha ${planilha('Luan Inventado Teste')} na conta de Pedro.`);
      await page.locator('.mapwrap .pino').first().click();
      await expect(page.locator('.leaflet-popup-content')).toContainText(/^Conta de Pedro · Rua Inventada, 1[1-4]$/);
      expect(nuvem.pedidos.length, 'olhar a rota não pede nada à nuvem').toBe(pedidos);
      expect(await page.locator('[data-kpi]').allInnerTexts()).toEqual(numeros);
      // outro desenho no mapa tira o "Mostrando"
      await page.locator('[data-dia-no-mapa]').click();
      await expect(item.locator('[data-mostrando]')).toHaveCount(0);
      await expect(page.locator('.mapwrap .pino')).toHaveCount(3);
    });

    // dono, 07/12: "clicando enquanto eles fazem: o mapa só mostrar a rota clicada e os que foram entregues"
    test('o nome do motorista em Rotas de hoje mostra só a rota dele, com as entregues, e o Atualizar mantém ela', async ({page, nuvem}) => {
      const feita = antes(30);
      nuvem.tabelas = {
        perfis: [LUAN, PEDRO],
        rotas: [rota('r-luan', LUAN, planilha('Luan Inventado Teste'), ABERTA_LUAN), rota('r-pedro', PEDRO, planilha('Pedro Inventado Teste'), ABERTA_PEDRO)],
        pacotes: [...[1, 2, 3].map(i => pacote('r-luan', i, i === 1 ? {entregue_em: feita} : {})), ...[1, 2, 3, 4].map(i => pacote('r-pedro', i + 10, i <= 2 ? {entregue_em: feita} : {}))],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(page.locator('.mapwrap .pino')).toHaveCount(7);
      await page.locator('[data-rota-no-mapa="r-pedro"]').click();
      await expect(page.locator('.mapwrap .pino')).toHaveCount(4);
      await expect(page.locator('.mapwrap .pino', {hasText: '✓'})).toHaveCount(2);
      await page.getByRole('button', {name: '↻ Atualizar'}).click();
      await expect(page.getByRole('button', {name: '↻ Atualizar'})).toBeEnabled();
      await expect(page.locator('.mapwrap .pino')).toHaveCount(4);
      await page.locator('[data-dia-no-mapa]').click();
      await expect(page.locator('.mapwrap .pino')).toHaveCount(7);
    });

    // Dono, 07/12: "o mapa que mostra todas as entregas fica travando no celular". Com o dia todo como pinos, a pinça
    // caía para 22 quadros por segundo no celular de teste; acima de 40 pontos eles viram bolinhas desenhadas.
    test('com muitas entregas no dia, o mapa desenha pontos em vez de pinos, e o toque num deles abre o balão', async ({page, nuvem}) => {
      nuvem.tabelas = {
        perfis: [LUAN, PEDRO],
        rotas: [rota('r-luan', LUAN, planilha('Luan Inventado'), ABERTA_LUAN), rota('r-pedro', PEDRO, planilha('Pedro Inventado'), ABERTA_PEDRO)],
        pacotes: [...Array.from({length: 30}, (_, i) => pacote('r-luan', i + 1, i < 10 ? {entregue_em: antes(30)} : {})),
          ...Array.from({length: 20}, (_, i) => pacote('r-pedro', i + 101))],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-dia-no-mapa]').click();
      const pontos = () => page.evaluate(() => (window as any).rotaTeste.pontosDesenhados() as {lat: number; lng: number; rotulo: string}[]);
      await expect.poll(async () => (await pontos()).length).toBe(50);
      await expect(page.locator('.mapwrap .pino'), 'nenhum pino de elemento: são os que travavam').toHaveCount(0);
      expect((await pontos()).filter(p => p.rotulo === '✓')).toHaveLength(10);
      const alvo = (await pontos()).find(p => p.rotulo === '✓')!;
      const caixa = (await page.locator('#map').boundingBox())!;
      const px = await page.evaluate(([lat, lng]) => (window as any).rotaTeste.pixel(lat, lng), [alvo.lat, alvo.lng]);
      await page.mouse.click(caixa.x + px.x, caixa.y + px.y);
      await expect(page.locator('.leaflet-popup-content')).toHaveText(/^Luan · Rua Inventada, \d+ · entregue$/);
    });

    // Dono, 07/12: a revisão que eu fazia por script, na tela, só com a nuvem. O número 1 tem dois clientes: o da
    // borracharia já tem a porta dele, longe; o de hoje, da casa azul, ainda usa a porta do número.
    test('revisar a rota mostra a entrada que pode ser de outro cliente e a que não tem porta; marcar grava na porta da entrada', async ({page, nuvem}) => {
      const PORTA = {lat: -10.95, lng: -37.07}, LONGE = {lat: -10.98, lng: -37.07};
      const daRota = (i: number, complemento: string, extra = {}) => pacote('r-luan', i, {endereco: `Rua Inventada, ${i}${complemento}`, cep: '49000-100', parada: i, precisao: 'planilha', ...extra});
      nuvem.tabelas = {
        perfis: [LUAN],
        rotas: [rota('r-luan', LUAN, planilha('Luan Inventado'), ABERTA_LUAN)],
        pacotes: [daRota(1, ', Casa azul'), daRota(2, ''), daRota(3, ''), daRota(4, '', {entregue_em: antes(20)}),
          {...pacote('r-velha', 1), endereco: 'Rua Inventada, 1, Borracharia', cep: '49000-100', entregue_em: '2026-11-20T12:00:00Z'}],
      };
      nuvem.rpc = {posicoes: (c: {chaves: string[]}) => [
        {chave_lugar: '49000100|1', ...PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao'},
        {chave_lugar: '49000100|1|borracharia', ...LONGE, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao'},
        {chave_lugar: '49000100|3', ...PORTA, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao'},
      ].filter(r => c.chaves.includes(r.chave_lugar))};
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-revisar="r-luan"]').click();
      const revisao = page.locator('[data-revisao="r-luan"]');
      await expect(revisao).toContainText('2 endereço(s) a conferir nas 3 entregas que faltam.');
      const outro = revisao.locator('[data-revisao-motivo="outro-cliente"] [data-revisar-item]');
      await expect(outro).toHaveCount(1);
      await expect(outro).toContainText('P1 · Rua Inventada, 1, Casa azul');
      await expect(outro).toContainText('"borracharia", a 3,3 km da porta do número. Esta ("casa azul") ainda usa a porta do número.');
      await expect(revisao.locator('[data-revisao-motivo="sem-porta"] [data-revisar-item]')).toContainText('P2 · Rua Inventada, 2');
      await expect(revisao.locator('[data-revisar-item]'), 'a 3 tem porta, a 4 já foi entregue').toHaveCount(2);

      page.on('dialog', d => d.accept());
      await outro.getByRole('button', {name: 'Marcar a porta desta entrada'}).click();
      await clicarMapa(page, -10.96, -37.06);
      const gravados = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo);
      await expect.poll(gravados).toHaveLength(1);
      expect(gravados()[0], 'na porta da entrada, não na do número').toMatchObject({chave_lugar: '49000100|1|casa azul', lat: -10.96, lng: -37.06});
    });

    // Dono, 08/12, na rota do João em Mosqueiro: "n mostra junta com a rota que o motorista está fazendo, ai n da pra
    // saber se é uma boa mudança". A rota de 5: a 2 é a primeira vez; a 1 e a 4 já entregues, a 3 e a 5 faltam.
    function rotaDeCinco(nuvem: NuvemFalsa) {
      nuvem.tabelas = {
        perfis: [LUAN],
        rotas: [rota('r-luan', LUAN, planilha('Luan Inventado'), ABERTA_LUAN)],
        pacotes: [1, 2, 3, 4, 5].map(i => pacote('r-luan', i, {cep: '49000-100', parada: i, precisao: 'planilha', ...(i === 1 || i === 4 ? {entregue_em: antes(20)} : {})})),
      };
      // a 3 e a 5 com porta no pino: fora da revisão
      nuvem.rpc = {posicoes: (c: {chaves: string[]}) => [3, 5].filter(i => c.chaves.includes('49000100|' + i)).map(i => {
        const {lat, lng} = pacote('r-luan', i);
        return {chave_lugar: '49000100|' + i, lat, lng, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao'};
      })};
    }

    test('o Ver no mapa da revisão mostra o endereço no meio da rota: as entregues com o visto e as que faltam com o número', async ({page, nuvem}) => {
      rotaDeCinco(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-revisar="r-luan"]').click();
      const item = page.locator('[data-revisao="r-luan"] [data-revisar-item="49000100|2"]');
      await page.locator('[data-revisao-motivo="sem-porta"] > summary').click();
      await item.getByRole('button', {name: 'Ver no mapa'}).click();
      await expect(page.locator('.mapwrap .pino', {hasText: /^R$/}), 'o endereço da revisão').toHaveCount(1);
      await expect(page.locator('.mapwrap .pino', {hasText: /^✓$/}), 'a 1 e a 4, entregues').toHaveCount(2);
      await expect(page.locator('.mapwrap .pino', {hasText: /^[35]$/}), 'a 3 e a 5, que faltam').toHaveCount(2);
      await expect(page.locator('.mapwrap .pino', {hasText: /^2$/}), 'a própria 2 só como o R').toHaveCount(0);
    });

    // A rota do João tinha 63 pacotes: acima de 40 o mapa desenha bolinhas, e o endereço da revisão sumia entre elas.
    test('numa rota de mais de 40, as outras viram pontos e o endereço da revisão continua pino', async ({page, nuvem}) => {
      rotaDeCinco(nuvem);
      nuvem.tabelas.pacotes!.push(...Array.from({length: 45}, (_, i) => pacote('r-luan', i + 6, {parada: i + 6, entregue_em: antes(20)})));
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-revisar="r-luan"]').click();
      await page.locator('[data-revisao-motivo="sem-porta"] > summary').click();
      await page.locator('[data-revisar-item="49000100|2"]').getByRole('button', {name: 'Ver no mapa'}).click();
      const pontos = () => page.evaluate(() => (window as any).rotaTeste.pontosDesenhados() as {rotulo: string}[]);
      await expect.poll(async () => (await pontos()).length).toBe(49);
      await expect(page.locator('.mapwrap .pino', {hasText: /^R$/})).toHaveCount(1);
    });

    test('a primeira vez fica fechada, com o marcar como segundo botão', async ({page, nuvem}) => {
      rotaDeCinco(nuvem);
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-revisar="r-luan"]').click();
      const grupo = page.locator('[data-revisao="r-luan"] [data-revisao-motivo="sem-porta"]');
      await expect(grupo.locator('> summary')).toHaveText('Primeira vez: o pino é o da planilha (1)');
      await expect(grupo.locator('[data-revisar-item]')).toBeHidden();
      await grupo.locator('> summary').click();
      await expect(grupo.locator('[data-primeira-vez]')).toContainText('daqui, a marca é um palpite');
      await expect(grupo.locator('[data-revisar-marcar]')).toBeVisible();
      await expect(grupo.locator('[data-revisar-marcar]')).not.toHaveClass(/\bpri\b/);
    });

    test('marcar pela revisão dá o Desfazer, que tira a marca recém-gravada pela lixeira', async ({page, nuvem}) => {
      rotaDeCinco(nuvem);
      nuvem.rpc.apagar_com_volta = 9;
      // o insert devolve a linha gravada, como o servidor faz com o select
      await page.route('**/rest/v1/correcoes*', r => r.request().method() === 'POST'
        ? r.fulfill({status: 201, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: JSON.stringify([{id: 501}])})
        : r.fallback());
      await abrir(page);
      await menu(page, /^Admin/);
      await page.locator('[data-revisar="r-luan"]').click();
      await page.locator('[data-revisao-motivo="sem-porta"] > summary').click();
      page.on('dialog', d => d.accept());
      await page.locator('[data-revisar-item="49000100|2"] [data-revisar-marcar]').click();
      await clicarMapa(page, -10.96, -37.06);
      await expect(aviso(page)).toContainText('Porta estimada gravada. Os celulares só mudam o pino quando o motorista toca em Atualizar.');
      await expect(page.locator('[data-marcada="49000100|2"]'), 'fica na lista das marcadas agora').toHaveCount(1);
      await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
      await expect(aviso(page)).toContainText('Desfeito: a porta voltou a ser a de antes.');
      expect(nuvem.pedidos.filter(p => p.caminho === 'rpc/apagar_com_volta').map(p => p.corpo)).toEqual([{tabela_: 'correcoes', ids: [501]}]);
      await expect(page.locator('[data-marcada="49000100|2"]'), 'saiu das marcadas').toHaveCount(0);
    });

    // Dono, 07/12: "as 3 opções". A planilha escolhida no Admin, antes de qualquer motorista abrir: cada endereço contra
    // as portas da nuvem e o ponto da Shopee. Portas inventadas: a da Avenida Central a 1,1 km do ponto da planilha.
    test('revisar uma planilha escolhida no Admin mostra a porta longe do ponto da Shopee e a que não tem porta', async ({page, nuvem}) => {
      const pontos: Record<string, [number, number]> = {'49000101|10': [-10.9600013, -37.0450013], '49000101|120': [-10.9610013, -37.0450013],
        '49000102|300': [-10.9620013, -37.0440013], '49000103|1500': [-10.975, -37.0420013], '49000104|45': [-10.9580013, -37.0480013],
        '49000105|77': [-10.9570013, -37.0430013], '49000199|49': [-10.8500013, -37.0745013], '49000106|900': [-10.9630013, -37.0470013]};
      nuvem.tabelas = {perfis: [LUAN], rotas: [], pacotes: []};
      nuvem.rpc = {posicoes: (c: {chaves: string[]}) => c.chaves.filter(k => pontos[k])
        .map(k => ({chave_lugar: k, lat: pontos[k][0], lng: pontos[k][1], situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao'}))};
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Revisar uma planilha"]');
      await secao.locator('summary').click();
      await secao.locator('[data-revisar-planilha]').setInputFiles('testes/planilhas/rota-a.txt');
      const revisao = secao.locator('[data-revisao="planilha"]');
      const longe = revisao.locator('[data-revisao-motivo="longe-da-shopee"] [data-revisar-item]');
      await expect(longe).toHaveCount(1);
      await expect(longe).toContainText('P3 · Avenida Central, 1500');
      await expect(longe).toContainText('A porta está a 1,1 km do ponto da Shopee');
      await expect(revisao.locator('[data-revisao-motivo="sem-porta"] [data-revisar-item]')).toContainText('P7 · Alameda dos Coqueiros, 12');
      await expect(revisao.locator('[data-revisar-item]'), 'as outras têm porta no ponto da planilha').toHaveCount(2);
      await longe.getByRole('button', {name: 'Ver no mapa'}).click();
      await expect(page.locator('.mapwrap .pino', {hasText: /^S$/}), 'o ponto da Shopee no mapa').toHaveCount(1);
      await expect(page.locator('.mapwrap .pino', {hasText: /^P$/})).toHaveCount(1);
    });

    // Dono, 07/12: "atualizando todo dia com as rotas feitas". A rota de ontem, com três endereços: o 1 avisado (porta a
    // 1 km da Shopee) e entregue na porta, o 2 sem aviso e entregue a 1 km do pino, o 3 na primeira vez, no ponto da Shopee.
    test('o placar conta as entregas de ontem contra o pino e o ponto da Shopee, e lista a porta que errou', async ({page, nuvem}) => {
      const ontem = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
      const anteontem = new Date(Date.now() - 2 * 864e5).toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
      const PINO = {lat: -10.95, lng: -37.07}, LONGE = {lat: -10.959, lng: -37.07};
      const doDia = (i: number, extra: Record<string, unknown>) => pacote('r-ontem', i, {...PINO, precisao: 'confirmado', entregue_em: antes(1500), linha: PINO, ...extra});
      nuvem.tabelas = {
        perfis: [LUAN],
        rotas: [{...rota('r-ontem', LUAN, planilha('Luan Inventado'), antes(1600)), dia: ontem}],
        pacotes: [doDia(1, {linha: LONGE}), doDia(2, {}), doDia(3, {...LONGE, linha: LONGE, precisao: 'planilha'}), doDia(4, {linha: null})],
        // a do 2 de anteontem, no pino, é de outra rota: não conta
        observacoes: [{motorista_id: 'm1', dia: anteontem, chave_lugar: '49000100|2', ...PINO}, {motorista_id: 'm1', dia: ontem, chave_lugar: '49000100|1', ...PINO}, {motorista_id: 'm1', dia: ontem, chave_lugar: '49000100|2', ...LONGE},
          {motorista_id: 'm1', dia: ontem, chave_lugar: '49000100|3', ...LONGE}, {motorista_id: 'm1', dia: ontem, chave_lugar: '49000100|4', ...LONGE}],
      };
      await abrir(page);
      await menu(page, /^Admin/);
      const secao = page.locator('[data-secao="Placar da revisão"]');
      await expect(secao.locator('summary'), 'o que conferir aparece fechado').toContainText(/· 1 de .+ para conferir$/);
      await secao.locator('summary').click();
      await expect(secao.locator('[data-placar]')).toContainText('3 endereço(s) entregue(s)');
      await expect(secao.locator('[data-placar-aviso]')).toContainText('em 1, a porta estava certa em 1 (100%) e a Shopee em 0 (0%)');
      await expect(secao.locator('[data-placar-primeira]')).toContainText('em 0 de 1 (0%)');
      const errada = secao.locator(`[data-placar-ontem="${ontem}"] [data-placar-item]`);
      await expect(errada, 'só a 2: a 1 e a 3 deram certo, a 4 não tem ponto da Shopee').toHaveCount(1);
      await expect(errada).toContainText('Rua Inventada, 2');
      await expect(errada).toContainText('Entregue a 1,0 km do pino da rota');
      await errada.getByRole('button', {name: 'Ver no mapa'}).click();
      await expect(page.locator('.mapwrap .pino', {hasText: /^E$/}), 'onde entregou').toHaveCount(1);
      await expect(page.locator('.mapwrap .pino', {hasText: /^S$/})).toHaveCount(1);

      page.on('dialog', d => d.accept());
      await errada.getByRole('button', {name: 'Marcar como admin'}).click();
      await clicarMapa(page, -10.958, -37.07);
      const gravados = () => nuvem.pedidos.filter(p => p.metodo === 'POST' && p.caminho === 'correcoes').map(p => p.corpo);
      await expect.poll(gravados).toHaveLength(1);
      expect(gravados()[0]).toMatchObject({chave_lugar: '49000100|2', lat: -10.958, lng: -37.07});
    });

    test('seção vazia e o histórico começam fechados, e o que pede ação vem antes', async ({page, nuvem}) => {
      doPrint(nuvem);
      nuvem.tabelas.correcoes = [{id: 1, chave_lugar: '49000300|30', lat: -10.93, lng: -37.07, criado_em: antes(60), motorista_id: 'm2', perfis: {nome: 'Pedro', papel: 'motorista'}}];
      nuvem.rpc = {posicoes: [{chave_lugar: '49000300|30', lat: -10.93, lng: -37.07, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'correcao', minha: false}]};
      await abrir(page);
      await menu(page, /^Admin/);
      await expect(secao(page, 'Rotas para conferir')).toHaveAttribute('open');
      const vazia = secao(page, 'Precisa de você');
      await expect(vazia.locator('> summary')).toHaveText('Precisa de você (0)');
      await expect(vazia).not.toHaveAttribute('open');
      await expect(secao(page, 'Marcadas pelos motoristas nos últimos 7 dias')).not.toHaveAttribute('open');
      const ordem = await page.locator('[data-pendencias] > details').evaluateAll(ds => ds.map(d => d.getAttribute('data-secao')));
      expect(ordem).toEqual(['Rotas para conferir', 'Precisa de você']);
    });
  });
}
