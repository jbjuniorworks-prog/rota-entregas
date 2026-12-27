import {describe, expect, it} from 'vitest';
import {type ComentarioAntigo, type MarcaAntiga, type PassagemAntiga, planoDasSnAntigas} from './snMesmoEndereco';
import {chaveLugar} from './texto';

// O S/N do Luan (27/12), com nomes de teste: entregue em 09/12, com a passagem e a marca do mesmo Entreguei aqui na
// chave antiga, e o comentário um minuto depois.
const ANTIGA = '49099100|sn';
const LUAN = 'luan', JOAO = 'joao';
const ENDERECO = 'Avenida Teste Inventada, S/N, Mandar zap antes, Bairro Teste, CEP 49099-100';
const OUTRO = 'Avenida Teste Inventada, S/N, Casa amarela da esquina, Bairro Teste, CEP 49099-100';
const PONTO = {lat: -11.05729, lng: -37.110605};
const chave = (p: PassagemAntiga) => chaveLugar(p.endereco!, 'Bairro Teste', '');

const passagem = (x: Partial<PassagemAntiga> = {}): PassagemAntiga => ({id: 1, chave_lugar: ANTIGA, motorista_id: LUAN, dia: '2026-12-09', ...PONTO, endereco: ENDERECO, ...x});
const marca = (x: Partial<MarcaAntiga> = {}): MarcaAntiga => ({id: 10, chave_lugar: ANTIGA, motorista_id: LUAN, criado_em: '2026-12-09T13:26:00Z', ...PONTO, ...x});
const comentario = (x: Partial<ComentarioAntigo> = {}): ComentarioAntigo => ({id: 20, chave_lugar: ANTIGA, motorista_id: LUAN, criado_em: '2026-12-09T13:27:00Z', ...x});
const plano = (ps: PassagemAntiga[], ms: MarcaAntiga[] = [], cs: ComentarioAntigo[] = [], comPorta = new Set<string>()) => planoDasSnAntigas(ps, ms, cs, chave, comPorta);

describe('a porta antiga de um S/N vai para o endereço que a entregou', () => {
  it('a premissa: o endereço do Luan dá a chave nova do "-"', () => {
    expect(chave(passagem())).toBe('49099100|sn|-');
  });

  it('a passagem, a marca do mesmo Entreguei aqui e o comentário do dia vão para a chave nova', () => {
    const r = plano([passagem()], [marca()], [comentario()]);
    expect(r.passagens).toEqual([{id: 1, nova: '49099100|sn|-'}]);
    expect(r.marcas).toEqual([{id: 10, nova: '49099100|sn|-'}]);
    expect(r.comentarios).toEqual([{id: 20, nova: '49099100|sn|-'}]);
  });

  it('a marca de outro motorista, de outro dia ou de outro ponto fica', () => {
    const r = plano([passagem()], [marca({id: 11, motorista_id: JOAO}), marca({id: 12, criado_em: '2026-12-10T13:00:00Z'}), marca({id: 13, lat: PONTO.lat + 0.0005})]);
    expect(r.marcas).toEqual([]);
    expect(r.ficam['marca sem a passagem da mesma entrega']).toBe(3);
  });

  it('o dia da marca é o de Maceió: a das 22h é do mesmo dia da passagem', () => {
    const r = plano([passagem()], [marca({criado_em: '2026-12-10T01:00:00Z'})]);
    expect(r.marcas).toHaveLength(1);
  });

  it('passagens do mesmo endereço em lugares diferentes: a porta é dúvida, nada vai', () => {
    const r = plano([passagem(), passagem({id: 2, motorista_id: JOAO, lat: PONTO.lat + 0.001})], [marca()]);
    expect(r.passagens).toEqual([]);
    expect(r.marcas).toEqual([]);
    expect(r.ficam['passagens do mesmo endereço em lugares diferentes']).toBe(2);
  });

  it('a chave nova que já tem porta não recebe a antiga', () => {
    const r = plano([passagem()], [marca()], [], new Set(['49099100|sn|-']));
    expect(r.passagens).toEqual([]);
    expect(r.marcas).toEqual([]);
  });

  it('cada passagem vai para a chave do endereço dela', () => {
    const r = plano([passagem(), passagem({id: 2, motorista_id: JOAO, endereco: OUTRO, lat: -11.06, lng: -37.12})]);
    expect(r.passagens.map(x => x.nova)).toEqual(['49099100|sn|-', '49099100|sn|casa amarela esquina']);
  });

  it('o comentário de um dia com entregas de dois endereços do mesmo motorista fica', () => {
    const r = plano([passagem(), passagem({id: 2, endereco: OUTRO, lat: -11.06, lng: -37.12})], [], [comentario()]);
    expect(r.comentarios).toEqual([]);
    expect(r.ficam['comentário de um dia com entregas de endereços diferentes']).toBe(1);
  });

  it('passagem recusada, sem endereço ou de chave que não é a antiga não vai', () => {
    const r = plano([passagem({recusada: true}), passagem({id: 2, endereco: null}), passagem({id: 3, chave_lugar: '49099100|sn|-'})]);
    expect(r.passagens).toEqual([]);
    expect(r.ficam).toMatchObject({'passagem recusada': 1, 'passagem sem endereço': 1});
  });
});
