import {numerosDaShopee} from './paradasDaShopee';
import type {Parada} from './tipos';

// O cartão de um pino com muitas entregas (Luan, 01/12: "nessa rota vai ter uns quarenta pacotes num pino só,
// tem que botar uma barra de rolagem para a gente ver qual quer dar baixa e qual não"; e "caiu quinze para a
// parada 1 mais trinta para a parada 2, como ficaria"). Visto e aprovado por eles na página de 01/12: a lista
// aberta, rolando, e no alto uma barra com as paradas da Shopee (Todas, P1, P2), cada uma com quantas faltam.

// A partir de tantas entregas no pino, o cartão vira a lista. Até três, a lista já abria sozinha.
export const LISTA_A_PARTIR = 4;
// Ou a partir de tantos endereços diferentes no pino (dono, 02/12: os que se cobrem viraram um pino só; num
// condomínio, sete endereços eram sete cartões inteiros, um embaixo do outro). Dois cabem como cartões.
export const ENDERECOS_EM_LISTA = 3;

export interface GrupoDaShopee {
  // o número da parada da Shopee; ADS: as entregas com pacote a mais; vazio: sem parada
  stop: string;
  rotulo: string;
  ps: Parada[];
  faltam: number;
}

// A parada da Shopee de cada entrega: a dela, ou a primeira dos pacotes juntados nela.
const stopDe = (p: Parada) => p.stop || numerosDaShopee([p])[0] || '';

export const ADS = 'ADS';

// Os pacotes a mais (ADS) de uma entrega, pelo índice em itens. A ADS com o mesmo endereço escrito de uma entrega
// numerada entra nela na leitura (importar.ts), e nada no cartão dizia qual era (Luan, 29/12: "devia ter um
// circulozinho também para o ADS, para a gente saber qual é o adicionado"; ela pode vir com outro endereço).
// Vazio: nenhum. null: a entrega inteira é ADS.
export function pacotesAMais(p: Parada): number[] | null {
  if (!p.adicional) return [];
  const itens = p.itens;
  if (!itens || itens.length < 2) return null;
  const is = itens.flatMap((x, i) => x.adicional ? [i] : []);
  return is.length && is.length < itens.length ? is : null;
}

export function gruposDaShopee(ps: Parada[]): GrupoDaShopee[] {
  const porStop = new Map<string, Parada[]>();
  for (const p of ps) {
    const s = stopDe(p);
    // a ADS sozinha fica só na aba dela
    if (!s && p.adicional) continue;
    porStop.set(s, [...(porStop.get(s) || []), p]);
  }
  // em ordem de parada; as sem número no fim
  const grupos = [...porStop].sort(([a], [b]) => (a ? +a : Infinity) - (b ? +b : Infinity)).map(([stop, lista]) => ({
    stop,
    rotulo: stop ? `P${stop}` : 'Sem parada',
    ps: lista,
    faltam: lista.filter(p => !p.entregue).length,
  }));
  // e a aba ADS por último, também com a juntada numa parada numerada, que continua na aba dela. Conta os pacotes a
  // mais que faltam: é o que ele procura nela.
  const aMais = ps.filter(p => p.adicional);
  if (aMais.length) grupos.push({stop: ADS, rotulo: ADS, ps: aMais,
    faltam: aMais.filter(p => !p.entregue).reduce((n, p) => n + (pacotesAMais(p)?.length ?? 1), 0)});
  return grupos;
}
