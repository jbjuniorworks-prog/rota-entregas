import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import XLSX from 'xlsx';
import {operacoesDaPlanilha} from './fila';
import {itensDaPlanilha} from './planilha';
import {pacotesDaPlanilha, revisarRota, type PacoteParaRevisar} from './revisaoDaRota';

// Dados inventados. O desenho do "outro cliente" é o do 107 dos Náufragos (06/12): dois clientes no mesmo número.
const K = '49000100|107';
const PORTA = {lat: -10.9, lng: -37.05}, LONGE = {lat: -10.93, lng: -37.05};
const pac = (endereco: string, extra: Partial<PacoteParaRevisar> = {}): PacoteParaRevisar => ({chave_lugar: K, endereco, bairro: 'Centro', cep: '49000-100',
  lat: PORTA.lat, lng: PORTA.lng, precisao: 'confirmado', entregue_em: null, parada: 1, ...extra});
const antiga = (endereco: string) => ({chave_lugar: K, endereco, bairro: 'Centro', cep: '49000-100'});

describe('a revisão da rota do dia', () => {
  it('o número com outra entrada separada longe pede o olho para a entrada sem porta própria', () => {
    const portas = new Map([[K, PORTA], [K + '|borracharia do ze', LONGE]]);
    const {itens} = revisarRota([pac('Rua A, 107, Casa azul', {parada: 4})], portas, [antiga('Rua A, 107, Borracharia do Zé')], 'Aracaju', null);
    expect(itens.map(i => [i.motivo, i.complemento, i.entrada, i.paradas, i.outros])).toEqual([
      ['outro-cliente', 'casa azul', K + '|casa azul', [4], [{complemento: 'borracharia do ze', metros: 3336}]],
    ]);
  });

  it('não pede nada quando a entrada de hoje já tem a porta dela, ou quando a outra fica no mesmo ponto', () => {
    const comPropria = new Map([[K, PORTA], [K + '|borracharia do ze', LONGE], [K + '|casa azul', PORTA]]);
    expect(revisarRota([pac('Rua A, 107, Casa azul')], comPropria, [antiga('Rua A, 107, Borracharia do Zé')], 'Aracaju', null).itens).toEqual([]);
    const pertinho = new Map([[K, PORTA], [K + '|borracharia do ze', {lat: PORTA.lat + 0.0001, lng: PORTA.lng}]]);
    expect(revisarRota([pac('Rua A, 107, Casa azul')], pertinho, [antiga('Rua A, 107, Borracharia do Zé')], 'Aracaju', null).itens).toEqual([]);
  });

  it('a entrega que é ela mesma a separada não avisa contra si', () => {
    const portas = new Map([[K, PORTA], [K + '|borracharia do ze', LONGE]]);
    expect(revisarRota([pac('Rua A, 107, Borracharia do Zé')], portas, [antiga('Rua A, 107, Borracharia do Zé')], 'Aracaju', null).itens).toEqual([]);
  });

  it('sem porta é a primeira vez; com o pino da planilha a mais de 10 km do CEP, vem antes', () => {
    const censo = {ceps: [49000100], lats: [PORTA.lat * 1e6], lngs: [PORTA.lng * 1e6]};
    const {itens} = revisarRota([
      pac('Rua A, 107', {parada: 2, precisao: 'planilha'}),
      pac('Rua A, 300', {chave_lugar: '49000100|300', parada: 1, precisao: 'planilha', lat: -11.05, lng: -37.05}),
    ], new Map(), [], 'Aracaju', censo);
    expect(itens.map(i => [i.motivo, i.paradas, i.metros])).toEqual([['longe-do-cep', [1], 16679], ['sem-porta', [2], null]]);
  });

  it('sem chave vem primeiro; a entregue não entra; o mesmo endereço e complemento é um item só', () => {
    const {itens, abertas} = revisarRota([
      pac('Rua A, 107', {parada: 3}), pac('Rua A, 107', {parada: 2}), pac('Rua A, 107', {parada: 3}),
      pac('Rua Sem Número', {chave_lugar: null, parada: 9}),
      pac('Rua A, 500', {chave_lugar: '49000100|500', entregue_em: '2026-12-07T12:00:00Z'}),
    ], new Map(), [], 'Aracaju', null);
    expect(abertas).toBe(4);
    expect(itens.map(i => [i.motivo, i.paradas, i.pacotes])).toEqual([['sem-chave', [9], 1], ['sem-porta', [2, 3], 3]]);
  });

  it('a porta a mais de 500 m do ponto da Shopee pede o olho; a 400 m, ou sem o ponto, não', () => {
    const portas = new Map([[K, PORTA]]);
    const so = (linha: PacoteParaRevisar['linha']) => revisarRota([pac('Rua A, 107', {parada: 7, linha})], portas, [], 'Aracaju', null).itens;
    expect(so(LONGE).map(i => [i.motivo, i.paradas, i.metros, i.shopee])).toEqual([['longe-da-shopee', [7], 3336, LONGE]]);
    expect(so({lat: PORTA.lat - 0.0036, lng: PORTA.lng})).toEqual([]);
    expect(so(null)).toEqual([]);
  });

  it('a planilha escolhida no Admin tem as mesmas chaves que o celular manda, e o ponto dela como o da Shopee', () => {
    const wb = XLSX.read(readFileSync('testes/planilhas/rota-a.txt'), {type: 'buffer'});
    const itens = itensDaPlanilha(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: '', raw: true}), 'rota-a.txt');
    const doCelular = (operacoesDaPlanilha(itens, () => 'r', 'Aracaju')[0] as any).pacotes;
    const daTela = pacotesDaPlanilha(itens, 'Aracaju');
    expect(daTela.map(p => p.chave_lugar)).toEqual(doCelular.map((p: any) => p.chave_lugar));
    expect(daTela.map(p => p.linha)).toEqual(doCelular.map((p: any) => p.linha));
    expect(daTela.map(p => p.parada)).toEqual(doCelular.map((p: any) => p.parada));
  });
});
