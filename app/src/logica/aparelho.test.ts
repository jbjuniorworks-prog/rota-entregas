import {describe, expect, it} from 'vitest';
import {escolher, prontos} from '../../../ferramentas/aparelho.mjs';

// O `adb devices` de 31/12: o moto g54 e o tablet ligados juntos, mais um aparelho que ainda não aceitou a depuração.
const LISTA = `List of devices attached
celular1\tdevice
tablet1\tdevice
novo1\tunauthorized

`;

describe('qual aparelho do USB é o celular de teste', () => {
  it('lê só os aparelhos prontos', () => {
    expect(prontos(LISTA)).toEqual(['celular1', 'tablet1']);
  });

  it('com um só pronto, é ele', () => {
    expect(escolher(['tablet1'], {comWhatsapp: () => false})).toBe('tablet1');
  });

  it('com dois, é o que tem o WhatsApp do grupo', () => {
    expect(escolher(['tablet1', 'celular1'], {comWhatsapp: id => id === 'celular1'})).toBe('celular1');
  });

  it('o ANDROID_SERIAL escolhe outro de propósito', () => {
    expect(escolher(['celular1', 'tablet1'], {pedido: 'tablet1', comWhatsapp: id => id === 'celular1'})).toBe('tablet1');
  });

  it('o ANDROID_SERIAL de um aparelho que não está pronto é erro, não outro aparelho', () => {
    expect(() => escolher(['celular1'], {pedido: 'tablet1', comWhatsapp: () => true})).toThrow(/tablet1/);
  });

  it('com dois e nenhum (ou os dois) com WhatsApp, pede para escolher', () => {
    expect(() => escolher(['celular1', 'tablet1'], {comWhatsapp: () => false})).toThrow(/ANDROID_SERIAL/);
    expect(() => escolher(['celular1', 'tablet1'], {comWhatsapp: () => true})).toThrow(/ANDROID_SERIAL/);
  });

  it('sem nenhum pronto, diz o que viu', () => {
    expect(() => escolher([], {comWhatsapp: () => false, visto: 'novo1 unauthorized'})).toThrow(/novo1 unauthorized/);
  });
});
