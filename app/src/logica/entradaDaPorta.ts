import {haversine} from './geo';
import {afinar, type PontoDoRastro} from './desviosDaLinha';
import type {Parada, Ponto} from './tipos';

// A entrada da porta (044). O serviço de ruas leva até o ponto de rua mais perto da porta, e quando a casa fica longe
// de qualquer rua do mapa esse ponto pode ser uma rua sem passagem (dono, 15/12, Rua Josefina Leite 22: a linha ia
// pela Rua K, a 88 m da porta, e de lá não se passa; o caminho gravado de 14/12 mostra a volta de uns 1,4 km até
// entrar pela Josefina Leite). No Entreguei, o caminho que ele fez nos últimos minutos ensina por onde se chega: o
// trecho dele até a porta, que começa numa rua que ele rodou. Na próxima vez, a linha vai até esse começo e segue o
// trecho.

// o rastro guardado para isto: os últimos minutos com GPS bom
export const RASTRO_DA_ENTRADA_MS = 300_000;
// o último ponto do rastro a até isto do pino: ele está na porta
export const NA_PORTA_M = 40;
// a chegada: os pontos seguidos, voltando da porta, até esta distância dela
export const CHEGADA_M = 200;
// o fim da linha do app a menos que isto da porta: a porta está na rua, e o serviço chega nela
export const PORTA_NA_RUA_M = 40;
// a chegada passou a menos que isto do fim da linha do app: ele veio pelo caminho do app
export const PASSOU_PELO_FIM_M = 30;
// um buraco maior que este no rastro (GPS sem sinal, app fechado), com ele andando mais que BURACO_M nele, corta a
// chegada: o que vem antes não emenda. Parado na porta o celular grava de minuto em minuto (14/12: 60,06 s entre os
// dois últimos pontos), e essa espera não é buraco.
export const BURACO_MS = 60_000;
export const BURACO_M = 50;

// O trecho da entrada até a porta, quando ele chegou por outro lado que não o fim da linha do app; senão null.
// `porta`: o pino da entrega. `fimDaLinha`: onde a linha do serviço de ruas acabava, para esta parada.
export function entradaDoRastro(rastro: PontoDoRastro[], porta: Ponto, fimDaLinha: Ponto): [number, number][] | null {
  if (rastro.length < 3) return null;
  if (haversine(rastro[rastro.length - 1], porta) > NA_PORTA_M) return null;
  const fimAtePorta = haversine(fimDaLinha, porta);
  if (fimAtePorta < PORTA_NA_RUA_M) return null;
  let i = rastro.length - 1;
  const buraco = (j: number) => rastro[j].quando - rastro[j - 1].quando > BURACO_MS && haversine(rastro[j], rastro[j - 1]) > BURACO_M;
  while (i > 0 && haversine(rastro[i - 1], porta) <= CHEGADA_M && !buraco(i)) i--;
  const chegada = rastro.slice(i);
  // a chegada tem de vir de fora da vizinhança da porta, pelo menos de tão longe quanto o fim da linha
  if (haversine(chegada[0], porta) < fimAtePorta) return null;
  if (chegada.some(p => haversine(p, fimDaLinha) <= PASSOU_PELO_FIM_M)) return null;
  const trecho = afinar(chegada.map(p => [p.lat, p.lng] as [number, number]));
  return trecho.length >= 2 ? trecho : null;
}

// o trecho guardado tem de terminar a até isto do pino de hoje: o pino que andou para outra casa não usa a entrada
export const ENTRADA_DO_PINO_M = 60;

export interface EntradaDaNuvem {
  chave_lugar: string;
  trecho: [number, number][];
}

// Põe em cada parada por entregar a entrada do seu lugar, se o trecho termina no pino dela. Devolve em quantas a
// entrada mudou (chegou, trocou ou saiu): só então a rota precisa das contas de novo.
export function aplicarEntradas(ps: Parada[], entradas: EntradaDaNuvem[], chaveDe: (p: Parada) => string | null): number {
  const porChave = new Map(entradas.map(x => [x.chave_lugar, x.trecho]));
  let mudaram = 0;
  for (const p of ps) {
    if (p.entregue || p.lat == null || p.lng == null) continue;
    const k = chaveDe(p), t = k ? porChave.get(k) : undefined;
    const fim = t && t.length >= 2 ? t[t.length - 1] : null;
    const nova = fim && haversine({lat: fim[0], lng: fim[1]}, {lat: p.lat, lng: p.lng}) <= ENTRADA_DO_PINO_M ? t : undefined;
    if (JSON.stringify(nova) === JSON.stringify(p.entrada)) continue;
    if (nova) p.entrada = nova; else delete p.entrada;
    mudaram++;
  }
  return mudaram;
}

// Até onde pedir o caminho ao serviço de ruas: a entrada, se a parada tem uma; senão o pino.
export function alvoDaLinha(p: Ponto & {entrada?: [number, number][]}): Ponto {
  return p.entrada ? {lat: p.entrada[0][0], lng: p.entrada[0][1]} : {lat: p.lat, lng: p.lng};
}

// A linha do serviço até a entrada, seguida do trecho até a porta.
export function comEntrada(linha: [number, number][], entrada: [number, number][] | undefined): [number, number][] {
  if (!entrada || entrada.length < 2) return linha;
  return [...linha, ...entrada];
}

// O fim da linha do serviço de ruas, sem o trecho da entrada: é com ele que a próxima chegada se compara.
export function fimDaRua(linha: [number, number][]): Ponto | null {
  const u = linha[linha.length - 1];
  return u ? {lat: u[0], lng: u[1]} : null;
}

