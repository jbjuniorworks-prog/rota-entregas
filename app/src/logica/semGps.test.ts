import {describe, expect, it} from 'vitest';
import {motivoSemGps} from './semGps';

// GeolocationPositionError: 1 permissão, 2 posição indisponível, 3 tempo esgotado. A mensagem do navegador fica de fora.
describe('motivoSemGps', () => {
  it('a permissão negada diz como liberar', () => {
    expect(motivoSemGps({code: 1})).toBe('permissão negada. Libere a localização para este site.');
  });

  it('o tempo esgotado sai em português, não como "Timeout expired"', () => {
    expect(motivoSemGps({code: 3, message: 'Timeout expired'} as {code: number})).toBe('o sinal demorou demais. Tente de novo, de preferência ao ar livre.');
  });

  it('a posição indisponível pede para conferir a localização', () => {
    expect(motivoSemGps({code: 2})).toBe('o celular não achou onde você está. Confira se a localização está ligada.');
  });
});
