import {haversine} from './geo';
import type {Parada} from './tipos';

// Onde uma parada que volta de "Deixar para depois" entra na sequência, sem refazer a rota: refazer precisa de rede,
// e na rua, sem rede, a parada ficava fora da sequência e o cartão dava a rota por finalizada (dono, 27/12). Entra no
// trecho que falta (as de antes já foram), onde o desvio em linha reta é menor. A ordem do resto não muda.
export function ondeEncaixar(ordem: string[], p: Parada, parada: (id: string) => Parada | undefined): number {
  const ponto = (id: string) => { const q = parada(id); return q?.lat != null && q.lng != null ? {lat: q.lat, lng: q.lng} : null; };
  const primeira = ordem.findIndex(id => { const q = parada(id); return !!q && !q.entregue && !q.adiada; });
  const inicio = primeira < 0 ? ordem.length : primeira;
  if (p.lat == null || p.lng == null) return ordem.length;
  const aqui = {lat: p.lat, lng: p.lng};
  // a vizinha com posição mais perto de i, para trás ou para frente
  const vizinha = (i: number, passo: number) => {
    for (let k = i; k >= 0 && k < ordem.length; k += passo) { const v = ponto(ordem[k]); if (v) return v; }
    return null;
  };
  let melhor = ordem.length, custo = Infinity;
  for (let j = inicio; j <= ordem.length; j++) {
    const antes = vizinha(j - 1, -1), depois = j < ordem.length ? vizinha(j, 1) : null;
    const c = (antes ? haversine(antes, aqui) : 0) + (depois ? haversine(aqui, depois) : 0)
      - (antes && depois ? haversine(antes, depois) : 0);
    if (c < custo - 1e-6) { custo = c; melhor = j; }
  }
  return melhor;
}
