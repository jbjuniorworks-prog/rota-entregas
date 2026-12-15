import {describe, expect, test} from 'vitest';
import {haversine} from './geo';
import {aplicarEntradas, alvoDaLinha, comEntrada, entradaDoRastro} from './entradaDaPorta';
import type {PontoDoRastro} from './desviosDaLinha';
import type {Parada} from './tipos';

// Um lugar inventado, com a forma do caso da Rua Josefina Leite 22 (15/12): a porta fica no meio de um terreno; a rua
// do mapa mais perto (onde a linha do app acaba) está 88 m ao sul, sem passagem; a chegada de verdade é pelo norte.
const ORIGEM = {lat: -11.0, lng: -37.0};
const em = (leste: number, norte: number) => ({lat: ORIGEM.lat + norte / 110540, lng: ORIGEM.lng + leste / (111320 * Math.cos(ORIGEM.lat * Math.PI / 180))});
const porta = em(0, 0);
const fimDaLinha = em(0, -88);
// o rastro: um ponto a cada 10 s, nesta lista de [leste, norte]
const rastro = (pts: [number, number][], desde = 0, passo = 10_000): PontoDoRastro[] => pts.map(([x, y], i) => ({...em(x, y), quando: desde + i * passo}));
const peloNorte: [number, number][] = [[0, 400], [0, 340], [0, 280], [0, 230], [0, 190], [0, 150], [0, 110], [0, 80], [0, 50], [0, 20], [0, 5]];

describe('a entrada da porta, pelo caminho que ele fez', () => {
  test('chegou por outro lado: o trecho vai de onde ele entrou até a porta', () => {
    const t = entradaDoRastro(rastro(peloNorte), porta, fimDaLinha)!;
    expect(t).not.toBeNull();
    // começa na chegada, a menos de CHEGADA_M da porta (o ponto a 230 m já ficou de fora), e termina na porta
    expect(haversine({lat: t[0][0], lng: t[0][1]}, em(0, 190))).toBeLessThan(2);
    expect(haversine({lat: t[t.length - 1][0], lng: t[t.length - 1][1]}, porta)).toBeLessThan(10);
  });

  test('veio pelo fim da linha do app: não há o que aprender', () => {
    const peloSul: [number, number][] = [[0, -300], [0, -200], [0, -150], [0, -120], [0, -88], [0, -60], [0, -30], [0, -5]];
    expect(entradaDoRastro(rastro(peloSul), porta, fimDaLinha)).toBeNull();
  });

  test('porta na rua: o serviço chega nela, e nada se aprende', () => {
    // a rua a 35 m, do lado: o rastro pelo norte não passa perto dela, e só a regra da porta na rua decide
    expect(entradaDoRastro(rastro(peloNorte), porta, em(-35, 0))).toBeNull();
  });

  test('o rastro não termina na porta: não é a chegada desta entrega', () => {
    expect(entradaDoRastro(rastro(peloNorte.slice(0, 7)), porta, fimDaLinha)).toBeNull();
  });

  test('um buraco no rastro corta a chegada: a ida até o fim da linha, antes, não entra', () => {
    // como em 14/12: chegou no fim da linha, deu a volta sem GPS por 4 min, e entrou pelo norte
    const antes = rastro([[0, -150], [0, -100], [0, -88], [0, -95]], 0);
    const depois = rastro([[0, 116], [0, 87], [0, 54], [0, 22], [0, 10]], 30_000 + 4 * 60_000);
    const t = entradaDoRastro([...antes, ...depois], porta, fimDaLinha)!;
    expect(t).not.toBeNull();
    expect(haversine({lat: t[0][0], lng: t[0][1]}, em(0, 116))).toBeLessThan(2);
  });

  test('parado na porta, o GPS grava de minuto em minuto: a espera não é buraco', () => {
    // como em 14/12: depois de chegar, um ponto a cada 61 s enquanto ele entregava
    const chegando = rastro([[0, 116], [0, 87], [0, 54], [0, 22], [0, 10]], 0);
    const parado = rastro([[5, 18], [5, 18]], 4 * 10_000 + 61_000, 61_000);
    const t = entradaDoRastro([...chegando, ...parado], porta, fimDaLinha)!;
    expect(t).not.toBeNull();
    expect(haversine({lat: t[0][0], lng: t[0][1]}, em(0, 116))).toBeLessThan(2);
  });

  test('chegada toda colada na porta (andou em volta dela): não vem de fora, nada se aprende', () => {
    expect(entradaDoRastro(rastro([[30, 30], [20, 40], [-10, 35], [-20, 15], [0, 5]]), porta, fimDaLinha)).toBeNull();
  });
});

const parada = (p: Partial<Parada>): Parada => ({id: 'a', area: 'x', ml: null, texto: 'Rua X, 1', unidades: 1, comercial: false, lat: porta.lat, lng: porta.lng, exibido: '', precisao: 'confirmado', candidatos: [], entregue: false, ...p});
const trecho: [number, number][] = [[em(0, 190).lat, em(0, 190).lng], [em(0, 5).lat, em(0, 5).lng]];

describe('a entrada que vem da nuvem', () => {
  test('o trecho termina no pino: a parada fica com a entrada', () => {
    const ps = [parada({})];
    expect(aplicarEntradas(ps, [{chave_lugar: 'k', trecho}], () => 'k')).toBe(1);
    expect(ps[0].entrada).toEqual(trecho);
    // a mesma de novo: nada mudou, e a rota não precisa refazer as contas
    expect(aplicarEntradas(ps, [{chave_lugar: 'k', trecho: trecho.map(x => [...x] as [number, number])}], () => 'k')).toBe(0);
  });

  test('o pino foi para outro lugar: a entrada não vale, e a de antes sai', () => {
    const longe = em(0, -300);
    const ps = [parada({lat: longe.lat, lng: longe.lng, entrada: trecho})];
    expect(aplicarEntradas(ps, [{chave_lugar: 'k', trecho}], () => 'k')).toBe(1);
    expect(ps[0].entrada).toBeUndefined();
  });

  test('entregue fica como está', () => {
    const ps = [parada({entregue: true})];
    aplicarEntradas(ps, [{chave_lugar: 'k', trecho}], () => 'k');
    expect(ps[0].entrada).toBeUndefined();
  });

  test('a linha vai até a entrada e segue o trecho até a porta', () => {
    const p = {...porta, entrada: trecho};
    expect(alvoDaLinha(p)).toEqual({lat: trecho[0][0], lng: trecho[0][1]});
    expect(alvoDaLinha(porta)).toEqual(porta);
    const rua: [number, number][] = [[-11.01, -37.0], trecho[0]];
    expect(comEntrada(rua, trecho)).toEqual([...rua, ...trecho]);
    expect(comEntrada(rua, undefined)).toEqual(rua);
  });
});
