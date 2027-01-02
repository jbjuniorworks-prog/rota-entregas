import {textoDaChave} from './busca';
import {chaveDaParada, chaveLugar, chavesAntigasSn, ehChaveAntigaSn} from './texto';

// 21/12: "CEP|sn" era uma porta só para todo S/N do CEP, e a Ed. Reserva Aimoré abriu verificada na porta de outro
// cliente a 7,3 km. Desde então a chave leva o complemento. Os endereços daqui são inventados, com o mesmo jeito de
// escrever dos casos reais que pediram cada regra.
const CIDADE = 'Aracaju, SE';
const sn = (complemento: string) => `Rua Teste Inventada, S/N, ${complemento}, Bairro Teste, CEP 49000-123`;
const chave = (complemento: string) => chaveLugar(sn(complemento), 'Bairro Teste', CIDADE);

describe('a porta do S/N com CEP é a do complemento', () => {
  it('complementos diferentes são portas diferentes', () => {
    expect(chave('Ed. Teste Inventado')).toBe('49000123|sn|ed teste inventado');
    expect(chave('Próximo ao Mercado Teste')).not.toBe(chave('Ed. Teste Inventado'));
  });

  // o caso do Cetas: abreviado de um jeito, por extenso do outro
  it('"Próx." e "Proximo", com e sem acento e vírgula, são a mesma porta', () => {
    expect(chave('Próx. ao Posto Teste, Galpão')).toBe('49000123|sn|proximo posto teste galpao');
    expect(chave('Proximo posto teste galpao')).toBe(chave('Próx. ao Posto Teste, Galpão'));
  });

  // o caso da Caroba: "perto da casa de" e "próximo à casa da"
  it('"perto da casa de" e "próximo à casa da" são a mesma porta', () => {
    expect(chave('Perto da casa de Fulana Teste')).toBe('49000123|sn|proximo casa fulana teste');
    expect(chave('Próximo à casa da Fulana Teste')).toBe(chave('Perto da casa de Fulana Teste'));
  });

  // "Mercearia X" é a mercearia; "perto da Mercearia X" é outra casa
  it('a mercearia e "perto da mercearia" continuam separadas', () => {
    expect(chave('Mercearia Teste')).toBe('49000123|sn|mercearia teste');
    expect(chave('Perto da Mercearia Teste')).toBe('49000123|sn|proximo mercearia teste');
  });

  it('o S/N repetido no complemento não muda a porta', () => {
    expect(chave('S/N Ed. Teste Inventado')).toBe(chave('Ed. Teste Inventado'));
  });

  it('instrução de contato sai da chave, e o resto do complemento fica', () => {
    expect(chave('Ligar antes, Casa azul')).toBe('49000123|sn|casa azul');
  });

  it('complemento que não diz a porta vira a chave de "nada útil" do CEP', () => {
    for (const c of ['Casa', 'Fundos', 'Chamar no WhatsApp']) expect(chave(c), c).toBe('49000123|sn|-');
    expect(chaveLugar('Rua Teste Inventada, S/N, Bairro Teste, CEP 49000-123', 'Bairro Teste', CIDADE)).toBe('49000123|sn|-');
  });

  // "-, Casa" não é S/N: é a referência no lugar do número (14/11), e fica com a chave de antes
  it('o "-, Casa" fica com a chave de antes', () => {
    expect(chaveLugar('Rua Teste Inventada, -, Casa, Bairro Teste, CEP 49000-123', 'Bairro Teste', CIDADE)).toBe('49000123|sn casa');
  });

  it('o CEP geral da cidade e o endereço sem CEP não mudam', () => {
    expect(chaveLugar('Rua Teste Inventada, S/N, Casa azul, Bairro Teste, CEP 49000-000', 'Bairro Teste', CIDADE))
      .toBe('r|rua teste inventada|sn|bairro teste|aracaju, se');
  });

  // a chave já traz o complemento: separar não tem o que acrescentar
  it('separar o S/N não muda a chave', () => {
    expect(chaveDaParada({texto: sn('Ed. Teste Inventado'), bairro: 'Bairro Teste', separada: true}, CIDADE)).toBe(chave('Ed. Teste Inventado'));
  });

  it('a ferramenta que grava portas no banco calcula a mesma chave', async () => {
    const ferramenta = await import('../../../ferramentas/chave-rua.mjs');
    const lugar = {rua: 'Rua Teste Inventada', numero: 'sn', cep: '49000123', bairro: 'Bairro Teste', cidade: CIDADE};
    for (const c of ['Próx. ao Posto Teste, Galpão', 'Proximo posto teste galpao', 'Perto da casa de Fulana Teste',
      'Próximo à casa da Fulana Teste', 'Mercearia Teste', 'Perto da Mercearia Teste', 'Casa', 'Ligar antes, Casa azul'])
      expect([c, ferramenta.chavesDoLugar({...lugar, complemento: c})[0]]).toEqual([c, chave(c)]);
    expect(ferramenta.chavesDoLugar(lugar)[0]).toBe('49000123|sn|-');
  });
});

describe('as chaves de antes de 21/12', () => {
  it('a geral e a separada, para ler o que já está no banco', () => {
    expect(chavesAntigasSn({texto: sn('Ed. Teste Inventado'), bairro: 'Bairro Teste'}, CIDADE))
      .toEqual({geral: '49000123|sn', separada: '49000123|sn|s n ed teste inventado'});
  });

  it('sem complemento útil não há separada antiga para herdar', () => {
    expect(chavesAntigasSn({texto: sn('Casa'), bairro: 'Bairro Teste'}, CIDADE)).toEqual({geral: '49000123|sn', separada: null});
  });

  it('endereço com número não tem chave antiga de S/N', () => {
    expect(chavesAntigasSn({texto: 'Rua Teste Inventada, 15, Bairro Teste, CEP 49000-123', bairro: 'Bairro Teste'}, CIDADE)).toBeNull();
  });

  it('só "CEP|sn" é a geral antiga', () => {
    expect(ehChaveAntigaSn('49000123|sn')).toBe(true);
    for (const k of ['49000123|sn|-', '49000123|sn|casa azul', '49000123|sn casa', '49000123|15']) expect(ehChaveAntigaSn(k), k).toBe(false);
  });
});

describe('a chave nova se lê no Admin', () => {
  it('como S/N seguido do complemento, e sem nada quando não há complemento útil', () => {
    expect(textoDaChave('49000123|sn|ed teste inventado').endereco).toBe('CEP 49000-123, S/N, ed teste inventado');
    expect(textoDaChave('49000123|sn|-').endereco).toBe('CEP 49000-123, S/N');
  });
});
