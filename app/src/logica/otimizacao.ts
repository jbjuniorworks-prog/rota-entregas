import {haversine, MESMO_LUGAR, PERTO_A_PE, RAIO_BLOCO, RAIO_VISITA} from './geo';
import {analisarLinha, chaveEndereco, decompor, letraDaPorta, mesmaPortaPeloNome, mesmoEndereco, normal} from './texto';
import type {Local, Parada, Ponto} from './tipos';

export type Matriz = number[][];

export function custo(p: number[], D: Matriz): number {
  let c = 0;
  for (let i = 1; i < p.length; i++) c += D[p[i - 1]][p[i]];
  return c;
}

export function matrizAproximada(pts: Ponto[]): {dur: Matriz; dist: Matriz} {
  const dist = pts.map(a => pts.map(b => haversine(a, b) * 1.35));
  return {dur: dist.map(l => l.map(m => m / 7)), dist};
}

export function otimizar(n: number, D: Matriz, fixo: boolean, fimFixo = false, tempoMs = 3000): number[] {
  const ult = fimFixo ? n - 1 : -1, livres = fimFixo ? n - 1 : n;
  const inicios = fixo ? [0] : [...Array(livres).keys()];
  let p: number[] = [], c = Infinity;
  for (const s of inicios) {
    const q = [s], usado = new Set([s, ult]);
    while (q.length < livres) {
      const u = q[q.length - 1];
      let b = -1, bd = Infinity;
      for (let v = 0; v < n; v++) if (!usado.has(v) && D[u][v] < bd) { bd = D[u][v]; b = v; }
      q.push(b); usado.add(b);
    }
    if (fimFixo) q.push(ult);
    const cq = custo(q, D);
    if (cq < c) { c = cq; p = q; }
  }
  const ini = fixo ? 1 : 0, limite = Date.now() + tempoMs;
  let melhorou = true;
  while (melhorou && Date.now() < limite) {
    melhorou = false;
    for (let i = ini; i < livres - 1 && Date.now() < limite; i++) for (let k = i + 1; k < livres; k++) {
      const q = p.slice(0, i).concat(p.slice(i, k + 1).reverse(), p.slice(k + 1));
      const cq = custo(q, D);
      if (cq < c - 1e-6) { p = q; c = cq; melhorou = true; }
    }
    for (let i = ini; i < livres && Date.now() < limite; i++) for (let j = ini; j < livres; j++) {
      if (i === j) continue;
      const q = p.slice();
      const [x] = q.splice(i, 1);
      q.splice(j, 0, x);
      const cq = custo(q, D);
      if (cq < c - 1e-6) { p = q; c = cq; melhorou = true; }
    }
  }
  return p;
}

export interface GrupoNoMapa {
  ids: string[];
  pacotes: number;
  enderecos: number;
  stops: string[];
  adicionais: number;
  lat: number;
  lng: number;
}

export function gruposNoMapa(paradas: Parada[], raio = RAIO_BLOCO): GrupoNoMapa[] {
  const grupos: {ps: Parada[]; lat: number; lng: number}[] = [];
  for (const p of paradas) {
    if (p.lat == null || p.lng == null || p.entregue) continue;
    const g = grupos.find(x => haversine(x as Ponto, p as Ponto) <= raio);
    if (g) g.ps.push(p);
    else grupos.push({ps: [p], lat: p.lat, lng: p.lng});
  }
  return grupos.map(g => ({
    ids: g.ps.map(p => p.id),
    pacotes: g.ps.reduce((n, p) => n + (p.unidades || 1), 0),
    enderecos: new Set(g.ps.map(p => chaveEndereco(p.texto).split('|').slice(0, 2).join('|'))).size,
    stops: [...new Set(g.ps.map(p => p.stop).filter(Boolean) as string[])].sort((a, b) => +a - +b),
    adicionais: g.ps.filter(p => p.adicional).reduce((n, p) => n + (p.unidades || 1), 0),
    lat: g.lat, lng: g.lng,
  }));
}

export interface Visita {
  ponto: Ponto;
  chave: string;
  ps: (Parada & Ponto)[];
}

export const chaveDaParada = (p: Parada) => p.stop ? (p.rota || '') + '|' + p.stop : '';

export function agruparVisitas(ps: (Parada & Ponto)[], raio = RAIO_VISITA): Visita[] {
  const out: Visita[] = [];
  for (const p of ps) {
    const chave = chaveDaParada(p);
    const v = out.find(x => {
      const d = haversine(x.ponto, p);
      if (d <= raio) return true;
      if (chave && x.chave === chave) return d <= PERTO_A_PE;
      return d <= MESMO_LUGAR && (mesmoEndereco([x.ps[0].texto, p.texto]) || mesmaPortaPeloNome(x.ps[0], p));
    });
    if (v) v.ps.push(p);
    else out.push({ponto: {lat: p.lat, lng: p.lng}, chave, ps: [p]});
  }
  return out;
}

export interface PertoDali {
  p: Parada;
  distancia: number;
}

export function porPerto(paradas: Parada[], alvo: Ponto, semEstes: string[], ateMetros = 200): PertoDali[] {
  const fora = new Set(semEstes);
  return paradas
    .filter(p => !p.entregue && !fora.has(p.id) && p.lat != null && p.lng != null)
    .map(p => ({p, distancia: haversine(alvo, p as Ponto)}))
    .filter(x => x.distancia > RAIO_BLOCO && x.distancia <= ateMetros)
    .sort((a, b) => a.distancia - b.distancia);
}

export interface PorEndereco {
  chave: string;
  titulo: string;
  ps: Parada[];
  pacotes: number;
}

export function agruparPorEndereco(paradas: Parada[]): PorEndereco[] {
  const out: PorEndereco[] = [];
  for (const p of paradas) {
    const chave = chaveEndereco(p.texto).split('|').slice(0, 2).join('|');
    const g = out.find(x => x.chave === chave);
    const pacotes = p.unidades || 1;
    if (g) { g.ps.push(p); g.pacotes += pacotes; continue; }
    out.push({chave, titulo: p.texto.split(',').slice(0, 2).join(',').trim(), ps: [p], pacotes});
  }
  return out;
}

// O endereço que as entregas de uma mesma porta têm em comum, e o que é só de cada uma (o
// apartamento, o bloco). Num condomínio com 23 entregas, o cartão mostrava o endereço inteiro da
// primeira e os 23 números numa faixa só, que espremia o endereço para fora da tela (12/10).
export function partesDoEndereco(ps: Parada[]): {comum: string; proprio: string[]} {
  const ds = ps.map(p => decompor(analisarLinha(p.texto).texto));
  const partes = ds.map(d => d.resto.map(s => s.trim()).filter(Boolean));
  const emTodas = (s: string) => partes.every(ls => ls.some(x => normal(x) === normal(s)));
  const comuns = partes[0] ? partes[0].filter(emTodas) : [];
  const d = ds[0];
  // com a letra da porta: no pino do 85, 85A e 85B (01/12), cada endereço diz qual é
  const letra = d && ps[0] ? letraDaPorta(analisarLinha(ps[0].texto).texto, d.numero).toUpperCase() : '';
  return {
    comum: [d ? (d.numero ? `${d.rua}, ${d.numero}${letra}` : d.rua) : '', ...comuns].filter(Boolean).join(', '),
    proprio: partes.map(ls => ls.filter(s => !emTodas(s)).join(', ')),
  };
}

export function blocos(ordem: string[], parada: (id: string) => Parada | undefined, raio = RAIO_BLOCO): string[][] {
  const out: string[][] = [];
  for (const id of ordem) {
    const p = parada(id);
    if (!p || p.lat == null || p.lng == null) continue;
    const b = out[out.length - 1];
    const primeiro = b && parada(b[0]);
    if (b && primeiro && haversine(primeiro as Ponto, p as Ponto) <= raio) b.push(id);
    else out.push([id]);
  }
  return out;
}

export interface PontoDoTrecho {
  ids: string[];
  alvo: Ponto;
}

// Teto de nove pontos adotado pelo app depois do teste do dono no Maps do celular (16/10): até a
// letra I. Não é limite garantido do Maps: a documentação fala em até nove pontos intermediários,
// e em só três quando o link abre no navegador do celular, não no aplicativo. O destino e os
// intermediários saem em linkMapsVarios. O ajuste aceitava 25.
export const MAPS_MAX = 9;
const tamanhoDoTrecho = (tamanho: number) => Math.min(MAPS_MAX, Math.max(1, +tamanho || MAPS_MAX));

function pontosAbertos(ordem: string[], parada: (id: string) => Parada | undefined): PontoDoTrecho[] {
  return blocos(ordem, parada)
    .map(b => ({ids: b, alvo: b.map(parada).find(p => p && !p.entregue) as (Ponto | undefined)}))
    .filter((x): x is PontoDoTrecho => !!x.alvo);
}

// O trecho que começa numa parada, para o Maps do cartão do pino (16/10): ela e as seguintes na
// ordem da rota, do mesmo tamanho dos trechos da lista. Nulo se ela não está na rota.
export function trechoDesde(ordem: string[], parada: (id: string) => Parada | undefined, tamanho: number, fim: Local | null | undefined, id: string): PontoDoTrecho[] | null {
  const tam = tamanhoDoTrecho(tamanho);
  const pontos = pontosAbertos(ordem, parada);
  const i = pontos.findIndex(x => x.ids.includes(id));
  if (i < 0) return null;
  const t = pontos.slice(i, i + tam);
  if (fim && t.length < tam) t.push({ids: [], alvo: fim});
  return t;
}

export function trechos(ordem: string[], parada: (id: string) => Parada | undefined, tamanho: number, fim: Local | null | undefined): PontoDoTrecho[][] {
  const tam = tamanhoDoTrecho(tamanho);
  const pontos = pontosAbertos(ordem, parada);
  const out: PontoDoTrecho[][] = [];
  for (let i = 0; i < pontos.length; i += tam) out.push(pontos.slice(i, i + tam));
  const ultimo = out[out.length - 1];
  if (fim && ultimo && ultimo.length < tam) ultimo.push({ids: [], alvo: fim});
  return out;
}

export const linkWaze = (p: Ponto) => `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
export const linkMaps = (p: Ponto) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;
export function linkMapsVarios(ps: Ponto[]): string {
  const destino = ps[ps.length - 1];
  const meio = ps.slice(0, -1).map(p => `${p.lat},${p.lng}`).join('|');
  return `https://www.google.com/maps/dir/?api=1&destination=${destino.lat},${destino.lng}${meio ? '&waypoints=' + encodeURIComponent(meio) : ''}&travelmode=driving`;
}

export const fmtMin = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.round(s % 3600 / 60)).padStart(2, '0')}` : `${Math.max(1, Math.round(s / 60))} min`;
export const fmtKm = (m: number) => m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(m) + ' m';
