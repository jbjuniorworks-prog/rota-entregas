import {describe, expect, it} from 'vitest';
import {haversine} from './geo';
import {afinar, caminhoFeito, EVITADO_M, guardarNoRastro, MAXIMO_DE_PONTOS, ondeSaiu, RASTRO_MS, trechoEvitado, type PontoDoRastro} from './desviosDaLinha';

// uma linha reta para o leste, um ponto a cada 20 m
const M = 1 / 109300;
const linha: [number, number][] = Array.from({length: 40}, (_, i) => [-10.96, -37.05 + i * 20 * M]);
const em = (metrosLeste: number, metrosNorte: number, quando: number): PontoDoRastro =>
  ({lat: -10.96 + metrosNorte / 111320, lng: -37.05 + metrosLeste * M, quando});

describe('o rastro do último minuto e meio', () => {
  it('fica só com os pontos recentes', () => {
    let r: PontoDoRastro[] = [];
    for (let t = 0; t <= 200_000; t += 10_000) r = guardarNoRastro(r, em(t / 1000, 0, t));
    expect(r[0].quando).toBe(200_000 - RASTRO_MS);
    expect(r.at(-1)!.quando).toBe(200_000);
  });
});

describe('o desvio', () => {
  // ele andou na linha até 200 m, e aí virou para o norte
  const rastro = [em(160, 0, 0), em(180, 2, 2000), em(200, 3, 4000), em(205, 40, 8000), em(207, 80, 12000), em(208, 120, 16000)];
  it('ele saiu no último ponto ainda na linha', () => expect(ondeSaiu(rastro, linha)).toEqual(rastro[2]));
  it('o trecho evitado começa ali e vai uns 300 m adiante', () => {
    const t = trechoEvitado(linha, rastro[2]);
    expect(haversine({lat: t[0][0], lng: t[0][1]}, rastro[2])).toBeLessThan(15);
    const total = t.slice(1).reduce((s, p, i) => s + haversine({lat: t[i][0], lng: t[i][1]}, {lat: p[0], lng: p[1]}), 0);
    expect(total).toBeGreaterThan(EVITADO_M - 2);
    expect(total).toBeLessThan(EVITADO_M + 2);
  });
  it('o caminho feito vai de onde ele saiu até agora', () => {
    expect(caminhoFeito(rastro, rastro[2])).toHaveLength(4);
  });
  it('numa linha de dois vértices, o trecho começa onde ele saiu, não na ponta', () => {
    const reta: [number, number][] = [linha[0], linha[39]];
    const t = trechoEvitado(reta, rastro[2]);
    expect(haversine({lat: t[0][0], lng: t[0][1]}, rastro[2])).toBeLessThan(5);
  });
  it('sem nenhum ponto na linha, a saída é o mais velho do rastro', () => {
    expect(ondeSaiu([em(0, 200, 0), em(0, 220, 1000)], linha)).toEqual(em(0, 200, 0));
  });
});

it('afinar: no máximo 60 pontos, com o último, e 5 casas', () => {
  const muitos: [number, number][] = Array.from({length: 500}, (_, i) => [-10.123456789 + i * 1e-5, -37.1]);
  const a = afinar(muitos);
  expect(a.length).toBeLessThanOrEqual(MAXIMO_DE_PONTOS);
  expect(a.at(-1)![0]).toBeCloseTo(muitos.at(-1)![0], 5);
  expect(String(a[0][0]).split('.')[1].length).toBeLessThanOrEqual(5);
});
