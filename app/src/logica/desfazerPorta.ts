import {hojeLocal} from './uso';
import type {Parada, PortaAntes} from './tipos';

// "Às vezes o cliente fala depois que é uma localização errada, e temos o trabalho de arrumar"
// (dono, 25/11). O desfazer da porta era o aviso de 10 s; o do "Entreguei aqui", só junto com a
// entrega. Medido no banco no mesmo dia: de 286 vezes que um motorista mudou de novo, em mais de
// 25 m, a porta que o próprio motorista tinha marcado, 148 foram mais de 2 min depois.
//
// A porta ainda se desfaz pelo cartão enquanto o pino está onde a marcação pôs, e no mesmo dia.
// Mexido de novo depois, a marcação de antes já não descreve o pino; de outro dia, ninguém lembra
// mais de onde ele estava.
export interface PortaDesfazivel {
  de: 'mudanca' | 'entrega' | 'juntar';
  quando: number;
  // o pino mudou sem virar porta: o cartão não diz "Porta marcada" e o desfazer não chama a nuvem
  soNestaRota?: boolean;
}

const valeAinda = (p: Parada, a: PortaAntes | undefined, hoje: string): a is PortaAntes & {quando: number} =>
  !!a && a.quando != null && hojeLocal(a.quando) === hoje && p.lat === a.porta.lat && p.lng === a.porta.lng;

// O Juntar de hoje (dono, 23/12: "um botão só deve fazer a ação completa") vale enquanto todas as do toque estão por
// entregar e no ponto onde ele as pôs. Entregues, ou mexidas depois, o que está no pino já não é o Juntar. Sem a lista
// das paradas não dá para olhar as outras do toque, e o Juntar fica de fora.
function juntadaVale(p: Parada, paradas: Parada[], hoje: string): boolean {
  const j = p.juntada;
  if (!j || hojeLocal(j.quando) !== hoje) return false;
  return paradas.filter(q => q.juntada?.grupo === j.grupo).every(q => !q.entregue && q.lat === j.porta.lat && q.lng === j.porta.lng);
}

export function portaDesfazivel(p: Parada, agora = Date.now(), paradas?: Parada[]): PortaDesfazivel | null {
  const hoje = hojeLocal(agora);
  // a porta que uma delas tinha antes de juntar fica no mesmo ponto, mas é mais velha: o que está no pino é o Juntar
  if (paradas && juntadaVale(p, paradas, hoje) && !(valeAinda(p, p.mudanca, hoje) && p.mudanca.quando > p.juntada!.quando))
    return {de: 'juntar', quando: p.juntada!.quando};
  // a mudança vem depois da entrega quando as duas existem: é a que está no pino
  if (valeAinda(p, p.mudanca, hoje)) return {de: 'mudanca', quando: p.mudanca.quando, ...(p.mudanca.soNestaRota ? {soNestaRota: true} : {})};
  if (valeAinda(p, p.portaAntes, hoje)) return {de: 'entrega', quando: p.portaAntes.quando};
  return null;
}
