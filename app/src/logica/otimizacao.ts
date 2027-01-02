import {haversine, MESMO_LUGAR, PERTO_A_PE, RAIO_BLOCO, RAIO_VISITA} from './geo';
import {analisarLinha, cepENumero, chaveEndereco, decompor, letraDaPorta, mesmaPortaPeloNome, mesmoEndereco, normal} from './texto';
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

// Entrega deixada para trás (dono, 09/12, na rota: "eu teria uma puta volta"): estando numa parada, outra a
// PERTO_DA_VEZ ou menos fica para depois, e antes de chegar nela a rota vai a LONGE_DA_VEZ ou mais dali. A conta só
// pelo tempo total fazia isso em 19% das vezes que replanejava (30 rotas de 30/11 a 09/12, tempos de rua): ela conta
// que vai passar ali de novo, e na rua o plano muda e a volta fica. Agora só deixa se isso poupar mais que
// SO_SE_POUPAR; com a busca mais forte abaixo, caiu para 7% sem tempo a mais na média.
export const PERTO_DA_VEZ = 120, LONGE_DA_VEZ = 240, SO_SE_POUPAR = 120, TETO_DA_REGRA = 120;

// Sorteio com semente: a mesma rota dá a mesma ordem, no teste e no celular.
function sorteio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Busca local entre as posições ini..fim (as outras ficam): inverter um trecho (2-opt) e levar um trecho de 1 a 3
// paradas, de frente ou de trás, para outro lugar (or-opt). Os tempos não são simétricos (mão de rua): o custo de
// um trecho invertido é somado de novo, não suposto igual.
function buscaLocal(p: number[], D: Matriz, ini: number, fim: number, limite: number): number[] {
  const n = p.length;
  const aresta = (a: number, b: number) => (a < 0 || b < 0 ? 0 : D[a][b]);
  const em = (t: number) => (t >= 0 && t < n ? p[t] : -1);
  let melhorou = true;
  while (melhorou && Date.now() < limite) {
    melhorou = false;
    for (let i = ini; i < fim && !melhorou; i++) {
      let ida = 0, volta = 0;
      for (let k = i + 1; k <= fim; k++) {
        ida += D[p[k - 1]][p[k]]; volta += D[p[k]][p[k - 1]];
        const a = em(i - 1), b = em(k + 1);
        const delta = aresta(a, p[k]) + volta + aresta(p[i], b) - (aresta(a, p[i]) + ida + aresta(p[k], b));
        if (delta < -1e-6) {
          p = p.slice(0, i).concat(p.slice(i, k + 1).reverse(), p.slice(k + 1));
          melhorou = true;
          break;
        }
      }
    }
    for (let L = 1; L <= 3 && !melhorou; L++) for (let i = ini; i + L - 1 <= fim && !melhorou; i++) {
      const s0 = p[i], sl = p[i + L - 1], antes = em(i - 1), depois = em(i + L);
      let ida = 0, volta = 0;
      for (let k = i + 1; k < i + L; k++) { ida += D[p[k - 1]][p[k]]; volta += D[p[k]][p[k - 1]]; }
      const tirar = aresta(antes, depois) - aresta(antes, s0) - aresta(sl, depois);
      // o vão depois da posição t: entre p[t] e p[t+1]
      for (let t = ini - 1; t <= fim; t++) {
        if (t >= i - 1 && t <= i + L - 1) continue;
        const x = em(t), y = em(t + 1);
        for (const virado of L > 1 ? [false, true] : [false]) {
          const [a, b] = virado ? [sl, s0] : [s0, sl];
          const delta = tirar + aresta(x, a) + aresta(b, y) - aresta(x, y) + (virado ? volta - ida : 0);
          if (delta < -1e-6) {
            const seg = p.slice(i, i + L);
            if (virado) seg.reverse();
            const resto = p.slice(0, i).concat(p.slice(i + L));
            const onde = t < i ? t + 1 : t + 1 - L;
            p = resto.slice(0, onde).concat(seg, resto.slice(onde));
            melhorou = true;
            break;
          }
        }
        if (melhorou) break;
      }
    }
  }
  return p;
}

// Não deixar para trás: a parada perto vem logo em seguida (até 3 posições depois), se custar até SO_SE_POUPAR.
export function naoDeixarParaTras(p: number[], D: Matriz, ini: number, fim: number, teto = TETO_DA_REGRA): number[] {
  const aceitas = new Set<string>();
  let gasto = 0;
  for (let vez = 0; vez < 4 * p.length; vez++) {
    let achou: [number, number] | null = null;
    for (let i = 0; i < p.length && !achou; i++) {
      let longe = 0;
      for (let j = i + 1; j <= fim; j++) {
        if (j >= i + 2 && j >= ini && longe >= LONGE_DA_VEZ && D[p[i]][p[j]] <= PERTO_DA_VEZ && !aceitas.has(p[i] + ':' + p[j])) {
          achou = [i, j];
          break;
        }
        longe = Math.max(longe, D[p[i]][p[j]]);
      }
    }
    if (!achou) break;
    const [i, j] = achou, x = p[j], sem = p.slice(0, j).concat(p.slice(j + 1)), c0 = custo(p, D);
    let melhor: number[] | null = null, cm = Infinity;
    for (let pos = Math.max(i + 1, ini); pos <= Math.min(i + 3, j - 1); pos++) {
      const q = sem.slice(0, pos).concat([x], sem.slice(pos)), cq = custo(q, D);
      if (cq < cm) { cm = cq; melhor = q; }
    }
    if (melhor && cm - c0 <= SO_SE_POUPAR && gasto + Math.max(0, cm - c0) <= teto) { gasto += Math.max(0, cm - c0); p = melhor; }
    else aceitas.add(p[i] + ':' + x);
  }
  return p;
}

// Vizinho mais próximo, busca local, e depois perturbações (double bridge) seguidas de busca local, ficando com a
// melhor, até o tempo acabar ou SEM_MELHORA tentativas seguidas sem ganho. Só a busca local parava num ótimo local:
// às 11:49 de 09/12 deixou quatro paradas a 1 min para o fim, 34 min contra 32 da ordem que o dono fez.
const SEM_MELHORA = 150;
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
  const ini = fixo ? 1 : 0, fim = livres - 1, limite = Date.now() + tempoMs;
  if (fim - ini < 1) return p;
  p = buscaLocal(p, D, ini, fim, limite);
  let melhor = p, cm = custo(p, D), atual = p, ca = cm;
  const sorte = sorteio(n * 7919 + 17), tam = fim - ini + 1;
  for (let semGanho = 0; tam >= 8 && semGanho < SEM_MELHORA && Date.now() < limite; semGanho++) {
    const cortes = [0, 0, 0].map(() => ini + 1 + Math.floor(sorte() * (tam - 1))).sort((a, b) => a - b);
    const [a, b, d] = cortes;
    if (!(a < b && b < d)) continue;
    const q = buscaLocal(atual.slice(0, a).concat(atual.slice(b, d), atual.slice(a, b), atual.slice(d)), D, ini, fim, limite);
    const cq = custo(q, D);
    if (cq <= ca + 1e-6) { atual = q; ca = cq; }
    if (cq < cm - 1e-6) { melhor = q; cm = cq; semGanho = -1; }
  }
  return naoDeixarParaTras(melhor, D, ini, fim);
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
      return d <= MESMO_LUGAR && (mesmoEndereco([x.ps[0].texto, p.texto]) || mesmaPortaPeloNome(x.ps[0], p)) || mesmoNumeroNoCep(x.ps[0], p);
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

// O mesmo número no mesmo CEP de rua, a até 50 m, é a mesma casa, escrito como for (Luan, 19/12): "R Cinco, 145" e
// "Rua Antônio Valdione de Sá, 145" (o nome antigo), o condomínio no campo da rua, "Rua estrada da Jabotiana". Pelo
// texto eram endereços diferentes: o cartão contava "2 endereços" e escondia o Waze, cada jeito pedia o seu Entreguei,
// e na rota o 518 ficou como a 16 e a 19. A porta no banco já era uma só (chaveLugar é CEP e número). Medido em
// 19/12: 420 divididos assim em 189 de 315 rotas, 356 com os pontos a até 50 m; acima disso há de tudo, inclusive
// ruas diferentes num CEP de loteamento. A letra continua separando (o 85A e o 85B).
export const MESMO_NUMERO_NO_CEP = 50;
// A distância vem antes do texto: ler o endereço é caro, e esta conta roda para todo par de paradas a cada leitura
// do GPS (pinos e topo da tela). Lendo antes, eram 383 ms por leitura na rota de 80 paradas com a CPU 4x mais lenta
// (25/12, medido no PC); olhando a distância antes, 60 ms.
export function mesmoNumeroNoCep(a: Parada, b: Parada): boolean {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return false;
  if (haversine(a as Ponto, b as Ponto) > MESMO_NUMERO_NO_CEP) return false;
  const k = cepENumero(a.texto);
  return !!k && k === cepENumero(b.texto);
}

export function agruparPorEndereco(paradas: Parada[]): PorEndereco[] {
  const out: PorEndereco[] = [];
  for (const p of paradas) {
    const chave = chaveEndereco(p.texto).split('|').slice(0, 2).join('|');
    const g = out.find(x => x.chave === chave || x.ps.some(q => mesmoNumeroNoCep(q, p)));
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
