import {aPartirDeMim, depoisDaVez, linhaAteAProxima, type ParadaDaLinha, destinoDaVez} from './linhaQueFalta';
import type {Parada, Rota} from './tipos';

// Uma rua reta, de oeste para leste, com um ponto a cada ~55 m (0,0005 grau).
const rua = (de: number, ate: number, lat = -10.95): [number, number][] => {
  const pts: [number, number][] = [];
  for (let k = 0; de + k * 0.0005 <= ate + 1e-9; k++) pts.push([lat, +(de + k * 0.0005).toFixed(4)]);
  return pts;
};
// a parada fica uns 5 m ao lado da rua, como a porta fica da linha do serviço de ruas
const parada = (lng: number, feita = false): ParadaDaLinha => ({lat: -10.94995, lng, feita});
const lngs = (t: [number, number][]) => [t[0][1], t[t.length - 1][1]];

describe('a linha só até a próxima', () => {
  const linha = rua(-37.06, -37.04);

  test('nada feito: do começo até a primeira, e não até o fim', () => {
    expect(linhaAteAProxima(linha, [parada(-37.055), parada(-37.05), parada(-37.045)]).map(lngs)).toEqual([[-37.06, -37.055]]);
  });

  test('as primeiras feitas: da última feita até a próxima', () => {
    const t = linhaAteAProxima(linha, [parada(-37.055, true), parada(-37.05), parada(-37.045)]);
    expect(t.map(lngs)).toEqual([[-37.055, -37.05]]);
  });

  test('feita fora da ordem: a próxima é a primeira que falta', () => {
    const t = linhaAteAProxima(linha, [parada(-37.055), parada(-37.05, true), parada(-37.045)]);
    expect(t.map(lngs)).toEqual([[-37.06, -37.055]]);
  });

  test('tudo feito: nenhuma linha', () => {
    expect(linhaAteAProxima(linha, [parada(-37.055, true), parada(-37.05, true)])).toEqual([]);
  });

  test('rua de ida e volta: o corte é na passagem certa, não na primeira vez que a linha passa perto', () => {
    // vai até -37.04 e volta pela mesma rua até -37.06; a segunda parada fica na volta
    const ida = rua(-37.06, -37.04), volta = [...ida].reverse().slice(1);
    const t = linhaAteAProxima([...ida, ...volta], [parada(-37.04, true), parada(-37.055)]);
    expect(t).toHaveLength(1);
    // o trecho que falta é o da volta: de -37.04 até -37.055, e não um pedaço da ida
    expect(lngs(t[0])).toEqual([-37.04, -37.055]);
    expect(t[0]).toHaveLength(31);
  });

  // a rota refeita depois de uma entrega fora da ordem: a linha sai da entregue (-37.06), e as
  // entregues antes dela ficaram longe, a uns 1,1 km ao norte, no fim da rua (dono, 27/11)
  const longe = (lng: number): ParadaDaLinha => ({lat: -10.94, lng, feita: true});
  const refeita = [longe(-37.041), longe(-37.0405), parada(-37.06, true), parada(-37.055), parada(-37.05)];

  test('refeita fora da ordem, com o começo da linha guardado: leva até a próxima, mesmo com as de antes perto do fim dela', () => {
    // a 50 m da rua, dentro do limite: só o começo guardado diz que elas não são deste traço
    const pertoDoFim = (lng: number): ParadaDaLinha => ({lat: -10.9495, lng, feita: true});
    const r = [pertoDoFim(-37.041), pertoDoFim(-37.0405), ...refeita.slice(2)];
    expect(linhaAteAProxima(linha, r, 2).map(lngs)).toEqual([[-37.06, -37.055]]);
  });

  test('refeita fora da ordem, sem o começo guardado (rota de antes desta versão): as de fora da linha não puxam o corte', () => {
    expect(linhaAteAProxima(linha, refeita).map(lngs)).toEqual([[-37.06, -37.055]]);
  });

  test('sem paradas, nenhuma linha', () => {
    expect(linhaAteAProxima(linha, [])).toEqual([]);
  });
});

describe('a linha começa onde o entregador está', () => {
  // dois trechos: até a próxima (-37.06 a -37.05) e um depois de uma feita fora da ordem
  const trechos = [rua(-37.06, -37.05), rua(-37.045, -37.04)];
  const eu = (lng: number, lat = -10.95) => ({lat, lng});

  test('no meio do trecho até a próxima: o que ficou para trás sai, o resto fica igual', () => {
    const [t, outro] = aPartirDeMim(trechos, eu(-37.0573, -10.9501));
    expect(t[0][0]).toBeCloseTo(-10.95, 6);
    expect(t[0][1]).toBeCloseTo(-37.0573, 6);
    expect(t.slice(1)).toEqual(trechos[0].filter(([, lng]) => lng > -37.0573));
    expect(outro).toEqual(trechos[1]);
  });

  test('longe da linha, ou sem GPS: a linha fica como está', () => {
    expect(aPartirDeMim(trechos, eu(-37.0573, -10.9506))).toEqual(trechos);
    expect(aPartirDeMim(trechos, null)).toEqual(trechos);
  });

  test('rua sem saída de ida e volta: no começo da ida, a volta continua desenhada', () => {
    const ida = rua(-37.06, -37.05);
    const t = [[...ida, ...ida.slice(0, -1).reverse()]];
    const [r] = aPartirDeMim(t as [number, number][][], eu(-37.0588));
    expect(r[r.length - 1][1]).toBe(-37.06);
    expect(Math.max(...r.map(([, lng]) => lng))).toBe(-37.05);
  });
});

describe('para onde a navegação leva (Ir até aqui)', () => {
  const ps: Record<string, Parada> = {
    a: {id: 'a', area: 'x', lat: -10.9, lng: -37.0, entregue: false} as Parada,
    b: {id: 'b', area: 'x', lat: -10.91, lng: -37.0, entregue: false} as Parada,
    c: {id: 'c', area: 'x', lat: -10.92, lng: -37.0, entregue: false} as Parada,
  };
  const rota = {areas: [{id: 'x', ordem: ['a', 'b', 'c'], linha: null}]} as unknown as Rota;
  const parada = (id: string) => ps[id];
  it('sem escolha, a próxima da rota', () => expect(destinoDaVez(rota, parada, null)?.id).toBe('a'));
  it('escolhido o c, vai até o c, sem a linha da rota', () => expect(destinoDaVez(rota, parada, 'c')).toEqual({id: 'c', area: 'x', trecho: null}));
  it('o escolhido entregue volta para a próxima da rota', () => {
    const feito = (id: string) => (id === 'c' ? {...ps.c, entregue: true} : ps[id]);
    expect(destinoDaVez(rota, feito, 'c')?.id).toBe('a');
  });
});

// Dono, 06/12, na rua: chegando, ver as próximas paradas da Shopee para já pegar os pacotes delas.
describe('as paradas depois da da vez', () => {
  // uma parada a cada ~110 m, cada uma com o seu número da Shopee
  const p = (id: string, k: number, stop: string | null, extra: Partial<Parada> = {}) =>
    ({id, area: 'x', lat: -10.9 - k * 0.001, lng: -37.0, entregue: false, stop, ...extra}) as Parada;
  const com = (lista: Parada[], ordens: string[][]) => {
    const ps = new Map(lista.map(x => [x.id, x]));
    const rota = {areas: ordens.map((ordem, i) => ({id: `a${i}`, ordem, linha: null}))} as unknown as Rota;
    return (vez: string) => depoisDaVez(rota, id => ps.get(id), vez);
  };

  it('as duas seguintes na ordem da rota, com os pacotes quando são mais de um', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '2'), p('c', 2, '3', {unidades: 2}), p('d', 3, '4')], [['a', 'b', 'c', 'd']]);
    expect(depois('a')).toEqual(['P2', 'P3 ×2']);
  });

  it('a entregue e a deixada para depois não entram', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '2', {entregue: true}), p('c', 2, '3', {adiada: true}), p('d', 3, '4'), p('e', 4, '5')],
      [['a', 'b', 'c', 'd', 'e']]);
    expect(depois('a')).toEqual(['P4', 'P5']);
  });

  it('entregas no mesmo ponto são um pino, e uma parada na linha', () => {
    const b2 = {...p('b2', 1, '7'), lat: -10.901, lng: -37.00002};
    const depois = com([p('a', 0, '1'), p('b', 1, '6'), b2, p('c', 2, '8')], [['a', 'b', 'b2', 'c']]);
    expect(depois('a')).toEqual(['P6+7 ×2', 'P8']);
  });

  it('acabando a área, segue na próxima', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '2'), p('c', 2, '3')], [['a', 'b'], ['c']]);
    expect(depois('a')).toEqual(['P2', 'P3']);
  });

  it('indo a um pino fora da ordem, as seguintes são as primeiras que faltam', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '2'), p('c', 2, '3'), p('d', 3, '4')], [['a', 'b', 'c', 'd']]);
    expect(depois('c')).toEqual(['P1', 'P2']);
  });

  it('a mesma parada da Shopee em pinos seguidos é uma só, com os pacotes somados', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '11'), p('c', 2, '11'), p('d', 3, '12')], [['a', 'b', 'c', 'd']]);
    expect(depois('a')).toEqual(['P11 ×2', 'P12']);
  });

  it('uma entrega sem número da Shopee corta a linha ali, para não pular uma parada calada', () => {
    const depois = com([p('a', 0, '1'), p('b', 1, '2'), p('c', 2, null), p('d', 3, '4')], [['a', 'b', 'c', 'd']]);
    expect(depois('a')).toEqual(['P2']);
  });
});
