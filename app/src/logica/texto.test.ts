import {coordenadaNoTexto, lerEdicao, linkCurtoDoMapa, posicaoColada, semLink,chaveRua, chaveBairro, comNumeros, jeitosDeLerBairro, nomeDoLugar, analisarLinha, chaveEndereco, ehComanda, enderecoDaComanda, enderecosDaLista, juntarComandas, lerComanda, conjuntoDoEndereco, semTipoDeArea, chaveLugar, faltaNaChave, decompor, extrairEnderecos, juntarLeituras, juntarQuadros, mesmaRua, mesmoEndereco, mesmoLugarNomeado, numeroDepoisDaRua, mesmaPortaPeloNome, normal, pistasDeLugar, ruaCompleta, ruaDoComplemento} from './texto';

describe('mesmo condomínio, endereços diferentes', () => {
  const p = (texto: string, bairro = 'Jardins') => ({texto, bairro});

  it('junta o mesmo prédio escrito de três jeitos, em ruas diferentes', () => {
    expect(mesmoLugarNomeado(
      p('Avenida das Flores, 1500, Ed Villa Sorrento a'),
      p('Rua do Poeta, 1500, Apt 704 edificio Villa Sorento'),
    )).toBe(true);
    expect(mesmoLugarNomeado(
      p('Avenida das Flores, 1500, Ed Villa Sorrento a'),
      p('Rua do Poeta, 16, Apt 103-Villa Sorrentto (fundo)'),
    )).toBe(true);
  });

  it('um nome comprido sozinho basta', () => {
    expect(mesmoLugarNomeado(p('Rua A, 700, Ed Itacimirim 101'), p('Rua A, 700, bloco itacimirim 304'))).toBe(true);
  });

  it('não junta prédio vizinho, nem referência a ponto conhecido', () => {
    expect(mesmoLugarNomeado(p('Rua A, 475, Apto 1302 cond. Alto Belo'), p('Rua B, 300, algarve residence apto 604'))).toBe(false);
    expect(mesmoLugarNomeado(p('Rua A, 89, Pousada Raio de Sol'), p('Rua A, 263, Casa 1 (perto pousada vila aju)'))).toBe(false);
    expect(mesmoLugarNomeado(p('Rua A, 10, Residencial das Palmeiras'), p('Rua B, 20, Residencial dos Ipês'))).toBe(false);
  });

  it('bloco I e bloco II do mesmo conjunto são lugares diferentes', () => {
    expect(mesmoLugarNomeado(p('Rua F, 60, Rua f franco freire 1'), p('Rua E, 23, Franco Freire I'))).toBe(true);
    expect(mesmoLugarNomeado(p('Rua E, 23, Franco Freire I'), p('Rua E, 264, Residencial Franco Freire 2'))).toBe(false);
  });

  // A regra das referências nunca rodou até 29/09: o \b dela estava gravado como backspace.
  it('"próximo ao condomínio X" é referência, não é morar no X', () => {
    expect(pistasDeLugar('Rua A, 62, Proximo ao cond. Solar Verdejante', 'Jardins')).toEqual([]);
    expect(mesmoLugarNomeado(p('Rua B, 108, Conjunto Solar Verdejante'), p('Rua A, 62, Proximo ao cond. Solar Verdejant'))).toBe(false);
  });

  it('nome de comércio usado como referência não junta', () => {
    expect(mesmoLugarNomeado(p('Rua A, 741, Mercearia Kibarato'), p('Rua A, 105, perto Mercearia ki barato'))).toBe(false);
  });

  // Pedro, 29/09: duas casas do mesmo conjunto, em ruas diferentes, desenhadas num pino só.
  it('pelo nome, só é a mesma porta com o mesmo número', () => {
    expect(mesmaPortaPeloNome(p('Rua das Acácias, 284, Conjunto Solar Verde'), p('Rua dos Ipês, 22, Conjunto: Solar Verde'))).toBe(false);
    expect(mesmaPortaPeloNome(p('Avenida das Flores, 1500, Ed Villa Sorrento a'), p('Rua do Poeta, 1500, Apt 704 edificio Villa Sorento'))).toBe(true);
    // sem número de um lado, o nome é a única pista que sobra
    expect(mesmaPortaPeloNome(p('Avenida das Flores, S/N, Ed Villa Sorrento'), p('Rua do Poeta, 1500, edificio Villa Sorento'))).toBe(true);
  });

  it('instrução de horário não é nome de lugar', () => {
    expect(mesmoLugarNomeado(p('Rua A, 91, Comercio / segunda a sexta'), p('Rua B, 731, Entrega no hr comerci 8 a 18h'))).toBe(false);
  });

  it('tira do complemento o nome que vale guardar, e ignora o que não é nome', () => {
    expect(nomeDoLugar('Avenida das Flores, 1500, Ed Villa Sorrento apto 101, Jardins', 'Jardins'))
      .toEqual({chave: 'sorrento villa', nome: 'Ed Villa Sorrento'});
    expect(nomeDoLugar('Rua A, 700, Ed Itacimirim 101', 'Atalaia')).toMatchObject({chave: 'itacimirim'});
    expect(nomeDoLugar('Rua A, 10, Apto 101, Atalaia', 'Atalaia')).toBeNull();
    expect(nomeDoLugar('Rua A, 91, Comercio / segunda a sexta', 'Atalaia')).toBeNull();
  });

  it('bairro não é nome de lugar', () => {
    expect(pistasDeLugar('Rua A, 10, Apto 101, Atalaia', 'Atalaia')).toEqual([]);
  });
});

describe('decompor', () => {
  it.each([
    ['Rua Honduras, 417, América, CEP 49080-320', {rua: 'Rua Honduras', numero: '417', cep: '49080320'}],
    ['Avenida Dulce Diniz 920, Condomínio Luzia', {rua: 'Avenida Dulce Diniz', numero: '920', cep: null}],
    ['R Francisco Rabelo leite Neto, N.820, Cond. Brisa marina', {rua: 'R Francisco Rabelo leite Neto', numero: '820', cep: null}],
    ['Travessa Armando Sales, 15, Loja 01, Ponto Novo, 49097070', {rua: 'Travessa Armando Sales', numero: '15', cep: '49097070'}],
  ])('%s', (txt, esperado) => {
    expect(decompor(txt)).toMatchObject(esperado);
  });

  it('complemento escrito junto da rua não rouba o lugar do número da porta', () => {
    expect(decompor('Rua Antônio Andrade- Casa 03, 380, Ao lado do hotel marezzi, Coroa do Meio, CEP 49035-050'))
      .toMatchObject({rua: 'Rua Antônio Andrade', numero: '380', resto: ['Casa 03', 'Ao lado do hotel marezzi', 'Coroa do Meio']});
    expect(decompor('Rua Prof Jugurta Feitosa Franco Bloco D Apto 303, 334, Cond.resid San Francisco, CEP 49035-690'))
      .toMatchObject({rua: 'Rua Prof Jugurta Feitosa Franco', numero: '334', resto: ['Bloco D Apto 303', 'Cond.resid San Francisco']});
  });

  it('contagem colada no número da porta não apaga o número', () => {
    expect(decompor('Avenida Governador Paulo Barreto de Menezes 2082(3)'))
      .toMatchObject({rua: 'Avenida Governador Paulo Barreto de Menezes', numero: '2082'});
    expect(chaveEndereco('Avenida Governador Paulo Barreto de Menezes 2082(3)'))
      .toBe(chaveEndereco('Avenida Governador Paulo Barreto de Menezes 2082'));
  });

  it('sem número da rua, a numeração de dentro do condomínio não vira número da porta', () => {
    expect(decompor('Rua Antônio Andrade Casa 03, Coroa do Meio, CEP 49035-050'))
      .toMatchObject({rua: 'Rua Antônio Andrade', numero: null, resto: ['Casa 03', 'Coroa do Meio']});
    // a casa do condomínio é a referência da porta (14/11), nunca o número 3 da rua
    expect(chaveLugar('Rua Antônio Andrade Casa 03, Coroa do Meio, CEP 49035-050', 'Coroa do Meio', 'Aracaju')).toBe('49035050|sn casa 03');
  });

  it('palavra de unidade que faz parte do nome da rua não tira o número da porta', () => {
    expect(decompor('Rua Casa Forte 100')).toMatchObject({rua: 'Rua Casa Forte', numero: '100'});
  });

  it('zero à esquerda não divide a mesma porta nem a mesma casa', () => {
    expect(decompor('Rua Antônio Andrade, 08')).toMatchObject({numero: '8'});
    expect(chaveEndereco('Rua Antônio Andrade, 08, CEP 49035-050')).toBe(chaveEndereco('Rua Antônio Andrade, 8, CEP 49035-050'));
    expect(chaveLugar('Rua Antônio Andrade, 08, CEP 49035-050', 'Coroa do Meio', 'Aracaju'))
      .toBe(chaveLugar('Rua Antônio Andrade, 8, CEP 49035-050', 'Coroa do Meio', 'Aracaju'));
    expect(chaveEndereco('Rua Antônio Andrade, 380, Casa 03')).toBe(chaveEndereco('Rua Antônio Andrade, 380, Casa 3'));
    expect(chaveEndereco('Rua Antônio Andrade, 380, Apto 09')).toBe(chaveEndereco('Rua Antônio Andrade, 380, Apto 9'));
  });

  it('apartamentos diferentes continuam diferentes com zero à esquerda', () => {
    expect(chaveEndereco('Rua Antônio Andrade, 380, Apto 09')).not.toBe(chaveEndereco('Rua Antônio Andrade, 380, Apto 90'));
  });

  it('número que faz parte do nome da rua continua na rua', () => {
    expect(decompor('Travessa L 2, 16')).toMatchObject({rua: 'Travessa L 2', numero: '16'});
    expect(decompor('Quadra 15, 20')).toMatchObject({rua: 'Quadra 15', numero: '20'});
  });

  it('a mesma porta escrita com e sem o complemento na rua divide a mesma chave', () => {
    expect(chaveLugar('Rua Prof Jugurta Feitosa Franco Bloco D Apto 303, 334, CEP 49035-690', 'Coroa do Meio', 'Aracaju'))
      .toBe(chaveLugar('Rua Professor Jugurta Feitosa Franco, 334, Condomínio, CEP 49035-690', 'Coroa do Meio', 'Aracaju'));
  });
});

describe('analisarLinha', () => {
  it('separa o número do app, as unidades e o horário comercial', () => {
    expect(analisarLinha('18 Avenida Dulce Diniz 920 · 2 unid · comercial')).toEqual({ml: '18', texto: 'Avenida Dulce Diniz 920', unidades: 2, comercial: true});
  });
});

describe('chaveEndereco', () => {
  it('apartamentos diferentes do mesmo prédio são endereços diferentes', () => {
    expect(chaveEndereco('Rua dos Ipês, 300, Bloco A ap 101')).not.toBe(chaveEndereco('Rua dos Ipês, 300, Bloco B ap 202'));
  });
  it('a mesma entrega escrita igual gera a mesma chave', () => {
    expect(chaveEndereco('Rua Maruim, 94, Centro, CEP 49010-160')).toBe(chaveEndereco('Rua Maruim, 94, Centro, CEP 49010-160'));
  });
  it('mesmoEndereco ignora o complemento', () => {
    expect(mesmoEndereco(['Rua dos Ipês, 300, Bloco A ap 101', 'Rua dos Ipês, 300, Bloco B ap 202'])).toBe(true);
    expect(mesmoEndereco(['Rua dos Ipês, 300', 'Rua dos Ipês, 302'])).toBe(false);
  });
  // Luan, 01/12: a mesma avenida vem como Quirino, Etelvino Alves de Lima e Presidente João Goulart, cada nome
  // com o seu CEP. Números de exemplo.
  it('a avenida dos três nomes: o mesmo número é o mesmo endereço', () => {
    expect(mesmoEndereco([
      'Avenida Etelvino Alves de Lima, 1500, Bloco 3, CEP 49040-696',
      'Rua Quirino, 1500, Bloco 7, CEP 49040-700',
      'Av Pres João Goulart, 1500, CEP 49040-690',
    ])).toBe(true);
    expect(mesmoEndereco(['Rua Quirino, 1500, CEP 49040-700', 'Avenida Etelvino Alves de Lima, 1502, CEP 49040-696'])).toBe(false);
  });
  it('a Rua Etelvino Alves Lima de outro bairro, com outro CEP, continua outra rua', () => {
    expect(mesmoEndereco(['Rua Etelvino Alves Lima, 1500, CEP 49037-200', 'Rua Quirino, 1500, CEP 49040-700'])).toBe(false);
  });
});

describe('numeroDepoisDaRua (a busca pelo CEP)', () => {
  it('lê o número depois do nome que o CEP deu, com o ponto de milhar', () => {
    expect(numeroDepoisDaRua('Avenida das Flores 85, CEP 49040-700', 'Avenida das Flores')).toBe('85');
    expect(numeroDepoisDaRua('Avenida das Flores, nº 85A', 'Avenida das Flores')).toBeNull();
    expect(numeroDepoisDaRua('Avenida das Flores, 4.650, Casa E-9', 'Avenida das Flores')).toBe('4650');
    expect(numeroDepoisDaRua('Avenida das Palmeiras, 4.650', 'Avenida das Flores')).toBeNull();
  });
});

describe('chaveLugar (memória de posições)', () => {
  // Rota do Pedro, 02/12: "Avenida X, 4.650" virou o número 4, sem a porta do 4650. Números de exemplo.
  it('o ponto de milhar faz parte do número: 4.650 é a porta 4650', () => {
    const k = (t: string) => chaveLugar(t, 'Jardins', 'Aracaju, SE');
    expect(k('Avenida das Flores, 4.650, Casa E-9, CEP 49040-700')).toBe('49040700|4650');
    expect(k('Avenida das Flores, nº 12.345, CEP 49040-700')).toBe('49040700|12345');
    expect(k('Avenida das Flores, 4.650A, CEP 49040-700')).toBe('49040700|4650a');
    // ponto que não é de milhar, e o CEP com ponto, ficam como eram
    expect(k('Avenida das Flores, 4.65, CEP 49040-700')).toBe('49040700|4');
    expect(decompor('Avenida das Flores, 4.650, Casa E-9').resto).toEqual(['Casa E-9']);
  });

  // Dono, 01/12: o 85A (Alameda das Águas) e o 85B (Alameda dos Jardins) são condomínios separados. Exemplo.
  it('a letra da porta separa a chave: 85, 85A e 85B são portas diferentes', () => {
    const k = (t: string) => chaveLugar(t, 'Jardins', 'Aracaju, SE');
    expect(k('Rua das Flores, 1500A, CEP 49040-700')).toBe('49040700|1500a');
    expect(new Set([k('Rua das Flores, 1500, CEP 49040-700'), k('Rua das Flores, 1500A, CEP 49040-700'), k('Rua das Flores, 1500B, CEP 49040-700')]).size).toBe(3);
  });

  it('com CEP de rua, usa CEP + número', () => {
    expect(chaveLugar('Rua D, 100, CEP 49043-861', '', 'Aracaju')).toBe('49043861|100');
  });
  it('mesma rua em bairros diferentes não divide a posição', () => {
    const a = chaveLugar('Rua Bahia, 100', 'Santa Maria', 'Aracaju');
    const b = chaveLugar('Rua Bahia, 100', 'Dom Luciano', 'Aracaju');
    expect(a).not.toBeNull();
    expect(a).not.toBe(b);
  });
  it('Rua e Avenida de mesmo nome não colidem, e abreviação vira o nome inteiro', () => {
    expect(chaveLugar('Avenida Bahia, 100', 'Centro', 'Aracaju')).not.toBe(chaveLugar('Rua Bahia, 100', 'Centro', 'Aracaju'));
    expect(chaveLugar('R Bahia, 100', 'Centro', 'Aracaju')).toBe(chaveLugar('Rua Bahia, 100', 'Centro', 'Aracaju'));
    expect(chaveLugar('Rua Dr. Silva, 10', 'Centro', 'Aracaju')).not.toBe(chaveLugar('Rua Silva, 10', 'Centro', 'Aracaju'));
  });
  it('rua de uma letra é guardada quando há bairro', () => {
    expect(chaveLugar('Rua D, 100', 'Santa Maria', 'Aracaju')).toBe('r|rua d|100|santa maria|aracaju');
  });
  it('CEP genérico da cidade não serve de chave sozinho', () => {
    expect(chaveLugar('Rua D, 100, CEP 49000-000', 'Santa Maria', 'Aracaju')).toBe('r|rua d|100|santa maria|aracaju');
  });
  it('sem CEP bom e sem bairro, não guarda', () => {
    expect(chaveLugar('Rua D, 100', '', 'Aracaju')).toBeNull();
    expect(chaveLugar('Rua Bahia, 100, Centro, Santa Maria', '', 'Aracaju')).toBeNull();
  });
  it('sem número, não guarda', () => {
    expect(chaveLugar('Rua D, Santa Maria', 'Santa Maria', 'Aracaju')).toBeNull();
  });
});

describe('extrairEnderecos (texto de print ou PDF)', () => {
  it('nome de rua que quebra de linha não perde a entrega', () => {
    expect(extrairEnderecos('#25\nAvenida Governador Paulo Barreto de\nMenezes, 1500, Ed. Champs Elysees-\napto 502, Jardins, CEP 49025-040'))
      .toEqual(['25 Avenida Governador Paulo Barreto de Menezes, 1500, Ed. Champs Elysees-, apto 502, Jardins, CEP 49025-040']);
  });
  it('o resto do nome da rua entra sem vírgula, para o número continuar sendo o da porta', () => {
    const [achado] = extrairEnderecos('Avenida Governador Paulo Barreto de\nMenezes, 1500, Jardins, CEP 49025-040');
    expect(decompor(achado)).toMatchObject({rua: 'Avenida Governador Paulo Barreto de Menezes', numero: '1500'});
  });
  it('junta a linha do número do app e o complemento', () => {
    expect(extrairEnderecos('18\nAvenida Dulce Diniz 920\nCondomínio Luzia Residence\nCEP 49048430')).toEqual(['18 Avenida Dulce Diniz 920, Condomínio Luzia Residence, CEP 49048430']);
  });
  it('não descarta rua de uma letra nem logradouro abreviado "R "', () => {
    expect(extrairEnderecos('Rua B, 120\nBairro Santa Maria')).toEqual(['Rua B, 120, Bairro Santa Maria']);
    expect(extrairEnderecos('7\nRua D 49\nCEP 49044-190')).toEqual(['7 Rua D 49, CEP 49044-190']);
    expect(extrairEnderecos('R Laranjeiras 100')).toEqual(['R Laranjeiras 100']);
    expect(extrairEnderecos('12 R. Itabaiana, 45')).toEqual(['12 R. Itabaiana, 45']);
  });
  it('lista do Mercado Livre (Envios Extras): rua em 2 linhas, ícone no meio e número pela etiqueta', () => {
    const ocr = [
      '13:30h a 17:40h',
      'L40 | Avenida das Mangueiras 2850',
      'Ss',
      'Condomínio Jardim Teste |,',
      'CEP 49000100',
      'Entrega 2 unidades | ETIQUETA',
      '4EB-40...',
      'v Estou chegando',
      '1.43 Avenida das Mangueiras 3434',
      'Condomínio Condominio',
      'Residencial Padre Teste, CEP',
      'Entrega 1 unidade | ETIQUETA',
      'HEB-43...',
      'Paradas finalizadas v',
      'E? Avenida Doutor Fulano de',
      'Tal Souza 160',
      '[2 Rua Beltrano Martins',
      'Fontes 200',
      '= Avenida Conselheiro Sicrano',
      'Moreira Filho 2151 &',
      'Condomínio Pátio Teste, CEP 49000200',
      'Com portaria 24 h.',
      'Entrega 1 unidade | ETIQUETA',
      'HAHEB-5 1...',
      'O = O =',
      'Início Disponíveis — Agendados Mais',
    ].join('\n');
    // "#": o número veio da etiqueta, e vale mais que o do escudo quando os dois brigam
    expect(extrairEnderecos(ocr)).toEqual([
      '#40 Avenida das Mangueiras 2850, Condomínio Jardim Teste, CEP 49000100 · 2 unid',
      '#43 Avenida das Mangueiras 3434, Condomínio Condominio, Residencial Padre Teste, CEP · 1 unid',
      'Avenida Doutor Fulano de Tal Souza 160',
      '2 Rua Beltrano Martins Fontes 200',
      '#5 Avenida Conselheiro Sicrano Moreira Filho 2151, Condomínio Pátio Teste, CEP 49000200 · 1 unid',
    ]);
    expect(juntarQuadros([extrairEnderecos(ocr)])[0]).toBe('40 Avenida das Mangueiras 2850, Condomínio Jardim Teste, CEP 49000100 · 2 unid');
  });
  // O ícone de verificado lido como dígito a mais ("21518") sai pela posição das letras, em ocr.ts.
  it('juntando as leituras do mesmo print, a mesma porta vira uma só', () => {
    expect(juntarLeituras([
      '63 Avenida das Mangueiras 3580',
      'Avenida das Mangueiras 3580',
      'Rua Um 12',
      'Rua Dois 125',
    ])).toEqual([
      '63 Avenida das Mangueiras 3580',
      'Rua Um 12',
      'Rua Dois 125',
    ]);
    expect(analisarLinha('1.63 Avenida das Mangueiras 3580').ml).toBe('63');
  });
  it('a leitura de apoio vira a principal quando a imagem tratada quase não leu nada', () => {
    const apoio = ['Avenida Conselheiro Sicrano 2151', 'Rua Beltrano Fontesl) 190', 'Rua Fulana Barbosa 8'];
    expect(juntarLeituras(['5 Avenida Conselheiro Sicrano 2151, CEP 49000200', 'Rua Beltrano Fontes 190'], apoio))
      .toEqual(['5 Avenida Conselheiro Sicrano 2151, CEP 49000200', 'Rua Beltrano Fontes 190']);
    expect(juntarLeituras([], apoio)).toEqual(apoio);
    const soUma = ['Rua Beltrano Fontes 190'];
    expect(juntarLeituras(soUma, ['Avenida Um 10', 'Avenida Dois 20', 'Avenida Tres 30'])).toHaveLength(3);
  });
  it('entre quadros do vídeo: junta o mesmo endereço e descarta o número cortado na borda', () => {
    expect(juntarQuadros([
      ['Avenida Santos Teste 230', 'Avenida Santos Teste 2'],
      ['Avenida Santos Teste 230', '12 Rua Beltrano Fontes 200'],
      ['Rua Beltrano Fontes 200', 'Rua Dois 125'],
      ['Rua Dois 12'],
      ['Rua Dois 12'],
    ])).toEqual(['Avenida Santos Teste 230', '12 Rua Beltrano Fontes 200', 'Rua Dois 125', 'Rua Dois 12']);
  });
  it('o círculo do ✓ lido como "O" no meio do endereço sai', () => {
    expect(extrairEnderecos('Rua Beltrano Martins\nO Fontes 200\nAvenida Santos Teste O\n230')).toEqual(['Rua Beltrano Martins Fontes 200', 'Avenida Santos Teste 230']);
  });
  it('horário da janela de entrega não vira número da parada', () => {
    expect(extrairEnderecos('13:30h a 17:40h\nAvenida das Mangueiras 3580')).toEqual(['Avenida das Mangueiras 3580']);
  });
  // Gravação de 26/09: com a faixa colada, a chave da rua virava "vereador lucilo costa pinto sn
  // 10 15h a 13 20h" e a parada foi a única do dia a ficar sem posição nenhuma.
  it('a janela colada no fim do endereço sai do nome da rua', () => {
    expect(extrairEnderecos('22\nAlameda Vereador Lucilo da Costa Pinto SN 10:15h a 13:20h'))
      .toEqual(['22 Alameda Vereador Lucilo da Costa Pinto SN']);
    expect(extrairEnderecos('Rua Lúcio Mota 95 Habilita as 11:45 h')).toEqual(['Rua Lúcio Mota 95']);
  });
  it('continua ignorando ruído que começa parecido com rua', () => {
    expect(extrairEnderecos('R$ 12,00\nBR 101 km 5\nR 12\nRua x\nRua B')).toEqual([]);
    expect(analisarLinha('BR 101, 200')).toMatchObject({ml: null, texto: 'BR 101, 200'});
  });
});

// Gravação do Mercado Livre de 07/10, 67 paradas: das 62 portas o leitor achou 53, e inventou 12
// linhas. Cada caso aqui é um defeito de lá, com endereço inventado.
describe('leitura da lista do Meli: o que a gravação de 07/10 ensinou', () => {
  it('rua que começa com "da", "do" ou "de" não é sujeira', () => {
    expect(extrairEnderecos('Estrada do Inventado 103 &\nCondomínio Teste Um, CEP 49000300\nEntrega 3 unidades | ETIQUETA'))
      .toEqual(['Estrada do Inventado 103, Condomínio Teste Um, CEP 49000300 · 3 unid']);
    expect(extrairEnderecos('Avenida da Paz Teste 20')).toEqual(['Avenida da Paz Teste 20']);
    expect(extrairEnderecos('Rua E 5')).toEqual(['Rua E 5']);
  });
  it('o cartão cortado pela borda não pega os ícones da barra de baixo como número', () => {
    expect(extrairEnderecos('08:15h a 12:15h\nAvenida Senador Inventado\nO          8          O          =\n\nInício     Disponiveis — Agendados       Mais')).toEqual([]);
  });
  it('rua com número no nome ("Rua Q7") separa o número da porta', () => {
    expect(decompor('Rua Q7 120')).toMatchObject({rua: 'Rua Q7', numero: '120'});
  });
  it('85, 85A e 85B são portas diferentes, e a porta com letra não é jogada fora', () => {
    expect(chaveEndereco('Avenida Teste de Lima 85A')).not.toBe(chaveEndereco('Avenida Teste de Lima 85'));
    expect(extrairEnderecos('Avenida Teste Alves de\nLima 85B')).toEqual(['Avenida Teste Alves de Lima 85B']);
    expect(juntarLeituras(['Avenida Teste de Lima 85', 'Avenida Teste de Lima 85B'])).toHaveLength(2);
    expect(juntarQuadros([['Avenida Teste de Lima 85'], ['Avenida Teste de Lima 85B']])).toHaveLength(2);
  });
  it('a mesma porta lida de dois jeitos em quadros diferentes vira uma parada só', () => {
    expect(juntarQuadros([
      ['Rua Soldado Inventado Fulano Andrade 50, Loja Teste, CEP 49000500'],
      ['Rua Soldado Inventado Fulano de Andrade 50, Loja Teste, CEP 49000500 · 1 unid'],
      ['Rua Soldado Inventado Fulano de Andrade 50, Loja Teste, CEP 49000500 · 1 unid'],
    ])).toEqual(['Rua Soldado Inventado Fulano de Andrade 50, Loja Teste, CEP 49000500 · 1 unid']);
    expect(juntarQuadros([['Rua dos Ipês Teste 300, Bloco A ap 101'], ['Rua dos Ipês Teste 300, Bloco B ap 202']])).toHaveLength(2);
  });
  it('o número solto antes da faixa é do cartão de cima, não o número da parada de baixo', () => {
    expect(extrairEnderecos('306\n\n& Habilita as 11:45 h\nRua Teste Santos Silva 3')).toEqual(['Rua Teste Santos Silva 3']);
  });
  it('cartão inteiro só com a rua entra; o cortado pela borda, não', () => {
    expect(extrairEnderecos('& Habilita as 13:50 h\nRua Francisco de Inventado\nSobrenome Teste Freitas\n\n& Habilita as 13:50 h\nAvenida Inventada 3500'))
      .toEqual(['Rua Francisco de Inventado Sobrenome Teste Freitas', 'Avenida Inventada 3500']);
    expect(extrairEnderecos('& Habilita as 13:50 h\nRua Francisco de Inventado\nSobrenome Teste Freitas\nO  8  CC  =\nInício Disponíveis Agendados Mais')).toEqual([]);
    expect(juntarQuadros([['Rua Francisco Inventado Freitas'], ['Rua Francisco Inventado Freitas 40']])).toEqual(['Rua Francisco Inventado Freitas 40']);
  });
  it('o número da parada vem da etiqueta de qualquer rota, e ganha do escudo lido errado', () => {
    expect(extrairEnderecos('08:15h a 12:15h\n(5) Rua Teste Um 10\nCondomínio Teste, CEP 49000600\nEntrega 1 unidade | ETIQUETA\nHAZ-24...\n08:15h a 12:15h\nRua Teste Dois 20\nEntrega 1 unidade | ETIQUETA\nHAZ-2A4...'))
      .toEqual(['#24 Rua Teste Um 10, Condomínio Teste, CEP 49000600 · 1 unid', 'Rua Teste Dois 20 · 1 unid']);
    expect(extrairEnderecos('Rua Teste Tres 30\nEntrega 2 unidades | ETIQUETA\n#V-11...')).toEqual(['#11 Rua Teste Tres 30 · 2 unid']);
    // pacote dividido ("##AZ-25.1"): sem o ponto, o número não é de confiança
    const dividido = (etiqueta: string) => extrairEnderecos(`Rua Teste Quatro 40\nEntrega 1 unidade | ETIQUETA\n${etiqueta}`);
    expect(dividido('HHAZ-254...')).toEqual(['Rua Teste Quatro 40 · 1 unid']);
    expect(dividido('4HAD-91...')).toEqual(['Rua Teste Quatro 40 · 1 unid']);
    expect(dividido('HHAZ-25.1...')).toEqual(['#25 Rua Teste Quatro 40 · 1 unid']);
    expect(dividido('$HAZ-10...')).toEqual(['#10 Rua Teste Quatro 40 · 1 unid']);
    expect(juntarQuadros([['#57 Rua Teste Nascimento 143'], ['57 Rua Teste Machado 59']])).toEqual(['57 Rua Teste Nascimento 143', 'Rua Teste Machado 59']);
    expect(juntarQuadros([['#25 Rua Teste Um 1', '#254 Rua Teste Dois 2', '#60 Rua Teste Tres 3']])).toEqual(['25 Rua Teste Um 1', 'Rua Teste Dois 2', '60 Rua Teste Tres 3']);
  });
  it('depois da faixa, a etiqueta de um cartão sem rua lida não vai para a parada de cima', () => {
    expect(extrairEnderecos('Rua Teste Um 10\n08:15h a 12:15h\nEntrega 2 unidades | ETIQUETA\nHAZ-30...')).toEqual(['Rua Teste Um 10']);
  });
});

// Gravação de 11/10, 61 paradas: cada caso, com endereço inventado.
describe('leitura da lista do Meli: o que a gravação de 11/10 ensinou', () => {
  it('a rua que acaba em número fica com o nome, e a porta é o último número da linha', () => {
    const lidas = extrairEnderecos('Rua Projetada 7 262 &\nCondomínio Teste Park, CEP 49000700\nEntrega 1 unidade | ETIQUETA\n\n10:15h a 14:00h\nRua Projetada 7 460 &\nCondomínio Teste Dois, CEP 49000700');
    expect(lidas.map(l => decompor(l))).toMatchObject([{rua: 'Rua Projetada 7', numero: '262'}, {rua: 'Rua Projetada 7', numero: '460'}]);
    expect(juntarQuadros([lidas])).toHaveLength(2);
    // porta e apartamento sem vírgula continuam como estavam
    expect(extrairEnderecos('Avenida Teste Inventada 1500 302')).toEqual(['Avenida Teste Inventada 1500 302']);
    expect(extrairEnderecos('Rua Q7 120')).toEqual(['Rua Q7 120']);
  });
  it('o zero da frente da porta lido como letra volta a ser zero', () => {
    expect(extrairEnderecos('Rua Teste Batista Inventado O5')).toEqual(['Rua Teste Batista Inventado 05']);
    expect(extrairEnderecos('Rua O3, CEP 49000800')).toEqual(['Rua O3, CEP 49000800']);
  });
  it('o cabeçalho da área fecha o cartão de cima, e não vira fim do nome da rua', () => {
    expect(extrairEnderecos('& Habilita as 13:50 h\nRua Francisco de Inventado\nSobrenome Teste Freitas\n\nÁREA 3 | 14:15 a 17:40 hs                     nn\n\n& Habilita as 14:15 h\nAvenida Inventada 3500'))
      .toEqual(['Rua Francisco de Inventado Sobrenome Teste Freitas', 'Avenida Inventada 3500']);
  });
  // Paradas 9 e 10 na mesma rua: a 9, num cartão bloqueado em cinza, teve o 11 lido "1". A regra
  // antiga do selo grudado tomou o 19 da 10 por esse "1" com o selo, e a 10 saía com a porta 1.
  it('o número curto de outro cartão da mesma rua não muda a porta de uma parada', () => {
    const de10 = '#10 Rua Teste Gonçalves Inventado 19, Loja Teste, CEP 49000902 · 1 unid · comercial';
    const quadro = juntarLeituras([de10, 'Rua Teste Gonçalves Inventado 1']);
    expect(quadro).toContain(de10);
    expect(juntarQuadros([quadro])).toContain('10 Rua Teste Gonçalves Inventado 19, Loja Teste, CEP 49000902 · 1 unid · comercial');
  });
});

// Paradas 48 e 49 da gravação de 11/10: a mesma porta, uma com o condomínio e 9 unidades, a outra
// com o bairro e 1 unidade, cada uma com a sua etiqueta. As duas leituras do quadro leram as duas
// certas; a junção fazia delas uma só, com o texto da 48 e a etiqueta da 49.
describe('duas paradas na mesma porta, cada uma com a sua etiqueta', () => {
  const de49 = '#49 Rua Teste Inventada da Silva 201, Bairro Teste, CEP 49000900 · 1 unid';
  const de48 = '#48 Rua Teste Inventada da Silva 201, Condomínio Teste Nova, CEP 49000900 · 9 unid';

  it('no mesmo quadro continuam duas, cada uma com o seu texto e as suas unidades', () => {
    expect(juntarLeituras([de49, de48], [de49, de48])).toEqual([de49, de48]);
  });

  it('entre quadros também, sem a etiqueta de uma ir para o texto da outra', () => {
    expect(juntarQuadros([[de49], [de49, de48], [de48]])).toEqual([
      '49 Rua Teste Inventada da Silva 201, Bairro Teste, CEP 49000900 · 1 unid',
      '48 Rua Teste Inventada da Silva 201, Condomínio Teste Nova, CEP 49000900 · 9 unid',
    ]);
  });

  // Gravação de 26/09: duas lojas na mesma porta. A mistura deixava a mesma etiqueta nas duas, e as
  // duas perdiam o número da parada.
  it('duas lojas na mesma porta não trocam de etiqueta', () => {
    const loja23 = '#23 Avenida Teste Sobral 215, Loja Teste Jardins, CEP 49000901 · 1 unid';
    const loja24 = '#24 Avenida Teste Sobral 215, Loja Outra Joias, CEP 49000901 · 1 unid';
    expect(juntarLeituras([loja23, loja24])).toEqual([loja23, loja24]);
  });

  it('a mesma parada lida com e sem a etiqueta continua uma só, com a etiqueta', () => {
    const semEtiqueta = 'Rua Teste Inventada da Silva 201, Bairro Teste, CEP 49000900 · 1 unid';
    expect(juntarLeituras([[de49], [semEtiqueta]])).toEqual([de49]);
    expect(juntarQuadros([[semEtiqueta], [de49]])).toEqual(['49 Rua Teste Inventada da Silva 201, Bairro Teste, CEP 49000900 · 1 unid']);
  });

  // Print de 07/10: a leitura tratada viu a etiqueta #36 e a sem contraste viu #30, o 6 lido como 0.
  // Etiquetas diferentes que nenhuma leitura viu juntas não separam a parada.
  it('a etiqueta lida diferente por duas leituras não dobra a parada', () => {
    const de36 = '#36 Rua Teste Dom Inventado 11 105, Loja Teste Auto, CEP 49000903 · 1 unid';
    const de30 = '#30 Rua Teste Dom Inventado 11 105, Loja Teste Auto, CEP 49000903 · 1 unid';
    expect(juntarLeituras([[de36], [de30]], [de36])).toEqual([de36]);
    expect(juntarQuadros([[de36], [de30]])).toEqual(['36 Rua Teste Dom Inventado 11 105, Loja Teste Auto, CEP 49000903 · 1 unid']);
  });

  // A leitura A viu as duas; a B leu a 48 de novo e a 49 com a etiqueta trocada ou sem etiqueta, e com
  // mais texto que a 48. Em qualquer ordem: duas paradas, cada uma com o seu texto e as suas unidades.
  describe('as duas leituras juntas, em qualquer ordem', () => {
    const de43 = '#43 Rua Teste Inventada da Silva 201, Bairro Teste, CEP 49000900 · 1 unid';
    const semEtiqueta = 'Rua Teste Inventada da Silva 201, Bairro Teste, Perto da Praça Inventada, CEP 49000900 · 1 unid';
    const semMistura = (r: string[]) => {
      expect(r).toHaveLength(2);
      const condominio = r.filter(l => l.includes('Condomínio Teste Nova')), bairro = r.filter(l => l.includes('Bairro Teste'));
      expect(condominio).toHaveLength(1);
      expect(bairro).toHaveLength(1);
      expect(condominio[0]).toMatch(/^#?48 .* · 9 unid$/);
      expect(bairro[0]).toMatch(/· 1 unid$/);
      expect(bairro[0]).not.toMatch(/^#?48 /);
    };
    for (const outra of [de43, semEtiqueta]) {
      it(`a 49 da leitura B: ${outra.slice(0, 4)}`, () => {
        const a = [de49, de48], b = [de48, outra];
        semMistura(juntarLeituras([a, b]));
        semMistura(juntarLeituras([b, a]));
        semMistura(juntarLeituras([[...a].reverse(), [...b].reverse()]));
        semMistura(juntarQuadros([[de49], a, [de48], [outra]]));
        semMistura(juntarQuadros([[outra], [de48], a, [de49]]));
        semMistura(juntarQuadros([[outra], b, a]));
        // a da B se junta à 49 primeiro; a 48 continua separada da junção das duas
        semMistura(juntarLeituras([[outra], a]));
        semMistura(juntarQuadros([[outra], a]));
      });
    }
  });
});

// Gravação de 14/10: a leitura principal leu "3/53 8" (o 7 como barra, o selo como 8) e a de apoio,
// da imagem sem tratar, leu "3753" no mesmo cartão. Endereços inventados.
describe('a porta torta e a leitura de apoio do mesmo cartão', () => {
  const torta = 'Avenida Teste Franco 3/53 8, Condomínio Teste Boulevard, CEP 49000040 · 1 unid';
  const certa = 'Avenida Teste Franco 3753, Condomínio Teste Boulevard, CEP 49000040 · 1 unid';
  const vizinha = 'Avenida Teste Franco 4141, Condomínio Teste Poesia, CEP 49000040 · 1 unid';
  const outra = 'Rua Teste Outra 10';

  it('a porta do apoio entra quando é o mesmo cartão, e o da vizinha não confunde', () => {
    expect(juntarLeituras([[torta, outra]], [vizinha, certa, outra])).toEqual([certa, outra]);
  });

  it('o número da parada da principal fica', () => {
    expect(juntarLeituras([['12 ' + torta, outra]], [certa, outra])).toEqual(['12 ' + certa, outra]);
  });

  // Gravação de 19/09: o apoio leu o 691 do cartão de cima; o 651 da torta não estava nele.
  it('a porta de outro cartão não entra: longe da torta', () => {
    const t651 = 'Avenida Teste Sobral 651 8';
    expect(juntarLeituras([[t651, outra]], ['Avenida Teste Sobral 691', outra])).toEqual([t651, outra]);
  });

  it('nem com outro complemento', () => {
    const doVizinho = 'Avenida Teste Franco 3753, Condomínio Teste Outro, CEP 49000040 · 1 unid';
    expect(juntarLeituras([[torta, outra]], [doVizinho, outra])).toEqual([torta, outra]);
  });

  it('nem a que a mesma leitura já trouxe, que é outro cartão', () => {
    expect(juntarLeituras([['Rua Teste Y 1/3', 'Rua Teste Y 12']], ['Rua Teste Y 12'])).toEqual(['Rua Teste Y 1/3', 'Rua Teste Y 12']);
  });

  it('duas candidatas do apoio: fica como está', () => {
    const outra3 = 'Avenida Teste Franco 3053, Condomínio Teste Boulevard, CEP 49000040 · 1 unid';
    expect(juntarLeituras([[torta, outra]], [certa, outra3, outra])).toEqual([torta, outra]);
  });
});

// Gravação de 14/10: a mesma parada SN saiu em três linhas — cortada pela borda, sem número de
// parada e com ele. Sem número de porta, nenhuma regra de juntar quadros valia. Endereços inventados.
describe('a parada SN lida em vários quadros', () => {
  const cortada = 'Rua Teste Quirino SN, Condomínio Teste Aguas';
  const inteira = 'Rua Teste Quirino SN, Condomínio Teste Aguas torre 1 apt 104, CEP 49000700 · 1 unid';

  it('vira uma, com o número da parada', () => {
    expect(juntarQuadros([[cortada], [inteira], ['#7 ' + inteira]])).toEqual(['7 ' + inteira]);
    expect(juntarQuadros([['#7 ' + inteira], [inteira], [cortada]])).toEqual(['7 ' + inteira]);
  });

  // (Com o mesmo CEP as duas já tinham a mesma chave, que não olha o nome do condomínio, e viravam
  // uma antes desta regra: problema à parte, no ABERTO.)
  it('duas SN da mesma rua em lugares diferentes continuam duas', () => {
    const a = 'Rua Teste Quirino SN, Condomínio Teste Um', b = 'Rua Teste Quirino SN, Condomínio Teste Dois, CEP 49000700';
    expect(juntarQuadros([[a], [b]])).toEqual([a, b]);
  });

  it('o cartão fechado, só com a rua, não some no aberto: pode ser outra entrega', () => {
    const fechado = 'Rua Teste Quirino SN';
    expect(juntarQuadros([[fechado], [inteira]])).toEqual([fechado, inteira]);
  });
});

// Gravação de 14/10: o botão azul do mapa por cima do fim da linha num quadro, a linha limpa no
// seguinte. Empatadas em um quadro cada, ficava a mais comprida, que é a suja. Endereços inventados.
describe('a mesma parada lida limpa e suja', () => {
  const limpa = 'Avenida Teste Inventada 2022', suja = 'Avenida Teste Inventada Õ 2022';
  const limpa2 = 'Rua Teste Dias da Costa 430', suja2 = '53 Rua Teste Dias da costo (E) 430';

  it('no empate entre quadros fica a limpa, em qualquer ordem', () => {
    expect(juntarQuadros([[suja], [limpa]])).toEqual([limpa]);
    expect(juntarQuadros([[limpa], [suja]])).toEqual([limpa]);
    expect(juntarQuadros([[suja2], ['53 ' + limpa2]])).toEqual(['53 ' + limpa2]);
  });

  it('na mesma leitura também', () => {
    expect(juntarLeituras([['Rua Teste Lima 2082(3)'], ['Rua Teste Lima 2082']])).toEqual(['Rua Teste Lima 2082']);
  });

  it('a que mais quadros leram continua ganhando, e sem sujeira fica a mais comprida', () => {
    expect(juntarQuadros([[suja], [suja], [limpa]])).toEqual([suja]);
    expect(juntarQuadros([[limpa], [limpa + ', Condomínio Teste']])).toEqual([limpa + ', Condomínio Teste']);
  });
});

// Gravação de 07/10: cinco cartões fechados com o mesmo texto, a mesma porta, saíam como duas
// paradas. Endereço inventado.
describe('cartões iguais na mesma porta', () => {
  const igual = 'Avenida Teste Inventada 2000';
  // o cartão aberto da mesma porta, com o condomínio: a chave é a mesma dos fechados
  const aberto = 'Avenida Teste Inventada 2000, Condomínio Teste Paciente · 1 unid';

  it('quantas vezes uma leitura viu a linha é quantas paradas ela é', () => {
    expect(juntarLeituras([[igual, igual, igual, igual]])).toEqual([igual, igual, igual, igual]);
  });

  it('cada cartão com o seu texto: o condomínio e a unidade de um não vão para os outros', () => {
    expect(juntarLeituras([[igual, igual, aberto]])).toEqual([igual, igual, aberto]);
    expect(juntarQuadros([[igual, igual, aberto], [aberto]])).toEqual([igual, igual, aberto]);
  });

  it('leituras do mesmo quadro não se somam: fica a que viu mais', () => {
    expect(juntarLeituras([[igual, igual], [igual]])).toEqual([igual, igual]);
  });

  it('quadros também não se somam: a mesma parada vista em três quadros continua uma', () => {
    expect(juntarQuadros([[igual, igual], [igual, igual, igual, igual], [igual]])).toEqual([igual, igual, igual, igual]);
    expect(juntarQuadros([[igual], [igual], [igual]])).toEqual([igual]);
  });

  it('o número da parada lido em outro quadro fica num dos cartões, sem repetir', () => {
    expect(juntarQuadros([[igual, igual], ['#43 ' + igual]])).toEqual(['43 ' + igual, igual]);
  });

  // Print de 07/10: uma leitura viu os quatro cartões sem número, a outra viu dois deles com número;
  // os outros dois números estavam em quadros vizinhos.
  it('os números lidos em leituras e quadros diferentes vão para os cartões idênticos', () => {
    expect(juntarQuadros([
      juntarLeituras([[igual, igual], ['43 ' + igual, '44 ' + igual]]),
      juntarLeituras([[igual, igual, igual, igual], [igual, '44 ' + igual, '45 ' + igual, igual]]),
      juntarLeituras([[igual], ['46 ' + igual]]),
    ])).toEqual(['43 ' + igual, '44 ' + igual, '45 ' + igual, '46 ' + igual]);
  });

  it('número a mais que cartões não vai para nenhum: algum foi lido errado', () => {
    expect(juntarQuadros([[igual, igual], ['43 ' + igual], ['44 ' + igual], ['48 ' + igual]])).toEqual([igual, igual]);
  });
});

describe('conjunto do endereço', () => {
  it('acha conjunto, loteamento e condomínio, no complemento ou no bairro', () => {
    expect(conjuntoDoEndereco('Rua B, 120, Conjunto Augusto Franco, CEP 49040-000')).toBe('Conjunto Augusto Franco');
    expect(conjuntoDoEndereco('Rua D, 49, Bloco 3 ap 201', 'Conjunto Orlando Dantas')).toBe('Conjunto Orlando Dantas');
    expect(conjuntoDoEndereco('Rua F, 10, Loteamento Aquário casa 2')).toBe('Loteamento Aquário');
    expect(conjuntoDoEndereco('Rua das Flores, 100, Centro')).toBe('');
  });
  it('compara conjunto ignorando a palavra conjunto/residencial', () => {
    expect(semTipoDeArea('Conjunto Augusto Franco')).toBe(semTipoDeArea('Augusto Franco'));
    expect(semTipoDeArea('Residencial Serigy')).toBe('serigy');
  });
});

describe('comparação de ruas', () => {
  it('ignora tipo, acento e palavras vazias', () => {
    expect(mesmaRua('Rua Jornalista João Batista de Santana', 'Rua Jornalista João Batista de SantAnna')).toBe(true);
    expect(mesmaRua('Rua Maruim', 'Rua Laranjeiras')).toBe(false);
    expect(mesmaRua('Av. Presidente Tancredo Neves', 'Avenida Tancredo Neves')).toBe(true);
  });
  it('nome mais curto que o pedido não vale: faltam palavras do endereço', () => {
    expect(mesmaRua('Rua Antônio Carlos Vasconcelos Lima', 'Rua Carlos Vasconcelos')).toBe(false);
    expect(mesmaRua('Rua Doutor Osório de Araújo Ramos', 'Rua Doutor Osório Ramos')).toBe(true);
    expect(mesmaRua('Avenida Santos Santana', 'Avenida Jornalista Santos Santana')).toBe(true);
  });
  it('normal e ruaCompleta', () => {
    expect(normal('  São   Cristóvão ')).toBe('sao cristovao');
    expect(ruaCompleta('Av. Beira-Mar')).toBe('avenida beira mar');
  });
});

describe('comanda de restaurante (iFood/Goomer) fotografada', () => {
  const ifood = [
    'ENTREGA', '20/set - 12:50', 'Pedido: #11', 'Fulano de Tal',
    'Telefone: 0800 700 3020, localizador: 89571185', 'ID do pedido:876404608',
    'R, Cel. Testeiro da Silveira, 75, Nova torre do h', 'ospital teste. AP 723 para Fulano',
    'Aracaju - São José', 'Ref :Encontro na recepção',
    'Obs: Desconto do Restaurante: 4,99', 'Bandeira: NUBANK', 'Código de Coleta: 2961',
    'Entrega para às 14:10', 'Qt .Descrição Valor', '1 Prato 83,00',
  ].join('\n');

  it('pega só o endereço do cliente, com bairro e referência, sem o número do pedido', () => {
    expect(enderecoDaComanda(ifood)).toEqual(['R, Cel. Testeiro da Silveira, 75, Nova torre do hospital teste. AP 723 para Fulano, São José, ref: Encontro na recepção']);
  });
  it('não leva nome, telefone, valores nem o endereço do restaurante', () => {
    const saida = enderecoDaComanda(ifood)[0];
    for (const proibido of ['Fulano de Tal', '0800', '89571185', '83,00', 'NUBANK', 'Coleta']) {
      expect(saida).not.toContain(proibido);
    }
  });
  it('lê também a comanda com bairro e CEP na mesma linha', () => {
    const goomer = [
      'Pedido #0004 - Entrega', '20/09/2026 12:05', 'Cliente: Beltrana Teste',
      'Telefone: (79) 99999-0000', 'Rua Construtora Teste, 145, (Apto 802), Grageru,', 'Aracaju/SE, CEP: 49027340',
      'NÃO É DOCUMENTO FISCAL', 'Qtd Item Preço', '1 GNOCCHI R$ 58,0', 'ID do pedido: 12', 'www.goomer.com.br',
    ].join('\n');
    expect(enderecoDaComanda(goomer)).toEqual(['Rua Construtora Teste, 145, (Apto 802), Grageru, Aracaju/SE, CEP: 49027340']);
  });
  it('junta o número do apartamento que caiu na linha de baixo', () => {
    const quebrada = [
      'Pedido: #7', 'Telefone: 0800 200 5011, localizador: 47154613', 'ID do pedido:876404502',
      'Av. Deputado Teste, 1235, Bloco B Apt', '203', 'Aracaju - Grageru', 'Ref:Praça Teste', 'Obs: Desconto',
    ].join('\n');
    expect(enderecoDaComanda(quebrada)).toEqual(['Av. Deputado Teste, 1235, Bloco B Apt 203, Grageru, ref: Praça Teste']);
  });
  it('junta o que faltou em cada leitura da mesma comanda', () => {
    expect(juntarComandas([
      {endereco: 'Av. Teste, 1235, Bloco B Apt', bairro: '', referencia: ''},
      {endereco: 'Av. Teste, 1235, Bloco B Apt 203', bairro: 'Grageru', referencia: 'Praça Teste'},
      null,
    ])).toEqual({linhas: ['Av. Teste, 1235, Bloco B Apt 203, Grageru, ref: Praça Teste'], avisos: [], achou: true});
    expect(juntarComandas([null, null])).toEqual({linhas: [], avisos: [], achou: false});
  });
  it('junta a linha de baixo quando o parêntese do complemento ficou aberto, e larga o CEP cortado', () => {
    const partida = [
      'Pedido 0030 - Entrega', '20/09/2026 20:0', 'Cliente: Fulana Teste', 'Telefone: (71) 99172-9234',
      'Rua Teste Rabelo Neto, 1340, (Dermeva', 'Mattos Casa 50), Atalaia, Aracaju/SE, CEP: 49037',
      'NÃO É DOCUMENTO FISCAL',
    ].join('\n');
    expect(enderecoDaComanda(partida)).toEqual(['Rua Teste Rabelo Neto, 1340, (Dermeva Mattos Casa 50), Atalaia, Aracaju/SE']);
  });
  it('print comum do app de entregas não vira comanda', () => {
    expect(enderecoDaComanda('18\nAvenida Dulce Diniz 920\nCEP 49048430')).toEqual([]);
    expect(ehComanda(['18\nAvenida Dulce Diniz 920\nCEP 49048430\nEntrega 2 unidades'])).toBe(false);
  });
});

// Falhas vistas em 9 comandas fotografadas em 19/10, com o texto como o leitor devolve: letra comida,
// linha fora de ordem, sujeira. Endereços inventados.
describe('comanda fotografada, como o leitor devolve', () => {
  const NAO_ACHEI = 'Não achei o endereço na comanda. Fotografe de novo, mais perto e sem sombra.';
  const CONFIRMAR = 'Não deu para confirmar o endereço. Confira as leituras abaixo ou fotografe novamente.';
  const rodape = ['Obs: Desconto do Restaurante: 5', 'Pago Online', 'Telefone: 0800 000 0001, localizador: 10000001',
    'Fidelidade: 1 compra', 'Código de Coleta: 1234', 'Entrega para às 19:40', 'Qt.Descrição Valor', '1 Prato Teste 59.00'];

  it('"Entrega para às 19:40" não vira endereço quando a rua do cliente não sai', () => {
    // sem o "Obs" lido, e com a letra que o leitor pôs na frente do horário
    const semRua = ['ENTREGA', '01/jan - 12:00', 'Pedido: #42', 'Fulana Teste',
      'Telefone: 0800 000 0001, localizador: 10000001', 'ID do pedido:333444555', 'Aracaju - Bairro Teste',
      'Pago Online', 'Código de Coleta: 1234', 'R Entrega para às 19:40', 'Qt.Descrição Valor', '1 Prato Teste 59.00'].join('\n');
    expect(enderecoDaComanda(semRua)).toEqual([]);
    expect(lerComanda([semRua, semRua, semRua])).toEqual({linhas: [], avisos: [NAO_ACHEI], achou: false});
  });

  it('sem o título, o telefone com a primeira letra comida ainda separa o restaurante do cliente', () => {
    const texto = ['Rua do Restaurante Teste, 10, Loja', 'Aracaju - Atalaia', 'Fulana Teste',
      'lefone: 0800 000 0002, localizador: 10000002', 'D do pedido:900000002', 'R. Teste da Silva, 160, Fundos',
      'Aracaju - Bairro Teste', ...rodape].join('\n');
    expect(enderecoDaComanda(texto)).toEqual(['R. Teste da Silva, 160, Fundos, Bairro Teste']);
  });

  it('o CNPJ marca o cabeçalho: a rua do restaurante logo abaixo dele não entra', () => {
    const texto = ['Pizzaria Teste', 'CNPJ: 12.345.678/0001-90', 'Rua do Restaurante Teste, 10, Loja', 'Aracaju - Atalaia',
      '01/jan - 12:00', 'Fulana Teste', 'R. Doutor Teste Moura, 57', 'Aracaju - Bairro Teste', ...rodape].join('\n');
    expect(enderecoDaComanda(texto)).toEqual(['R. Doutor Teste Moura, 57, Bairro Teste']);
  });

  it('com o título lido, a linha do endereço que o leitor pôs antes do telefone continua valendo', () => {
    const foraDeOrdem = ['Pizzaria Teste', '2/0001-90', ', 10, Loja', 'ENTREGA', 'Av. Sen. Teste Lima, 1200, Bl 02 AP 301',
      'Pedido: #43', 'Fulano Teste', 'Telefone: 0800 000 0003, localizador: 10000003', 'ID do pedido: 900000003', ...rodape].join('\n');
    expect(enderecoDaComanda(foraDeOrdem)).toEqual(['Av. Sen. Teste Lima, 1200, Bl 02 AP 301']);
  });

  it('o CEP partido em duas linhas volta inteiro, sem puxar texto de outro bloco', () => {
    const goomer = (depois: string[]) => ['Pedido #0021 - Entrega', 'Cliente: Fulana Teste', 'Telefone: (79) 99999-0000',
      'Rua Teste Prado, 60, (Ed Teste ap 204), Jardins, Aracaju/SE, CEP: 49000-', ...depois].join('\n');
    expect(enderecoDaComanda(goomer(['100', 'NÃO É DOCUMENTO FISCAL'])))
      .toEqual(['Rua Teste Prado, 60, (Ed Teste ap 204), Jardins, Aracaju/SE, CEP: 49000-100']);
    expect(enderecoDaComanda(goomer(['NÃO É DOCUMENTO FISCAL', '100 Pizza Teste'])))
      .toEqual(['Rua Teste Prado, 60, (Ed Teste ap 204), Jardins, Aracaju/SE']);
  });

  const ifoodCom = (rua: string) => ['ENTREGA', 'Pedido: #41', 'Fulana Teste', 'Telefone: 0800 000 0002, localizador: 10000002',
    'ID do pedido:900000002', rua, 'Aracaju - Bairro Teste', ...rodape].join('\n');

  it('as passadas da mesma comanda viram uma entrega, e a que só leu sujeira não soma nada', () => {
    const certa = ifoodCom('R. Teste da Silva, 160, Fundos');
    expect(lerComanda([certa, ifoodCom('Pas'), certa])).toEqual({linhas: ['R. Teste da Silva, 160, Fundos, Bairro Teste'], avisos: [], achou: true});
  });

  it('duas passadas no número errado não ganham da certa: sem maioria, fica para conferir', () => {
    const r = lerComanda([ifoodCom('Rua Teste Lins, 171, (Ed Teste, 702)'), ifoodCom('Rua Teste Lins, 171, (Ed Teste 702)'),
      ifoodCom('Rua Teste Lins, 141, (Ed Teste, 702')]);
    expect(r.linhas).toEqual([]);
    expect(r.avisos).toEqual([CONFIRMAR, '"Rua Teste Lins, 171"', '"Rua Teste Lins, 141"']);
  });

  it('leitura fora do molde da comanda não vira porta, nem sozinha', () => {
    expect(lerComanda([ifoodCom('Travessa Teste e Oito, 2 7, (Casa)'), ifoodCom('Travessa Teste e Oito 217 (Casa)')]).avisos)
      .toEqual([CONFIRMAR, '"Travessa Teste e Oito, 2 7"', '"Travessa Teste e Oito 217"']);
    expect(lerComanda([ifoodCom('avenida teste Fulano de M 236 (MW ante d h,')]).linhas).toEqual([]);
  });

  it('a leitura no molde vale mais que a torta, sem contar votos: a rua de uma letra também', () => {
    expect(lerComanda([ifoodCom('R. 41, Pousada 1 IDical'), ifoodCom('R. T, 4100, Pousada Teste'), ifoodCom('Pas')]).linhas)
      .toEqual(['R. T, 4100, Pousada Teste, Bairro Teste']);
  });

  it('o apartamento que cada passada leu diferente sai do texto, e ele confere no papel', () => {
    const r = lerComanda([ifoodCom('Rua Teste, 70, (Ed Teste ap 401)'), ifoodCom('Rua Teste, 70, (Ed Teste ap 407)')]);
    expect(r.linhas).toEqual(['Rua Teste, 70, (Ed Teste), Bairro Teste']);
    expect(r.avisos).toEqual(['O endereço entrou sem o apartamento: as leituras deram ap 401 e ap 407. Confira no papel antes de entregar.']);
  });

  it('duas comandas na mesma foto não viram uma escolha calada', () => {
    const duas = ifoodCom('R. Teste da Silva, 160') + '\n' + ifoodCom('R. Outra Teste, 99').replace('#41', '#44');
    expect(lerComanda([duas])).toEqual({linhas: [], avisos: ['A foto tem mais de uma comanda. Fotografe uma de cada vez.'], achou: true});
    const goomer = (n: string) => `Pedido H${n} - Entrega\nCliente: Fulana Teste\nRua Teste, ${n.slice(-2)}, Jardins\nNÃO É DOCUMENTO FISCAL`;
    expect(lerComanda([goomer('0031') + '\n' + goomer('0032')]).avisos).toEqual(['A foto tem mais de uma comanda. Fotografe uma de cada vez.']);
  });

  it('as marcas do Goomer mesmo com as palavras coladas pelo leitor e o "#" lido como "H"', () => {
    expect(ehComanda(['Cliente: Fulana Teste\nTelefone: (79) 99999-0000\nNÃO É DOCUMENT&UFISCAL'])).toBe(true);
    expect(ehComanda(['Pedido H0009 - Entrega 01/01/2026\nCliente: Fulana Teste'])).toBe(true);
  });
});

describe('print da lista de pedidos do app do restaurante', () => {
  const lista = [
    '20:36 &', 'Você está online.', 'Rota 10951', 'Pizzaria Teste', 'v1.31.3 (132)',
    'Pedido 64 Pedido pago', 'Nome: FULANA TESTE',
    'Endereço: Av. Poe. Teste de Moraes, 60 - Edf', 'Serra Testada ap 1004, Atalaia, Aracaju, SE',
    'Pedido feito em: 20/set, 20:28', 'Itens: 01 itens', 'Valor total do pedido: R$ 67,00', 'Ver mais',
    'Pedido 49 Pedido pago', 'Nome: Beltrano de Sá',
    'Endereço: R. A Cd Morada Teste, 8750 -', 'Condominio Morada Teste, Zona De Expansao,', 'Aracaju, SE',
    'Ponto de Referência: Poste 104', 'Pedido feito em: 20/set, 19:24', 'Itens: 02 itens',
    'Lista de rotas', 'Rota atual', 'Relatório de entregas',
  ].join('\n');

  it('lê os dois pedidos, com o número do pedido e a referência', () => {
    expect(enderecosDaLista(lista)).toEqual([
      '64 Av. Poe. Teste de Moraes, 60 - Edf Serra Testada ap 1004, Atalaia, Aracaju, SE',
      '49 R. A Cd Morada Teste, 8750 Condominio Morada Teste, Zona De Expansao, Aracaju, SE, ref: Poste 104',
    ]);
  });
  it('não leva o nome do cliente nem os valores', () => {
    const tudo = enderecosDaLista(lista).join(' | ');
    for (const proibido of ['FULANA', 'Beltrano', '67,00', 'Itens']) expect(tudo).not.toContain(proibido);
  });
  it('a lista tem prioridade sobre a comanda, e o print comum continua no caminho de sempre', () => {
    expect(extrairEnderecos(lista)).toHaveLength(2);
    expect(enderecosDaLista('18\nAvenida Dulce Diniz 920\nCEP 49048430')).toEqual([]);
  });
});

describe('bairro escrito de outro jeito', () => {
  it('número por extenso e em algarismo são o mesmo bairro', () => {
    expect(chaveBairro('17 de Março')).toBe(chaveBairro('Dezessete de Março'));
    expect(chaveBairro('13 de Julho')).toBe(chaveBairro('Treze de Julho'));
    expect(chaveBairro('18 do Forte')).toBe(chaveBairro('Dezoito do Forte'));
  });

  it('dezena com unidade vira um número só', () => {
    expect(comNumeros(['vinte', 'e', 'cinco'])).toEqual(['25']);
    expect(comNumeros(['vinte', 'cinco'])).toEqual(['25']);
    expect(comNumeros(['trinta', 'e', 'sete', 'de', 'marco'])).toEqual(['37', 'de', 'marco']);
    expect(comNumeros(['vinte'])).toEqual(['20']);
    expect(comNumeros(['jabotiana'])).toEqual(['jabotiana']);
  });

  // "Rua Cento e Dezessete" existe em Aracaju, e meio normalizada ("cento 17") ela não casava
  // com "Rua 117" nem ficava igual a si mesma escrita de outro jeito.
  it('centena por extenso vira um número só', () => {
    expect(comNumeros(['cento', 'e', 'dezessete'])).toEqual(['117']);
    expect(comNumeros(['cento', 'dezessete'])).toEqual(['117']);
    expect(comNumeros(['cento', 'e', 'vinte', 'e', 'cinco'])).toEqual(['125']);
    expect(comNumeros(['cem'])).toEqual(['100']);
    expect(comNumeros(['duzentos', 'e', 'dez', 'de', 'marco'])).toEqual(['210', 'de', 'marco']);
    expect(comNumeros(['cento', 'jabotiana'])).toEqual(['100', 'jabotiana']);
  });

  it('o campo do bairro vem sujo e ainda assim dá para ler', () => {
    expect(jeitosDeLerBairro('Aruana - Condomínio Vistaruana')).toContain('aruana');
    expect(jeitosDeLerBairro('São José dos Náufragos/Robalo')).toContain('jose naufragos');
    expect(jeitosDeLerBairro('Zona de Expansão (Robalo)')).toContain('robalo');
    expect(chaveBairro('17 de Março Bl 04 Ap 403')).toBe(chaveBairro('17 de Março'));
  });

  it('bairros diferentes continuam diferentes', () => {
    expect(chaveBairro('13 de Julho')).not.toBe(chaveBairro('13 de Junho'));
    expect(chaveBairro('Jabotiana')).not.toBe(chaveBairro('Jardins'));
  });
});

// A rua da Jabotiana que o app não achou na rua: a planilha do Meli escreve "Rua 25", o OSM e o
// censo escrevem "Rua Vinte e Cinco".
describe('a chave da rua', () => {
  it('lê o número escrito por extenso, como já fazia com o bairro', () => {
    expect(chaveRua('Rua Vinte e Cinco')).toBe(chaveRua('Rua 25'));
    expect(chaveRua('R. Vinte Cinco')).toBe(chaveRua('Rua 25'));
    expect(chaveRua('Rua Dois de Julho')).toBe(chaveRua('Rua 2 de Julho'));
    expect(chaveRua('Avenida Sete de Setembro')).toBe(chaveRua('Av 7 de Setembro'));
    expect(chaveRua('Rua Cento e Dezessete')).toBe(chaveRua('Rua 117'));
  });

  it('ruas diferentes continuam diferentes', () => {
    expect(chaveRua('Rua 25')).not.toBe(chaveRua('Rua 24'));
    expect(chaveRua('Rua Vinte e Cinco')).not.toBe(chaveRua('Rua Vinte e Seis'));
    expect(chaveRua('Rua 2 de Julho')).not.toBe(chaveRua('Rua 2 de Junho'));
    expect(chaveRua('Rua Cento e Dezessete')).not.toBe(chaveRua('Rua Dezessete'));
  });

  // A chave é gravada no banco pelas ferramentas e recalculada no celular. São duas
  // implementações (node e TypeScript): se elas se separarem, a rua deixa de ser achada e
  // ninguém fica sabendo. Este teste é a costura entre as duas.
  it('a ferramenta que grava no banco calcula a mesma chave que o app', async () => {
    const ferramenta = await import('../../../ferramentas/chave-rua.mjs');
    const nomes = [
      'Rua Vinte e Cinco', 'Rua 25', 'Avenida Desembargador João Bosco de A. Lima',
      'Trav. Dezessete de Março', 'R Dr. José Thomaz de Aquino', 'Rua Dois de Julho',
      'Alameda das Flores', 'Praça General Valadão', 'Rodovia dos Náufragos',
      'Rua Poeta Paulo Freire', 'Av. Eng. Gentil Tavares', 'Rua Trinta e Sete',
      'Rua Noventa e Nove', 'Beco Sem Nome', 'Estrada da Zona de Expansão',
      'Rua Cento e Dezessete', 'Rua Cem', 'Avenida Duzentos e Dez', 'Rua Cento e Vinte e Cinco',
    ];
    for (const n of nomes) expect([n, ferramenta.chaveRua(n)]).toEqual([n, chaveRua(n)]);
    // e a chave do lugar, que a ferramenta que grava portas no banco também calcula
    for (const n of nomes) expect([n, ferramenta.ruaCompleta(n)]).toEqual([n, ruaCompleta(n)]);
    const caso = {rua: 'Avenida Deputado Sílvio Teixeira', numero: '184', bairro: 'Jardins', cidade: 'Aracaju, SE'};
    expect(ferramenta.chavesDoLugar({...caso, cep: '49025100'}))
      .toEqual(['49025100|184', chaveLugar('Avenida Deputado Sílvio Teixeira 184', 'Jardins', 'Aracaju, SE')]);
    expect(ferramenta.chavesDoLugar(caso))
      .toEqual([chaveLugar('Avenida Deputado Sílvio Teixeira 184', 'Jardins', 'Aracaju, SE')]);
    // o ponto de milhar (02/12): as duas guardam "4650"
    expect(ferramenta.chavesDoLugar({...caso, numero: '4.650', cep: '49025100'}))
      .toEqual([chaveLugar('Avenida Deputado Sílvio Teixeira, 4.650, CEP 49025-100', 'Jardins', 'Aracaju, SE'), chaveLugar('Avenida Deputado Sílvio Teixeira, 4.650', 'Jardins', 'Aracaju, SE')]);
    // com a letra da porta (01/12): as duas guardam "85a"
    expect(ferramenta.chavesDoLugar({...caso, numero: '85A', cep: '49025100'}))
      .toEqual([chaveLugar('Avenida Deputado Sílvio Teixeira, 85A, CEP 49025-100', 'Jardins', 'Aracaju, SE'), chaveLugar('Avenida Deputado Sílvio Teixeira, 85A', 'Jardins', 'Aracaju, SE')]);
    expect(ferramenta.chavesDoLugar({...caso, numero: 'sn'}))
      .toEqual([chaveLugar('Avenida Deputado Sílvio Teixeira SN', 'Jardins', 'Aracaju, SE')]);
    // "Nr 0" (08/11): o celular lê o "Nr" do texto; a ferramenta recebe o número já separado, e as
    // duas chaves têm de bater, com CEP e pela rua
    expect(ferramenta.chavesDoLugar({...caso, rua: 'Rua Teste Inventada', numero: '0', cep: '49000123'}))
      .toEqual([chaveLugar('Rua Teste Inventada, Nr 0, CEP 49000-123', 'Jardins', 'Aracaju, SE'), chaveLugar('Rua Teste Inventada, Nr 0', 'Jardins', 'Aracaju, SE')]);

    // O Google escreve "Ver." e o Meli escreve "Vereador". A chave do lugar guarda o nome inteiro
    // e não normaliza abreviação, então a ferramenta grava as duas grafias — senão a porta
    // gravada por ela nunca seria achada pelo app.
    const doApp = chaveLugar('Alameda Vereador Lucilo da Costa Pinto SN', 'Jardins', 'Aracaju, SE');
    const doGoogle = ferramenta.grafiasDaRua('Alameda Ver. Lucilo da Costa Pinto')
      .flatMap((rua: string) => ferramenta.chavesDoLugar({rua, numero: 'sn', bairro: 'Jardins', cidade: 'Aracaju, SE'}));
    expect(doGoogle).toContain(doApp);
    // e nome sem abreviação nenhuma continua dando uma grafia só
    expect(ferramenta.grafiasDaRua('Avenida Deputado Sílvio Teixeira')).toHaveLength(1);
  });
});

// O formato que o app do Mercado Livre produz quando lido de uma gravação de tela. A forma é a
// de um caso real; a rua e o CEP são inventados, que o repositório é público. Três coisas aqui
// custaram entrega na rua: o selo de "verificado" vira lixo numa linha só dele entre a rua e o
// bairro, o endereço rural não tem número de porta ("SN"), e o "CEP" fica numa linha e os
// dígitos na seguinte.
const DA_LISTA_DO_MELI = `10:30h a 13:35h

Rua das Acácias 39
[2

Bairro Norte, CEP 49000101

Entrega 1 unidade | ETIQUETA
4V-9...

v Estou chegando

10:30h a 13:35h

o)   Rua dos Ipês 37A
Bairro Norte, CEP 49000102

Entrega 1 unidade | ETIQUETA
4V-10...

AQ Há uma observação para você
v Estou chegando

10:30h a 13:35h

(38)   Rua F Quadra B Lot Jardim
Teste Lot.Planalto SN &

Área Rural de Cidade Teste, CEP
49000199

Entrega 2 unidades | ETIQUETA
41-38...

v Estou chegando`;

describe('a lista do Mercado Livre lida de uma gravação', () => {
  const lidos = () => extrairEnderecos(DA_LISTA_DO_MELI);

  it('o selo entre a rua e o bairro não leva o CEP embora', () => {
    const acacias = lidos().find(e => /Acácias/.test(e));
    expect(acacias, 'a parada das Acácias sumiu').toBeTruthy();
    expect(acacias).toContain('49000101');
    expect(acacias).toContain('Bairro Norte');
  });

  it('endereço rural sem número de porta continua sendo endereço', () => {
    const rural = lidos().find(e => /Jardim/.test(e));
    expect(rural, 'a parada rural sumiu inteira').toBeTruthy();
    expect(rural).toContain('49000199');
  });

  it('as três paradas saem, e nenhuma a mais', () => {
    expect(lidos()).toHaveLength(3);
  });
});

describe('a mesma parada lida em dois quadros', () => {
  // No primeiro quadro o botão flutuante do mapa fica em cima do número da porta.
  const tapado = ['Rua dos Ipês O, Bairro Norte, CEP 49000102'];
  const inteiro = ['Rua dos Ipês 37A, Bairro Norte, CEP 49000102 · 1 unid'];

  it('o número tapado por um botão não vira uma segunda parada', () => {
    const r = juntarQuadros([tapado, inteiro]);
    expect(r).toHaveLength(1);
    expect(r[0]).toContain('37A');
  });
});

// Gravação de 26/09, tela do Luan: "Rua Monsenhor Olívio o Teixeira 680" ao lado da mesma parada
// inteira. A letra solta que sobra onde o botão do mapa tapou o texto já era limpa quando saía
// como "O" maiúsculo ou zero; minúscula passava, e virava outra rua.
describe('a mesma parada lida duas vezes no vídeo', () => {
  it('letra solta minúscula no meio do nome não cria outra rua', () => {
    expect(extrairEnderecos('Rua Monsenhor Olívio o Teixeira 680, CEP 49026225'))
      .toEqual(['Rua Monsenhor Olívio Teixeira 680, CEP 49026225']);
  });

  it('o cartão cortado pela borda do quadro não vira uma parada a mais', () => {
    const cortado = ['Rua Monsenhor Olívio Teixeira 680'];
    const inteiro = ['Rua Monsenhor Olívio Teixeira 680, Condomínio Terrazzo Verdetto, CEP 49026225'];
    expect(juntarQuadros([cortado, inteiro])).toEqual(inteiro);
    expect(juntarQuadros([inteiro, cortado])).toEqual(inteiro);
  });

  it('mas duas entregas de verdade na mesma porta continuam sendo duas', () => {
    const q = [
      'Avenida Ministro Geraldo Barreto Sobral 215, Loja Shopping Jardins, CEP 49026010',
      'Avenida Ministro Geraldo Barreto Sobral 215, Loja Tamystossemijoias, CEP 49026010',
    ];
    expect(juntarQuadros([q])).toHaveLength(2);
  });
});

// Texto cru do leitor, gravação de 26/09: a tarja do horário sai como "8 Habilita as 11:45 h",
// com o cadeado lido como dígito. Esse 8 virava o número da parada seguinte, e o número da parada
// entra na ordenação da rota — seis paradas do mesmo dia saíram como "#8".
describe('o cadeado da tarja de horário não é número de parada', () => {
  it('a tarja sozinha não deixa número para a linha de baixo', () => {
    expect(analisarLinha('8 Habilita as 11:45 h')).toMatchObject({texto: '', ml: null});
    expect(extrairEnderecos('8 Habilita as 11:45 h\n   Avenida Marieta Leite 51'))
      .toEqual(['Avenida Marieta Leite 51']);
  });

  it('e o número de parada de verdade continua entrando', () => {
    expect(extrairEnderecos('(32)   Rua Construtora Cunha 145')).toEqual(['32 Rua Construtora Cunha 145']);
    expect(extrairEnderecos('45\nAvenida Marieta Leite 51')).toEqual(['45 Avenida Marieta Leite 51']);
  });
});

// O crachá do Meli é único por parada. Quando o mesmo número sai em duas, foi o leitor errando o
// escudo colorido — e esse número vira o rótulo do cartão e entra na ordenação da rota.
describe('numero de parada repetido não é numero de parada', () => {
  it('o repetido cai, e a parada fica com a posição na leitura', () => {
    const r = juntarQuadros([[
      '3 Avenida Franklin de Campos Sobral 1630',
      '3 Rua Deputado Zeca Pereira 60',
      '46 Avenida Marieta Leite 64',
    ]]);
    expect(r).toEqual([
      'Avenida Franklin de Campos Sobral 1630',
      'Rua Deputado Zeca Pereira 60',
      '46 Avenida Marieta Leite 64',
    ]);
  });

  it('a mesma parada lida em dois quadros não conta como repetição', () => {
    const r = juntarQuadros([['45 Avenida Marieta Leite 51'], ['45 Avenida Marieta Leite 51']]);
    expect(r).toEqual(['45 Avenida Marieta Leite 51']);
  });
});

// O dono chega com a porta na mão, copiada do Google Maps, porque o censo não tem aquela rua.
// No link de lugar do Google o `!3d!4d` é a porta e o `@` é o enquadramento do mapa: em dois
// links reais da Sílvio Teixeira os dois diferiam 250 m, então a ordem importa.
describe('coordenada colada junto com o endereço', () => {
  const LINK = 'https://www.google.com/maps/place/Av.+Deputado+S%C3%ADlvio+Teixeira,+184/@-10.9400000,-37.0600000,17z/data=!3m1!4b1!4m6!3m5!1s0x71ab3ee76a1245d!8m2!3d-10.9436218!4d-37.0527487!16s%2Fg%2F11c2hrbs46';

  it('pega a porta do link, não o enquadramento do mapa', () => {
    const c = coordenadaNoTexto(LINK)!;
    expect(c.lat).toBeCloseTo(-10.9436218, 6);
    expect(c.lng).toBeCloseTo(-37.0527487, 6);
  });

  // Aberto a partir da página da avenida, o link do lugar traz o par da avenida antes do dele
  // (13/10: o primeiro par caía 1,8 km longe da porta). Coordenadas inventadas.
  const DOIS = 'https://www.google.com/maps/place/Residencial+Inventado/@-10.9400000,-37.0700000,18.5z/data=!4m15!1m8!3m7!1s0x0:0x1!2sAv.+Inventada,+Aracaju+-+SE!3b1!8m2!3d-10.9200000!4d-37.0650000!16s%2Fg%2Fa1!3m5!1s0x0:0x2!8m2!3d-10.9450000!4d-37.0750000!16s%2Fg%2Fb2?entry=ttu';
  it('com dois pares no link, pega o do lugar, que vem por último', () => {
    expect(coordenadaNoTexto(DOIS)).toEqual({lat: -10.945, lng: -37.075});
  });

  // `npm run portas` grava a porta do link como confirmada para todos: ela tem de ler do link o
  // mesmo ponto que o app lê.
  it('a ferramenta que grava portas lê o mesmo ponto do link que o app', async () => {
    const {coordenada} = await import('../../../ferramentas/coordenada.mjs');
    const linhas = [
      LINK, DOIS,
      'https://maps.google.com/?q=-10.9436218,-37.0527487',
      'https://www.google.com/maps/@-10.9400000,-37.0600000,17z',
      'Rua X 100, -10.943622, -37.052749',
      'Rua X 100, Jardins, CEP 49025-100',
    ];
    for (const l of linhas) expect([l, coordenada(l)]).toEqual([l, coordenadaNoTexto(l)]);
  });

  it('aceita o link de compartilhar e o par solto', () => {
    expect(coordenadaNoTexto('https://maps.google.com/?q=-10.9436218,-37.0527487')).toMatchObject({lat: -10.9436218});
    expect(coordenadaNoTexto('Rua X 100, -10.943622, -37.052749')).toMatchObject({lng: -37.052749});
    expect(coordenadaNoTexto('Rua X 100, Jardins, CEP 49025-100')).toBeNull();
  });

  it('o endereço sobra limpo, sem o link', () => {
    expect(semLink(`Av. Deputado Sílvio Teixeira, 184 - Jardins, Aracaju - SE, 49025-100 ${LINK}`))
      .toBe('Av. Deputado Sílvio Teixeira, 184 - Jardins, Aracaju - SE, 49025-100');
    expect(semLink('Rua X 100, -10.943622, -37.052749')).toBe('Rua X 100');
  });
});

// 14/10: o link do "Compartilhar" do Maps no celular não traz coordenada, e virava o nome da
// parada. E OK sem mudar nada buscava de novo por cima da porta que estava ali. Links inventados.
describe('o que o Editar faz com o que ele confirmou', () => {
  const ANTES = 'Rua Inventada 120, CEP 49000-100';

  it('confirmar sem mudar nada, ou com espaços a mais, não faz nada', () => {
    expect(lerEdicao(ANTES, ANTES)).toEqual({tipo: 'nada'});
    expect(lerEdicao(ANTES, '  Rua Inventada  120, CEP 49000-100 ')).toEqual({tipo: 'nada'});
    expect(lerEdicao(ANTES, null)).toEqual({tipo: 'nada'});
    expect(lerEdicao(ANTES, '   ')).toEqual({tipo: 'nada'});
  });

  it('o link do celular, sem coordenada, não vira endereço', () => {
    for (const l of [
      'https://maps.app.goo.gl/AbCdEf123Inventado',
      'Condomínio Inventado\nRua Inventada, 120\nhttps://maps.app.goo.gl/AbCdEf123Inventado?g_st=aw',
      'maps.app.goo.gl/AbCdEf123Inventado',
      'https://www.google.com/maps/place/Lugar+Inventado',
    ]) expect([l, lerEdicao(ANTES, l)]).toEqual([l, {tipo: 'link sem posicao'}]);
  });

  it('o link com a posição arruma o pino, e o endereço novo troca o endereço', () => {
    expect(lerEdicao(ANTES, 'https://maps.google.com/?q=-10.9436218,-37.0527487')).toEqual({tipo: 'posicao', lat: -10.9436218, lng: -37.0527487});
    expect(lerEdicao(ANTES, '-10.943622, -37.052749')).toEqual({tipo: 'posicao', lat: -10.943622, lng: -37.052749});
    expect(lerEdicao(ANTES, ' Rua Inventada 210, CEP 49000-100 ')).toEqual({tipo: 'endereco', texto: 'Rua Inventada 210, CEP 49000-100'});
  });
});

// 28/10: o "Colar link do mapa" lê o que ele copiou por último, que pode ser qualquer coisa.
// Links e números inventados, no formato dos de verdade.
describe('o que o Colar link do mapa faz com o que veio colado', () => {
  it('o link de lugar do Google vai para a porta (!3d!4d), não para o enquadramento (@)', () => {
    expect(posicaoColada('https://www.google.com/maps/place/11%C2%B002\'02.8%22S/@-10.9500000,-37.0600000,19.25z/data=!4m4!3m3!8m2!3d-10.9512345!4d-37.0598765?hl=pt-BR'))
      .toEqual({tipo: 'posicao', lat: -10.9512345, lng: -37.0598765});
  });

  it('a localização do WhatsApp e os números copiados do Maps também levam', () => {
    expect(posicaoColada('https://maps.google.com/maps?q=-10.9436218%2C-37.0527487&z=17&hl=pt-BR')).toEqual({tipo: 'posicao', lat: -10.9436218, lng: -37.0527487});
    expect(posicaoColada(' -10.943622, -37.052749 ')).toEqual({tipo: 'posicao', lat: -10.943622, lng: -37.052749});
  });

  it('o link curto do Compartilhar não leva, e diz por quê', () => {
    expect(posicaoColada('https://maps.app.goo.gl/AbCdEf123Inventado?g_st=aw')).toEqual({tipo: 'link sem posicao'});
  });

  // 032 (12/11): quando o link curto não traz a posição, o banco a tira da página do lugar no Google
  // e devolve só o pedaço !3d…!4d…. O app não mudou para isso: este teste segura o combinado.
  it('o que o banco devolve da página do lugar (032), o app lê como posição', () => {
    expect(posicaoColada('!3d-11.0862417!4d-37.138266')).toEqual({tipo: 'posicao', lat: -11.0862417, lng: -37.138266});
  });

  it('texto qualquer, vazio ou nada copiado não é link: pede para colar', () => {
    for (const t of ['Rua Inventada, 120, CEP 49000-100', 'ok, chego em 5 min', '', '   ', null]) expect([t, posicaoColada(t)]).toEqual([t, {tipo: 'nada'}]);
  });

  // O que o Compartilhar do Maps manda no celular do dono (28/10): o nome do lugar e o link curto.
  it('do que o Compartilhar mandou, tira só o link curto, limpo, para o banco abrir', () => {
    expect(linkCurtoDoMapa('LOJA INVENTADA\nhttps://maps.app.goo.gl/AbCdEf123Inventado')).toBe('https://maps.app.goo.gl/AbCdEf123Inventado');
    expect(linkCurtoDoMapa('Veja: https://maps.app.goo.gl/AbCdEf123Inventado?g_st=aw')).toBe('https://maps.app.goo.gl/AbCdEf123Inventado');
    expect(linkCurtoDoMapa('http://goo.gl/maps/XyZ789Inventado')).toBe('https://goo.gl/maps/XyZ789Inventado');
  });

  it('link que não é o curto do Maps o banco não abre', () => {
    for (const t of ['https://www.google.com/maps/place/Lugar/data=!4m2!3m1!1s0x0:0x1', 'https://goo.gl/AbCdEf', 'https://maps.app.goo.gl.inventado.com/AbCdEf', 'ok, chego em 5 min'])
      expect([t, linkCurtoDoMapa(t)]).toEqual([t, null]);
  });
});

// "S/N" é endereço de verdade e é justamente o que fonte nenhuma acha — a Alameda Vereador
// Lucilo da Costa Pinto não está no censo nem no OpenStreetMap. Sem chave, a posição que alguém
// marcasse nela valia só para o dia.
describe('endereço sem número também precisa de chave', () => {
  it('S/N com CEP vira chave, como qualquer porta', () => {
    expect(chaveLugar('Alameda Vereador Lucilo da Costa Pinto SN, CEP 49025-100', '', 'Aracaju, SE'))
      .toBe('49025100|sn|-'); // sem complemento: a chave de "nada útil" do CEP (21/12)
    expect(chaveLugar('Alameda Vereador Lucilo da Costa Pinto S/N', 'Jardins', 'Aracaju, SE'))
      .toBe('r|alameda vereador lucilo da costa pinto|sn|jardins|aracaju, se');
    // e os dois jeitos de escrever caem na mesma chave
    expect(chaveLugar('Alameda Vereador Lucilo da Costa Pinto SN', 'Jardins', 'Aracaju, SE'))
      .toBe(chaveLugar('Alameda Vereador Lucilo da Costa Pinto S/N', 'Jardins', 'Aracaju, SE'));
  });

  it('e sem CEP nem bairro continua sem chave, como antes', () => {
    expect(chaveLugar('Alameda Vereador Lucilo da Costa Pinto SN', '', 'Aracaju, SE')).toBeNull();
    // e o que nem S/N tem segue de fora
    expect(chaveLugar('Alameda Vereador Lucilo da Costa Pinto, CEP 49025-100', '', 'Aracaju')).toBeNull();
  });

  // Pedro, 19/10: a planilha escreveu "Sem N", e a porta marcada valeu só para o dia. Inventados.
  it('"Sem N" e "sem número" são o S/N por extenso', () => {
    expect(chaveLugar('Travessa Teste Inventada, Sem N, Invasão Rua B Próx Casa 26, CEP 49000-413', '', 'Aracaju'))
      .toBe('49000413|sn|invasao rua b proximo casa 26');
    const sn = chaveLugar('Travessa Teste Inventada S/N', 'Bairro Teste', 'Aracaju');
    for (const jeito of ['Sem N', 'sem nº', 'Sem Número', 'sem numero', 'Sem Numeração'])
      expect(chaveLugar(`Travessa Teste Inventada ${jeito}`, 'Bairro Teste', 'Aracaju'), jeito).toBe(sn);
    // "Rua Sem Nome" é nome de rua, não falta de número
    expect(chaveLugar('Rua Sem Nome, Bairro Teste', 'Bairro Teste', 'Aracaju')).toBeNull();
    expect(chaveLugar('Rua Sem Nome, 12', 'Bairro Teste', 'Aracaju')).toBe('r|rua sem nome|12|bairro teste|aracaju');
  });

  // 14/11, duas da Shopee do dono, sem número nenhum e com "próximo ao…": a porta que ele marcou na
  // entrega valia só para o dia. A referência é o que separa a casa das outras da rua. Inventados.
  it('sem número nenhum, a referência faz a chave, com CEP ou com bairro', () => {
    expect(chaveLugar('Travessa Teste Inventada, Próximo ao Mercado Teste, CEP 49000-413', '', 'Aracaju'))
      .toBe('49000413|sn proximo ao mercado teste');
    expect(chaveLugar('Travessa Teste Inventada, Próximo ao Mercado Teste', 'Bairro Teste', 'Aracaju'))
      .toBe('r|travessa teste inventada|sn proximo ao mercado teste|bairro teste|aracaju');
  });

  it('a mesma referência escrita igual cai na mesma chave, e outra referência em outra', () => {
    const a = chaveLugar('Travessa Teste Inventada, Próximo ao Mercado Teste, CEP 49000-413', '', 'Aracaju');
    expect(chaveLugar('TRAVESSA TESTE INVENTADA, proximo ao mercado teste, CEP 49000-413', '', 'Aracaju')).toBe(a);
    expect(chaveLugar('Travessa Teste Inventada, Em frente à Escola Teste, CEP 49000-413', '', 'Aracaju')).not.toBe(a);
  });

  it('a chave da referência não se confunde com a do S/N do mesmo CEP', () => {
    const k = chaveLugar('Travessa Teste Inventada, Próximo ao Mercado Teste, CEP 49000-413', '', 'Aracaju')!;
    const sn = chaveLugar('Travessa Teste Inventada, S/N, CEP 49000-413', '', 'Aracaju')!;
    expect(k).not.toBe(sn);
    // a porta da entrega separada é a chave + "|" + complemento: a da referência não pode parecer
    // uma separada do S/N
    expect(k.startsWith(sn + '|')).toBe(false);
  });

  it('sem número e sem referência, a rua inteira seria uma porta só: continua sem chave', () => {
    expect(chaveLugar('Travessa Teste Inventada, CEP 49000-413', '', 'Aracaju')).toBeNull();
    expect(chaveLugar('Travessa Teste Inventada, Bairro Teste', 'Bairro Teste', 'Aracaju')).toBeNull();
  });

  it('o aviso diz o que faltou de verdade', () => {
    expect(faltaNaChave('Travessa Teste Inventada, Casa Azul, CEP 49000-413')).toBe('Sem número da porta');
    expect(faltaNaChave('Rua Teste Inventada, 100')).toBe('Sem CEP nem bairro');
    expect(faltaNaChave('Rua Teste Inventada S/N')).toBe('Sem CEP nem bairro');
  });
});

// 08/11: a planilha escreveu "Nr 0" no lugar do número, o "Nr" não era lido, e o endereço ficou sem
// chave: a porta marcada valia só para o dia. Inventados.
describe('"Nr" antes do número da porta', () => {
  const chave = (numero: string) => chaveLugar(`Rua Teste Inventada, ${numero}, Casa no Galpão, Bairro Teste, CEP 49000-123`, 'Bairro Teste', 'Aracaju, SE');

  it('"Nr 0" vira a porta 0, como "0" e "nº 0" já viravam', () => {
    expect(chave('Nr 0')).toBe('49000123|0');
    expect(chave('Nr 0')).toBe(chave('0'));
    expect(chave('Nr 0')).toBe(chave('nº 0'));
  });

  it('"Nr" com outro número, com ponto, em maiúsculas ou colado', () => {
    for (const jeito of ['Nr 15', 'Nr. 15', 'NR 15', 'nr15']) expect(chave(jeito), jeito).toBe('49000123|15');
  });

  it('sem CEP, a chave pela rua sai igual à do número sem prefixo', () => {
    const sem = chaveLugar('Rua Teste Inventada, 15', 'Bairro Teste', 'Aracaju, SE');
    expect(sem).toBe('r|rua teste inventada|15|bairro teste|aracaju, se');
    expect(chaveLugar('Rua Teste Inventada, Nr 15', 'Bairro Teste', 'Aracaju, SE')).toBe(sem);
  });

  it('os jeitos que já valiam continuam iguais', () => {
    for (const jeito of ['15', 'nº 15', 'n 15', 'n. 15']) expect(chave(jeito), jeito).toBe('49000123|15');
    // o S/N leva o complemento desde 21/12: "Casa no Galpão" é a referência desta casa
    expect(chave('S/N')).toBe('49000123|sn|casa galpao');
  });

  it('o "Nr" do complemento não vira o número da porta', () => {
    const lugar = (texto: string) => chaveLugar(texto, 'Bairro Teste', 'Aracaju, SE');
    expect(lugar('Rua Teste Inventada, 15, Bloco Nr 3, Bairro Teste, CEP 49000-123')).toBe('49000123|15');
    // sem número da rua, o complemento inteiro é a referência da porta (14/11), nunca a porta 3
    expect(lugar('Rua Teste Inventada, Casa Azul Nr 3, Bairro Teste, CEP 49000-123')).toBe('49000123|sn casa azul nr 3');
    expect(lugar('Rua Teste Inventada, Casa Azul, Nr 3, Bairro Teste, CEP 49000-123')).toBe('49000123|sn casa azul nr 3');
  });

  // Revisão de 08/11: com número no fim da rua, o "Nr" do pedaço seguinte não troca a porta. A
  // chave antiga (a porta 120) pode estar gravada; o "Nr" só entra quando nada achou número.
  it('número no fim da rua e "Nr" depois: continua a porta da rua, como era', () => {
    const lugar = (texto: string) => chaveLugar(texto, 'Bairro Teste', 'Aracaju, SE');
    expect(decompor('Rua Q7 120, Nr 5')).toEqual({rua: 'Rua Q7', numero: '120', cep: null, resto: ['Nr 5']});
    expect(lugar('Rua Q7 120, Nr 5, CEP 49000-123')).toBe('49000123|120');
    expect(lugar('Rua Q7 120, Nr 5')).toBe('r|rua q7|120|bairro teste|aracaju, se');
  });

  // o "nº" do pedaço seguinte já ganhava da rua antes do "Nr" existir; fica como era, sem exigir
  // que os dois façam o mesmo
  it('número no fim da rua e "nº" depois: fica como já era', () => {
    expect(chaveLugar('Rua Q7 120, nº 5, CEP 49000-123', 'Bairro Teste', 'Aracaju, SE')).toBe('49000123|5');
  });

  it('"Nr 15A" vira a mesma porta que "15A" já virava', () => {
    expect(chave('Nr 15A')).toBe(chave('15A'));
    // desde 01/12 a letra fica na porta (85A e 85B, condomínios separados): "15A" é a porta 15a
    expect(chave('15A')).toBe('49000123|15a');
  });
});

// Pedro, 11/10: o nome de um conjunto no lugar da rua, e a rua de verdade no complemento
describe('a rua que vem no complemento', () => {
  it('acha a rua dita no complemento, até a referência', () => {
    expect(ruaDoComplemento('Recanto das Mangueiras, 24, Rua M atrás do mercado, Bairro Sul, CEP 49000-300')).toBe('rua m');
    expect(ruaDoComplemento('Conjunto Inventado, 10, Tv. B, Casa 2')).toBe('travessa b');
    expect(ruaDoComplemento('Conjunto Inventado, 10, R 2')).toBe('rua 2');
  });
  it('frase com "rua" não é nome de rua', () => {
    for (const c of ['Rua da Assembleia de Deus', 'Rua sem saída', 'rua próx. ao condomínio X', 'Rua em frente à praça', 'Rua do mercadinho'])
      expect(ruaDoComplemento(`Conjunto Inventado, 10, ${c}`), c).toBeNull();
    expect(ruaDoComplemento('Rua das Acácias, 109, Casa 3, Jardins')).toBeNull();
  });
});
