import {describe, expect, it} from 'vitest';
import {foraDaGaiola} from './gaiola';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha} from './importar';
import {itensDaPlanilha} from './planilha';
import {comPlanoDaGaiola, ehPlanoDaGaiola} from './planoDaGaiola';

// No molde das duas planilhas de 15/12, com endereços e códigos inventados. A da rota tem a posição
// boa e "-" na sequência e na parada; o plano tem a gaiola, a AT planejada e a posição arredondada.
const ROTA = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
const PLANO = ['Planned AT', 'Corridor Cage', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Neighborhood', 'City', 'Latitude', 'Longitude'];
const daRota = (tn: string, numero: number, seq: number | '-' = '-', stop: number | '-' = seq) =>
  ['AT1', seq, stop, tn, `Rua Inventada, ${numero}`, 'Bairro Alfa', 'Aracaju', '49000-000', -10.95 + numero / 1e5, -37.05123];
const noPlano = (tn: string, seq: number, stop: number, numero = 900 + seq) =>
  ['AT1', 'J-99', seq, stop, tn, `Rua do Plano, ${numero}`, 'Bairro Alfa', 'Aracaju', -11, -37];
const ler = (cab: unknown[], linhas: unknown[][], arquivo: string) => {
  const todas = [cab, ...linhas];
  return {itens: itensDaPlanilha(todas, arquivo), plano: ehPlanoDaGaiola(cab)};
};

// O plano da gaiola inteira: os 5 primeiros são de outro motorista, os 6 seguintes são da rota.
const planoInteiro = () => ler(PLANO, [
  ...[1, 2, 3, 4, 5].map(i => noPlano(`BROUTRO${i}`, i, i)),
  ...[0, 1, 2, 3, 4, 5].map(i => noPlano(`BRROTA${i}`, 30 + i, 23 + i)),
], 'ROTA J-99.xlsx');

describe('o plano da gaiola', () => {
  it('reconhece o plano pelo cabeçalho, e a planilha da rota não', () => {
    expect(ehPlanoDaGaiola(PLANO)).toBe(true);
    expect(ehPlanoDaGaiola(ROTA)).toBe(false);
  });

  it('a planilha sem número nenhum (15/12) recebe do plano a parada e a sequência, e fica com a própria posição', () => {
    const rota = ler(ROTA, [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), daRota('BREXTRA1', 50), daRota('BREXTRA2', 51)], 'rota.xlsx');
    const {itens, doPlano} = comPlanoDaGaiola([rota, planoInteiro()]);
    expect(doPlano).toEqual({numeradas: 6, ambiguas: 0, deFora: false});
    // só os pacotes da rota: os do outro motorista no plano não viram parada
    expect(itens.map(it => [it.tn, it.ml, it.parada])).toEqual([
      ['BRROTA0', '30', '23'], ['BRROTA1', '31', '24'], ['BRROTA2', '32', '25'], ['BRROTA3', '33', '26'], ['BRROTA4', '34', '27'], ['BRROTA5', '35', '28'],
      ['BREXTRA1', null, '-'], ['BREXTRA2', null, '-'],
    ]);
    expect(itens[0]).toMatchObject({lat: -10.9499, lng: -37.05123, aproximada: false, texto: expect.stringContaining('Rua Inventada, 10')});
    // os dois que não estão no plano são os que não estão na gaiola
    const e = estadoVazio();
    adicionarDaPlanilha(e, itens, () => false);
    expect(foraDaGaiola(e.paradas).map(f => f.tn)).toEqual(['BREXTRA1', 'BREXTRA2']);
    expect(e.paradas.find(p => p.pacotes?.includes('BRROTA0'))!.stop).toBe('23');
  });

  it('a planilha com algum número fica como veio: o plano não renumera, não preenche os extras e não vira parada', () => {
    const linhas = [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i, i + 1)), daRota('BREXTRA1', 50), daRota('BREXTRA2', 51)];
    const plano = planoInteiro();
    plano.itens.push(...ler(PLANO, [noPlano('BREXTRA1', 40, 29), noPlano('BREXTRA2', 41, 30)], 'ROTA J-99.xlsx').itens);
    const sozinha = ler(ROTA, linhas, 'rota.xlsx').itens;
    const {itens, doPlano: numeros} = comPlanoDaGaiola([ler(ROTA, linhas, 'rota.xlsx'), plano]);
    expect(numeros).toEqual({numeradas: 0, ambiguas: 0, deFora: true});
    expect(itens).toEqual(sozinha);
  });

  it('o pacote com dois números no plano fica sem número, em vez de um palpite', () => {
    const rota = ler(ROTA, [daRota('BRROTA0', 10), daRota('BRROTA1', 11)], 'rota.xlsx');
    const plano = ler(PLANO, [noPlano('BRROTA0', 30, 23), noPlano('BRROTA1', 31, 24), noPlano('BRROTA1', 36, 29)], 'ROTA J-99.xlsx');
    const {itens, doPlano} = comPlanoDaGaiola([rota, plano]);
    expect(doPlano).toEqual({numeradas: 1, ambiguas: 1, deFora: false});
    expect(itens.map(it => [it.tn, it.ml, it.parada])).toEqual([['BRROTA0', '30', '23'], ['BRROTA1', null, '-']]);
  });

  it('o endereço igual com outro código não leva o número: o par é só pelo código do pacote', () => {
    const rota = ler(ROTA, [daRota('BRROTA0', 10), daRota('BRSEMPAR', 11)], 'rota.xlsx');
    const plano = ler(PLANO, [noPlano('BRROTA0', 30, 23), noPlano('BRDEOUTRO', 31, 24, 11)], 'ROTA J-99.xlsx');
    plano.itens[1].texto = rota.itens[1].texto;
    const {itens} = comPlanoDaGaiola([rota, plano]);
    expect(itens.find(it => it.tn === 'BRSEMPAR')!.parada).toBe('-');
  });

  it('sem plano, ou só com o plano, nada muda', () => {
    const rota = ler(ROTA, [daRota('BRROTA0', 10)], 'rota.xlsx'), plano = planoInteiro();
    expect(comPlanoDaGaiola([rota])).toEqual({itens: rota.itens, doPlano: null});
    expect(comPlanoDaGaiola([plano])).toEqual({itens: plano.itens, doPlano: null});
  });
});
