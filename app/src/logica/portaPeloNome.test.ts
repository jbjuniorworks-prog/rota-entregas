import type {PosicaoCompartilhada} from './compartilhadas';
import {haversine} from './geo';
import {aplicarPeloNome, cepsParaONome, nomesBatem} from './portaPeloNome';
import {chaveDaParada, palavrasDoNome} from './texto';
import type {Parada} from './tipos';

// Nomes, ruas, CEPs e pontos inventados, no jeito dos casos medidos no banco em 23/12: a Rua do Cemitério, 50, "Rosa de
// saron" (a mercearia escrita sem número no dia anterior, a 523 m do ponto da Shopee), o 358 "mercearia rosa de saron",
// o 0 "mercadinho rosa saron", o 189 "perto do super mercado ...", o 1448 "lado do supermercado ..." e o 188 "lado mercado
// ...", todos entregues a até 45 m da porta do S/N do mesmo nome, e o 27 "prox a mercearia ...", a 80 m.
const CIDADE = 'Aracaju, SE';
const CEP = '49000111';
const chaveDe = (p: Parada) => chaveDaParada(p, CIDADE);
const PORTA = {lat: -10.9500, lng: -37.0500};
const OUTRA = {lat: -10.9400, lng: -37.0600};
// o ponto da Shopee, a ~520 m da porta, como na Rua do Cemitério
const SHOPEE = {lat: -10.9547, lng: -37.0500};

let n = 0;
const parada = (complemento: string, extra: Partial<Parada> = {}, numero = '50'): Parada => ({
  id: 'p' + ++n, area: 'a', ml: null, texto: `Rua Inventada Teste, ${numero}, ${complemento}, Bairro Teste, CEP 49000-111`,
  bairro: 'Bairro Teste', unidades: null, comercial: false, ...SHOPEE, exibido: 'Posição da planilha', precisao: 'planilha',
  fonte: 'planilha', candidatos: [], entregue: false, ...extra,
});
const sn = (complemento: string, situacao: PosicaoCompartilhada['situacao'] = 'confirmado', ponto = PORTA, cep = CEP): PosicaoCompartilhada =>
  ({chave_lugar: `${cep}|sn|${complemento}`, ...ponto, situacao, motoristas: 1, minha: false});
const aplicar = (ps: Parada[], portas: PosicaoCompartilhada[], comPorta: string[] = []) =>
  aplicarPeloNome(ps, portas, new Set(comPorta), chaveDe, CIDADE);

describe('as palavras do nome', () => {
  it('tiram as genéricas, as de referência e as curtas', () => {
    expect(palavrasDoNome('rosa de saron')).toEqual(['rosa', 'saron']);
    expect(palavrasDoNome('mercearia rosa saron')).toEqual(['rosa', 'saron']);
    expect(palavrasDoNome('perto do super mercado aurora')).toEqual(['aurora']);
    expect(palavrasDoNome('lado do supermercado aurora')).toEqual(['aurora']);
    expect(palavrasDoNome('casa fundos apto 2')).toEqual([]);
  });

  it('batem quando as do menor estão todas no maior, com uma de 5 letras ou mais', () => {
    expect(nomesBatem(['rosa', 'saron'], ['rosa', 'saron'])).toBe(true);
    expect(nomesBatem(['aurora'], ['aurora', 'centro'])).toBe(true);
    expect(nomesBatem(['rosa', 'saron'], ['rosa', 'maria'])).toBe(false);
    // só palavras de 4 letras dizem pouco: "Rosa" sozinha é nome de muita coisa
    expect(nomesBatem(['rosa'], ['rosa', 'saron'])).toBe(false);
    expect(nomesBatem([], ['rosa'])).toBe(false);
  });
});

describe('o número com o nome de um S/N do mesmo CEP', () => {
  it('Rosa de saron, como em 23/12: o pino vai para a porta da mercearia, laranja, e a Shopee fica em Conferir', () => {
    const p = parada('Lirio do Campo');
    expect(chaveDe(p)).toBe(`${CEP}|50`);
    expect(aplicar([p], [sn('mercearia lirio campo')])).toBe(1);
    expect(p).toMatchObject({...PORTA, precisao: 'emprestada', fonte: 'porta emprestada'});
    expect(p.emprestada).toMatchObject({...PORTA, nome: 'mercearia lirio campo'});
    expect(p.emprestada!.distancia).toBe(Math.round(haversine(SHOPEE, PORTA)));
    expect(p.exibido).toMatch(/^Estimado pelo nome: a porta de "mercearia lirio campo", sem número neste CEP, a 5\d\d m do ponto da planilha$/);
    expect(p.candidatos.map(c => c.fonte)).toEqual(['planilha', 'porta emprestada']);
    expect(p.candidatos[0]).toMatchObject(SHOPEE);
  });

  it.each([
    ['mercearia lirio do campo', 'lirio campo'],
    ['mercadinho lirio campo', 'mercearia lirio campo'],
    ['perto do super mercado Aurora', 'supermercado aurora'],
    ['lado do supermercado Aurora', 'supermercado aurora'],
    ['lado mercado aurora', 'supermercado aurora'],
    ['prox a mercearia lirio do campo', 'mercearia lirio campo'],
  ])('"%s" vai para a porta do S/N "%s"', (complemento, doSn) => {
    const p = parada(complemento);
    expect(aplicar([p], [sn(doSn)])).toBe(1);
    expect(p).toMatchObject({...PORTA, precisao: 'emprestada'});
  });

  it('com a porta própria do número, fica nela', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [sn('mercearia lirio campo')], [`${CEP}|50`])).toBe(0);
    expect(p).toMatchObject({...SHOPEE, precisao: 'planilha'});
  });

  it('dois S/N do CEP com o mesmo nome: nenhum, escolher seria chute', () => {
    const p = parada('Aurora');
    expect(aplicar([p], [sn('supermercado aurora'), sn('farmacia aurora', 'confirmado', OUTRA)])).toBe(0);
    expect(p.precisao).toBe('planilha');
  });

  it('o S/N de outro CEP não entra', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [sn('mercearia lirio campo', 'confirmado', PORTA, '49000222')])).toBe(0);
  });

  it('a chave antiga "CEP|sn", de todo S/N do CEP, não entra', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [{...sn(''), chave_lugar: `${CEP}|sn`}])).toBe(0);
  });

  it('a porta de outro número com o mesmo nome não entra (casas diferentes do mesmo condomínio)', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [{...sn(''), chave_lugar: `${CEP}|77|lirio campo`}])).toBe(0);
  });

  it('o próprio S/N não entra por aqui: a regra é do número', () => {
    const p = parada('mercearia lirio do campo', {}, 'S/N');
    expect(aplicar([p], [sn('lirio campo', 'confirmado', OUTRA)])).toBe(0);
  });

  it('só nome genérico ("casa", "mercearia") não liga nada', () => {
    const p = parada('Casa');
    expect(aplicar([p], [sn('casa')])).toBe(0);
    const q = parada('mercearia');
    expect(aplicar([q], [sn('mercearia')])).toBe(0);
  });

  it('porta só sugerida (um motorista longe, sem verificar) não entra', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [sn('mercearia lirio campo', 'sugestao')])).toBe(0);
  });

  it('o ponto que ele escolheu fica: arrumado, lembrado ou verificado', () => {
    for (const precisao of ['manual', 'lembrado', 'confirmado', 'estimado'] as const) {
      const p = parada('Lirio do Campo', {precisao});
      expect(aplicar([p], [sn('mercearia lirio campo')])).toBe(0);
      expect(p).toMatchObject(SHOPEE);
    }
  });

  // os 6 de antes de 23/12: a Shopee já estava no lugar, e a porta do S/N a 6 a 86 m dela
  it('a Shopee a até 150 m da porta do mesmo nome: o ponto dela fica, que é o do número', () => {
    const p = parada('Lirio do Campo', {lat: -10.9508, lng: -37.0500});
    expect(aplicar([p], [sn('mercearia lirio campo')])).toBe(0);
    expect(p).toMatchObject({lat: -10.9508, lng: -37.0500, precisao: 'planilha'});
    expect(p.emprestada).toBeUndefined();
  });

  it('a mais de 3 km do ponto da planilha, o mesmo CEP já não diz que é o mesmo lugar', () => {
    const p = parada('Lirio do Campo');
    expect(aplicar([p], [sn('mercearia lirio campo', 'confirmado', {lat: -10.9200, lng: -37.0500})])).toBe(0);
    expect(p.precisao).toBe('planilha');
  });

  it('chegou a porta própria do número depois: a do nome sai, e a de Conferir também', () => {
    const p = parada('Lirio do Campo');
    aplicar([p], [sn('mercearia lirio campo')]);
    // a porta própria entra pela aplicarCompartilhadas, que vem antes; aqui sai o que era do nome
    Object.assign(p, {lat: -10.9505, lng: -37.0505, precisao: 'confirmado'});
    expect(aplicar([p], [sn('mercearia lirio campo')], [`${CEP}|50`])).toBe(0);
    expect(p.emprestada).toBeUndefined();
    expect(p.candidatos.some(c => c.fonte === 'porta emprestada')).toBe(false);
  });

  it('pergunta à nuvem só os CEPs das abertas com número, sem porta e com nome', () => {
    const com = parada('Lirio do Campo'), semNome = parada('Casa'), entregue = parada('Aurora', {entregue: true});
    const comPorta = parada('Aurora', {texto: 'Rua Inventada Teste, 60, Aurora, Bairro Teste, CEP 49000-333'});
    const semNumero = parada('Aurora', {texto: 'Rua Inventada Teste, S/N, Aurora, Bairro Teste, CEP 49000-444'});
    expect(cepsParaONome([com, semNome, entregue, comPorta, semNumero], new Set(['49000333|60']), chaveDe, CIDADE)).toEqual([CEP]);
  });
});
