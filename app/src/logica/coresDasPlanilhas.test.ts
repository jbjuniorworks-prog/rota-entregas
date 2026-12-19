import {describe, expect, it} from 'vitest';
import {corNaPaleta, paletaDasPlanilhas} from './coresDasPlanilhas';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha} from './importar';
import type {ItemPlanilha} from './planilha';
import type {Area, Parada} from './tipos';

const VERDE = '#16a34a', AMARELO = '#ca8a04', ROXO = '#9333ea', AZUL = '#2563eb';
const area = (id: string, cor: string, extra: Partial<Area> = {}): Area => ({id, nome: id, cor, prazo: '', ...extra});
const parada = (id: string, areaId: string, rota?: string) => ({id, area: areaId, ...(rota ? {rota} : {})}) as Parada;
const corDe = (areas: Area[], paradas: Parada[], id: string) => {
  const p = paradas.find(x => x.id === id)!;
  return corNaPaleta(paletaDasPlanilhas(areas, paradas), areas.find(a => a.id === p.area)!, p);
};

describe('a cor de cada planilha', () => {
  it('uma planilha só fica com a cor da área', () => {
    const areas = [area('v', VERDE)], ps = [parada('1', 'v', 'AT1'), parada('2', 'v', 'AT1')];
    expect(corDe(areas, ps, '2')).toBe(VERDE);
  });

  it('a segunda planilha na mesma área pega a primeira cor livre, e a primeira fica com a da área', () => {
    const areas = [area('v', VERDE)], ps = [parada('1', 'v', 'AT1'), parada('2', 'v', 'AT2')];
    expect(corDe(areas, ps, '1')).toBe(VERDE);
    expect(corDe(areas, ps, '2')).toBe(AMARELO);
  });

  it('a cor de outra área não é dada a uma planilha', () => {
    const areas = [area('v', VERDE), area('a', AMARELO)];
    const ps = [parada('1', 'v', 'AT1'), parada('2', 'v', 'AT2'), parada('3', 'a', 'AT3')];
    expect(corDe(areas, ps, '2')).toBe(ROXO);
  });

  it('a entrega digitada, sem planilha, fica com a cor da área mesmo com duas planilhas nela', () => {
    const areas = [area('v', VERDE)], ps = [parada('1', 'v', 'AT1'), parada('2', 'v', 'AT2'), parada('3', 'v')];
    expect(corDe(areas, ps, '3')).toBe(VERDE);
  });

  it('a entrega digitada antes da planilha não conta como planilha: a única fica com a cor da área', () => {
    const areas = [area('v', VERDE)], ps = [parada('1', 'v'), parada('2', 'v', 'AT1')];
    expect(corDe(areas, ps, '2')).toBe(VERDE);
  });

  it('o círculo desenhado no mapa fica com a cor dele, com quantas planilhas tiver', () => {
    const areas = [area('c', AZUL, {circulo: true})], ps = [parada('1', 'c', 'AT1'), parada('2', 'c', 'AT2')];
    expect(corDe(areas, ps, '2')).toBe(AZUL);
  });

  it('uma área por planilha, como o Pedro fez à mão, mantém a cor de cada área', () => {
    const areas = [area('v', VERDE), area('az', AZUL)], ps = [parada('1', 'v', 'AT1'), parada('2', 'az', 'AT2')];
    expect(corDe(areas, ps, '2')).toBe(AZUL);
  });

  it('duas áreas com duas planilhas cada não repetem a cor nova', () => {
    const areas = [area('v', VERDE), area('az', AZUL)];
    const ps = [parada('1', 'v', 'AT1'), parada('2', 'v', 'AT2'), parada('3', 'az', 'AT3'), parada('4', 'az', 'AT4')];
    expect(corDe(areas, ps, '4')).not.toBe(corDe(areas, ps, '2'));
  });
});

describe('o resumo da leitura', () => {
  const planilha = (at: string, rua: string): ItemPlanilha[] => [1, 2].map(i => ({
    texto: `${rua}, ${i}, Aracaju`, lat: -10.9 + i * 0.0003, lng: -37.06, aproximada: false, ml: null, cidade: 'Aracaju', bairro: 'Bairro Teste',
    endereco: `${rua}, ${i}`, cep: null, tn: `${at}-${i}`, at, parada: String(i), arquivo: at + '.xlsx',
  }));
  const ler = (e: ReturnType<typeof estadoVazio>, itens: ItemPlanilha[]) => adicionarDaPlanilha(e, itens, () => false).resumo;

  it('diz quantas planilhas a rota tem quando chega mais uma', () => {
    const e = estadoVazio();
    expect(ler(e, planilha('AT1', 'Rua Teste Um')).planilhas).toBeUndefined();
    expect(ler(e, planilha('AT2', 'Rua Teste Dois')).planilhas).toBe(2);
  });

  it('a mesma planilha lida de novo não repete o aviso', () => {
    const e = estadoVazio();
    ler(e, [...planilha('AT1', 'Rua Teste Um'), ...planilha('AT2', 'Rua Teste Dois')]);
    expect(ler(e, planilha('AT2', 'Rua Teste Dois')).planilhas).toBeUndefined();
  });
});
