import {devoRefazer, ENTRE_PEDIDOS_MS, GPS_BOM_M, vigiaNova} from '../logica/desvio';
import {caminhoFeito, DEPOIS_MS, guardarNoRastro, ondeSaiu, trechoEvitado, type PontoDoRastro} from '../logica/desviosDaLinha';
import {alvoDaLinha, comEntrada, entradaDoRastro, fimDaRua, RASTRO_DA_ENTRADA_MS} from '../logica/entradaDaPorta';
import {haversine} from '../logica/geo';
import {chaveDaParada} from '../logica/texto';
import type {Parada, Ponto} from '../logica/tipos';
import {destinoDaVez} from '../logica/linhaQueFalta';
import {manobraDaVez} from '../logica/manobras';
import {CHAVES} from '../logica/guarda';
import {guarda, loja, ouvirMudancas, status} from '../loja';
import {caminhoComManobras} from '../servicos/ruas';
import {contar, e, enviarFila, fila, ui} from './base';
import {irPara} from './navegacao';

// O caminho até a próxima, de onde ele está, com as curvas (logica/desvio.ts, logica/manobras.ts).
// Pedido uma vez por parada, quando ela vira a próxima, e de novo quando ele sai da linha. Vale até a
// próxima mudar: entregue ela, o seguinte é pedido.
// O guia das curvas, em cima do mapa (FaixaDaCurva), liga e desliga no Mais, para este celular
// (Pedro, pelo dono, 28/11: "gostaria que desse para ativar e desativar aquele guia por cima do
// mapa"). Desligado, só a faixa some: o caminho até a próxima continua sendo pedido, porque é a
// linha desenhada.
export const guiaLigado = () => guarda.ler<boolean>(CHAVES.guiaDasCurvas, true) !== false;

export function trocarGuia() {
  const ligar = !guiaLigado();
  guarda.gravar(CHAVES.guiaDasCurvas, ligar);
  contar(ligar ? 'guia-ligar' : 'guia-desligar');
  status(ligar ? 'Guia das curvas ligado.' : 'Guia das curvas desligado. Para ligar de novo: Mais.', 4000);
  loja.mudou(false);
}

// O mapa girando com o caminho (Mapa.tsx), também nos Ajustes deste celular, ligado de começo.
export const mapaGira = () => guarda.ler<boolean>(CHAVES.mapaGira, true) !== false;

export function trocarGiro() {
  const ligar = !mapaGira();
  guarda.gravar(CHAVES.mapaGira, ligar);
  contar(ligar ? 'giro-ligar' : 'giro-desligar');
  status(ligar ? 'O mapa gira com o caminho.' : 'O mapa fica com o norte para cima.', 4000);
  loja.mudou(false);
}

// A bússola: o mapa girado à mão volta ao norte para cima.
export function norteParaCima() {
  ui.giroManual = null;
  contar('norte-para-cima');
  loja.mudou(false);
}

// O que ele rodou no último minuto e meio, e o desvio esperando o caminho feito (logica/desviosDaLinha.ts).
let rastro: PontoDoRastro[] = [];
let anotando: {id: string; quando: number; saida: PontoDoRastro; evitado: [number, number][]} | null = null;

function anotarDesvio(linha: [number, number][] | null, eu: PontoDoRastro) {
  if (anotando || !linha || linha.length < 2) return;
  const saida = ondeSaiu(rastro, linha);
  const evitado = saida ? trechoEvitado(linha, saida) : [];
  if (!saida || evitado.length < 2) return;
  anotando = {id: `${eu.quando.toString(36)}-${Math.random().toString(36).slice(2, 10)}`, quando: eu.quando, saida, evitado};
}

function fecharDesvio(agora: number) {
  if (!anotando || agora - anotando.quando < DEPOIS_MS) return;
  const feito = caminhoFeito(rastro, anotando.saida);
  if (feito.length) {
    fila.enfileirar({tipo: 'desvio', id: anotando.id, quando: anotando.quando, evitado: anotando.evitado, feito});
    contar('desvio-anotado');
    void enviarFila();
  }
  anotando = null;
}

let vigia = vigiaNova();
let pedindo = false;
const tentouEm = new Map<string, number>();

// A entrada da porta (logica/entradaDaPorta.ts): os últimos minutos que ele rodou, e onde a linha do serviço de ruas
// acabou para cada parada. No Entreguei, os dois dizem se ele chegou à porta por outro lado.
let rastroLongo: PontoDoRastro[] = [];
const fimDaLinhaDe = new Map<string, Ponto>();

export function aprenderEntrada(p: Parada) {
  const fim = fimDaLinhaDe.get(p.id);
  // o "Só hoje" é um lugar de hoje, não a porta do endereço
  if (!fim || p.soHoje || p.lat == null || p.lng == null) return;
  const chave = chaveDaParada(p, e().cidade);
  const trecho = chave ? entradaDoRastro(rastroLongo, {lat: p.lat, lng: p.lng}, fim) : null;
  if (!chave || !trecho) return;
  fila.enfileirar({tipo: 'entrada', id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, chave, trecho});
  contar('entrada-aprendida');
  void enviarFila();
}

function pedir(para: string, de: {lat: number; lng: number}, ate: {lat: number; lng: number}, refeito: boolean) {
  pedindo = true;
  tentouEm.set(para, Date.now());
  void caminhoComManobras([de, ate]).then(r => {
    // sem resposta: pede de novo daqui a 20 s
    if (!r || r.linha.length < 2) return;
    // entregou enquanto esperava: o caminho é para uma que já não é a próxima
    if (destinoDaVez(e().rota!, loja.parada, ui.irAte)?.id !== para) return;
    const fim = fimDaRua(r.linha);
    if (fim) fimDaLinhaDe.set(para, fim);
    // com a entrada da porta, a linha do serviço vai até ela, e o trecho de quem já chegou lá segue até a porta
    ui.desvio = {para, linha: comEntrada(r.linha, loja.parada(para)?.entrada)};
    ui.manobras = {para, lista: r.manobras, passadas: 0};
    vigia = {...vigia, foraDesde: null};
    if (refeito) contar('caminho-refeito');
    loja.mudou(false);
  }).finally(() => {
    pedindo = false;
    // a próxima mudou enquanto esperava: o pedido dela não saiu, porque este estava no meio
    const R = e().rota;
    if (R && destinoDaVez(R, loja.parada, ui.irAte)?.id !== para) queueMicrotask(vigiarCaminho);
  });
}

// A próxima mudou (entregou, deixou para depois, a ordem se refez): o caminho com as curvas sai na
// hora. Esperar a próxima leitura do GPS deixava a faixa vazia na porta: parado, o celular pode
// ficar sem mandar leitura nova.
let proximaVista: string | null = null;
export function vigiarAProxima() {
  return ouvirMudancas(() => {
    const id = e().rota ? destinoDaVez(e().rota!, loja.parada, ui.irAte)?.id ?? null : null;
    if (id === proximaVista) return;
    proximaVista = id;
    queueMicrotask(vigiarCaminho);
  });
}

// Chegando na próxima com o cartão minimizado, ele abre sozinho com os botões de entregar (dono,
// 28/11: "ao chegar poderia abrir a aba onde tem Entreguei, para adiantar"). Uma vez por parada:
// minimizou de novo, fica. Não mexe na escolha de minimizar: a próxima já vem minimizada.
export const CHEGANDO_M = 60;
let abriuPara: string | null = null;
function abrirAoChegar(eu: {lat: number; lng: number; precisao: number}, id: string) {
  if (!ui.minimizado || abriuPara === id || eu.precisao > GPS_BOM_M) return;
  const p = loja.parada(id);
  if (!p || p.lat == null || p.lng == null || haversine(eu, {lat: p.lat, lng: p.lng}) > CHEGANDO_M) return;
  abriuPara = id;
  contar('abriu-ao-chegar');
  ui.abertoAoChegar = id;
  loja.mudou(false);
}

// "Ir até aqui", no cartão de um pino: a linha, as curvas e o seguir vão até ele; a ordem da rota fica.
export function irAte(id: string) {
  ui.irAte = id;
  ui.desvio = null;
  ui.manobras = null;
  ui.seguindo = true;
  contar('ir-ate-aqui');
  // fecha o cartão do pino: o mapa volta a segui-lo, a caminho do escolhido; o cartão de baixo, do começo
  irPara('rota');
  requestAnimationFrame(() => document.getElementById('painel')?.scrollTo(0, 0));
  queueMicrotask(vigiarCaminho);
}

export function voltarParaAOrdem() {
  ui.irAte = null;
  ui.desvio = null;
  ui.manobras = null;
  contar('voltar-para-ordem');
  loja.mudou(false);
  queueMicrotask(vigiarCaminho);
}

// Cada leitura do GPS passa por aqui. Só com a Rota na frente: o Admin aberto no computador, longe de
// tudo, pedia um caminho a cada 20 s o dia inteiro.
export function vigiarCaminho() {
  const eu = ui.euAqui, R = e().rota;
  if (!eu || !R || ui.tela !== 'rota' || document.visibilityState !== 'visible') return;
  if (eu.precisao <= GPS_BOM_M && eu.quando !== rastro.at(-1)?.quando) {
    const ponto = {lat: eu.lat, lng: eu.lng, quando: eu.quando};
    rastro = guardarNoRastro(rastro, ponto);
    rastroLongo = [...rastroLongo.filter(x => x.quando >= eu.quando - RASTRO_DA_ENTRADA_MS && x.quando < eu.quando), ponto];
  }
  fecharDesvio(eu.quando);
  // entregue o escolhido, volta para a ordem da rota
  if (ui.irAte && loja.parada(ui.irAte)?.entregue !== false) ui.irAte = null;
  const c = destinoDaVez(R, loja.parada, ui.irAte);
  if (ui.desvio && ui.desvio.para !== c?.id) ui.desvio = null;
  if (ui.manobras && ui.manobras.para !== c?.id) ui.manobras = null;
  if (!c) return;
  abrirAoChegar(eu, c.id);
  // `ate` é a porta; o caminho é pedido até a entrada dela, quando há uma
  const destino = loja.parada(c.id)!, ate = {lat: destino.lat!, lng: destino.lng!};
  const alvo = alvoDaLinha({...ate, entrada: destino.entrada});
  if (ui.manobras) {
    const v = manobraDaVez(ui.manobras.lista, ui.manobras.passadas, eu, ui.desvio?.para === c.id ? {linha: ui.desvio.linha, porta: ate} : undefined);
    if (v && v.passadas !== ui.manobras.passadas) ui.manobras = {...ui.manobras, passadas: v.passadas};
  }
  if (pedindo) return;
  // a próxima mudou: o caminho com as curvas, de onde ele está
  if (!ui.desvio && eu.precisao <= GPS_BOM_M && Date.now() - (tentouEm.get(c.id) ?? -Infinity) >= ENTRE_PEDIDOS_MS) {
    pedir(c.id, eu, alvo, false);
    return;
  }
  const linha = ui.desvio ? ui.desvio.linha : c.trecho;
  const r = devoRefazer(linha, eu, ate, vigia);
  vigia = r.vigia;
  if (r.pedir) {
    // ele largou a linha do app: o trecho evitado e, daqui a pouco, o caminho que fez no lugar
    anotarDesvio(linha, {lat: eu.lat, lng: eu.lng, quando: eu.quando});
    pedir(c.id, eu, alvo, true);
  }
}
