import {montarRota as calcularRota} from '../logica/montagem';
import {andouDemais, ORDEM_AO_VIVO_MS, pontoDePartida, reorganizarDaqui, reorganizarDoGps} from '../logica/reorganizar';
import type {Parada, Perna, Ponto, Rota} from '../logica/tipos';
import {loja, status} from '../loja';
import {proximaDaRota} from '../logica/linhaQueFalta';
import {linhaDaRota, matriz} from '../servicos/ruas';
import {contar, e, enviarFila, quandoAPosicaoMudar, ui} from './base';
import {registrarComoFicou} from './registro';

export const SEGUE_DAQUI = 'Fora da ordem: a sequência agora segue daqui.';

const ordemDe = (r: Rota) => r.areas.map(a => a.ordem.join(',')).join('|');

// A última ordem refeita no caminho. Desfazer a entrega que a causou devolve a de antes: o toque
// no pino errado não pode deixar a rota saindo de um lugar onde ele nunca esteve.
let ultima: {por: string; area: string; rota: Rota; ordem: string; antes: {rota: Rota; pernas: Record<string, Perna>}} | null = null;

// A linha verde é desenhada pelo serviço de ruas, com rede. Sem rede, a ordem muda na hora e a
// linha da área fica para depois: o desenho da ordem velha mentiria sobre o caminho.
const semLinha = new Map<string, {rota: Rota; pontos: Ponto[]}>();

// Chamada antes de marcar a entrega. Diz se a ordem mudou.
export function seguirDaqui(p: Parada): boolean {
  const r = reorganizarDaqui(e(), p);
  if (!r) return false;
  ultima = {por: p.id, area: r.area, rota: r.rota, ordem: ordemDe(r.rota), antes: {rota: e().rota!, pernas: e().pernas}};
  e().rota = r.rota;
  e().pernas = {...e().pernas, ...r.pernas};
  // rota em linha reta não tinha linha, e continua sem
  if (r.rota.porRuas) semLinha.set(r.area, {rota: r.rota, pontos: r.pontos});
  void pedirLinhas();
  return true;
}

// Ao vivo (logica/reorganizar.ts, reorganizarDoGps): a cada leitura do GPS na Rota, no máximo uma conta por minuto.
// Não com o cartão de um pino aberto (ele está olhando ou entregando ali), nem com o "Ir até aqui" (ele escolheu),
// nem mexendo num pino, nem com um Desfazer na tela: a entrega desfeita devolve a ordem de antes, e a ordem trocada
// por baixo dela faria o Desfazer não achar o que devolver. GPS ruim não diz onde ele está.
export const AO_VIVO_GPS_M = 50;
// A conta roda na tela, a cada minuto, com ele dirigindo: 40 ms em vez dos 150 da entrega fora da ordem. A medição no GPS
// gravado (61% de próxima certa) usou 10 ms num PC, uns 3 a 4 vezes mais rápido que o celular.
export const AO_VIVO_CONTA_MS = 40;
let contaAoVivo = 0;
let proximaVista: string | null | undefined;
export function ordemAoVivo(agora = Date.now()) {
  const eu = ui.euAqui;
  // A próxima da tela fica pelo menos um minuto, troque ela por onde trocar: a entrega, o Depois, a rota montada ou
  // refeita, o app aberto agora. Só a conta de um minuto atrás deixava a próxima nova trocar segundos depois da entrega.
  const R = e().rota, prox = R ? proximaDaRota(R, loja.parada) : null;
  if (prox !== proximaVista) { proximaVista = prox; contaAoVivo = agora; }
  if (!eu || eu.precisao > AO_VIVO_GPS_M || agora - contaAoVivo < ORDEM_AO_VIVO_MS) return;
  // Escondido, ele não vê a troca: com o Waze aberto pela próxima, o Waze o leva a ela e o app, atrás, mostraria outra
  // na volta. Volta a contar quando ele olha.
  if (document.hidden) return;
  if (ui.tela !== 'rota' || ui.pino || ui.irAte || ui.posicionando || ui.ocupado || ui.desfazer) return;
  contaAoVivo = agora;
  const r = reorganizarDoGps(e(), eu, AO_VIVO_CONTA_MS);
  if (!r) return;
  // a entrega de antes já não devolve uma ordem: esta é outra
  ultima = null;
  e().rota = r.rota;
  e().pernas = {...e().pernas, ...r.pernas};
  proximaVista = proximaDaRota(r.rota, loja.parada);
  if (r.rota.porRuas) semLinha.set(r.area, {rota: r.rota, pontos: r.pontos});
  contar('ordem-ao-vivo');
  void pedirLinhas();
  loja.mudou();
}

// Desfeita a entrega que mudou a ordem, a ordem de antes volta, se nada mais mexeu nela depois.
export function voltarOrdem(p: Parada): boolean {
  const u = ultima;
  if (!u || u.por !== p.id) return false;
  ultima = null;
  semLinha.delete(u.area);
  const atual = e().rota;
  if (!atual || atual !== u.rota || ordemDe(atual) !== u.ordem) return false;
  e().rota = {...u.antes.rota, desatualizada: atual.desatualizada, mudouMuito: atual.mudouMuito, mexidas: atual.mexidas};
  e().pernas = u.antes.pernas;
  return true;
}

let pedindo = false;
// Sem a resposta, a área fica sem linha. Esperar a próxima entrega deixava o mapa sem caminho
// justo no trecho em que ele mais precisa (dono, 27/11: "a rota sumiu, sem eu fazer nada"): tenta
// de novo sozinho. O serviço de ruas é de graça e pede calma: uma tentativa a cada 20 s basta.
export const DE_NOVO = 20_000;
let deNovo: ReturnType<typeof setTimeout> | undefined;

// Pede as linhas que ficaram para depois. Roda a cada entrega, quando a rede volta e, faltando
// alguma, a cada DE_NOVO.
export async function pedirLinhas() {
  if (pedindo) return;
  clearTimeout(deNovo);
  deNovo = undefined;
  pedindo = true;
  try {
    for (;;) {
      const [area, f] = semLinha.entries().next().value ?? [];
      if (!area || !f) return;
      if (e().rota !== f.rota) { semLinha.delete(area); continue; }
      const linha = await linhaDaRota(f.pontos);
      // sem rede, ou o serviço não respondeu: tenta de novo daqui a pouco
      if (!linha) { deNovo = setTimeout(() => void pedirLinhas(), DE_NOVO); return; }
      // a ordem mudou de novo enquanto esperava: a volta seguinte pede a nova
      if (semLinha.get(area) !== f || e().rota !== f.rota) continue;
      const ra = f.rota.areas.find(a => a.id === area);
      if (ra) ra.linha = linha;
      semLinha.delete(area);
      loja.mudou();
    }
  } finally {
    pedindo = false;
  }
}

// Um pino do que falta andou demais (andouDemais, em logica/reorganizar.ts): com rede, a rota se
// refaz sozinha, sem ele tocar em nada (dono, 15/11: "quando mudamos pinos, ela reage?"). Espera
// ele parar de mexer nos pinos: arrumando vários em Conferir, refaz uma vez só, e o serviço de
// ruas, que é de graça e pede no máximo um pedido por segundo, não leva um pedido por pino.
export const QUIETO = 10_000;
let espera: ReturnType<typeof setTimeout> | undefined;
// a que ele desfez: não volta a ser refeita sozinha na mudança seguinte
let recusada: Rota | null = null;

export function agendarRefazer() {
  clearTimeout(espera);
  if (e().rota && e().rota !== recusada && andouDemais(e())) espera = setTimeout(() => void refazerSozinha(), QUIETO);
}
quandoAPosicaoMudar(agendarRefazer);

// O aviso tem uma vaga. Com o GPS pulando, a rota refeita chegou logo depois de uma entrega e tomou o lugar do aviso
// dela: o Desfazer à vista passou a ser o da rota, e quem tocasse para desfazer a entrega desfazia a rota (celular de
// teste, 21/12). Com outro Desfazer na tela, espera ele sair; 30 s no máximo, para um aviso preso não segurar a rota.
const OUTRO_DESFAZER = 2_000;
let esperando = 0;

export async function refazerSozinha() {
  // sem rede fica o aviso de sempre, com o "Refazer a rota"; a rede voltando, main.tsx agenda de novo
  if (ui.ocupado || !navigator.onLine || !e().rota || e().rota === recusada || !andouDemais(e())) return;
  if (ui.desfazer && esperando < 15) {
    esperando++;
    clearTimeout(espera);
    espera = setTimeout(() => void refazerSozinha(), OUTRO_DESFAZER);
    return;
  }
  esperando = 0;
  const {rota: velha, pernas, inicio, areas} = e();
  const voltar = () => Object.assign(e(), {rota: velha, pernas, inicio, areas});
  ui.ocupado = true;
  try {
    const partida = pontoDePartida(e(), ui.euAqui, Date.now());
    if (partida) e().inicio = partida;
    const nova = await calcularRota(e(), {matriz, linha: linhaDaRota});
    // sem acesso às ruas, a de antes, feita pelas ruas, é melhor: fica ela, com o aviso
    if (!nova.porRuas && velha!.porRuas) { voltar(); return; }
    registrarComoFicou(nova.porRuas ? null : nova.motivoSemRuas || 'sem motivo anotado');
    enviarFila();
    status('Um pino mudou de lugar, e a rota foi refeita.', 8000, () => {
      if (e().rota !== nova) return;
      voltar();
      recusada = velha;
      loja.mudou();
      status('A rota de antes voltou.', 3000);
    });
  } catch {
    voltar();
  } finally {
    ui.ocupado = false;
    loja.mudou();
  }
}
