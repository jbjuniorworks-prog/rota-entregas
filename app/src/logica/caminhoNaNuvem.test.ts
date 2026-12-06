import {describe, expect, it} from 'vitest';
import {BLOCO, GUARDA_MAX, guardarPonto, proximoBloco, tirarBloco, type PontoParaEnviar} from './caminhoNaNuvem';

const ponto = (i: number): PontoParaEnviar => [-10.9 - i * 1e-4, -37.05, 1_700_000_000_000 + i * 10_000, 8];
const fila = (n: number, de = 0) => Array.from({length: n}, (_, i) => ponto(de + i));

describe('o caminho para a nuvem', () => {
  it('o bloco tem no máximo uma hora de pontos', () => {
    expect(proximoBloco(fila(BLOCO + 50))!.pontos).toHaveLength(BLOCO);
    expect(proximoBloco([])).toBeNull();
  });

  it('reenviado, o bloco tem o mesmo id, e a nuvem não guarda duas vezes', () => {
    const f = fila(40);
    expect(proximoBloco(f)!.id).toBe(proximoBloco([...f])!.id);
    expect(proximoBloco(f)!.id).not.toBe(proximoBloco(fila(40, 1))!.id);
  });

  it('recebido, sai só o bloco, e os pontos que chegaram no meio do envio ficam', () => {
    const enviado = proximoBloco(fila(30))!.pontos;
    expect(tirarBloco(fila(35), enviado)).toEqual(fila(5, 30));
  });

  it('se a fila mudou o começo durante o envio, nada sai', () => {
    const enviado = proximoBloco(fila(30))!.pontos;
    expect(tirarBloco(fila(30, 1), enviado)).toEqual(fila(30, 1));
  });

  it('sem sinal por muito tempo, guarda até o limite e perde os mais antigos', () => {
    let f = fila(GUARDA_MAX);
    f = guardarPonto(f, ponto(GUARDA_MAX));
    expect(f).toHaveLength(GUARDA_MAX);
    expect(f[0]).toEqual(ponto(1));
  });
});
