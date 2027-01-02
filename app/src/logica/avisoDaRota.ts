import type {Rota} from './tipos';

// O aviso de rota velha do cartão (TelaRota) sai de duas marcas da rota: `desatualizada` e `mudouMuito`. Mover um pino
// as liga. O Desfazer do movimento devolvia o pino e deixava as marcas: o cartão dizia "o pino para onde estava" em cima
// e "uma posição mudou muito" embaixo, com o "Refazer a rota" que sem rede deixa a rota em linha reta (revisão de 01/01).
//
// `mexidas` conta cada vez que as marcas mudam. O Desfazer só devolve as marcas de antes se a rota é a mesma (`quando`)
// e nada mexeu nelas depois do movimento dele; senão fica o aviso, como antes. Devolvidas, a contagem volta junto, e o
// Desfazer do movimento anterior pode devolver as dele.

export interface AvisoAntes {
  quando: number;
  antes: number;
  depois: number;
  desatualizada: boolean;
  mudouMuito: boolean;
}

type Foto = Omit<AvisoAntes, 'depois'>;

export function envelhecer(r: Rota, muito: boolean) {
  r.desatualizada = true;
  if (muito) r.mudouMuito = true;
  r.mexidas = (r.mexidas ?? 0) + 1;
}

/** As marcas da rota antes de um movimento. */
export function fotoDoAviso(r: Rota | null | undefined): Foto | null {
  return r ? {quando: r.quando, antes: r.mexidas ?? 0, desatualizada: !!r.desatualizada, mudouMuito: !!r.mudouMuito} : null;
}

/** O que o Desfazer do movimento guarda: a foto de antes, com a contagem que o movimento deixou. */
export function avisoDoMovimento(foto: Foto | null, r: Rota | null | undefined): AvisoAntes | undefined {
  return foto && r && r.quando === foto.quando ? {...foto, depois: r.mexidas ?? 0} : undefined;
}

/** Devolve as marcas de antes do movimento, se nada mexeu nelas depois dele. Diz se devolveu. */
export function voltarAviso(r: Rota | null | undefined, a: AvisoAntes | undefined): boolean {
  if (!r || !a || r.quando !== a.quando || (r.mexidas ?? 0) !== a.depois) return false;
  if (a.desatualizada) r.desatualizada = true; else delete r.desatualizada;
  if (a.mudouMuito) r.mudouMuito = true; else delete r.mudouMuito;
  r.mexidas = a.antes;
  return true;
}
