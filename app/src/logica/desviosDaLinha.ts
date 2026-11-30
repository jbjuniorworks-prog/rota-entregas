import {haversine} from './geo';
import {distanciaDaLinha} from './linhaQueFalta';
import type {Ponto} from './tipos';

// O app aprendendo com o que eles rodam (dono, 30/11: "temos que ensinar com o que estamos rodando, já que
// estou fazendo tudo para evitar que abram outros mapas"; e antes: "obras nas ruas, ficam inacessíveis, temos
// que pegar caminhos absurdos"). Cada vez que ele larga a linha do app e o caminho é refeito, guarda-se o
// trecho da linha que ele evitou e o caminho que ele fez no lugar. Vários dias, vários motoristas largando o
// mesmo trecho: ali tem obra, rua fechada ou coisa pior. Nada da entrega vai junto: nem endereço, nem cliente.

export interface PontoDoRastro extends Ponto {
  quando: number;
}

// o rastro guardado na memória: o último minuto e meio, com GPS bom
export const RASTRO_MS = 90_000;
// a linha evitada: este tanto dela, a partir de onde ele saiu
export const EVITADO_M = 300;
// mais perto da linha que isto, ele ainda estava nela
export const NA_LINHA_M = 25;
// o caminho feito no lugar: até este tempo depois de o app refazer
export const DEPOIS_MS = 45_000;
// pontos guardados de cada lado, no máximo (o banco recusa mais)
export const MAXIMO_DE_PONTOS = 60;

export function guardarNoRastro(rastro: PontoDoRastro[], p: PontoDoRastro): PontoDoRastro[] {
  const desde = p.quando - RASTRO_MS;
  return [...rastro.filter(x => x.quando >= desde && x.quando < p.quando), p];
}

// Onde ele saiu: o último ponto do rastro ainda na linha. Sem nenhum, o mais velho do rastro.
export function ondeSaiu(rastro: PontoDoRastro[], linha: [number, number][]): PontoDoRastro | null {
  if (!rastro.length || linha.length < 2) return null;
  for (let i = rastro.length - 1; i >= 0; i--) if (distanciaDaLinha(linha, rastro[i]) <= NA_LINHA_M) return rastro[i];
  return rastro[0];
}

// O trecho da linha a partir de onde ele saiu (o ponto da linha mais perto dele), até EVITADO_M adiante.
// Começar no vértice mais perto não serve: numa linha de poucos vértices, ele pode estar a 1 km dali.
export function trechoEvitado(linha: [number, number][], saida: Ponto): [number, number][] {
  if (linha.length < 2) return [];
  const cos = Math.cos(saida.lat * Math.PI / 180);
  let k = 0, ponto: [number, number] = linha[0], menor = Infinity;
  for (let i = 0; i < linha.length - 1; i++) {
    const [a, b] = [linha[i], linha[i + 1]];
    const dx = (b[1] - a[1]) * cos, dy = b[0] - a[0], len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, (((saida.lng - a[1]) * cos) * dx + (saida.lat - a[0]) * dy) / len)) : 0;
    const p: [number, number] = [a[0] + dy * t, a[1] + (b[1] - a[1]) * t];
    const d = haversine({lat: p[0], lng: p[1]}, saida);
    if (d < menor) { menor = d; k = i; ponto = p; }
  }
  const out: [number, number][] = [ponto];
  let andado = 0;
  for (let i = k + 1; i < linha.length && andado < EVITADO_M; i++) {
    const [la, ln] = out[out.length - 1], prox = linha[i];
    const d = haversine({lat: la, lng: ln}, {lat: prox[0], lng: prox[1]});
    if (andado + d > EVITADO_M) {
      // corta no meio do segmento, nos EVITADO_M
      const f = (EVITADO_M - andado) / d;
      out.push([la + (prox[0] - la) * f, ln + (prox[1] - ln) * f]);
      andado = EVITADO_M;
      break;
    }
    andado += d;
    out.push(prox);
  }
  return out.length >= 2 ? afinar(out) : [];
}

// no máximo MAXIMO_DE_PONTOS, e 5 casas (uns 1 m): o que importa é a rua, não o centímetro
export function afinar(pts: [number, number][]): [number, number][] {
  const passo = Math.ceil(pts.length / MAXIMO_DE_PONTOS);
  const ficam = pts.filter((_, i) => i % passo === 0 || i === pts.length - 1);
  return ficam.map(([lat, lng]) => [+lat.toFixed(5), +lng.toFixed(5)] as [number, number]);
}

export interface DesvioAnotado {
  id: string;
  quando: number;
  evitado: [number, number][];
  feito: [number, number][];
}

// O caminho feito: do ponto em que ele saiu até agora.
export function caminhoFeito(rastro: PontoDoRastro[], saida: PontoDoRastro): [number, number][] {
  return afinar(rastro.filter(p => p.quando >= saida.quando).map(p => [p.lat, p.lng] as [number, number]));
}
