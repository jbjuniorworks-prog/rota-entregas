import {afterEach, describe, expect, it, vi} from 'vitest';
import {haversine} from './geo';
import {MESMO_NUMERO_NO_CEP, mesmoNumeroNoCep} from './otimizacao';
import * as texto from './texto';
import type {Parada, Ponto} from './tipos';

// Conta quantas vezes a regra lê o endereço. A leitura (cepENumero) passa pelo analisarLinha inteiro e é cara; os
// resultados não mudam, só passam a ser contados.
vi.mock('./texto', async importOriginal => {
  const m = await importOriginal<typeof import('./texto')>();
  return {...m, cepENumero: vi.fn(m.cepENumero)};
});
const leituras = () => vi.mocked(texto.cepENumero).mock.calls.length;
afterEach(() => vi.mocked(texto.cepENumero).mockClear());

// Ao longo do meridiano, o haversine dá exatamente R vezes a diferença de latitude: os metros pedidos são os medidos.
const GRAU = 6371000 * Math.PI / 180;
const em = (texto: string, norte = 0) =>
  ({id: texto, area: 'a', ml: null, texto, unidades: null, comercial: false, lat: -10.94 + norte / GRAU, lng: -37.06,
    exibido: '', precisao: 'planilha', candidatos: [], entregue: false}) as Parada;

// O GPS redesenha o app a cada leitura, e a cada vez os pinos e o topo comparam todas as paradas entre si. Lendo o
// texto antes de olhar a distância, eram 383 ms por leitura na rota de 80 paradas com a CPU 4x mais lenta (25/12).
describe('mesmoNumeroNoCep olha a distância antes do texto', () => {
  it('não lê o endereço de um par a mais de 50 m', () => {
    const a = em('Rua Central, 35, CEP 49100-123');
    for (const metros of [50.01, 60, 2000]) {
      expect(mesmoNumeroNoCep(a, em('Rua das Palmeiras, 35, CEP 49100-123', metros))).toBe(false);
    }
    expect(leituras()).toBe(0);
  });

  it('a até 50 m, o CEP e o número continuam decidindo', () => {
    const casos: [string, string, boolean][] = [
      ['R Cinco, 145, Flamboyant 403, CEP 49095-803', 'Rua Antônio Valdione de Sá, 145, Edf cedro 202, CEP 49095-803', true],
      ['Rua Central, 35, CEP 49100-123', 'Rua das Palmeiras, 35, CEP 49100-123', true],
      ['Rua Central, 35, CEP 49100-123', 'Rua Central, 36, CEP 49100-123', false],
      ['Avenida Quirino, 85A, Alameda das Águas, CEP 49040-700', 'Rua Projetada, 85B, Alameda dos Jardins, CEP 49040-700', false],
      ['Rua Central, 35, CEP 49100-000', 'Rua das Palmeiras, 35, CEP 49100-000', false],
      ['Rua Central, 35, CEP 49100-123', 'Rua Central, 35, CEP 49100-124', false],
    ];
    for (const [x, y, igual] of casos) {
      for (const metros of [0, 30, 49.99]) expect(mesmoNumeroNoCep(em(x), em(y, metros)), `${x} | ${y} a ${metros} m`).toBe(igual);
    }
    expect(leituras()).toBeGreaterThan(0);
  });

  it('o limite é 50 m: 49,99 m junta e 50,01 m não', () => {
    expect(MESMO_NUMERO_NO_CEP).toBe(50);
    const a = em('Rua Central, 35, CEP 49100-123');
    const perto = em('Rua das Palmeiras, 35, CEP 49100-123', 49.99), longe = em('Rua das Palmeiras, 35, CEP 49100-123', 50.01);
    expect(haversine(a as Ponto, perto as Ponto)).toBeCloseTo(49.99, 6);
    expect(haversine(a as Ponto, longe as Ponto)).toBeCloseTo(50.01, 6);
    expect(mesmoNumeroNoCep(a, perto)).toBe(true);
    expect(mesmoNumeroNoCep(a, longe)).toBe(false);
  });

  // O haversine conta nulo como 0: duas paradas ainda sem posição dariam 0 m entre si.
  it('duas paradas sem posição não juntam e não têm o endereço lido', () => {
    const semPosicao = (t: string) => ({...em(t), lat: null, lng: null});
    expect(mesmoNumeroNoCep(semPosicao('Rua Central, 35, CEP 49100-123'), semPosicao('Rua das Palmeiras, 35, CEP 49100-123'))).toBe(false);
    expect(leituras()).toBe(0);
  });
});
