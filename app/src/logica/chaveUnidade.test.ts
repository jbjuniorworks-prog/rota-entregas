import {describe, expect, it} from 'vitest';
import {chaveUnidade} from './texto';

// A unidade do "Só hoje" (09/12). Endereços de exemplo, no formato da planilha com o CEP no fim.
const k = (complemento: string, numero = '150', rua = 'Rua Teste') =>
  chaveUnidade([rua, numero, complemento, 'CEP 49000-000'].filter(Boolean).join(', '));

describe('chaveUnidade', () => {
  it('o mesmo apartamento escrito de quatro jeitos é uma chave só', () => {
    const jeitos = ['Bloco 3 apto 202', 'Ap 202 Bl 03', 'apartamento 202 bloco 3', 'Bl. 3 Apto. 202'].map(c => k(c));
    expect(jeitos).toEqual(Array(4).fill('49000000|150|bl3|ap202'));
  });

  it('"Casa 07" e "Casa 7" são a mesma casa', () => {
    expect(k('Casa 07')).toBe('49000000|150||cs7');
    expect(k('casa 7')).toBe('49000000|150||cs7');
  });

  // 533 dos 23.732 pacotes de 09/12: a palavra depois de "casa" virava a unidade
  it('a descrição da casa não vira unidade: fica a chave do número', () => {
    expect(k('Casa de portão branco')).toBe('49000000|150||');
    expect(k('Casa amarela')).toBe('49000000|150||');
  });

  it('"Casa B" é uma unidade, diferente da casa amarela', () => {
    expect(k('Casa B')).toBe('49000000|150||csb');
  });

  it('bloco com nome, como os prédios daqui', () => {
    expect(k('Bloco Safira ap 204')).toBe('49000000|150|blsafira|ap204');
  });

  it('"bloco de baixo" não é o bloco "de"', () => {
    expect(k('Bloco de baixo ap 3')).toBe('49000000|150||ap3');
  });

  it('condomínio sem a unidade é de muita gente: sem chave', () => {
    expect(k('Condomínio Brisas do Mar')).toBeNull();
    expect(k('Cond Brisas casa 7')).toBe('49000000|150||cs7');
  });

  // Loteamento é rua de casas, cada uma com o seu número (a Rua A 135 de 09/12)
  it('loteamento não é endereço coletivo', () => {
    expect(k('', '135', 'Rua A Loteamento São Judas Tadeu')).toBe('49000000|135||');
  });

  it('sem número: só com a unidade', () => {
    expect(k('', 'S/N')).toBeNull();
    expect(k('Casa 4', 'S/N')).toBe('49000000|sn||cs4');
  });

  it('sem CEP não há chave', () => {
    expect(chaveUnidade('Rua Teste, 150, Casa 7')).toBeNull();
  });
});
