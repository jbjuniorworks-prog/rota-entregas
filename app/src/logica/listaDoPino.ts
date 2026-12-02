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
  // o número da parada da Shopee; vazio: a entrega a mais, sem número (ADS) ou sem parada
  stop: string;
  rotulo: string;
  ps: Parada[];
  faltam: number;
}

// A parada da Shopee de cada entrega: a dela, ou a primeira dos pacotes juntados nela.
const stopDe = (p: Parada) => p.stop || numerosDaShopee([p])[0] || '';

export function gruposDaShopee(ps: Parada[]): GrupoDaShopee[] {
  const porStop = new Map<string, Parada[]>();
  for (const p of ps) {
    const s = stopDe(p);
    porStop.set(s, [...(porStop.get(s) || []), p]);
  }
  // em ordem de parada; as sem número no fim
  return [...porStop].sort(([a], [b]) => (a ? +a : Infinity) - (b ? +b : Infinity)).map(([stop, lista]) => ({
    stop,
    rotulo: stop ? `P${stop}` : lista.some(p => p.adicional) ? 'ADS' : 'Sem parada',
    ps: lista,
    faltam: lista.filter(p => !p.entregue).length,
  }));
}
