import {readFileSync} from 'node:fs';
import XLSX from 'xlsx';
import {avisoDoMovimento, envelhecer, fotoDoAviso, voltarAviso} from './avisoDaRota';
import {estadoVazio} from './guarda';
import {adicionarDaPlanilha} from './importar';
import {itensDaPlanilha} from './planilha';
import type {Rota} from './tipos';

const ler = (arq: string) => {
  const wb = XLSX.read(readFileSync(arq), {type: 'buffer'});
  return itensDaPlanilha(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header: 1, defval: '', raw: true}), arq.split('/').pop()!);
};

const rota = (extra: Partial<Rota> = {}): Rota => ({areas: [], dur: 0, dist: 0, mlDur: 0, mlDist: 0, porRuas: true, quando: 1000, ...extra});

// um movimento de pino: a foto antes, as marcas ligadas, e o que o Desfazer dele guarda
function mover(r: Rota, muito: boolean) {
  const foto = fotoDoAviso(r);
  envelhecer(r, muito);
  return avisoDoMovimento(foto, r);
}

describe('o aviso de rota velha no Desfazer de um movimento', () => {
  it('desfeito o único movimento, as marcas voltam como estavam', () => {
    const r = rota();
    const a = mover(r, true);
    expect(r).toMatchObject({desatualizada: true, mudouMuito: true});
    expect(voltarAviso(r, a)).toBe(true);
    expect(!!r.desatualizada).toBe(false);
    expect(!!r.mudouMuito).toBe(false);
  });
  it('a rota já velha antes do movimento continua velha depois do Desfazer', () => {
    const r = rota({desatualizada: true});
    const a = mover(r, true);
    expect(voltarAviso(r, a)).toBe(true);
    expect(r.desatualizada).toBe(true);
    expect(!!r.mudouMuito).toBe(false);
  });
  it('outra mudança depois do movimento: o Desfazer não apaga o aviso dela', () => {
    const r = rota();
    const a = mover(r, true);
    envelhecer(r, false);
    expect(voltarAviso(r, a)).toBe(false);
    expect(r).toMatchObject({desatualizada: true, mudouMuito: true});
  });
  it('desfeitos na ordem contrária, os dois movimentos voltam a rota ao começo', () => {
    const r = rota();
    const primeiro = mover(r, false), segundo = mover(r, true);
    expect(voltarAviso(r, segundo)).toBe(true);
    expect(r).toMatchObject({desatualizada: true});
    expect(!!r.mudouMuito).toBe(false);
    expect(voltarAviso(r, primeiro)).toBe(true);
    expect(!!r.desatualizada).toBe(false);
  });
  it('desfeito o primeiro com o segundo ainda de pé: fica o aviso', () => {
    const r = rota();
    const primeiro = mover(r, true);
    mover(r, false);
    expect(voltarAviso(r, primeiro)).toBe(false);
    expect(r).toMatchObject({desatualizada: true, mudouMuito: true});
  });
  it('a rota montada de novo no meio: o Desfazer não mexe nas marcas da nova', () => {
    const velha = rota();
    const a = mover(velha, true);
    const nova = rota({quando: 2000, mexidas: a!.depois});
    envelhecer(nova, true);
    nova.mexidas = a!.depois;
    expect(voltarAviso(nova, a)).toBe(false);
    expect(nova).toMatchObject({desatualizada: true, mudouMuito: true});
  });
  it('uma planilha nova depois do movimento: o Desfazer não apaga o aviso dela', () => {
    const e = estadoVazio();
    adicionarDaPlanilha(e, ler('testes/planilhas/rota-a.txt'), () => false);
    e.rota = rota();
    const a = mover(e.rota, false);
    adicionarDaPlanilha(e, ler('testes/planilhas/rota-b.xlsx'), () => false);
    expect(voltarAviso(e.rota, a)).toBe(false);
    expect(e.rota.desatualizada).toBe(true);
  });
  it('sem rota, ou sem o que voltar, não faz nada', () => {
    expect(voltarAviso(null, undefined)).toBe(false);
    expect(voltarAviso(rota(), undefined)).toBe(false);
    expect(avisoDoMovimento(null, rota())).toBeUndefined();
  });
});
