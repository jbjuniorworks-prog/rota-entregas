import {describe, expect, test} from 'vitest';
import {gruposDaShopee, pacotesAMais} from './listaDoPino';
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

// Luan, 29/12: "devia ter um circulozinho também para o ADS, para a gente saber qual é o adicionado". A ADS com o mesmo
// endereço escrito de uma entrega da P5 entrava nela, e só a aba da P5 a contava. Exemplo.
const juntada = (id: string, extra: Partial<Parada> = {}) => p(id, '5', {adicional: true, unidades: 3, itens: [
  {texto: 'x', ml: null, stop: '5', adicional: false, tn: 'a'},
  {texto: 'y', ml: null, stop: null, adicional: true, tn: 'b'},
  {texto: 'z', ml: null, stop: '5', adicional: false, tn: 'c'},
], ...extra} as Partial<Parada>);

describe('a ADS juntada numa entrega de parada numerada', () => {
  test('tem a aba dela, além de continuar na da parada', () => {
    const ps = [juntada('j'), p('k', '5'), p('l', '4')];
    expect(gruposDaShopee(ps).map(g => [g.rotulo, g.ps.map(x => x.id)])).toEqual([
      ['P4', ['l']],
      ['P5', ['j', 'k']],
      ['ADS', ['j']],
    ]);
  });

  test('a aba ADS conta os pacotes a mais que faltam, não a entrega inteira', () => {
    const ps = [juntada('j'), p('m', undefined, {adicional: true}), p('n', undefined, {adicional: true, entregue: true})];
    expect(gruposDaShopee(ps).find(g => g.rotulo === 'ADS')?.faltam).toBe(2);
  });

  test('a ADS sozinha fica só na aba ADS, e a entrega sem número que não é ADS em Sem parada', () => {
    const ps = [p('m', undefined, {adicional: true}), p('o', undefined), p('k', '5')];
    expect(gruposDaShopee(ps).map(g => [g.rotulo, g.ps.map(x => x.id)])).toEqual([
      ['P5', ['k']],
      ['Sem parada', ['o']],
      ['ADS', ['m']],
    ]);
  });

  test('os pacotes a mais de cada entrega', () => {
    expect(pacotesAMais(juntada('j'))).toEqual([1]);
    // a entrega toda ADS: ela inteira
    expect(pacotesAMais(p('m', undefined, {adicional: true}))).toBeNull();
    expect(pacotesAMais(p('k', '5'))).toEqual([]);
  });
});
