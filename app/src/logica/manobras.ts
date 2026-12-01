import {haversine} from './geo';
import type {Ponto} from './tipos';
import {noSegmento} from './linhaQueFalta';

// A faixa da próxima curva (dono, 27/11, com a foto do Google Maps: "30 m, Av. Principal; depois,
// à direita"). O serviço de ruas devolve, com o caminho, as manobras: onde virar, para que lado e
// em que rua. Aqui elas viram texto, e se escolhe a da vez pela posição dele.

export interface Manobra extends Ponto {
  tipo: string;
  // left, right, slight left, sharp right, straight, uturn (o que o serviço manda)
  lado: string | null;
  // a rua em que ele entra; vazia quando o mapa não tem o nome
  rua: string;
  saida?: number;
}

// O que o serviço chama de manobra mas não é virar: sair, seguir reto, a rua que só troca de nome.
const SEM_VIRAR = new Set(['depart', 'new name', 'notification']);

export function manobrasDoServico(rota: {legs?: {steps?: {maneuver: {location: [number, number]; type: string; modifier?: string; exit?: number}; name?: string}[]}[]}): Manobra[] {
  const lista: Manobra[] = [];
  for (const perna of rota.legs || []) for (const passo of perna.steps || []) {
    const {location: [lng, lat], type, modifier, exit} = passo.maneuver;
    if (SEM_VIRAR.has(type)) continue;
    if ((type === 'continue' || type === 'merge') && (!modifier || modifier === 'straight')) continue;
    lista.push({lat, lng, tipo: type, lado: modifier ?? null, rua: passo.name || '', ...(exit ? {saida: exit} : {})});
  }
  return lista;
}

const SETAS: Record<string, string> = {
  'left': '↰', 'sharp left': '↰', 'slight left': '↖', 'right': '↱', 'sharp right': '↱', 'slight right': '↗',
  'straight': '↑', 'uturn': '↶',
};
const PARA: Record<string, string> = {
  'left': 'à esquerda', 'sharp left': 'à esquerda', 'slight left': 'levemente à esquerda',
  'right': 'à direita', 'sharp right': 'à direita', 'slight right': 'levemente à direita', 'straight': 'em frente',
};

export function textoDaManobra(m: Manobra): {seta: string; frase: string} {
  const seta = m.tipo === 'arrive' ? '●' : m.tipo === 'roundabout' || m.tipo === 'rotary' ? '⟳' : SETAS[m.lado || ''] || '↑';
  const para = PARA[m.lado || ''] || '';
  if (m.tipo === 'arrive') return {seta, frase: 'Chegando'};
  if (m.lado === 'uturn') return {seta, frase: 'Faça o retorno'};
  if (m.tipo === 'roundabout' || m.tipo === 'rotary') return {seta, frase: m.saida ? `Na rotatória, ${m.saida}ª saída` : 'Na rotatória'};
  if (m.tipo === 'end of road') return {seta, frase: `No fim da rua, ${para || 'vire'}`};
  if (m.tipo === 'fork') return {seta, frase: `Na bifurcação, ${para || 'siga'}`};
  return {seta, frase: para ? `Vire ${para}` : 'Siga'};
}

export function metrosLegiveis(m: number): string {
  const dezenas = Math.max(10, Math.round(m / 10) * 10);
  // 996 m arredondava para "1000 m"
  if (dezenas >= 1000) return (Math.round(m / 100) / 10).toFixed(1).replace('.', ',') + ' km';
  return dezenas + ' m';
}

// Passou da curva: chegou a menos disto dela. O GPS bom erra uns 10 m; uma esquina tem uns 10 m.
export const PASSOU_M = 25;
// Ou já anda para a seguinte, perto desta: o GPS não chegou a 25 m, mas ele virou.
const DEPOIS_DA_CURVA_M = 60;
// A seguinte entra junto na faixa ("Depois, ↱") quando vem logo em seguida.
export const LOGO_DEPOIS_M = 150;

export interface DaVez {
  passadas: number;
  agora: Manobra;
  metros: number;
  depois: Manobra | null;
}

// Na linha: o GPS de até 30 m põe ele a esta distância dela. A curva é um ponto da própria linha.
const NA_LINHA_M = 30;
const CURVA_NA_LINHA_M = 15;
// Chegando: a porta está a menos disto. Uma curva do fim do caminho fica a menos do dobro dele.
export const CHEGANDO_NA_PORTA_M = 80;

// Onde p está ao longo da linha, em metros desde o começo: o primeiro trecho a partir de `desde` que passa
// perto dele. Numa linha que volta pela mesma rua, fica a primeira passagem. Longe da linha: null.
export function aoLongoDaLinha(linha: [number, number][], p: Ponto, desde = 0, perto = NA_LINHA_M): number | null {
  let andado = 0;
  for (let i = 0; i < linha.length - 1; i++) {
    const a = linha[i], b = linha[i + 1];
    const {d, q} = noSegmento(a, b, p);
    const s = andado + haversine({lat: a[0], lng: a[1]}, {lat: q[0], lng: q[1]});
    if (d <= perto && s >= desde - CURVA_NA_LINHA_M) return s;
    andado += haversine({lat: a[0], lng: a[1]}, {lat: b[0], lng: b[1]});
  }
  return null;
}

// `passadas`: quantas da lista ele já fez. Só anda para a frente: a curva feita não volta.
// `caminho`: a linha das curvas e a porta. A curva só contava como feita com o GPS a 25 m dela; com a
// tela apagada ou outro app na frente nessa hora, ela ficava na faixa até o fim (print de 01/12: "6,2 km,
// vire à direita" com a porta a 20 m, o caminho pedido de longe antes de sair). Com a linha, curva que
// ficou para trás dele nela conta como feita; perto da porta, curva longe dela também.
export function manobraDaVez(lista: Manobra[], passadas: number, eu: Ponto, caminho?: {linha: [number, number][]; porta: Ponto}): DaVez | null {
  let i = passadas;
  while (i < lista.length) {
    const m = lista[i], d = haversine(eu, m);
    const seguinte = lista[i + 1];
    const indoParaASeguinte = seguinte && d < DEPOIS_DA_CURVA_M && haversine(eu, seguinte) < haversine(m, seguinte) - PASSOU_M;
    if (m.tipo !== 'arrive' && (d < PASSOU_M || indoParaASeguinte)) { i++; continue; }
    break;
  }
  if (caminho && haversine(eu, caminho.porta) <= CHEGANDO_NA_PORTA_M) {
    while (i < lista.length && lista[i].tipo !== 'arrive' && haversine(eu, lista[i]) > 2 * CHEGANDO_NA_PORTA_M) i++;
  } else if (caminho && caminho.linha.length >= 2) {
    const desde = i > 0 ? aoLongoDaLinha(caminho.linha, lista[i - 1], 0, CURVA_NA_LINHA_M) ?? 0 : 0;
    const meu = aoLongoDaLinha(caminho.linha, eu, desde);
    while (meu != null && i < lista.length && lista[i].tipo !== 'arrive') {
      const s = aoLongoDaLinha(caminho.linha, lista[i], desde, CURVA_NA_LINHA_M);
      // a curva ainda à frente, ou fora da linha (não dá para dizer): fica
      if (s == null || s > meu) break;
      i++;
    }
  }
  if (i >= lista.length) return null;
  const agora = lista[i], seguinte = lista[i + 1];
  return {passadas: i, agora, metros: haversine(eu, agora), depois: seguinte && haversine(agora, seguinte) <= LOGO_DEPOIS_M ? seguinte : null};
}
