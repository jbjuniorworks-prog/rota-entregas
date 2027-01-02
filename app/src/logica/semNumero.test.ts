import {describe, expect, it} from 'vitest';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha, separarParada} from './importar';
import {ADS, gruposDaShopee} from './listaDoPino';
import {etiquetaDaParada} from './paradasDaShopee';
import {itensDaPlanilha} from './planilha';
import type {Estado} from './tipos';
import {tirarParaEntregar} from './umPacote';

// O caso do Marcus (28/12), com endereços e códigos inventados: a planilha baixada cedo veio com "-" em todo Stop, e a
// baixada de novo veio numerada, com só parte dos pacotes. Pela mesma importação do app.
const CAB = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
const linha = (stop: number | '-', numero: number, desvio = 0) =>
  ['AT1', stop, stop, `BRSN${numero}`, `Rua Inventada, ${numero}`, 'Bairro Alfa', 'Aracaju', '49000-000', -10.95 + numero / 1e4 + desvio, -37.05];
const ler = (e: Estado, linhas: unknown[][], arquivo: string) =>
  adicionarDaPlanilha(e, itensDaPlanilha([CAB, ...linhas], arquivo), () => false).resumo;
const doNumero = (e: Estado, numero: number) => e.paradas.find(p => p.pacotes?.includes(`BRSN${numero}`))!;
const numeros = (n: number) => Array.from({length: n}, (_, i) => i + 1);

describe('a planilha sem número de parada', () => {
  it('toda com "-": as entregas ficam sem número, não como ADS', () => {
    const e = estadoVazio();
    const r = ler(e, numeros(3).map(n => linha('-', n)), 'a.xlsx');
    expect(e.paradas.map(p => [!!p.adicional, p.semNumero])).toEqual([[false, true], [false, true], [false, true]]);
    expect(gruposDaShopee(e.paradas).map(g => g.rotulo)).toEqual(['Sem parada']);
    expect(e.paradas.map(p => etiquetaDaParada([p]))).toEqual(['', '', '']);
    expect(r.semNumero).toBe(3);
  });

  it('com as outras numeradas, o "-" continua ADS', () => {
    const e = estadoVazio();
    const r = ler(e, [linha(1, 1), linha(2, 2), linha('-', 3)], 'a.xlsx');
    expect(doNumero(e, 3)).toMatchObject({adicional: true});
    expect(doNumero(e, 3).semNumero).toBeUndefined();
    expect(gruposDaShopee(e.paradas).map(g => g.stop)).toEqual(['1', '2', ADS]);
    expect(r.semNumero).toBeUndefined();
  });
});

describe('a releitura completa, não substitui', () => {
  // 125 sem número, e a segunda com 54 deles: 49 numerados e 5 ainda "-"
  const marcus = () => {
    const e = estadoVazio();
    ler(e, numeros(125).map(n => linha('-', n)), 'a.xlsx');
    const b = [...numeros(49).map(n => linha(n, n)), ...[50, 51, 52, 53, 54].map(n => linha('-', n))];
    return {e, b};
  };

  it('125 → 54 → 125: os 49 recebem o número, os 5 viram ADS, os 71 ficam sem número', () => {
    const {e, b} = marcus();
    const r = ler(e, b, 'b.xlsx');
    expect(e.paradas).toHaveLength(125);
    const pacotes = e.paradas.flatMap(p => p.pacotes!);
    expect(new Set(pacotes).size).toBe(125);
    expect(e.paradas.filter(p => p.stop).length).toBe(49);
    expect(doNumero(e, 7).stop).toBe('7');
    expect(e.paradas.filter(p => p.adicional).map(p => p.pacotes![0])).toEqual(['BRSN50', 'BRSN51', 'BRSN52', 'BRSN53', 'BRSN54']);
    expect(e.paradas.filter(p => p.semNumero)).toHaveLength(71);
    expect(r).toMatchObject({novas: 0, repetidas: 54, numerados: 49, viraramAds: 5});
  });

  it('ler a planilha numerada outra vez não muda nada', () => {
    const {e, b} = marcus();
    ler(e, b, 'b.xlsx');
    const antes = JSON.stringify(e.paradas);
    const r = ler(e, b, 'b.xlsx');
    expect(JSON.stringify(e.paradas)).toBe(antes);
    expect(r.numerados).toBeUndefined();
    expect(r.viraramAds).toBeUndefined();
  });

  it('relida com outra também toda "-": continua sem número, não vira ADS', () => {
    const e = estadoVazio();
    ler(e, numeros(3).map(n => linha('-', n)), 'a.xlsx');
    const r = ler(e, numeros(3).map(n => linha('-', n)), 'a2.xlsx');
    expect(e.paradas.map(p => [!!p.adicional, p.semNumero])).toEqual([[false, true], [false, true], [false, true]]);
    expect(r.viraramAds).toBeUndefined();
  });

  it('o número que a entrega já tinha não é trocado', () => {
    const e = estadoVazio();
    ler(e, [linha(3, 1), linha(4, 2)], 'a.xlsx');
    ler(e, [linha(8, 1), linha(9, 2)], 'b.xlsx');
    expect(e.paradas.map(p => p.stop)).toEqual(['3', '4']);
  });

  it('o pino não se move, e a entregue continua entregue', () => {
    const e = estadoVazio();
    ler(e, [linha('-', 1), linha('-', 2)], 'a.xlsx');
    const p = doNumero(e, 1);
    p.entregue = true;
    const {lat, lng} = p;
    ler(e, [linha(5, 1, 0.01), linha(6, 2, 0.01)], 'b.xlsx');
    expect(p).toMatchObject({stop: '5', entregue: true, lat, lng});
  });

  it('na entrega juntada, cada pacote recebe o seu: P5 e ADS no mesmo pino', () => {
    const e = estadoVazio();
    const igual = (stop: number | '-', tn: string) => ['AT1', stop, stop, tn, 'Rua Inventada, 40', 'Bairro Alfa', 'Aracaju', '49000-000', -10.95, -37.05];
    adicionarDaPlanilha(e, itensDaPlanilha([CAB, igual('-', 'BRJ1'), igual('-', 'BRJ2')], 'a.xlsx'), () => false);
    adicionarDaPlanilha(e, itensDaPlanilha([CAB, igual(5, 'BRJ1'), igual('-', 'BRJ2'), igual(6, 'BRSN99')], 'b.xlsx'), () => false);
    const p = e.paradas.find(x => x.pacotes?.includes('BRJ1'))!;
    expect(p.itens!.map(x => [x.stop, x.adicional, !!x.semNumero])).toEqual([['5', false, false], [null, true, false]]);
    expect(p).toMatchObject({stop: '5', adicional: true});
    expect(p.semNumero).toBeUndefined();
  });

  // a juntada em que a releitura numerou um pacote e não o outro: cada parte fica com o que é dela
  const meioNumerada = () => {
    const e = estadoVazio();
    const igual = (stop: number | '-', tn: string) => ['AT1', stop, stop, tn, 'Rua Inventada, 40', 'Bairro Alfa', 'Aracaju', '49000-000', -10.95, -37.05];
    adicionarDaPlanilha(e, itensDaPlanilha([CAB, igual('-', 'BRJ1'), igual('-', 'BRJ2')], 'a.xlsx'), () => false);
    adicionarDaPlanilha(e, itensDaPlanilha([CAB, igual(5, 'BRJ1'), igual(6, 'BRSN99')], 'b.xlsx'), () => false);
    return e;
  };
  const partes = (e: Estado) => e.paradas.filter(p => p.pacotes?.[0]?.startsWith('BRJ')).map(p => [p.pacotes![0], p.stop, !!p.semNumero]);

  it('separada, cada entrega fica com o número ou o sem número do seu pacote', () => {
    const e = meioNumerada();
    separarParada(e, e.paradas[0]);
    expect(partes(e)).toEqual([['BRJ1', '5', false], ['BRJ2', null, true]]);
  });

  it('o pacote numerado tirado para entregar não leva o sem número da juntada', () => {
    const e = meioNumerada();
    tirarParaEntregar(e, e.paradas[0], 0);
    expect(partes(e)).toEqual([['BRJ2', null, true], ['BRJ1', '5', false]]);
  });

  it('tirado o pacote sem número, a entrega que fica, numerada, deixa de ser sem número', () => {
    const e = meioNumerada();
    tirarParaEntregar(e, e.paradas[0], 1);
    expect(partes(e)).toEqual([['BRJ1', '5', false], ['BRJ2', null, true]]);
  });
});
