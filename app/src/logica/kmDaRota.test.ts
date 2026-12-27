import {describe, expect, it} from 'vitest';
import {BURACO_MS, chaveDoKm, kmDoGps, lugaresDosPacotes, lugaresNaOrdem, pedacos} from './kmDaRota';
import type {PontoDoCaminho} from './caminho';
import type {Parada} from './tipos';

// Entregas inventadas numa reta, de oeste para leste: 0,01 de longitude ~ 1,09 km nesta latitude.
const E = (id: string, lng: number, entregueEm: number | null, extra: Partial<Parada> = {}): Parada =>
  ({id, texto: id, lat: -10.93, lng, entregue: true, entregueEm, ...extra} as Parada);

describe('lugaresNaOrdem', () => {
  it('segue a hora da entrega, e não a ordem da lista', () => {
    const ps = [E('c', -37.08, 3000), E('a', -37.10, 1000), E('b', -37.09, 2000)];
    expect(lugaresNaOrdem(ps).map(p => p.lng)).toEqual([-37.10, -37.09, -37.08]);
  });

  it('entregas seguidas no mesmo prédio são um lugar só', () => {
    const ps = [E('a', -37.10, 1000), E('a2', -37.10001, 1100), E('a3', -37.10002, 1200), E('b', -37.09, 2000)];
    expect(lugaresNaOrdem(ps)).toHaveLength(2);
  });

  it('a que não foi entregue, a sem pino e a sem hora ficam de fora', () => {
    const ps = [E('a', -37.10, 1000), E('n', -37.095, null, {entregue: false}), E('s', -37.09, 1500, {lat: null, lng: null}),
      E('h', -37.085, null), E('b', -37.08, 2000)];
    expect(lugaresNaOrdem(ps).map(p => p.lng)).toEqual([-37.10, -37.08]);
  });
});

describe('lugaresDosPacotes', () => {
  it('os pacotes da nuvem seguem a hora da entrega, e o por entregar fica de fora', () => {
    const P = (lng: number, entregue_em: string | null) => ({lat: -10.93, lng, entregue_em});
    const ps = [P(-37.08, '2026-12-27T13:00:00Z'), P(-37.10, '2026-12-27T11:00:00Z'), P(-37.095, null), P(-37.09, '2026-12-27T12:00:00Z')];
    expect(lugaresDosPacotes(ps).map(p => p.lng)).toEqual([-37.10, -37.09, -37.08]);
  });
});

describe('pedacos', () => {
  const pts = Array.from({length: 200}, (_, i) => ({lat: -10.93, lng: -37.1 + i * 0.001}));

  it('emenda um pedaço no outro pelo último ponto, sem perder trecho', () => {
    const ps = pedacos(pts, 80);
    for (let i = 1; i < ps.length; i++) expect(ps[i][0]).toBe(ps[i - 1][ps[i - 1].length - 1]);
    expect(ps[0][0]).toBe(pts[0]);
    expect(ps[ps.length - 1].at(-1)).toBe(pts.at(-1));
    expect(ps.every(p => p.length <= 80)).toBe(true);
  });

  it('com menos de dois lugares não há caminho', () => {
    expect(pedacos(pts.slice(0, 1))).toEqual([]);
  });
});

describe('kmDoGps', () => {
  // um ponto a cada 10 s, andando 100 m para leste a cada um (~36 km/h)
  const andando = (n: number, de = 0): PontoDoCaminho[] =>
    Array.from({length: n}, (_, i) => ({t: de + i * 10_000, lat: -10.93, lng: -37.1 + i * 0.000915, prec: 10}));

  it('soma o caminho entre a primeira e a última entrega', () => {
    const ps = andando(31);
    expect(kmDoGps(ps, 0, 300_000)! / 1000).toBeCloseTo(3.0, 1);
  });

  it('o que foi gravado antes da primeira e depois da última entrega não conta', () => {
    const ps = andando(31);
    expect(kmDoGps(ps, 100_000, 200_000)! / 1000).toBeCloseTo(1.0, 1);
  });

  it('com um buraco no meio não dá número: o km sairia a menos', () => {
    const ps = [...andando(10), ...andando(10, 90_000 + BURACO_MS + 1)];
    expect(kmDoGps(ps, 0, ps.at(-1)!.t)).toBeNull();
  });

  it('caminho que começa muito depois da primeira entrega não dá número', () => {
    const ps = andando(10, BURACO_MS + 1);
    expect(kmDoGps(ps, 0, ps.at(-1)!.t)).toBeNull();
  });

  it('leitura imprecisa e salto do GPS não somam', () => {
    const ps = andando(11);
    ps[5] = {...ps[5], lat: -10.80, prec: 10};   // pulo de 14 km em 10 s
    ps[7] = {...ps[7], lat: -10.95, prec: 300};  // leitura de 300 m de precisão
    const certo = kmDoGps(andando(11), 0, 100_000)!;
    const comPulo = kmDoGps(ps, 0, 100_000)!;
    expect(comPulo).toBeLessThanOrEqual(certo + 1);
  });
});

describe('chaveDoKm', () => {
  it('muda quando entrega mais uma ou desfaz uma', () => {
    const ps = [E('a', -37.10, 1000), E('b', -37.09, 2000)];
    const antes = chaveDoKm(ps);
    expect(chaveDoKm([...ps, E('c', -37.08, 3000)])).not.toBe(antes);
    expect(chaveDoKm([ps[0], {...ps[1], entregue: false}])).not.toBe(antes);
  });
});
