import {describe, expect, it} from 'vitest';
import {ondeEncaixar} from './encaixar';
import type {Parada} from './tipos';

// Paradas inventadas numa reta, de oeste para leste: a 1 km uma da outra.
const P = (id: string, lng: number, extra: Partial<Parada> = {}): Parada =>
  ({id, texto: id, lat: -10.93, lng, ...extra} as Parada);

function cenario(ps: Parada[]) {
  const m = new Map(ps.map(p => [p.id, p]));
  return (id: string) => m.get(id);
}

describe('ondeEncaixar', () => {
  const a = P('a', -37.10), b = P('b', -37.09), c = P('c', -37.08), d = P('d', -37.07);

  it('entra entre as vizinhas onde o desvio é menor', () => {
    const volta = P('x', -37.085);
    expect(ondeEncaixar(['a', 'b', 'c', 'd'], volta, cenario([a, b, c, d, volta]))).toBe(2);
  });

  it('não entra no trecho já entregue, mesmo que ali o desvio seja menor', () => {
    const a1 = {...a, entregue: true}, b1 = {...b, entregue: true};
    const volta = P('x', -37.095);
    expect(ondeEncaixar(['a', 'b', 'c', 'd'], volta, cenario([a1, b1, c, d, volta]))).toBe(2);
  });

  it('com todas entregues, entra no fim: é a próxima', () => {
    const todas = [a, b, c, d].map(p => ({...p, entregue: true}));
    const volta = P('x', -37.085);
    expect(ondeEncaixar(['a', 'b', 'c', 'd'], volta, cenario([...todas, volta]))).toBe(4);
  });

  it('depois da última, quando fica além dela', () => {
    const volta = P('x', -37.06);
    expect(ondeEncaixar(['a', 'b', 'c', 'd'], volta, cenario([a, b, c, d, volta]))).toBe(4);
  });

  it('pula a vizinha sem posição e mede pela de antes dela', () => {
    const semLocal = P('s', -37.08, {lat: undefined, lng: undefined});
    const volta = P('x', -37.075);
    // a, b, s (sem posição), d: x fica entre b e d, logo depois da s ou antes dela, nunca no fim
    const j = ondeEncaixar(['a', 'b', 's', 'd'], volta, cenario([a, b, semLocal, d, volta]));
    expect(j === 2 || j === 3).toBe(true);
  });

  it('sem posição, vai para o fim', () => {
    const volta = P('x', 0, {lat: undefined, lng: undefined});
    expect(ondeEncaixar(['a', 'b'], volta, cenario([a, b, volta]))).toBe(2);
  });
});
