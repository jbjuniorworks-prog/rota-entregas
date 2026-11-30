import {describe, expect, it} from 'vitest';
import {linkDoWhatsApp, lugaresDaEntrega, mensagemDaEntrega} from './lugares';

const SHOPEE = {lat: -10.96, lng: -37.06};
const ENTREGA = {lat: -10.9601, lng: -37.0602}; // uns 24 m da Shopee
const VERIFICADA = {lat: -10.9621, lng: -37.0602}; // uns 230 m da entrega

describe('os lugares de uma entrega', () => {
  it('a porta verificada vem primeiro, depois a entrega, depois a Shopee', () => {
    expect(lugaresDaEntrega({shopee: SHOPEE, entrega: ENTREGA, verificada: VERIFICADA}).map(l => l.rotulo))
      .toEqual(['Porta verificada', 'Onde foi entregue', 'Ponto da Shopee']);
  });
  it('dois no mesmo lugar viram uma linha só, com os dois nomes', () => {
    const l = lugaresDaEntrega({verificada: {lat: -10.96011, lng: -37.06021}, entrega: ENTREGA, shopee: SHOPEE});
    expect(l.map(x => x.rotulo)).toEqual(['Porta verificada e onde foi entregue', 'Ponto da Shopee']);
  });
  it('os três no mesmo lugar', () => {
    expect(lugaresDaEntrega({verificada: SHOPEE, entrega: SHOPEE, shopee: SHOPEE}).map(x => x.rotulo))
      .toEqual(['Porta verificada, onde foi entregue e ponto da Shopee']);
  });
  it('sem porta verificada nem entrega, fica a Shopee', () => {
    expect(lugaresDaEntrega({shopee: SHOPEE, entrega: null}).map(x => x.rotulo)).toEqual(['Ponto da Shopee']);
  });
});

describe('a mensagem para o WhatsApp', () => {
  const x = {endereco: 'Rua das Acácias, 77', bairro: 'Bairro Norte', cep: '49000-777', codigo: 'BRTESTH0077', parada: '4', dia: '2026-09-28', motorista: 'Pedro', entregueEm: '2026-09-28T17:32:00Z'};
  it('tem o endereço, o pacote, quem e quando, e um link por lugar', () => {
    expect(mensagemDaEntrega(x, lugaresDaEntrega({verificada: VERIFICADA, shopee: SHOPEE}))).toBe([
      'Rua das Acácias, 77, Bairro Norte, CEP 49000-777',
      'Pacote BRTESTH0077 · P4 · rota de 28/09 (Pedro)',
      'Entregue em 28/09 às 14:32',
      'Porta verificada: https://www.google.com/maps?q=-10.962100,-37.060200',
      'Ponto da Shopee: https://www.google.com/maps?q=-10.960000,-37.060000',
    ].join('\n'));
  });
  it('o link do WhatsApp leva o texto inteiro', () => {
    expect(decodeURIComponent(linkDoWhatsApp('a\nb & c').split('text=')[1])).toBe('a\nb & c');
  });
});
