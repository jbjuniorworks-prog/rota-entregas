import {describe, expect, it} from 'vitest';
import {foraDaGaiola} from './gaiola';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha, resumoPlanilha, separarParada} from './importar';
import {itensDaPlanilha} from './planilha';
import {comPlanoDaGaiola, ehPlanoDaGaiola} from './planoDaGaiola';
import {tirarParaEntregar} from './umPacote';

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

// A rota sem número nenhum: 6 pacotes que o plano traz e 2 que ele não traz.
const rotaSemNumero = () => ler(ROTA, [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), daRota('BRFORA1', 50), daRota('BRFORA2', 51)], 'rota.xlsx');

const carregar = (itens: ReturnType<typeof comPlanoDaGaiola>) => {
  const e = estadoVazio();
  const {resumo} = adicionarDaPlanilha(e, itens.itens, () => false);
  if (itens.doPlano) resumo.doPlano = itens.doPlano;
  return {e, resumo, doTn: (tn: string) => e.paradas.find(p => p.pacotes?.includes(tn))!};
};

describe('o plano da gaiola', () => {
  it('reconhece o plano pelo cabeçalho, e a planilha da rota não', () => {
    expect(ehPlanoDaGaiola(PLANO)).toBe(true);
    expect(ehPlanoDaGaiola(ROTA)).toBe(false);
  });

  it('numera pelo plano os pacotes que ele traz, com a posição da planilha da rota', () => {
    const lido = comPlanoDaGaiola([rotaSemNumero(), planoInteiro()]);
    expect(lido.doPlano).toMatchObject({numeradas: 6, deFora: false});
    // só os pacotes da rota: os do outro motorista no plano não viram parada
    expect(lido.itens.map(it => it.tn)).toEqual(['BRROTA0', 'BRROTA1', 'BRROTA2', 'BRROTA3', 'BRROTA4', 'BRROTA5', 'BRFORA1', 'BRFORA2']);
    expect(lido.itens.slice(0, 6).map(it => [it.ml, it.parada])).toEqual([['30', '23'], ['31', '24'], ['32', '25'], ['33', '26'], ['34', '27'], ['35', '28']]);
    expect(lido.itens[0]).toMatchObject({lat: -10.9499, lng: -37.05123, aproximada: false, texto: expect.stringContaining('Rua Inventada, 10')});
    expect(carregar(lido).doTn('BRROTA0').stop).toBe('23');
  });

  it('o que o plano não traz fica sem número, não como ADS', () => {
    const {doTn} = carregar(comPlanoDaGaiola([rotaSemNumero(), planoInteiro()]));
    expect(doTn('BRFORA1')).toMatchObject({semNumero: true, adicional: false, stop: null});
    expect(doTn('BRFORA2')).toMatchObject({semNumero: true, adicional: false, stop: null});
  });

  it('o resumo diz quantos vieram do plano e quantos ficaram fora dele', () => {
    const lido = comPlanoDaGaiola([rotaSemNumero(), planoInteiro()]);
    expect(lido.doPlano).toEqual({numeradas: 6, foraDoPlano: 2, ambiguas: 0, deFora: false});
    const texto = resumoPlanilha(carregar(lido).resumo);
    expect(texto).toContain('6 com o número de parada do plano da gaiola.');
    expect(texto).toContain('2 não estão no plano: ficam sem número.');
    // o plano já deu a ordem: não manda baixar de novo como se a planilha tivesse vindo toda sem número
    expect(texto).not.toContain('A planilha veio sem número de parada');
  });

  it('o que o plano não traz entra no aviso de pacote fora da gaiola: o plano é a gaiola', () => {
    const {e} = carregar(comPlanoDaGaiola([rotaSemNumero(), planoInteiro()]));
    expect(foraDaGaiola(e.paradas).map(f => f.tn)).toEqual(['BRFORA1', 'BRFORA2']);
  });

  it('o pacote que o plano traz com dois números não entra no aviso: ele está na gaiola', () => {
    const rota = ler(ROTA, [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), daRota('BRDOIS', 60)], 'rota.xlsx');
    const plano = planoInteiro();
    plano.itens.push(...ler(PLANO, [noPlano('BRDOIS', 40, 29), noPlano('BRDOIS', 41, 30)], 'ROTA J-99.xlsx').itens);
    const {e} = carregar(comPlanoDaGaiola([rota, plano]));
    expect(foraDaGaiola(e.paradas)).toEqual([]);
  });

  // No mesmo endereço, o pacote de dois números e um que o plano não traz: uma parada com os dois.
  const mesmaPorta = () => {
    const rota = ler(ROTA, [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), daRota('BRFORA1', 60), daRota('BRDOIS', 60)], 'rota.xlsx');
    const plano = planoInteiro();
    plano.itens.push(...ler(PLANO, [noPlano('BRDOIS', 40, 29), noPlano('BRDOIS', 41, 30)], 'ROTA J-99.xlsx').itens);
    const r = carregar(comPlanoDaGaiola([rota, plano]));
    // a parada nasce do primeiro pacote, o de fora do plano: a marca do outro não vem de graça
    return {...r, junta: r.doTn('BRDOIS')};
  };

  it('separar a parada junta mantém cada pacote de um lado do aviso', () => {
    const {e, junta} = mesmaPorta();
    expect(junta.pacotes).toEqual(['BRFORA1', 'BRDOIS']);
    separarParada(e, junta);
    expect(foraDaGaiola(e.paradas).map(f => f.tn)).toEqual(['BRFORA1']);
  });

  it('tirar o pacote de dois números leva a marca com ele', () => {
    const {e, junta} = mesmaPorta();
    tirarParaEntregar(e, junta, 1);
    expect(foraDaGaiola(e.paradas).map(f => f.tn)).toEqual(['BRFORA1']);
  });

  it('tirar o outro pacote deixa a marca na parada que fica com o de dois números', () => {
    const {e, junta} = mesmaPorta();
    tirarParaEntregar(e, junta, 0);
    expect(foraDaGaiola(e.paradas).map(f => f.tn)).toEqual(['BRFORA1']);
  });

  it('a planilha com algum número fica como veio: o plano não renumera, não preenche e não vira parada', () => {
    const linhas = [...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i, i + 1)), daRota('BRFORA1', 50), daRota('BRFORA2', 51)];
    const plano = planoInteiro();
    plano.itens.push(...ler(PLANO, [noPlano('BRFORA1', 40, 29), noPlano('BRFORA2', 41, 30)], 'ROTA J-99.xlsx').itens);
    const sozinha = ler(ROTA, linhas, 'rota.xlsx').itens;
    const lido = comPlanoDaGaiola([ler(ROTA, linhas, 'rota.xlsx'), plano]);
    expect(lido.doPlano).toEqual({numeradas: 0, foraDoPlano: 0, ambiguas: 0, deFora: true});
    expect(lido.itens).toEqual(sozinha);
    // o "-" da planilha numerada continua ADS
    expect(carregar(lido).doTn('BRFORA1')).toMatchObject({adicional: true});
  });

  it('por arquivo: com duas planilhas da rota, o plano só numera a que veio sem número nenhum', () => {
    const numerada = ler(ROTA, [daRota('BRROTA0', 10, 1), daRota('BRROTA1', 11, 2), daRota('BRFORA1', 50)], 'manha.xlsx');
    const semNumero = ler(ROTA, [daRota('BRROTA2', 12), daRota('BRROTA3', 13)], 'tarde.xlsx');
    const lido = comPlanoDaGaiola([numerada, semNumero, planoInteiro()]);
    expect(lido.itens.map(it => [it.tn, it.parada])).toEqual([['BRROTA0', '1'], ['BRROTA1', '2'], ['BRFORA1', '-'], ['BRROTA2', '25'], ['BRROTA3', '26']]);
    expect(lido.doPlano).toEqual({numeradas: 2, foraDoPlano: 0, ambiguas: 0, deFora: false});
    expect(carregar(lido).doTn('BRFORA1')).toMatchObject({adicional: true});
  });

  it('o pacote com dois números no plano fica sem número, em vez de um palpite', () => {
    const rota = ler(ROTA, [daRota('BRROTA0', 10), daRota('BRROTA1', 11)], 'rota.xlsx');
    const plano = ler(PLANO, [noPlano('BRROTA0', 30, 23), noPlano('BRROTA1', 31, 24), noPlano('BRROTA1', 36, 29)], 'ROTA J-99.xlsx');
    const lido = comPlanoDaGaiola([rota, plano]);
    expect(lido.doPlano).toEqual({numeradas: 1, foraDoPlano: 0, ambiguas: 1, deFora: false});
    const {doTn, resumo} = carregar(lido);
    expect(doTn('BRROTA1')).toMatchObject({semNumero: true, adicional: false, stop: null});
    expect(resumoPlanilha(resumo)).toContain('1 com dois números diferentes no plano: ficam sem número.');
  });

  it('o plano que não traz nenhum pacote da rota é de outra gaiola: tudo fica sem número', () => {
    const rota = ler(ROTA, [daRota('BRFORA1', 50), daRota('BRFORA2', 51)], 'rota.xlsx');
    const lido = comPlanoDaGaiola([rota, planoInteiro()]);
    expect(lido.doPlano).toEqual({numeradas: 0, foraDoPlano: 2, ambiguas: 0, deFora: false});
    const {doTn, resumo} = carregar(lido);
    expect(doTn('BRFORA1')).toMatchObject({semNumero: true, adicional: false});
    const texto = resumoPlanilha(resumo);
    expect(texto).toContain('O plano da gaiola não tem nenhum pacote desta planilha: deve ser de outra gaiola.');
    expect(texto).toContain('A planilha veio sem número de parada');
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
