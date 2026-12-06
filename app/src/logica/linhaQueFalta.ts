import {haversine} from './geo';
import {blocos} from './otimizacao';
import {etiquetaDaParada, numerosDaShopee} from './paradasDaShopee';
import type {Parada, Ponto, Rota} from './tipos';

// Dono, 26/11, com a foto do mapa na rua: "pinos que foram feitos não precisam mais estar com
// caminhos, sempre ao próximo". A linha de uma área é um traço só, do começo ao fim, sem dizer onde
// acaba cada trecho. Aqui ela é cortada no ponto mais perto de cada parada, na ordem da rota, e fica
// só o trecho até a próxima que falta.

export interface ParadaDaLinha extends Ponto {
  // entregue, ou deixada para depois: a linha não precisa levar até ela
  feita: boolean;
}

// O serviço de ruas encosta a parada na rua: o corte cai a poucos metros dela. Uma rua de ida e
// volta passa duas vezes perto do mesmo ponto; vale a primeira passagem depois do corte de antes.
const PERTO_M = 30;
// Parada que a linha não chega nem perto não é deste traço (a rota guarda onde ele começa, em
// linhaDesde, mas a que já estava no celular antes desta versão não): ela não puxa o corte. Puxando, o
// corte ia parar perto do fim e a linha sumia inteira (dono, 27/11: "a rota sumiu, só ir entregando").
const FORA_DA_LINHA_M = 150;

function corte(linha: [number, number][], p: Ponto, de: number, sempre = false): number {
  let melhor = de, menor = Infinity;
  for (let i = de; i < linha.length; i++) {
    const d = haversine({lat: linha[i][0], lng: linha[i][1]}, p);
    if (d < menor) { menor = d; melhor = i; }
    // já passou perto e está se afastando: é esta a passagem
    else if (menor <= PERTO_M && d > 2 * PERTO_M) break;
  }
  return sempre || menor <= FORA_DA_LINHA_M ? melhor : de;
}

// O pedaço da linha até a próxima: do corte da parada de antes (ou do começo) ao corte da primeira
// que falta. `paradas` na ordem da rota. Dono, 27/11, com a mesma foto: "pra onde vou exatamente? tem
// vários lados pintados". Com a rota inteira que falta desenhada, a linha saía para mais de um lado de
// onde ele estava; ele escolheu ver só o caminho até a próxima.
// `desde`: as paradas antes dela não estão no traço (linhaDesde).
export function linhaAteAProxima(linha: [number, number][], paradas: ParadaDaLinha[], desde = 0): [number, number][][] {
  const k = paradas.findIndex((p, i) => i >= desde && !p.feita);
  if (linha.length < 2 || k < 0) return [];
  let de = 0, ate = 0;
  for (let i = desde; i <= k; i++) { de = ate; ate = corte(linha, paradas[i], ate, i === k); }
  const t = linha.slice(de, ate + 1);
  return t.length >= 2 ? [t] : [];
}

// Dono, 27/11, com a foto do mapa ao vivo: "a linha continua atrás de onde estou, atrapalha mais que
// ajuda". O trecho até a próxima começa na última feita; com o GPS em cima dele, começa no entregador.
// Longe da linha (outro caminho, GPS ruim), ela fica como está: cortar num lugar errado engana mais.
const NA_LINHA_M = 40;

// o ponto do segmento a-b mais perto de p, e a distância até ele, num plano local (poucos metros)
export function noSegmento(a: [number, number], b: [number, number], p: Ponto): {d: number; q: [number, number]} {
  const kx = 111320 * Math.cos(p.lat * Math.PI / 180), ky = 110540;
  const ax = (a[1] - p.lng) * kx, ay = (a[0] - p.lat) * ky, dx = (b[1] - a[1]) * kx, dy = (b[0] - a[0]) * ky;
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
  const x = ax + t * dx, y = ay + t * dy;
  return {d: Math.hypot(x, y), q: [p.lat + y / ky, p.lng + x / kx]};
}

export function aPartirDeMim(trechos: [number, number][][], eu: Ponto | null): [number, number][][] {
  if (!eu || !trechos.length) return trechos;
  const [t, ...resto] = trechos;
  let melhor = -1, menor = Infinity, q: [number, number] = t[0];
  for (let i = 0; i < t.length - 1; i++) {
    const s = noSegmento(t[i], t[i + 1], eu);
    if (s.d < menor) { menor = s.d; melhor = i; q = s.q; }
    // como no corte: numa rua de ida e volta, vale a primeira passagem
    else if (menor <= NA_LINHA_M && s.d > 2 * NA_LINHA_M) break;
  }
  if (menor > NA_LINHA_M) return trechos;
  return [[q, ...t.slice(melhor + 1)], ...resto];
}

// A próxima parada da rota e o caminho até ela, pela linha da área: o mesmo que o cartão da próxima
// mostra (a primeira por fazer, na ordem das áreas). `trecho` é null quando a área está sem linha.
export interface CaminhoDaProxima {
  id: string;
  area: string;
  trecho: [number, number][] | null;
}

// só quem é a próxima, sem cortar linha: roda a cada mudança da loja
export function proximaDaRota(rota: Rota, parada: (id: string) => Parada | undefined): string | null {
  for (const ra of rota.areas) for (const id of ra.ordem) {
    const p = parada(id);
    if (p?.lat != null && p.lng != null && !p.entregue && !p.adiada) return id;
  }
  return null;
}

export function caminhoDaProxima(rota: Rota, parada: (id: string) => Parada | undefined): CaminhoDaProxima | null {
  const comLugar = (id: string) => { const p = parada(id); return p?.lat != null && p.lng != null; };
  const feita = (id: string) => { const p = parada(id); return !!(p?.entregue || p?.adiada); };
  for (const ra of rota.areas) {
    const ids = ra.ordem.filter(comLugar);
    const id = ids.find(x => !feita(x));
    if (!id) continue;
    if (!ra.linha) return {id, area: ra.id, trecho: null};
    const desde = ra.ordem.slice(0, ra.linhaDesde ?? 0).filter(comLugar).length;
    const paradas = ids.map(x => { const p = parada(x)!; return {lat: p.lat!, lng: p.lng!, feita: feita(x)}; });
    const [t] = linhaAteAProxima(ra.linha, paradas, desde);
    return {id, area: ra.id, trecho: t ?? null};
  }
  return null;
}

// a distância de p até a linha, em metros
export function distanciaDaLinha(t: [number, number][], p: Ponto): number {
  if (t.length === 1) return noSegmento(t[0], t[0], p).d;
  let menor = Infinity;
  for (let i = 0; i < t.length - 1; i++) menor = Math.min(menor, noSegmento(t[i], t[i + 1], p).d);
  return menor;
}

// Para onde a navegação leva agora: o pino que ele escolheu com "Ir até aqui", enquanto falta entregar,
// ou a próxima da rota (dono, 30/11: "dentro do aplicativo mesmo, ter um 'ir até esse pino'"; nos 7 dias
// antes, 1.062 entregas pelo cartão do pino e 10 pelo da próxima: quem escolhe o pino são eles). O caminho
// até o escolhido não vem da linha da rota: é pedido de onde ele está.
export function destinoDaVez(rota: Rota, parada: (id: string) => Parada | undefined, irAte: string | null): CaminhoDaProxima | null {
  const p = irAte ? parada(irAte) : undefined;
  if (p && p.lat != null && p.lng != null && !p.entregue) {
    const area = rota.areas.find(ra => ra.ordem.includes(p.id))?.id ?? rota.areas[0]?.id ?? p.area;
    return {id: p.id, area, trecho: null};
  }
  return caminhoDaProxima(rota, parada);
}

// As paradas da Shopee que vêm depois da da vez, na ordem da rota (dono, 06/12, na rua: chegando, já pegar os
// pacotes das próximas). Um pino é uma parada na linha, como na faixa da chegada, e a mesma parada da Shopee em
// pinos seguidos é uma só, com os pacotes somados: "P11 · P11" fazia parecer duas. Uma entrega sem número da
// Shopee corta a lista ali: pular calado uma parada faria ele pegar os pacotes da errada.
export function depoisDaVez(rota: Rota, parada: (id: string) => Parada | undefined, vez: string, n = 2): string[] {
  const grupos: Parada[][] = [];
  const qual = (ps: Parada[]) => numerosDaShopee(ps).join('+') + (ps.some(p => p.adicional) ? ' ADS' : '');
  for (const ra of rota.areas) for (const b of blocos(ra.ordem, parada)) {
    if (b.includes(vez)) continue;
    const abertas = b.map(parada).filter((p): p is Parada => !!p && !p.entregue && !p.adiada);
    if (!abertas.length) continue;
    if (!etiquetaDaParada(abertas)) return grupos.map(etiquetaDaParada);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && qual(ultimo) === qual(abertas)) { ultimo.push(...abertas); continue; }
    if (grupos.length >= n) break;
    grupos.push(abertas);
  }
  return grupos.map(etiquetaDaParada);
}
