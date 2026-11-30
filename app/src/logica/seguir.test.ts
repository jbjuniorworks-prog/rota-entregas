import {describe, expect, it, test} from 'vitest';
import {adiante, cartaoAoAndar, MOVER_M, olharAFrente, passoDoSeguir, ritmoDoGps, SAIR_DO_CARTAO_M, SEGUIR_ATE_M, type Leitura} from './seguir';
import {haversine} from './geo';

// 0,0001 grau de latitude são uns 11 m
const A: Leitura = {lat: -10.96, lng: -37.05, quando: 0};
const aNorte = (metros: number, segundos: number): Leitura => ({lat: A.lat + metros / 111320, lng: A.lng, quando: segundos * 1000});

describe('o mapa seguindo o motorista', () => {
  it('parado, a tremida do GPS não move o mapa', () => {
    expect(passoDoSeguir(A, aNorte(MOVER_M - 1, 1), null).passo).toBe('ficar');
  });

  it('andando, move a cada leitura, mesmo bem menos que os 30 m de antes', () => {
    expect(passoDoSeguir(A, aNorte(10, 1), null).passo).toBe('mover');
  });

  it('a 40 km/h, uma leitura por segundo move o mapa', () => {
    expect(passoDoSeguir(A, aNorte(11, 1), null).passo).toBe('mover');
  });

  it('um salto impossível desde a leitura anterior não move, e fica guardado como suspeito', () => {
    const salto = aNorte(4000, 1);
    expect(passoDoSeguir(A, salto, null)).toEqual({passo: 'esperar', suspeita: salto});
  });

  it('a mesma leitura do salto, de novo, não se confirma sozinha', () => {
    const salto = aNorte(4000, 1);
    expect(passoDoSeguir(A, salto, salto).passo).toBe('esperar');
  });

  it('a leitura seguinte perto do salto confirma, e o mapa vai', () => {
    const salto = aNorte(4000, 1), depois = aNorte(4010, 2);
    expect(passoDoSeguir(A, depois, salto)).toEqual({passo: 'mover', suspeita: null});
  });

  it('o salto seguido de outro salto, para outro lado, continua esperando', () => {
    const salto = aNorte(4000, 1), outro = aNorte(-3000, 2);
    expect(passoDoSeguir(A, outro, salto)).toEqual({passo: 'esperar', suspeita: outro});
  });

  it('longe, mas com tempo para ter chegado (o app reaberto depois de rodar), move', () => {
    expect(passoDoSeguir(A, aNorte(4000, 5 * 60), null).passo).toBe('mover');
  });
});

// Pedro, 07/11: o cartão do pino aberto pausava o seguir, e ele rodou com o mapa parado no pino.
describe('o cartão do pino aberto, com ele andando', () => {
  const em = (metros: number, precisao = 10) => ({lat: A.lat + metros / 111320, lng: A.lng, precisao});

  it('a primeira leitura boa é o ponto de onde ele abriu', () => {
    expect(cartaoAoAndar(null, em(0))).toEqual({desde: {lat: A.lat, lng: A.lng}, fechar: false});
  });

  it('parado na porta, a tremida do GPS não fecha', () => {
    expect(cartaoAoAndar(A, em(SAIR_DO_CARTAO_M - 5)).fechar).toBe(false);
  });

  it('afastando 50 m de onde abriu, fecha', () => {
    expect(cartaoAoAndar(A, em(SAIR_DO_CARTAO_M + 1)).fechar).toBe(true);
  });

  // Dono, 27/11: abriu o cartão do pino vindo de longe e andou até a porta; o cartão fechou e o
  // Entreguei caiu na próxima, a 600 m dali
  it('andando 200 m na direção do pino do cartão, não fecha', () => {
    const pino = {lat: A.lat + 250 / 111320, lng: A.lng};
    expect(cartaoAoAndar(A, em(200), pino).fechar).toBe(false);
  });

  it('chegou no pino depois de passar dele um pouco, não fecha', () => {
    const pino = {lat: A.lat + 100 / 111320, lng: A.lng};
    expect(cartaoAoAndar(A, em(130), pino).fechar).toBe(false);
  });

  it('indo embora do pino, fecha como antes', () => {
    const pino = {lat: A.lat - 20 / 111320, lng: A.lng};
    expect(cartaoAoAndar(A, em(SAIR_DO_CARTAO_M + 1), pino).fechar).toBe(true);
  });

  it('leitura com margem maior que a do seguir não fecha, nem vira o ponto de partida', () => {
    expect(cartaoAoAndar(A, em(300, SEGUIR_ATE_M + 1))).toEqual({desde: A, fechar: false});
    expect(cartaoAoAndar(null, em(0, SEGUIR_ATE_M + 1))).toEqual({desde: null, fechar: false});
  });
});

// Dono, 27/11: "olhar pra frente acho interessante, vamos testar"
describe('olhar à frente', () => {
  test('parado, sem rumo: ele no meio', () => {
    expect(olharAFrente(null, 412, 600)).toEqual({x: 0, y: 0});
  });

  test('indo para o norte, o meio fica acima dele; para o leste, à direita', () => {
    expect(olharAFrente(0, 412, 600)).toEqual({x: 0, y: -168});
    expect(olharAFrente(90, 412, 600)).toEqual({x: 124, y: 0});
    expect(olharAFrente(180, 412, 600)).toEqual({x: 0, y: 168});
  });

  test('o rumo tremendo uns graus não mexe o mapa', () => {
    expect(olharAFrente(83, 412, 600)).toEqual(olharAFrente(90, 412, 600));
    expect(olharAFrente(97, 412, 600)).toEqual(olharAFrente(90, 412, 600));
  });
});

describe('entre uma leitura do GPS e a seguinte', () => {
  it('o ritmo anda devagar para o intervalo novo, e fica entre 0,6 e 2 s', () => {
    expect(ritmoDoGps(1000, 1600)).toBe(1200);
    expect(ritmoDoGps(1000, 100)).toBe(700);
    expect(ritmoDoGps(2000, 60000)).toBe(2000);
    expect(ritmoDoGps(1000, 0)).toBe(1000);
  });
  it('andando a 10 m/s para o leste, daqui a 1 s ele está 10 m adiante', () => {
    const eu = {lat: -10.96, lng: -37.04, rumo: 90, velocidade: 10};
    const la = adiante(eu, 1000);
    expect(haversine(eu, la)).toBeCloseTo(10, 0);
    expect(la.lng).toBeGreaterThan(eu.lng);
    expect(la.lat).toBeCloseTo(eu.lat, 6);
  });
  it('devagar, ou sem rumo, fica na leitura', () => {
    expect(adiante({lat: -10.96, lng: -37.04, rumo: 90, velocidade: 1.5}, 1000)).toEqual({lat: -10.96, lng: -37.04});
    expect(adiante({lat: -10.96, lng: -37.04, rumo: null, velocidade: 10}, 1000)).toEqual({lat: -10.96, lng: -37.04});
  });
});
