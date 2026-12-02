import {haversine, MESMO_LUGAR, RAIO_BLOCO} from './geo';
import {mesmaPortaPeloNome, mesmoEndereco} from './texto';
import type {Parada, Ponto} from './tipos';

export const PIXELS_JUNTOS = 38;

export interface Pilha {
  ps: Parada[];
  x: number;
  y: number;
  estado: string;
  // deslocamento do desenho, em pixels, quando várias separadas dividem o mesmo ponto (`emLeque`)
  dx?: number;
  dy?: number;
}

const estadoDe = (p: Parada) => p.entregue ? 'e' : p.adiada ? 'a' : 'p';
// Separada pelo motorista para ter o seu pino (26/10): não entra na pilha de ninguém, nem recebe.
const sozinha = (p: Parada) => !!p.separada && !p.entregue;

// O mesmo lugar, que nenhum zoom separa: o mesmo endereço a até 150 m, ou a mesma porta pelo nome.
const mesmoLugar = (a: Parada, b: Parada) => haversine(a as Ponto, b as Ponto) <= MESMO_LUGAR
  && (mesmoEndereco([a.texto, b.texto]) || mesmaPortaPeloNome(a, b));

// O pino de uma pilha é desenhado na primeira dela pela ordem da rota, e é com essa que as outras
// se medem: o grupo nasce dela. Nascendo da primeira da planilha, a pilha decidia por um ponto e
// aparecia em outro. Em 16/10 o Luan entregou "aqui" os dois do 1630, ao lado de uma ADS do 1623
// que a planilha punha na porta do Mercure: entregues, eles entraram na pilha dos entregues do
// 1623, e o pino foi desenhado 40 m acima. Desfazendo, voltava; entregando de novo, sumia.
//
// No zoom máximo (`soMesmoLugar`), juntar pelo desenho já não tira bagunça da tela: esconde casa.
// Os 38 px dão uns 11 m ali, e duas casas uma em frente à outra, a 8 m, viravam um pino que nenhum
// zoom separava (dono, 15/11: "pra arrumar é um saco"). No histórico, 11,5% dos endereços ficavam
// presos num pino dividido. Ali só junta o mesmo endereço, e as que se cobrem abrem em leque.
//
// A próxima parada (`aparte`) também só junta o mesmo endereço, em qualquer zoom (dono, 30/11, com a
// foto do "P8+13 ×2" chegando na P8, a 16 m da P13: "tem que dividir logo os pinos, atrapalha, pensamos
// que é o mesmo lugar"). Separar todas pelo endereço abria em V de 13 a 31 pinos por rota no zoom 17;
// só a próxima é um pino a mais, e é para ela que ele está indo.
export function empilhar(ps: Parada[], projetar: (p: Ponto) => {x: number; y: number}, ordem: (p: Parada) => number = () => 0, soMesmoLugar = false,
  aparte: (p: Parada) => boolean = () => false): Pilha[] {
  const out: Pilha[] = [];
  for (const p of [...ps].sort((a, b) => ordem(a) - ordem(b))) {
    if (p.lat == null || p.lng == null) continue;
    const pt = projetar(p as Ponto);
    const estado = estadoDe(p);
    if (sozinha(p)) { out.push({ps: [p], x: pt.x, y: pt.y, estado}); continue; }
    const doLugar = out.find(x => x.estado === estado && !sozinha(x.ps[0]) && mesmoLugar(x.ps[0], p));
    const g = doLugar || !soMesmoLugar && !aparte(p) && out.find(x => x.estado === estado && !sozinha(x.ps[0]) && !x.ps.some(aparte)
      && Math.abs(x.x - pt.x) < PIXELS_JUNTOS && Math.abs(x.y - pt.y) < PIXELS_JUNTOS);
    if (g) g.ps.push(p);
    else out.push({ps: [p], x: pt.x, y: pt.y, estado});
  }
  return out;
}

// "As paradas que aparecem pra ele sejam a quantidade de pinos no mapa" (Luan, pelo dono, 18/11). As
// paradas da Shopee não batiam com o mapa: na rota dele de 18/11 eram 40, em 50 pontos (a P37 com
// dois endereços a 919 m; a P6 e a P40 na mesma porta). O pino aqui é o lugar, como o mapa mostra no
// zoom máximo, e não muda com o zoom nem com a entrega: a separada é sempre um pino, mesmo entregue
// (no mapa, entregue, ela pode cair na pilha das outras, e o total do dia encolheria). Feito quando
// tudo dele foi entregue. Sem posição não há pino.
export function pinosDoDia(ps: Parada[]): {feitos: number; total: number} {
  const lugares: Parada[][] = [];
  for (const p of ps) {
    if (p.lat == null || p.lng == null) continue;
    const l = !p.separada && lugares.find(x => !x[0].separada && mesmoLugar(x[0], p));
    if (l) l.push(p);
    else lugares.push([p]);
  }
  return {feitos: lugares.filter(l => l.every(p => p.entregue)).length, total: lugares.length};
}

// O aviso do cartão de um pino que junta entregas a mais de RAIO_BLOCO uma da primeira (pilha da
// tela, não do chão): ali o cartão não oferece "Entreguei aqui", que marcaria a porta de uma no
// lugar da outra, e manda aproximar o mapa. Dizia sempre "ruas diferentes", e no P24 de 25/11 (foto
// do dono na rua) eram as duas da mesma travessa, a 54 m, e as duas com porta verificada, que não se
// marca de novo: o cartão mandava fazer o que não deixava. Agora diz a distância, que é o que o app
// sabe de verdade, e só aparece quando aproximar dá alguma porta para marcar.
export function avisoDeAproximar(pendentes: Parada[]): string | null {
  const ps = pendentes.filter((p): p is Parada & Ponto => p.lat != null && p.lng != null);
  if (ps.length < 2 || ps.every(p => haversine(p, ps[0]) <= RAIO_BLOCO)) return null;
  if (ps.every(p => p.precisao === 'confirmado')) return null;
  let maior = 0;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) maior = Math.max(maior, haversine(ps[i], ps[j]));
  const distancia = maior >= 1000 ? `${(maior / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(maior)} m`;
  return `Entregas a ${ps.length > 2 ? 'até ' : ''}${distancia} uma da outra neste pino: aproxime o mapa para marcar a porta de cada uma.`;
}

// As separadas que ainda estão no mesmo ponto (acabaram de ser separadas, ninguém arrumou)
// abrem em leque por cima dele, cada uma no seu pino, para ele tocar e arrumar uma por uma
// (dono, 26/10). Só o desenho anda: a posição gravada continua a do ponto, e o mapa liga cada
// pino a ele com um traço.
//
// O leque é um V (dono, 18/11): em volta do ponto, com dois, um ia para cima e o outro para baixo,
// e os traços viravam uma barra em pé que sumia atrás dos pinos, sem dizer que era um lugar só.
// Entre um pino e o seguinte, 60 graus, e no máximo 120 no V inteiro; com mais pinos, os braços
// crescem para eles não se cobrirem (o pino tem 30 px).
export const RAIO_LEQUE = 42;
const ENTRE_PINOS = Math.PI / 3;
const ABERTURA = 2 * Math.PI / 3;
function emV(n: number, raio: number): {dx: number; dy: number}[] {
  const passo = Math.min(ENTRE_PINOS, ABERTURA / (n - 1));
  const r = Math.max(raio, 36 / (2 * Math.sin(passo / 2)));
  return Array.from({length: n}, (_, k) => {
    const a = -Math.PI / 2 + (k - (n - 1) / 2) * passo;
    return {dx: Math.round(r * Math.cos(a)), dy: Math.round(r * Math.sin(a))};
  });
}

export function emLeque(pilhas: Pilha[], raio = RAIO_LEQUE): Pilha[] {
  const soltas = pilhas.filter(g => g.ps.length === 1 && sozinha(g.ps[0]));
  const feitas = new Set<Pilha>();
  for (const g of soltas) {
    if (feitas.has(g)) continue;
    const juntas = soltas.filter(x => !feitas.has(x) && Math.abs(x.x - g.x) < 2 && Math.abs(x.y - g.y) < 2);
    juntas.forEach(x => feitas.add(x));
    if (juntas.length < 2) continue;
    emV(juntas.length, raio).forEach((d, k) => { juntas[k].dx = d.dx; juntas[k].dy = d.dy; });
  }
  return pilhas;
}

// No zoom máximo, os pinos de endereços diferentes que ainda se cobrem (o pino tem 30 px; mais
// perto que isto, o dedo acerta o de cima) abrem no mesmo V, por cima do meio deles, cada um ligado
// ao seu ponto por um traço. Da esquerda para a direita como estão, para os traços não se cruzarem.
// Só os que faltam: é neles que ele toca para entregar e arrumar.
export const SE_COBREM = 24;

// Fora do zoom máximo, só a próxima tem o pino dela (empilhar, `aparte`), e as vizinhas que ela
// deixou de fora ficam embaixo dela: abrem em V com ela, para ele ver que são lugares diferentes e
// tocar em qualquer um. As outras pilhas do mapa ficam como estão.
export function abrirEmVoltaDaProxima(pilhas: Pilha[], ehProxima: (p: Parada) => boolean, raio = RAIO_LEQUE): Pilha[] {
  const dela = pilhas.find(g => g.ps.some(ehProxima));
  if (!dela || dela.dx != null) return pilhas;
  const cobertas = pilhas.filter(g => g !== dela && g.estado !== 'e' && g.dx == null
    && Math.abs(g.x - dela.x) < SE_COBREM && Math.abs(g.y - dela.y) < SE_COBREM);
  if (cobertas.length) abrirAsQueSeCobrem([dela, ...cobertas], raio);
  return pilhas;
}
export function abrirAsQueSeCobrem(pilhas: Pilha[], raio = RAIO_LEQUE): Pilha[] {
  const livres = pilhas.filter(g => g.estado !== 'e' && g.dx == null);
  const feitas = new Set<Pilha>();
  for (const g of livres) {
    if (feitas.has(g)) continue;
    const juntas = livres.filter(x => !feitas.has(x) && Math.abs(x.x - g.x) < SE_COBREM && Math.abs(x.y - g.y) < SE_COBREM);
    juntas.forEach(x => feitas.add(x));
    if (juntas.length < 2) continue;
    const cx = juntas.reduce((s, x) => s + x.x, 0) / juntas.length;
    const cy = juntas.reduce((s, x) => s + x.y, 0) / juntas.length;
    const daEsquerda = [...juntas].sort((a, b) => a.x - b.x);
    emV(daEsquerda.length, raio).forEach((d, k) => {
      const x = daEsquerda[k];
      x.dx = Math.round(cx + d.dx - x.x);
      x.dy = Math.round(cy + d.dy - x.y);
    });
  }
  return pilhas;
}

// O pino do leque se inclina para apontar o seu ponto, na ponta do traço (dono, 18/11): os braços
// do V terminam na ponta dos pinos. Em graus, no sentido do relógio; fora do leque, fica em pé.
export const inclinacao = (g: Pilha) => !g.dx && !g.dy ? 0 : Math.round(Math.atan2(g.dx!, -g.dy!) * 180 / Math.PI);

// O balão da parada da Shopee em cima de cada pino ("P15", "P1 ×2"). Era o balão do Leaflet, que não se
// toca: o dedo nele caía no mapa ou no pino de baixo, de outra entrega (medido em 01/12 na rota de 80
// paradas: em todo zoom, nenhum balão abria o seu pino). Com os pinos juntos, um cobria o outro (fotos do
// dono de 01/12, "P15" em cima de "P15", "×7" em cima de "P1 ×2": "o ideal é conseguir clicar em balões que
// estejam perto, de uma forma agradável"). Agora o balão faz parte do pino, e o toque nele abre o pino. Só
// aparece o balão que não cobre outro balão nem outro pino: um balão por cima tomaria o toque do pino
// de baixo. A preferência é da próxima, depois da ordem da rota. O que não cabe está no cartão do pino.
export const BALAO_ALTO = 17;
// da ponta do pino até a base do balão, na direção da cabeça
export const BALAO_ACIMA = 36;
const LETRA = 7, BALAO_FOLGA = 10, PINO = 30;
export const larguraDoBalao = (texto: string) => texto.length * LETRA + BALAO_FOLGA;

export interface PinoNaTela {
  chave: string;
  // a ponta do pino, em pixels
  x: number;
  y: number;
  // inclinação no leque, em graus (inclinacao)
  giro: number;
  // vazio: sem balão (tudo entregue)
  balao: string;
  // menor primeiro: a próxima, depois a ordem da rota
  vez: number;
  // entregue não disputa o toque: fica por baixo
  apagado: boolean;
}

interface Caixa { l: number; t: number; r: number; b: number }
// uma folga entre o balão e o resto: colado no pino de cima, o balão parecia ser dele
const FOLGA = 2;
const cortam = (a: Caixa, b: Caixa) => a.l - FOLGA < b.r && b.l < a.r + FOLGA && a.t - FOLGA < b.b && b.t < a.b + FOLGA;
function direcao(giro: number) {
  const a = giro * Math.PI / 180;
  return {sx: Math.sin(a), sy: -Math.cos(a)};
}
// Onde o balão fica: em cima do pino; se ali ele cobre outro, ao lado ou embaixo (Pedro, 02/12, em vídeo: o pino
// "8+1" da P3+29 nunca mostrava o balão, em zoom nenhum, a 37 px do pino da próxima: em cima, o "P3+29 ×9"
// batia nela, e sumia com espaço vazio do outro lado). No leque, o balão vai na cabeça do pino inclinado.
export type LadoDoBalao = 'cima' | 'direita' | 'esquerda' | 'baixo';
const LADOS: LadoDoBalao[] = ['cima', 'direita', 'esquerda', 'baixo'];
// do lado do pino: a distância da ponta até o balão, na horizontal, e a altura do meio da cabeça
export const BALAO_AO_LADO = 19;
export const BALAO_ABAIXO = 4;
export function caixaDoBalao(p: PinoNaTela, lado: LadoDoBalao = 'cima'): Caixa {
  const w = larguraDoBalao(p.balao), meio = p.y - PINO / 2;
  if (p.giro || lado === 'cima') {
    const {sx, sy} = direcao(p.giro);
    const bx = p.x + BALAO_ACIMA * sx, by = p.y + BALAO_ACIMA * sy;
    return {l: bx - w / 2, r: bx + w / 2, t: by - BALAO_ALTO, b: by};
  }
  if (lado === 'direita') return {l: p.x + BALAO_AO_LADO, r: p.x + BALAO_AO_LADO + w, t: meio - BALAO_ALTO / 2, b: meio + BALAO_ALTO / 2};
  if (lado === 'esquerda') return {l: p.x - BALAO_AO_LADO - w, r: p.x - BALAO_AO_LADO, t: meio - BALAO_ALTO / 2, b: meio + BALAO_ALTO / 2};
  return {l: p.x - w / 2, r: p.x + w / 2, t: p.y + BALAO_ABAIXO, b: p.y + BALAO_ABAIXO + BALAO_ALTO};
}
function caixaDoPino(p: PinoNaTela): Caixa {
  const {sx, sy} = direcao(p.giro), cx = p.x + PINO / 2 * sx, cy = p.y + PINO / 2 * sy;
  return {l: cx - PINO / 2, r: cx + PINO / 2, t: cy - PINO / 2, b: cy + PINO / 2};
}

// Os pinos que mostram o balão, e de que lado dele.
export function baloesQueCabem(pinos: PinoNaTela[]): Map<string, LadoDoBalao> {
  const vivos = pinos.filter(p => !p.apagado);
  const obstaculos = vivos.map(p => ({chave: p.chave, c: caixaDoPino(p)}));
  const postos: Caixa[] = [];
  const cabem = new Map<string, LadoDoBalao>();
  for (const p of [...vivos].filter(p => p.balao).sort((a, b) => a.vez - b.vez)) {
    for (const lado of p.giro ? ['cima' as const] : LADOS) {
      const c = caixaDoBalao(p, lado);
      if (postos.some(o => cortam(c, o)) || obstaculos.some(o => o.chave !== p.chave && cortam(c, o.c))) continue;
      postos.push(c);
      cabem.set(p.chave, lado);
      break;
    }
  }
  return cabem;
}
