import {describe, expect, it} from 'vitest';
import {problemaDoRelato, TAMANHO_DO_RELATO} from './relatos';

describe('o texto do relato', () => {
  it('vazio não vai', () => expect(problemaDoRelato('   ')).toMatch(/Escreva/));
  it('um texto comum vai', () => expect(problemaDoRelato('O mapa girou sozinho na rua 13, parado')).toBeNull());
  it('número de casa e de parada vão', () => expect(problemaDoRelato('P48 x2 na Rua 13, 780, deu erro')).toBeNull());
  it('telefone não vai, com ou sem separador', () => {
    expect(problemaDoRelato('liga pra ele 79 99999-1234')).toMatch(/telefone/);
    expect(problemaDoRelato('79999991234')).toMatch(/telefone/);
  });
  it('comprido demais não vai', () => expect(problemaDoRelato('a'.repeat(TAMANHO_DO_RELATO + 1))).toMatch(/Até/));
});
