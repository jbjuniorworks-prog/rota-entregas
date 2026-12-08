import {haversine} from './geo';
import type {Ponto} from './tipos';

// O mapa de um endereço da revisão (dono, 08/12, na rota do João em Mosqueiro: "n mostra junta com a rota que o
// motorista está fazendo, ai n da pra saber se é uma boa mudança"). Sozinho, o S da Shopee num mapa vazio não diz se
// está certo. Junto da rota diz: as entregas já feitas ali perto (onde o motorista esteve de verdade) e as que faltam,
// com o número da parada. O quadro abre no endereço e nas vizinhas mais perto, não na cidade inteira.

export interface PontoDaRota extends Ponto {
  endereco: string;
  parada: number | null;
  entregue: boolean;
}

export interface MarcaDoMapa extends Ponto {
  rotulo: string;
  texto: string;
  cor: string;
}

export interface ItemNoMapa {
  endereco: string;
  paradas: number[];
  pino: Ponto | null;
  shopee: Ponto | null;
  porta: Ponto | null;
}

export const VIZINHAS_NO_QUADRO = 3;
export const COR_ENTREGUE = '#16a34a';
export const COR_FALTA = '#9ca3af';

export function mapaDaRevisao(i: ItemNoMapa, rota: PontoDaRota[]): {pontos: MarcaDoMapa[]; foco: MarcaDoMapa[]; enquadrar: MarcaDoMapa[]} {
  const nome = `${i.paradas.length ? 'P' + i.paradas.join(', P') + ' · ' : ''}${i.endereco}`;
  const mesmo = (a: Ponto, b: Ponto) => a.lat === b.lat && a.lng === b.lng;
  const foco: MarcaDoMapa[] = [
    // na planilha escolhida, o pino é o próprio ponto da Shopee: um só
    ...(i.pino && !(i.shopee && mesmo(i.shopee, i.pino)) ? [{...i.pino, rotulo: 'R', texto: `O pino da rota · ${nome}`, cor: '#374151'}] : []),
    ...(i.shopee ? [{...i.shopee, rotulo: 'S', texto: `O ponto da Shopee · ${nome}`, cor: '#ea580c'}] : []),
    ...(i.porta ? [{lat: i.porta.lat, lng: i.porta.lng, rotulo: 'P', texto: `A porta do número · ${i.endereco}`, cor: '#0d9488'}] : []),
  ];
  // os pacotes do próprio endereço já estão no foco
  const outras: MarcaDoMapa[] = rota.filter(p => p.endereco !== i.endereco).map(p => ({
    lat: p.lat, lng: p.lng, rotulo: p.entregue ? '✓' : p.parada != null ? String(p.parada) : '·',
    texto: `${p.parada != null ? `P${p.parada} · ` : ''}${p.endereco} · ${p.entregue ? 'entregue' : 'falta entregar'}`,
    cor: p.entregue ? COR_ENTREGUE : COR_FALTA,
  }));
  const centro = foco[0];
  const vizinhas = centro ? [...outras].sort((a, b) => haversine(centro, a) - haversine(centro, b)).slice(0, VIZINHAS_NO_QUADRO) : [];
  return {pontos: [...outras, ...foco], foco, enquadrar: [...foco, ...vizinhas]};
}
