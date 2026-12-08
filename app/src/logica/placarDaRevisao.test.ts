import {describe, expect, it} from 'vitest';
import {placarDaRevisao, type PacoteDoPlacar} from './placarDaRevisao';

// Pontos inventados. 0,009 grau de latitude dá uns 1.000 m.
const PORTA = {lat: -10.9, lng: -37.05}, SHOPEE_LONGE = {lat: -10.909, lng: -37.05}, PERTO = {lat: -10.9002, lng: -37.05};
const pac = (k: string, extra: Partial<PacoteDoPlacar> = {}): PacoteDoPlacar => ({rota_id: 'r1', chave_lugar: k, endereco: 'Rua A, ' + k,
  ...PORTA, precisao: 'confirmado', entregue_em: '2026-12-08T12:00:00Z', linha: SHOPEE_LONGE, ...extra});
const entrega = (k: string, ponto: {lat: number; lng: number}) => ({rota_id: 'r1', chave_lugar: k, ...ponto});

describe('o placar da revisão', () => {
  it('o avisado entregue na porta é a Shopee errando; entregue no ponto da Shopee, a porta errada', () => {
    const {contagem, linhas} = placarDaRevisao([pac('1'), pac('2'), pac('3')],
      [entrega('1', PERTO), entrega('2', SHOPEE_LONGE), entrega('3', {lat: -10.95, lng: -37.05})]);
    expect(linhas.map(l => [l.chave, l.resultado])).toEqual([['1', 'aviso-shopee-errou'], ['2', 'aviso-porta-errada'], ['3', 'aviso-nenhum']]);
    expect(contagem['aviso-shopee-errou']).toBe(1);
  });

  it('sem aviso, a entrega longe da porta é a porta errada que passou', () => {
    const {linhas} = placarDaRevisao([pac('1', {linha: PERTO}), pac('2', {linha: PERTO})], [entrega('1', PORTA), entrega('2', SHOPEE_LONGE)]);
    expect(linhas.map(l => [l.resultado, l.doPino])).toEqual([['porta-certa', 0], ['porta-errada-sem-aviso', 1001]]);
  });

  it('na primeira vez o pino é o da Shopee, e o placar diz se ela acertou', () => {
    const {linhas} = placarDaRevisao([pac('1', {precisao: 'planilha', ...SHOPEE_LONGE}), pac('2', {precisao: 'planilha', ...SHOPEE_LONGE})],
      [entrega('1', SHOPEE_LONGE), entrega('2', PORTA)]);
    expect(linhas.map(l => l.resultado)).toEqual(['primeira-shopee-certa', 'primeira-shopee-errada']);
  });

  it('a entrega numa entrada separada conta para o endereço; sem ponto da Shopee, sem passagem ou não entregue, não conta', () => {
    const {linhas} = placarDaRevisao([pac('1'), pac('2', {linha: null}), pac('3'), pac('4', {entregue_em: null}), pac('1')],
      [entrega('1|casa azul', PERTO), entrega('2', PERTO), entrega('4', PERTO)]);
    expect(linhas.map(l => [l.chave, l.resultado])).toEqual([['1', 'aviso-shopee-errou']]);
  });
});
