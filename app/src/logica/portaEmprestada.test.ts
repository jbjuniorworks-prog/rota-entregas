import {aplicarCompartilhadas, type PosicaoCompartilhada} from './compartilhadas';
import {haversine} from './geo';
import {criarMemoria, avisoGuardou, naEmprestada} from './memoria';
import {guardaNaMemoria} from './guarda';
import {aplicarEmprestadas, chavesAntigasDasParadas, comAsSeparadasAntigas, LIMITE_EMPRESTADA} from './portaEmprestada';
import {chaveDaParada} from './texto';
import type {Parada} from './tipos';

// Endereços inventados, no jeito dos de 21/12 (Ed. Reserva Aimoré, a 7,3 km da porta do outro S/N do CEP).
const CIDADE = 'Aracaju, SE';
const GERAL = '49000123|sn';
const chaveDe = (p: Parada) => chaveDaParada(p, CIDADE);
// a porta antiga, de outro S/N do CEP
const PORTA = {lat: -10.9500, lng: -37.0500};
// um ponto a ~200 m e outro a ~1,8 km dela
const PERTO = {lat: -10.9518, lng: -37.0500};
const LONGE = {lat: -10.9662, lng: -37.0500};

let n = 0;
const parada = (extra: Partial<Parada> = {}): Parada => ({
  id: 'p' + ++n, area: 'a', ml: null, texto: 'Rua Teste Inventada, S/N, Ed. Teste Inventado, Bairro Teste, CEP 49000-123',
  bairro: 'Bairro Teste', unidades: null, comercial: false, ...PERTO, exibido: 'Posição da planilha', precisao: 'planilha',
  fonte: 'planilha', candidatos: [], entregue: false, ...extra,
});
const porta = (chave: string, situacao: PosicaoCompartilhada['situacao'] = 'confirmado', ponto = PORTA): PosicaoCompartilhada =>
  ({chave_lugar: chave, ...ponto, situacao, motoristas: 2, minha: false});
const emprestar = (ps: Parada[], rs: PosicaoCompartilhada[]) => {
  const todos = comAsSeparadasAntigas(ps, rs, chaveDe, CIDADE);
  aplicarCompartilhadas(ps, todos, chaveDe);
  return aplicarEmprestadas(ps, todos, chaveDe, CIDADE);
};

describe('a porta antiga "CEP|sn" é só estimativa', () => {
  it('perto do ponto da planilha: o pino vai para ela, laranja, e a planilha fica em Conferir', () => {
    const p = parada();
    expect(haversine(PERTO, PORTA)).toBeLessThanOrEqual(LIMITE_EMPRESTADA);
    expect(emprestar([p], [porta(GERAL)])).toEqual({noPino: 1, soEmConferir: 0});
    expect(p).toMatchObject({...PORTA, precisao: 'emprestada', fonte: 'porta emprestada'});
    expect(p.exibido).toMatch(/^Estimado: a porta de outro endereço S\/N deste CEP, a 2\d\d m do ponto da planilha$/);
    expect(p.candidatos.map(c => c.fonte)).toEqual(['planilha', 'porta emprestada']);
    expect(p.candidatos[0]).toMatchObject(PERTO);
  });

  // a de antes de 21/12 podia estar verificada por dois motoristas: aqui ela nunca chega verificada
  it('verificada no banco, ela chega como estimativa, nunca verificada', () => {
    const p = parada();
    emprestar([p], [porta(GERAL, 'confirmado')]);
    expect(p.precisao).not.toBe('confirmado');
    expect(p.exibido).not.toMatch(/verificad/i);
  });

  it('300 m é o limite, e ele vale', () => {
    // um ponto a exatamente 300 m pela haversine
    const lat = PORTA.lat - 300 / 111_195;
    const p = parada({lat, lng: PORTA.lng});
    expect(Math.round(haversine({lat, lng: PORTA.lng}, PORTA))).toBe(300);
    expect(emprestar([p], [porta(GERAL)]).noPino).toBe(1);
  });

  it('longe do ponto da planilha: o pino fica, e ela só aparece em Conferir com a distância', () => {
    const p = parada(LONGE);
    expect(emprestar([p], [porta(GERAL)])).toEqual({noPino: 0, soEmConferir: 1});
    expect(p).toMatchObject({...LONGE, precisao: 'planilha'});
    expect(p.emprestada).toMatchObject({...PORTA});
    expect(p.emprestada!.distancia).toBeGreaterThan(1700);
    const c = p.candidatos.find(x => x.fonte === 'porta emprestada')!;
    expect(c.exibido).toBe('Só em Conferir: a porta de outro endereço S/N deste CEP, a 1,8 km do ponto da planilha');
  });

  // sem o ponto da Shopee não há com o que comparar: a busca não decide se o empréstimo é bom
  it('sem o ponto da planilha, nem perto ela vira o pino', () => {
    const p = parada({...PERTO, precisao: 'rua', fonte: 'censo', exibido: 'Pela rua'});
    expect(emprestar([p], [porta(GERAL)])).toEqual({noPino: 0, soEmConferir: 1});
    expect(p).toMatchObject({...PERTO, precisao: 'rua'});
    expect(p.candidatos.map(c => c.fonte)).toEqual(['original', 'porta emprestada']);
    expect(p.candidatos[1].exibido).toMatch(/do ponto que a busca achou$/);
  });

  it('sem posição nenhuma, a parada fica sem posição, e ela só em Conferir', () => {
    const p = parada({lat: null, lng: null, precisao: 'nao', fonte: undefined});
    emprestar([p], [porta(GERAL)]);
    expect(p.lat).toBeNull();
    expect(p.emprestada).toEqual({...PORTA, distancia: null});
    expect(p.candidatos.map(c => [c.fonte, c.exibido])).toEqual([['porta emprestada', 'Só em Conferir: a porta de outro endereço S/N deste CEP']]);
  });

  it('com a porta do próprio complemento, a antiga nem aparece', () => {
    const p = parada();
    emprestar([p], [porta(GERAL), porta('49000123|sn|ed teste inventado', 'confirmado', LONGE)]);
    expect(p).toMatchObject({...LONGE, precisao: 'confirmado'});
    expect(p.emprestada).toBeUndefined();
    expect(p.candidatos.some(c => c.fonte === 'porta emprestada')).toBe(false);
  });

  it('a escolha dele não é trocada pela emprestada', () => {
    const p = parada({...LONGE, precisao: 'manual', fonte: 'motorista'});
    emprestar([p], [porta(GERAL)]);
    expect(p).toMatchObject({...LONGE, precisao: 'manual'});
    expect(p.emprestada).toBeUndefined();
  });

  it('entregue ou "só hoje" fica como está', () => {
    const a = parada({entregue: true}), b = parada({soHoje: {lat: 1, lng: 1, exibido: '', precisao: 'planilha'}});
    expect(emprestar([a, b], [porta(GERAL)])).toEqual({noPino: 0, soEmConferir: 0});
    expect(a.precisao).toBe('planilha');
    expect(b.precisao).toBe('planilha');
  });

  it('olhar a nuvem de novo não muda nada nem repete as opções', () => {
    const p = parada();
    emprestar([p], [porta(GERAL)]);
    const antes = JSON.stringify(p);
    emprestar([p], [porta(GERAL)]);
    expect(JSON.stringify(p)).toBe(antes);
  });

  // confirmou o "Arrumar" sem mexer: a marca fica, para nenhuma gravação depois ensinar aquele ponto
  it('o pino confirmado em cima dela continua marcado como emprestado', () => {
    const p = parada();
    emprestar([p], [porta(GERAL)]);
    Object.assign(p, {precisao: 'manual', fonte: 'motorista'});
    emprestar([p], [porta(GERAL)]);
    expect(naEmprestada(p)).toBe(true);
  });
});

describe('as portas separadas antes de 21/12', () => {
  it('a separada para este complemento vira a porta dele, com a chave de hoje', () => {
    const p = parada();
    emprestar([p], [porta(GERAL), porta('49000123|sn|s n ed teste inventado', 'confirmado', LONGE)]);
    expect(p).toMatchObject({...LONGE, precisao: 'confirmado'});
    expect(p.emprestada).toBeUndefined();
  });

  // verificada só quando é do mesmo complemento: a separada de outro S/N do CEP é a porta de outro cliente
  it('a separada de outro complemento do CEP não é herdada', () => {
    const p = parada();
    emprestar([p], [porta('49000123|sn|s n outro predio teste', 'confirmado', LONGE)]);
    expect(p.precisao).not.toBe('confirmado');
    expect([p.lat, p.lng]).toEqual([PERTO.lat, PERTO.lng]);
  });

  it('a geral nunca é copiada para a chave de hoje', () => {
    const p = parada();
    const todos = comAsSeparadasAntigas([p], [porta(GERAL)], chaveDe, CIDADE);
    expect(todos.map(r => r.chave_lugar)).toEqual([GERAL]);
  });

  it('pergunta as duas chaves antigas, e só das que faltam entregar', () => {
    expect(chavesAntigasDasParadas([parada(), parada({entregue: true, texto: 'Rua Teste, S/N, Casa Azul, CEP 49000-124'})], CIDADE))
      .toEqual([GERAL, '49000123|sn|s n ed teste inventado']);
  });
});

describe('a emprestada não ensina a porta', () => {
  const memoria = () => {
    const enviadas: string[] = [];
    return {enviadas, mem: criarMemoria(guardaNaMemoria(), () => CIDADE, k => enviadas.push(k))};
  };

  it('confirmar o pino nela não guarda nem manda para a nuvem', () => {
    const {mem, enviadas} = memoria();
    const p = parada();
    emprestar([p], [porta(GERAL)]);
    expect(mem.lembrar(p)).toBe(false);
    expect(enviadas).toEqual([]);
    expect(avisoGuardou(false, p)).toBe('. Ficou só nesta rota: é a porta de outro endereço sem número, e não vira a porta deste.');
  });

  it('a 15 m dela ainda é ela; mais longe, ele mudou o lugar e guarda na chave de hoje', () => {
    const {mem, enviadas} = memoria();
    const p = parada();
    emprestar([p], [porta(GERAL)]);
    Object.assign(p, {lat: PORTA.lat - 0.0001});
    expect(mem.lembrar(p)).toBe(false);
    Object.assign(p, {lat: PORTA.lat - 0.0005});
    expect(mem.lembrar(p)).toBe(true);
    expect(enviadas).toEqual(['49000123|sn|ed teste inventado']);
  });

  it('o GPS da entrega ensina, mesmo em cima dela: é onde ele estava', () => {
    const {mem, enviadas} = memoria();
    const p = parada();
    emprestar([p], [porta(GERAL)]);
    expect(mem.lembrar(p, Date.now(), true, true)).toBe(true);
    expect(enviadas).toEqual(['49000123|sn|ed teste inventado']);
  });
});
