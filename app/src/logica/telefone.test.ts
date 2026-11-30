import {describe, expect, it} from 'vitest';
import {linkDoWhatsAppPara, mensagemPedirLocalizacao, numeroParaWhatsApp} from './telefone';

describe('o número do cliente no formato do WhatsApp', () => {
  it.each([
    ['(79) 99999-1234', '5579999991234'],
    ['+55 79 99999-1234', '5579999991234'], // guarda:exemplo (número inventado)
    ['5579999991234', '5579999991234'],
    // Luan, 30/11: o 55 repetido
    ['+55 5579999991234', '5579999991234'],
    ['555579999991234', '5579999991234'],
    ['079 99999-1234', '5579999991234'],
    // sem DDD: o de Aracaju
    ['99999-1234', '5579999991234'],
    // celular sem o 9 da frente
    ['79 9999-1234', '5579999991234'],
    ['(79) 8888-1234', '5579988881234'],
    // fixo fica como está
    ['(79) 3211-1234', '557932111234'],
    ['(11) 98765-4321', '5511987654321'],
  ])('%s vira %s', (de, para) => expect(numeroParaWhatsApp(de)).toBe(para));

  it.each([[''], ['abc'], ['1234'], ['00 00000-0000 0000']])('"%s" não é número', de => expect(numeroParaWhatsApp(de)).toBeNull());
});

describe('a mensagem', () => {
  it('diz o endereço curto e pede a localização', () => {
    expect(mensagemPedirLocalizacao('Rua das Acácias, 77, Casa 2, Bairro Norte'))
      .toBe('Olá! Sou o entregador do seu pacote da Shopee (Rua das Acácias, 77). Pode me mandar a sua localização por aqui? Obrigado!');
  });
  it('o link abre a conversa com o número e a mensagem', () => {
    expect(linkDoWhatsAppPara('5579999991234', 'a b')).toBe('https://wa.me/5579999991234?text=a%20b');
  });
});
