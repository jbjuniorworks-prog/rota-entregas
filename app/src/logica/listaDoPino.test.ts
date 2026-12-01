import {describe, expect, test} from 'vitest';
import {gruposDaShopee} from './listaDoPino';
import type {Parada} from './tipos';

const p = (id: string, stop: string | undefined, extra: Partial<Parada> = {}): Parada => ({id, texto: `Rua das Flores, 100, Ap ${id}`, area: 'a', stop, ...extra} as Parada);

// Luan, 01/12: "caiu quinze para a parada 1 mais trinta para a parada 2": a barra do cartão, uma por parada.
describe('as paradas da Shopee de um pino', () => {
  test('uma aba por parada, em ordem, com quantas faltam', () => {
    const ps = [p('a', '2'), p('b', '1'), p('c', '2', {entregue: true}), p('d', '1'), p('e', '2')];
    expect(gruposDaShopee(ps).map(g => [g.rotulo, g.ps.map(x => x.id), g.faltam])).toEqual([
      ['P1', ['b', 'd'], 2],
      ['P2', ['a', 'c', 'e'], 2],
    ]);
  });

  test('a parada 10 vem depois da 9, e a entrega a mais sem número fica no fim', () => {
    const ps = [p('a', undefined, {adicional: true}), p('b', '10'), p('c', '9')];
    expect(gruposDaShopee(ps).map(g => g.rotulo)).toEqual(['P9', 'P10', 'ADS']);
  });

  test('sem a parada na entrega, vale a dos pacotes juntados nela', () => {
    const ps = [p('a', undefined, {itens: [{texto: 'x', ml: null, stop: '4'}, {texto: 'y', ml: null, stop: '4'}]} as Partial<Parada>)];
    expect(gruposDaShopee(ps).map(g => g.rotulo)).toEqual(['P4']);
  });
});
