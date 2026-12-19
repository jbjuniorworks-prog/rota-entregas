import {CORES} from './rotulos';
import type {Area, Parada} from './tipos';

// Cada planilha com a sua cor (dono, 19/12). O Pedro carregou a dele, a do João e a do José no mesmo celular e
// deu uma cor a cada uma à mão, criando áreas: com três P1, a cor do círculo é o que diz de qual rota é. A cor
// vem da planilha e não de uma área nova, porque a área decide a ordem da rota (uma inteira, depois a outra):
// medido nas planilhas reais em 19/12, uma área por planilha deixava a rota 13% mais longa em 31 dias de várias
// planilhas juntas. Assim a rota continua a mesma, e só o pino e o número do cartão mudam de cor.
//
// A primeira planilha de cada área fica com a cor da área; as outras pegam as cores que nenhuma área usa. A
// área de um círculo desenhado no mapa fica com a cor do círculo, que é a que ele está seguindo.
export type Paleta = ReadonlyMap<string, string>;

const chave = (area: string, rota: string) => area + '\n' + rota;

export function paletaDasPlanilhas(areas: Area[], paradas: Parada[]): Paleta {
  const porArea = new Map<string, string[]>();
  for (const p of paradas) {
    if (!p.rota) continue;
    const l = porArea.get(p.area) || [];
    if (!l.includes(p.rota)) porArea.set(p.area, [...l, p.rota]);
  }
  const usadas = new Set(areas.map(a => a.cor));
  const livres = CORES.map(c => c[1]).filter(c => !usadas.has(c));
  const out = new Map<string, string>();
  let k = 0;
  for (const a of areas) {
    const rotas = porArea.get(a.id) || [];
    if (a.circulo || rotas.length < 2) continue;
    rotas.forEach((r, i) => out.set(chave(a.id, r), i === 0 || !livres.length ? a.cor : livres[k++ % livres.length]));
  }
  return out;
}

// A digitada ou colada, sem planilha, fica com a cor da área.
export const corNaPaleta = (paleta: Paleta, area: Area, p: Pick<Parada, 'rota'>): string =>
  (p.rota && paleta.get(chave(area.id, p.rota))) || area.cor;

// Quantas planilhas a rota tem, para o resumo da leitura dizer que cada uma tem a sua cor.
export const planilhasNaRota = (paradas: Parada[]): number => new Set(paradas.map(p => p.rota).filter(Boolean)).size;
