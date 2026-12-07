import {describe, expect, it} from 'vitest';
import {montarHistorico, type DadosDoHistorico} from './historicoDoLugar';

// Dados inventados. O desenho é o do caso de 06/12: um número, dois clientes, e a porta verificada de um deles.
const CHAVE = '49000100|107';
const PORTA = {lat: -10.9, lng: -37.05};
const LONGE = {lat: -10.93, lng: -37.05};
const dados = (extra: Partial<DadosDoHistorico> = {}): DadosDoHistorico => ({
  chave: CHAVE, cidade: 'Aracaju', porta: PORTA, marcas: [], passagens: [], pacotes: [], rotas: [], comentarios: [],
  nomes: {m1: 'Pedro', m2: 'Ana'}, ...extra,
});

describe('o histórico de um endereço', () => {
  it('cada entrega traz o complemento da planilha, e complementos diferentes ficam à vista', () => {
    const h = montarHistorico(dados({
      rotas: [{id: 'r1', motorista_id: 'm1', dia: '2026-10-30'}, {id: 'r2', motorista_id: 'm2', dia: '2026-12-06'}],
      pacotes: [
        {rota_id: 'r1', endereco: 'Rua A, 107, Borracharia do Zé', bairro: 'Centro', entregue_em: '2026-10-30T13:00:00Z', ...PORTA},
        {rota_id: 'r2', endereco: 'Rua A, 107, Ao lado da loja azul', bairro: 'Centro', entregue_em: '2026-12-06T15:00:00Z', ...LONGE},
      ],
    }));
    expect(h.entregas).toEqual([
      {dia: '2026-12-06', quem: 'Ana', complemento: 'lado da loja azul', pacotes: 1, metros: 3336, ponto: LONGE},
      {dia: '2026-10-30', quem: 'Pedro', complemento: 'borracharia do ze', pacotes: 1, metros: 0, ponto: PORTA},
    ]);
    expect(h.complementos).toEqual(['lado da loja azul', 'borracharia do ze']);
  });

  it('os pacotes da mesma rota e do mesmo complemento são uma entrega só', () => {
    const p = {rota_id: 'r1', endereco: 'Rua A, 107, Casa', bairro: 'Centro', entregue_em: '2026-10-30T13:00:00Z', ...PORTA};
    const h = montarHistorico(dados({rotas: [{id: 'r1', motorista_id: 'm1', dia: '2026-10-30'}], pacotes: [p, p, {...p, entregue_em: null}]}));
    expect(h.entregas).toHaveLength(1);
    expect(h.entregas[0].pacotes).toBe(2);
  });

  it('a marca numa porta de complemento diz de qual complemento é, e a distância da porta do número', () => {
    const h = montarHistorico(dados({marcas: [
      {chave_lugar: CHAVE, motorista_id: 'm1', criado_em: '2026-10-30T13:00:00Z', ...PORTA},
      {chave_lugar: CHAVE + '|ao lado da loja azul', motorista_id: 'm2', criado_em: '2026-12-06T15:00:00Z', pendente: true, ...LONGE},
    ]}));
    expect(h.marcas.map(m => [m.quem, m.complemento, m.metros, m.estado])).toEqual([
      ['Ana', 'ao lado da loja azul', 3336, 'esperando decisão'],
      ['Pedro', '', 0, ''],
    ]);
  });

  it('sem porta na nuvem, não inventa distância; conta apagada não some', () => {
    const h = montarHistorico(dados({porta: null, passagens: [{motorista_id: 'm9', criado_em: '2026-12-01T10:00:00Z', precisao_m: 12, recusada: true, ...LONGE}]}));
    expect(h.passagens).toEqual([{quem: 'Conta apagada', quando: '2026-12-01T10:00:00Z', metros: null, precisao: 12, estado: 'recusada', ponto: LONGE}]);
  });
});
