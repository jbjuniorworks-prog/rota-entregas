import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import XLSX from 'xlsx';
import {haversine} from './geo';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha} from './importar';
import {itensDaPlanilha} from './planilha';
import type {Estado, Parada, Ponto} from './tipos';
import {OUTRO_LUGAR_M, tirarParaDesfazer, tirarParaEntregar, voltarAoPino} from './umPacote';

const carregar = (arquivo: string) => {
  const wb = XLSX.read(readFileSync(`testes/planilhas/${arquivo}`), {type: 'buffer'});
  const e = estadoVazio();
  adicionarDaPlanilha(e, itensDaPlanilha(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: '', raw: true}), arquivo), () => false);
  e.rota = {areas: [{id: e.areaAtual, ordem: e.paradas.map(p => p.id)}]} as unknown as Estado['rota'];
  return e;
};

// A estrada do João (27/12), com nomes de teste: a P13 sem complemento e a P11 com a travessa, juntadas num pino.
const doJoao = () => {
  const e = carregar('rota-j.xlsx');
  const p = e.paradas[0];
  // a porta verificada da chave geral, a da casa da travessa
  Object.assign(p, {lat: -10.98, lng: -37.08, precisao: 'confirmado', exibido: 'Endereço verificado'});
  return {e, p};
};
const indice = (p: Parada, parada: string) => p.itens!.findIndex(it => it.stop === parada);

describe('a planilha guarda o ponto de cada pacote', () => {
  it('cada linha juntada traz o ponto dela', () => {
    const {p} = doJoao();
    expect(p.itens!.map(it => [it.stop, it.lat != null])).toEqual([['13', true], ['11', true]]);
    expect(haversine(p.itens![0] as Ponto, p.itens![1] as Ponto)).toBeGreaterThan(400);
  });
});

describe('o ✓ de um pacote da parada aberta', () => {
  it('tira só aquele pacote, logo depois dela na sequência, e a outra fica com o resto', () => {
    const {e, p} = doJoao();
    const r = tirarParaEntregar(e, p, indice(p, '11'))!;
    expect(r.q.pacotes).toEqual(['BRTESTJ0002']);
    expect(r.q.stop).toBe('11');
    expect(r.q.texto).toContain('Travessa Teste Clara');
    expect(p.pacotes).toEqual(['BRTESTJ0001']);
    expect(p.stop).toBe('13');
    expect(p.itens).toBeUndefined();
    expect(p.unidades).toBeNull();
    expect(e.paradas.indexOf(r.q)).toBe(e.paradas.indexOf(p) + 1);
    expect(e.rota!.areas[0].ordem.indexOf(r.q.id)).toBe(e.rota!.areas[0].ordem.indexOf(p.id) + 1);
  });

  it('a que fica aberta, de outra parada da Shopee e longe do pino, vai para o ponto dela', () => {
    const {e, p} = doJoao();
    const r = tirarParaEntregar(e, p, indice(p, '11'))!;
    expect(r.levadaM).toBeGreaterThan(OUTRO_LUGAR_M);
    expect(p).toMatchObject({lat: -10.9838 - 0.0000013, precisao: 'manual', fonte: 'planilha'});
    // a que sai fica onde estava, a porta da travessa
    expect(r.q).toMatchObject({lat: -10.98, lng: -37.08});
    // o pino juntado fica a um toque, em Conferir
    expect(p.candidatos[0]).toMatchObject({lat: -10.98, lng: -37.08, fonte: 'original'});
  });

  it('tirar a primeira linha passa o texto da parada para a que ficou', () => {
    const {e, p} = doJoao();
    const r = tirarParaEntregar(e, p, indice(p, '13'))!;
    expect(r.q.texto).not.toContain('Travessa');
    expect(p.texto).toContain('Travessa Teste Clara');
    expect(p.stop).toBe('11');
  });

  it('a que fica aberta com complemento deixa a porta geral de outra entrega como vizinha', () => {
    const {e, p} = doJoao();
    // os pontos colados: a regra do ponto da planilha não entra, e sobra a da porta geral
    for (const it of p.itens!) Object.assign(it, {lat: -10.98, lng: -37.08});
    tirarParaEntregar(e, p, indice(p, '13'));
    expect(p).toMatchObject({precisao: 'vizinha', precisaoAntes: 'confirmado', separada: true});
  });

  it('a mesma parada da Shopee não sai do pino, por mais longe que a planilha ponha', () => {
    const {e, p} = doJoao();
    for (const it of p.itens!) it.stop = '13';
    const r = tirarParaEntregar(e, p, 1)!;
    expect(r.levadaM).toBeNull();
    expect(p).toMatchObject({lat: -10.98, lng: -37.08});
  });

  it('com o ponto perto do pino, também não', () => {
    const {e, p} = doJoao();
    p.itens![0].lat = -10.9810;
    const r = tirarParaEntregar(e, p, 1)!;
    expect(r.levadaM).toBeNull();
    expect(p).toMatchObject({lat: -10.98, precisao: 'confirmado'});
  });

  it('a rota gravada antes, sem o ponto de cada pacote, só separa', () => {
    const {e, p} = doJoao();
    for (const it of p.itens!) { delete it.lat; delete it.lng; }
    const r = tirarParaEntregar(e, p, 1)!;
    expect(r.levadaM).toBeNull();
    expect(p).toMatchObject({lat: -10.98, precisao: 'confirmado'});
  });

  it('os pacotes da mesma porta em duas paradas (rota-g, P6 e P40) ficam juntos no lugar', () => {
    const e = carregar('rota-g.xlsx');
    const p = e.paradas.find(q => q.itens)!;
    const antes = {lat: p.lat, lng: p.lng};
    const r = tirarParaEntregar(e, p, 1)!;
    expect(r.levadaM).toBeNull();
    expect(p).toMatchObject(antes);
  });

  it('com três pacotes, a que fica com dois continua juntada e no pino', () => {
    const {e, p} = doJoao();
    p.itens!.push({...p.itens![0], tn: 'BRTESTJ0099', stop: '14'});
    p.pacotes!.push('BRTESTJ0099');
    const r = tirarParaEntregar(e, p, indice(p, '11'))!;
    expect(p.itens).toHaveLength(2);
    expect(p.unidades).toBe(2);
    expect(r.levadaM).toBeNull();
  });

  it('entregue, ou de um pacote só, não tira nada', () => {
    const {e, p} = doJoao();
    expect(tirarParaEntregar(e, e.paradas[1], 0)).toBeNull();
    p.entregue = true;
    expect(tirarParaEntregar(e, p, 0)).toBeNull();
  });
});

describe('o ✓ marcado de um pacote da parada entregue', () => {
  const entregueJunto = () => {
    const {e, p} = doJoao();
    Object.assign(p, {entregue: true, entregueEm: 1000, precisao: 'manual', portaAntes: {porta: {lat: -10.98, lng: -37.08}}, portaVerificada: true});
    return {e, p};
  };

  it('só aquele pacote volta para a lista; a parada continua entregue, com a porta que o aqui marcou', () => {
    const {e, p} = entregueJunto();
    const r = tirarParaDesfazer(e, p, indice(p, '13'))!;
    expect(r.q).toMatchObject({entregue: false, entregueEm: null, pacotes: ['BRTESTJ0001'], stop: '13'});
    expect(p).toMatchObject({entregue: true, entregueEm: 1000, pacotes: ['BRTESTJ0002'], portaVerificada: true});
    expect(p.portaAntes).toBeDefined();
    // o Desfazer da desfeita não pode tirar a porta da que continua entregue
    expect(r.q.portaAntes).toBeUndefined();
    expect(r.q.portaVerificada).toBeUndefined();
  });

  it('a desfeita, de outra parada da Shopee e longe, vai para o ponto dela', () => {
    const {e, p} = entregueJunto();
    const r = tirarParaDesfazer(e, p, indice(p, '13'))!;
    expect(r.levadaM).toBeGreaterThan(OUTRO_LUGAR_M);
    expect(r.q).toMatchObject({lat: -10.9838 - 0.0000013, precisao: 'manual', fonte: 'planilha'});
    expect(p).toMatchObject({lat: -10.98, lng: -37.08});
  });

  it('aberta, não desfaz', () => {
    const {e, p} = doJoao();
    expect(tirarParaDesfazer(e, p, 0)).toBeNull();
  });
});

describe('o desfazer volta ao pino juntado', () => {
  it('a entregue sozinha, já desfeita, volta para a parada como ela estava', () => {
    const {e, p} = doJoao();
    const antes = structuredClone(p);
    const {q} = tirarParaEntregar(e, p, indice(p, '11'))!;
    q.entregue = true;
    // ainda entregue: o desfazer da ação primeiro tira a entrega
    expect(voltarAoPino(e, p, antes, q, false)).toBe(false);
    q.entregue = false;
    expect(voltarAoPino(e, p, antes, q, false)).toBe(true);
    expect(p).toEqual(antes);
    expect(e.paradas).toHaveLength(2);
    expect(e.rota!.areas[0].ordem).not.toContain(q.id);
  });

  it('a desfeita volta para a parada entregue', () => {
    const {e, p} = doJoao();
    Object.assign(p, {entregue: true, entregueEm: 1000});
    const antes = structuredClone(p);
    const {q} = tirarParaDesfazer(e, p, 0)!;
    expect(voltarAoPino(e, p, antes, q, false)).toBe(true);
    expect(p).toEqual(antes);
    expect(e.paradas).toHaveLength(2);
  });
});
