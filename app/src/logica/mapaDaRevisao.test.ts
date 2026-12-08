import {describe, expect, it} from 'vitest';
import {COR_ENTREGUE, COR_FALTA, mapaDaRevisao, type PontoDaRota} from './mapaDaRevisao';

const rota: PontoDaRota[] = [
  {lat: -10.90, lng: -37.00, endereco: 'Rua Inventada, 1', parada: 1, entregue: true},
  {lat: -10.95, lng: -37.05, endereco: 'Rua Inventada, 2', parada: 2, entregue: false},
  {lat: -10.951, lng: -37.05, endereco: 'Rua Inventada, 3', parada: 3, entregue: false},
  {lat: -10.80, lng: -37.10, endereco: 'Rua Inventada, 4', parada: 4, entregue: true},
  {lat: -10.952, lng: -37.051, endereco: 'Rua Inventada, 5', parada: 5, entregue: true},
  {lat: -10.70, lng: -37.20, endereco: 'Rua Inventada, 6', parada: null, entregue: false},
];
const item = {endereco: 'Rua Inventada, 2', paradas: [2], pino: {lat: -10.95, lng: -37.05}, shopee: {lat: -10.95, lng: -37.05}, porta: null};

describe('o mapa de um endereço da revisão', () => {
  it('mostra a rota inteira em volta: as entregues com o visto, as que faltam com o número da parada', () => {
    const m = mapaDaRevisao(item, rota);
    const outras = m.pontos.filter(p => !m.foco.includes(p));
    expect(outras.map(p => p.rotulo)).toEqual(['✓', '3', '✓', '✓', '·']);
    expect(outras.map(p => p.cor)).toEqual([COR_ENTREGUE, COR_FALTA, COR_ENTREGUE, COR_ENTREGUE, COR_FALTA]);
    expect(outras[0].texto).toBe('P1 · Rua Inventada, 1 · entregue');
  });

  it('o próprio endereço aparece só como o S, uma vez', () => {
    const m = mapaDaRevisao(item, rota);
    expect(m.foco.map(p => p.rotulo)).toEqual(['S']);
    expect(m.pontos.filter(p => p.texto.includes('Rua Inventada, 2'))).toHaveLength(1);
  });

  it('o quadro abre no endereço e nas três vizinhas mais perto, não na rota inteira', () => {
    const m = mapaDaRevisao(item, rota);
    expect(m.enquadrar.map(p => p.texto.split(' · ')[0])).toEqual(['O ponto da Shopee', 'P3', 'P5', 'P1']);
  });

  it('o pino da rota longe do ponto da Shopee e a porta do número aparecem os três', () => {
    const m = mapaDaRevisao({...item, pino: {lat: -10.96, lng: -37.05}, porta: {lat: -10.97, lng: -37.05}}, rota);
    expect(m.foco.map(p => p.rotulo)).toEqual(['R', 'S', 'P']);
  });
});
