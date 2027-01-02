import {describe, expect, it} from 'vitest';
import {desdeEmMaceio, hojeEmMaceio, inicioDeHojeEmMaceio, PARADA_MIN, resumirDia, rotasDeAntes, rotasDoDia, situacaoDaRota, suspeitaDaRota} from './painel';

const AGORA = Date.parse('2026-10-19T19:00:00Z'); // 16:00 em Maceió
const antes = (min: number) => new Date(AGORA - min * 60000).toISOString();

describe('situação da rota no painel', () => {
  it('terminou, não começou, na rua e parada', () => {
    expect(situacaoDaRota(10, 10, antes(300), AGORA)).toEqual({situacao: 'terminou', parada: 0});
    expect(situacaoDaRota(10, 0, null, AGORA)).toEqual({situacao: 'não começou', parada: 0});
    expect(situacaoDaRota(10, 4, antes(PARADA_MIN - 1), AGORA)).toEqual({situacao: 'na rua', parada: 0});
    // o César de 19/10: 14 de 121, nada desde 12:58
    expect(situacaoDaRota(121, 14, antes(182), AGORA)).toEqual({situacao: 'parada', parada: 182});
  });

  it('rota vazia não terminou', () => {
    expect(situacaoDaRota(0, 0, null, AGORA).situacao).toBe('não começou');
  });

  it('o dia é o de Maceió, não o de Greenwich', () => {
    expect(hojeEmMaceio(Date.parse('2026-10-20T01:30:00Z'))).toBe('2026-10-19');
  });

  // as janelas do Admin e do Minhas portas (revisão de 25/12): em UTC, às 22h o primeiro dia já era o seguinte
  it('o primeiro dia de uma janela também é o de Maceió depois das 21h', () => {
    expect(desdeEmMaceio(14, Date.parse('2026-12-26T01:00:00Z'))).toBe('2026-12-11');
  });
});

describe('resumo do dia', () => {
  const rotas = [
    {id: 'a', motorista: 'Teste Um', arquivo: 'a.xlsx'},
    {id: 'b', motorista: 'Teste Dois', arquivo: 'b.xlsx'},
  ];
  const pacotes = [
    // dois pacotes do mesmo endereço são um endereço só
    {rota_id: 'a', chave_lugar: '49000100|10', endereco: 'Rua Teste, 10', entregue_em: antes(30)},
    {rota_id: 'a', chave_lugar: '49000100|10', endereco: 'Rua Teste, 10', entregue_em: antes(20)},
    {rota_id: 'a', chave_lugar: '49000100|20', endereco: 'Rua Teste, 20', entregue_em: null},
    // sem chave: conta como endereço, nunca como verificado
    {rota_id: 'a', chave_lugar: null, endereco: 'Travessa Teste, Sem N', entregue_em: null},
    {rota_id: 'b', chave_lugar: '49000100|30', endereco: 'Rua Teste, 30', entregue_em: antes(90)},
    {rota_id: 'b', chave_lugar: '49000100|40', endereco: 'Rua Teste, 40', entregue_em: null},
  ];
  const confirmadas = new Set(['49000100|10', '49000100|30', '49000100|99']);

  it('conta pacotes, entregues, endereços e verificados por rota e no dia', () => {
    const d = resumirDia(rotas, pacotes, confirmadas, {agora: AGORA});
    const a = d.linhas.find(l => l.id === 'a')!, b = d.linhas.find(l => l.id === 'b')!;
    expect([a.pacotes, a.entregues, a.enderecos, a.verificados, a.ultima, a.situacao]).toEqual([4, 2, 3, 1, antes(20), 'na rua']);
    expect([b.pacotes, b.entregues, b.enderecos, b.verificados, b.situacao, b.parada]).toEqual([2, 1, 2, 1, 'parada', 90]);
    expect([d.pacotes, d.entregues, d.enderecos, d.verificados, d.naRua]).toEqual([6, 3, 5, 2, 1]);
  });

  it('a parada vem primeiro, e a que terminou por último', () => {
    const terminou = {id: 'c', motorista: 'Teste Três', arquivo: null};
    const d = resumirDia([terminou, ...rotas], [...pacotes, {rota_id: 'c', chave_lugar: null, endereco: 'Rua X, 1', entregue_em: antes(5)}], confirmadas, {agora: AGORA});
    expect(d.linhas.map(l => l.situacao)).toEqual(['parada', 'na rua', 'terminou']);
  });
});

// 19/10: 61 de 133 rotas de 30 dias não tiveram entrega, quase todas planilhas abertas na conta do
// dono para ver ou testar. Nomes de arquivo como os da Shopee, motoristas inventados.
describe('rota para conferir', () => {
  const MOTORISTAS = ['Teste', 'Fulano Silva', 'Beltrano'];
  it('planilha de outro dia, mesmo na conta de quem administra', () => {
    expect(suspeitaDaRota('19-09-2026 Fulano Silva De Souza.xlsx', '2026-10-19', 'Admin', MOTORISTAS, true, 0)).toEqual({tipo: 'outro dia', dia: '19/09/2026'});
  });
  it('planilha de outro motorista na conta de um motorista, e não na de quem administra', () => {
    expect(suspeitaDaRota('19-10-2026 Fulano Silva De Souza.xlsx', '2026-10-19', 'Teste', MOTORISTAS, false, 0)).toEqual({tipo: 'outro motorista', palavras: ['Fulano'], nomes: ['Fulano Silva']});
    expect(suspeitaDaRota('19-10-2026 Fulano Silva De Souza.xlsx', '2026-10-19', 'Admin', MOTORISTAS, true, 0)).toBeNull();
  });
  // A revisão de 08/11: o primeiro nome não identifica uma pessoa quando dois motoristas o têm, nem
  // quando o arquivo tem o nome de dois. Antes ficava o primeiro da lista, como se fosse certo.
  it('o primeiro nome de dois motoristas, ou dois nomes no arquivo, ficam todos, sem escolher um', () => {
    expect(suspeitaDaRota('19-10-2026 Fulano Inventado.xlsx', '2026-10-19', 'Teste', ['Fulano Silva', 'Fulano Souza', 'Teste'], false, 0))
      .toEqual({tipo: 'outro motorista', palavras: ['Fulano'], nomes: ['Fulano Silva', 'Fulano Souza']});
    expect(suspeitaDaRota('19-10-2026 Fulano Beltrano.xlsx', '2026-10-19', 'Teste', MOTORISTAS, false, 0))
      .toEqual({tipo: 'outro motorista', palavras: ['Fulano', 'Beltrano'], nomes: ['Fulano Silva', 'Beltrano']});
  });

  // O print do dono de 08/11: a planilha com o nome de um motorista, aberta na conta de outro.
  describe('a mesma planilha na conta de quem tem o nome no arquivo', () => {
    const ARQ = '19-10-2026 Fulano Inventado.xlsx';
    const rota = (id: string, motorista: string, arquivo: string, criado_em: string) => ({id, motorista, arquivo, criado_em});
    const pacote = (rota_id: string, entregue_em: string | null = null) => ({rota_id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em, lat: -10.9, lng: -37.0});

    it('encontrada: diz em que conta, a que horas e com quantas entregas', () => {
      const d = resumirDia([rota('dele', 'Fulano Silva', ARQ, '2026-10-19T09:40:00Z'), rota('outra', 'Teste', ARQ, '2026-10-19T09:51:00Z')],
        [pacote('dele'), pacote('outra')], new Set(), {agora: AGORA, motoristas: MOTORISTAS});
      expect(d.paraConferir.map(l => [l.id, l.parecida])).toEqual([['outra', {motorista: 'Fulano Silva', criado_em: '2026-10-19T09:40:00Z', entregues: 0}]]);
    });

    it('não encontrada: fica null, para a tela dizer que não achou, e não ausente', () => {
      const d = resumirDia([rota('outra', 'Teste', ARQ, '2026-10-19T09:51:00Z'), rota('dele', 'Fulano Silva', '19-10-2026 Outro Nome.xlsx', '2026-10-19T09:40:00Z')],
        [pacote('outra'), pacote('dele')], new Set(), {agora: AGORA, motoristas: MOTORISTAS});
      expect(d.paraConferir.map(l => [l.id, l.parecida])).toEqual([['outra', null]]);
    });

    it('com duas pessoas possíveis, não procura na conta de nenhuma', () => {
      const d = resumirDia([rota('outra', 'Teste', ARQ, '2026-10-19T09:51:00Z'), rota('dele', 'Fulano Silva', ARQ, '2026-10-19T09:40:00Z')],
        [pacote('outra'), pacote('dele')], new Set(), {agora: AGORA, motoristas: ['Fulano Silva', 'Fulano Souza', 'Teste']});
      const outra = d.paraConferir.find(l => l.id === 'outra')!;
      expect(outra.suspeita).toEqual({tipo: 'outro motorista', palavras: ['Fulano'], nomes: ['Fulano Silva', 'Fulano Souza']});
      expect('parecida' in outra).toBe(false);
    });
  });

  it('a rota para conferir leva os pontos dela, que não entram nos do dia', () => {
    const rotas = [
      {id: 'boa', motorista: 'Teste', arquivo: '19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'velha', motorista: 'Teste', arquivo: '19-09-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T10:00:00Z'},
    ];
    const p = (rota_id: string, chave: string, lat: number | null) => ({rota_id, chave_lugar: chave, endereco: 'Rua Teste, ' + chave, entregue_em: null, lat, lng: lat == null ? null : -37});
    const d = resumirDia(rotas, [p('boa', '49000100|1', -10.9), p('velha', '49000100|2', -10.91), p('velha', '49000100|3', null)], new Set(), {agora: AGORA});
    expect(d.paraConferir[0].pontos.map(x => x.chave_lugar)).toEqual(['49000100|2']);
    expect(d.pontos.map(x => x.chave_lugar)).toEqual(['49000100|1']);
    expect([d.pacotes, d.enderecos]).toEqual([1, 1]);
  });
  it('a própria planilha, a sem nome conhecido e a que já tem entrega não são suspeitas', () => {
    expect(suspeitaDaRota('19-10-2026 FULANO SILVA DE SOUZA.xlsx', '2026-10-19', 'Fulano Silva', MOTORISTAS, false, 0)).toBeNull();
    expect(suspeitaDaRota('rota.xlsx', '2026-10-19', 'Teste', MOTORISTAS, false, 0)).toBeNull();
    expect(suspeitaDaRota('18-10-2026 Fulano Silva.xlsx', '2026-10-19', 'Teste', MOTORISTAS, false, 3)).toBeNull();
  });

  it('fica fora dos números e da tabela, e a repetida também', () => {
    const rotas = [
      {id: 'boa', motorista: 'Teste', arquivo: '19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'velha', motorista: 'Teste', arquivo: '19-09-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T10:00:00Z'},
      {id: 'dele', motorista: 'Beltrano', arquivo: '19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T11:00:00Z'},
      {id: 'de-novo', motorista: 'Teste', arquivo: '(1)19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T12:00:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: r.id === 'boa' ? antes(10) : null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Teste', 'Beltrano']});
    expect(d.linhas.map(l => l.id)).toEqual(['boa']);
    expect(d.paraConferir.map(l => [l.id, l.suspeita.tipo])).toEqual([['velha', 'outro dia'], ['dele', 'outro motorista'], ['de-novo', 'repetida']]);
    // a repetida aponta a que fica: a que tem entrega
    expect(d.paraConferir.find(l => l.id === 'de-novo')!.parecida).toEqual({motorista: 'Teste', criado_em: '2026-10-19T09:00:00Z', entregues: 1});
    expect([d.pacotes, d.entregues, d.pontos.length]).toEqual([1, 1, 1]);
  });

  // Luan, 04/12: a rota da tarde (AT…E6KZP) baixou como "(2)04-12-2026 Luan….xlsx", o mesmo nome da da manhã
  // (AT…E5O8G). Sem entrega ainda, saía dos números do dia como "repetida". No banco, 15 dias com o mesmo nome e AT
  // diferentes até 04/12: o "(1)" do celular é quase sempre a segunda rota do dia, não a mesma aberta de novo.
  it('a segunda rota do dia, com outro AT e o mesmo nome de arquivo, não é repetida', () => {
    const rotas = [
      {id: 'manha', motorista: 'Teste', at_id: 'AT20261019AAAAA', arquivo: '19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'tarde', motorista: 'Teste', at_id: 'AT20261019BBBBB', arquivo: '(2)19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T15:00:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|' + r.id.length, endereco: 'Rua Teste', entregue_em: r.id === 'manha' ? antes(300) : null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Teste']});
    expect(d.paraConferir).toEqual([]);
    expect(d.linhas.map(l => l.id).sort()).toEqual(['manha', 'tarde']);
  });
  // dono, 12/12: "Luan olhou e aparece lá". A mesma rota (o mesmo AT) aberta de novo, sem entrega, é alguém olhando
  it('o mesmo AT aberto de novo, com qualquer nome de arquivo, sai do painel inteiro', () => {
    const rotas = [
      {id: 'primeira', motorista: 'Teste', at_id: 'AT20261019AAAAA', arquivo: '19-10-2026 Teste Da Silva.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'de-novo', motorista: 'Teste', at_id: 'AT20261019AAAAA', arquivo: 'DOC-20261019-WA0003.xlsx', criado_em: '2026-10-19T10:00:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: r.id === 'primeira' ? antes(30) : null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Teste']});
    expect(d.paraConferir).toEqual([]);
    expect(d.linhas.map(l => l.id)).toEqual(['primeira']);
  });

  it('a planilha de outro motorista aberta depois, com o mesmo AT, sai; a primeira fica, mesmo sem entrega', () => {
    const rotas = [
      {id: 'do-pedro', motorista: 'Pedro', at_id: 'AT20261019AAAAA', arquivo: '19-10-2026 Pedro Teste.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'luan-olhando', motorista: 'Luan', at_id: 'AT20261019AAAAA', arquivo: '19-10-2026 Pedro Teste.xlsx', criado_em: '2026-10-19T09:30:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Pedro', 'Luan']});
    expect(d.paraConferir).toEqual([]);
    expect(d.linhas.map(l => l.id)).toEqual(['do-pedro']);
  });

  it('quem abriu depois e está entregando fica, e a primeira sem entrega sai', () => {
    const rotas = [
      {id: 'aberta-antes', motorista: 'Pedro', at_id: 'AT20261019AAAAA', arquivo: 'a.xlsx', criado_em: '2026-10-19T09:00:00Z'},
      {id: 'fazendo', motorista: 'Luan', at_id: 'AT20261019AAAAA', arquivo: 'a.xlsx', criado_em: '2026-10-19T09:30:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: r.id === 'fazendo' ? antes(10) : null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Pedro', 'Luan']});
    expect(d.linhas.map(l => l.id)).toEqual(['fazendo']);
    expect(d.paraConferir).toEqual([]);
  });

  // dono, 19/12: as três rotas do dia com o Pedro, e a dele (José) no painel com a conta do admin. Ele abriu às
  // 07:29, o Pedro às 07:44, nenhum tinha entregado. Nos 17 dias em que o admin abriu primeiro, o motorista fez 11.
  it('sem entrega nas duas, a cópia do motorista fica e a de quem administra sai, mesmo aberta antes', () => {
    const rotas = [
      {id: 'do-admin', motorista: 'Admin', motorista_id: 'adm', at_id: 'AT20261019AAAAA', arquivo: 'planilha', criado_em: '2026-10-19T10:29:00Z', doAdmin: true},
      {id: 'do-pedro', motorista: 'Pedro', motorista_id: 'ped', at_id: 'AT20261019AAAAA', arquivo: 'planilha', criado_em: '2026-10-19T10:44:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Pedro']});
    expect(d.linhas.map(l => l.id)).toEqual(['do-pedro']);
  });

  it('quem administra e está entregando a própria rota fica, e a cópia do motorista sem entrega sai', () => {
    const rotas = [
      {id: 'do-admin', motorista: 'Admin', motorista_id: 'adm', at_id: 'AT20261019AAAAA', arquivo: 'planilha', criado_em: '2026-10-19T09:21:00Z', doAdmin: true},
      {id: 'luan-olhando', motorista: 'Luan', motorista_id: 'lua', at_id: 'AT20261019AAAAA', arquivo: 'planilha', criado_em: '2026-10-19T09:44:00Z'},
    ];
    const pacotes = rotas.map(r => ({rota_id: r.id, chave_lugar: '49000100|1', endereco: 'Rua Teste, 1', entregue_em: r.id === 'do-admin' ? antes(10) : null, lat: -10.9, lng: -37.0}));
    const d = resumirDia(rotas, pacotes, new Set(), {agora: AGORA, motoristas: ['Luan']});
    expect(d.linhas.map(l => l.id)).toEqual(['do-admin']);
  });

  it('a parada sem pino por fazer entra uma vez por endereço; a entregue e a de rota para conferir, não', () => {
    const rotas = [{id: 'a', motorista: 'Teste', arquivo: null}, {id: 'b', motorista: 'Admin', arquivo: '01-01-2026 x.xlsx', doAdmin: true}];
    const p = (rota_id: string, chave_lugar: string | null, endereco: string, entregue_em: string | null = null, lat: number | null = null) =>
      ({rota_id, chave_lugar, endereco, entregue_em, lat, lng: lat == null ? null : -37, bairro: 'Bairro Teste'});
    const d = resumirDia(rotas, [
      p('a', '49000100|5', 'Rua Teste, 5'), p('a', '49000100|5', 'Rua Teste, 5'),
      p('a', null, 'Travessa Teste, Sem N'), p('a', '49000100|7', 'Rua Teste, 7', antes(5)), p('a', '49000100|9', 'Rua Teste, 9', null, -10.9),
      p('b', '49000100|5', 'Rua Teste, 5'),
    ], new Set(), {agora: AGORA});
    expect(d.semLocal).toEqual([
      {rota_id: 'a', motorista: 'Teste', endereco: 'Rua Teste, 5', bairro: 'Bairro Teste', chave: '49000100|5', pacotes: 2},
      {rota_id: 'a', motorista: 'Teste', endereco: 'Travessa Teste, Sem N', bairro: 'Bairro Teste', chave: null, pacotes: 1},
    ]);
  });

  it('a marcação dele, feita depois de abrir, faz a rota valer, e as outras dele no dia, sem entrega nem marcação, ficam fora', () => {
    const rota = (id: string, arquivo: string) => ({id, motorista: 'Admin', motorista_id: 'adm', arquivo, criado_em: '2026-10-19T12:00:00Z', doAdmin: true});
    const rotas = [rota('marcada', '19-10-2026 Teste.xlsx'), rota('antes', '19-10-2026 Outra.xlsx'), rota('teste', '19-09-2026 Teste.xlsx')];
    const pacote = (rota_id: string, chave_lugar: string, lat: number | null = -10.9) => ({rota_id, chave_lugar, endereco: 'Rua Teste, ' + chave_lugar, entregue_em: null, lat, lng: -37});
    const d = resumirDia(rotas, [pacote('marcada', '49000100|1'), pacote('antes', '49000100|2'), pacote('teste', '49000100|3', null)], new Set(), {agora: AGORA, marcasDoAdmin: [
      {motorista_id: 'adm', chave_lugar: '49000100|1', criado_em: '2026-10-19T12:30:00Z'},
      // marcada antes de abrir a rota, no Admin: não faz a rota ser de verdade
      {motorista_id: 'adm', chave_lugar: '49000100|2', criado_em: '2026-10-19T11:00:00Z'},
      // de outra pessoa
      {motorista_id: 'outro', chave_lugar: '49000100|3', criado_em: '2026-10-19T12:30:00Z'},
    ]});
    expect(d.linhas.map(l => l.id)).toEqual(['marcada']);
    // o teste some do painel inteiro: nem para conferir, nem parada sem local
    expect([d.paraConferir.length, d.semLocal.length, d.pontos.length]).toEqual([0, 0, 1]);
  });
  // dono, 11/12, com 10 entregas e nenhum pino marcado: "minha rota nunca aparece aqui pra revisar"
  it('a rota na conta de quem administra entra com uma entrega dele, sem marcação nenhuma', () => {
    const rota = (id: string) => ({id, motorista: 'Admin', motorista_id: 'adm', arquivo: 'planilha', criado_em: '2026-10-19T12:00:00Z', doAdmin: true});
    const pacote = (rota_id: string, entregue_em: string | null) => ({rota_id, chave_lugar: '49000100|' + rota_id.length, endereco: 'Rua Teste, 1', entregue_em, lat: -10.9, lng: -37});
    const d = resumirDia([rota('rodando'), rota('so-olhando')], [pacote('rodando', antes(5)), pacote('rodando', null), pacote('so-olhando', null)],
      new Set(), {agora: AGORA});
    expect(d.linhas.map(l => [l.id, l.situacao])).toEqual([['rodando', 'na rua']]);
  });
});

describe('a rota da conta de quem administra antes da primeira entrega', () => {
  // dono, 12/12, às 07h com a rota aberta e nenhuma entrega: "minha conta continua sem aparecer no administrador"
  const rota = (id: string, extra: Record<string, unknown> = {}) =>
    ({id, motorista: 'Admin', motorista_id: 'adm', arquivo: 'planilha', criado_em: '2026-10-19T09:00:00Z', doAdmin: true, ...extra});
  const pacote = (rota_id: string, entregue_em: string | null = null) =>
    ({rota_id, chave_lugar: '49000100|' + rota_id, endereco: 'Rua Teste, 1', entregue_em, lat: -10.9, lng: -37});

  it('entra assim que abre, sem entrega nem marcação', () => {
    const d = resumirDia([rota('aberta', {at_id: 'AT1'})], [pacote('aberta')], new Set(), {agora: AGORA});
    expect(d.linhas.map(l => [l.id, l.situacao])).toEqual([['aberta', 'não começou']]);
  });

  it('a cópia da planilha que um motorista abriu antes não entra', () => {
    const joao = {id: 'joao', motorista: 'Teste', motorista_id: 'm1', arquivo: 'Teste.xlsx', criado_em: '2026-10-19T08:00:00Z', at_id: 'AT1'};
    const d = resumirDia([joao, rota('copia', {at_id: 'AT1'})], [pacote('joao'), pacote('copia')], new Set(), {agora: AGORA});
    expect(d.linhas.map(l => l.id)).toEqual(['joao']);
    expect(d.paraConferir.map(l => l.id)).toEqual([]);
  });

  it('sem entrega, não entra quando outra rota dele no dia já tem entrega', () => {
    const d = resumirDia([rota('rodando', {at_id: 'AT1'}), rota('outra', {at_id: 'AT2'})], [pacote('rodando', antes(5)), pacote('outra')],
      new Set(), {agora: AGORA});
    expect(d.linhas.map(l => l.id)).toEqual(['rodando']);
  });
});

describe('parada sem local', () => {
  it('a que a nuvem já sabe onde fica não entra: o motorista marcou depois de montar a rota', () => {
    const rotas = [{id: 'a', motorista: 'Teste', arquivo: null}];
    const p = (chave_lugar: string) => ({rota_id: 'a', chave_lugar, endereco: 'Rua Teste, ' + chave_lugar, entregue_em: null, lat: null, lng: null});
    const d = resumirDia(rotas, [p('49000100|1'), p('49000100|2')], new Set(), {agora: AGORA, comPosicao: new Set(['49000100|1'])});
    expect(d.semLocal.map(s => s.chave)).toEqual(['49000100|2']);
  });
});

// Luan, 20/12: a rota do Jefferson aberta em 19/12 e entregue em 20/12 não aparecia no painel de 20/12.
describe('a rota aberta antes e entregue hoje', () => {
  // 20/12 às 10:46 em Maceió
  const AGORA = Date.parse('2026-12-20T13:46:00Z');
  const r = (id: string, dia: string) => ({id, dia});
  const rotas = [r('hoje', '2026-12-20'), r('ontem', '2026-12-19'), r('ontem-parada', '2026-12-19'), r('velha', '2026-12-10')];

  it('a de ontem com entrega hoje entra no dia de hoje', () => {
    expect(rotasDoDia(rotas, new Set(['ontem']), AGORA).map(x => x.id)).toEqual(['hoje', 'ontem']);
  });

  it('a de ontem sem entrega hoje fica fora', () => {
    expect(rotasDoDia(rotas, new Set(), AGORA).map(x => x.id)).toEqual(['hoje']);
  });

  it('a de mais de dois dias atrás fica fora, mesmo com entrega hoje', () => {
    expect(rotasDoDia(rotas, new Set(['velha']), AGORA).map(x => x.id)).toEqual(['hoje']);
  });

  it('só as de antes de hoje e de até dois dias são procuradas', () => {
    expect(rotasDeAntes([...rotas, r('anteontem', '2026-12-18'), r('tres', '2026-12-17')], AGORA).map(x => x.id)).toEqual(['ontem', 'ontem-parada', 'anteontem']);
  });

  it('o dia de hoje começa à meia-noite de Maceió', () => {
    expect(inicioDeHojeEmMaceio(AGORA)).toBe('2026-12-20T03:00:00.000Z');
    // 00:30 de 21/12 em Maceió ainda é 20/12 em UTC até as 03:00
    expect(inicioDeHojeEmMaceio(Date.parse('2026-12-21T03:30:00Z'))).toBe('2026-12-21T03:00:00.000Z');
  });
});
