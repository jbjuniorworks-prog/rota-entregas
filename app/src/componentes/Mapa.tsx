import {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {abrir, buscarNomesDasRuas, fecharLaco, mapaGira, pararDeSeguir, pausaDoSeguir, tocarParaEscolher, tocouNoMapa, trocar, voltar} from '../acoes';
import {escolhidasValidas, letraDoPino} from '../logica/escolha';
import {coresDosGrupos, gruposValidos, type Grupo} from '../logica/grupos';
import {aPartirDeMim, destinoDaVez} from '../logica/linhaQueFalta';
import {emendar, rotulosNaTela, type NomeNoMapa} from '../logica/nomesNoMapa';
import {BALAO_ACIMA, baloesQueCabem, empilhar, juntarAsQueSeCobrem, ZOOM_DAS_CASAS, ZOOM_MAXIMO, type LadoDoBalao} from '../logica/pinos';
import {ondeNaRota, rotuloDe} from '../logica/rotulo';
import {DUVIDA, QUASE} from '../logica/rotulos';
import {ehComercial} from '../logica/comerciais';
import {longeDoProprioCep} from '../logica/longeDoCep';
import {etiquetaDaParada} from '../logica/paradasDaShopee';
import {haversine} from '../logica/geo';
import {anguloLegivel, inicioDoGiro, paraOMapa, proximoGiro, quantoTorceu, suavizarGiro} from '../logica/giro';
import {A_FRENTE_ALTURA, adiante, olharAFrente, passoDoSeguir, PREVER_A_PARTIR, RITMO_INICIAL_MS, ritmoDoGps, SEGUIR_ATE_M, type Leitura} from '../logica/seguir';
import {loja, useLoja} from '../loja';

// acima disso o GPS pode estar na rua do lado: a linha não é cortada por ele
const LINHA_COM_GPS_ATE_M = 30;
// entregue, ou deixada para depois: a linha da rota não precisa mais levar até ela
const feitaNaLinha = (id: string) => { const p = loja.parada(id); return !!(p?.entregue || p?.adiada); };

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));

function icone(texto: string, cor: string, apagado = false, borda = '', ids = '', giro = 0, balao = '', lado: LadoDoBalao = 'cima') {
  // Não verificado (dono, 19/10): vazado, com a cor da área na borda e no número, para a cor da
  // área continuar dizendo de que área é. A borda de dúvida, quando há, fica no lugar da dela.
  const vazio = /\bnao-verificado\b/.test(borda);
  const fundo = vazio ? `background:#fff;color:${cor}${/\b(duvida|quase)\b/.test(borda) ? '' : `;border-color:${cor}`}` : `background:${cor}`;
  // Inclinado no leque (logica/pinos.ts): gira em volta da ponta, e o número desgira para ser lido
  const numero = giro ? ` style="transform:rotate(${(/\bcomercial\b/.test(borda) ? 0 : 45) - giro}deg)"` : '';
  const pino = `<div class="pino ${borda}"${ids ? ` data-ids="${esc(ids)}"` : ''} style="${fundo};opacity:${apagado ? .4 : 1}"><span${numero}>${esc(texto)}</span></div>`;
  // em pé: com o mapa girado, o pino gira de volta em volta da ponta (giro.ts)
  return L.divIcon({
    className: '', iconSize: [30, 30], iconAnchor: [15, 30],
    // `balao` já vem escapado: o número da parada da Shopee, parte do pino (logica/pinos.ts, baloesQueCabem):
    // o toque nele abre o pino, e com o mapa girado ele fica em pé junto. No leque, na cabeça do pino.
    html: `<div class="em-pe${/\barrumando\b/.test(borda) ? ' arrumando' : ''}">${balao ? `<span class="balao${giro ? ` de-lado" style="${ondeOBalao(giro)}` : lado !== 'cima' ? ` a-${lado}` : ''}">${balao}</span>` : ''}${giro ? `<div class="inclinado" style="transform:rotate(${giro}deg)">${pino}</div>` : pino}</div>`,
  });
}

// no pino inclinado, o balão vai junto para a cabeça dele: a base do balão, a partir da ponta (15, 30)
function ondeOBalao(giro: number) {
  const a = giro * Math.PI / 180;
  return `left:${Math.round(15 + BALAO_ACIMA * Math.sin(a))}px;top:${Math.round(30 - BALAO_ACIMA * Math.cos(a))}px`;
}
// os nomes das ruas ficam em -1000; as que faltam, em 0
const POR_BAIXO = -500;
const POR_CIMA = 500;
const ZOOM_DO_FOCO = 17;
// o pedaço do mapa que falhou sem sinal: a primeira tentativa de novo, e o maior intervalo entre elas
const RUAS_DE_NOVO_MS = 5000;
const RUAS_DE_NOVO_MAX_MS = 60000;
// a distância de quando o mapa começa a segui-lo: a do "onde estou" de antes, que o Pedro usava
const ZOOM_DE_MIM = 17;
// O GPS do celular manda uma leitura por segundo, mais ou menos. Entre uma e a seguinte, o mapa, a
// bolinha e o corte da linha deslizam juntos nesse tempo (dono, 28/11: "tanto a rotação quanto as
// linhas sumindo, quanto mais suave melhor"); antes, tudo pulava a cada leitura.
const DESLIZAR_MS = 900;
// a torção dos dois dedos, em graus, a partir da qual o mapa começa a girar
const TORCER_A_PARTIR = 12;
// salto maior que isto (o GPS se acertando, a primeira leitura boa) não desliza: vai direto
const DESLIZAR_ATE_M = 150;

// Seguindo (pedidos de 02/10 e 03/10): ele fica no meio do mapa, de perto, e o mapa vai junto
// quando ele anda. Mostrar ele e a próxima juntos afastava o mapa a cidade inteira enquanto a
// entrega estava longe. Não com o cartão de um pino aberto, a lista puxada ou o toque no mapa
// armado: ali ele está olhando outra coisa, e ao fechar o mapa volta para ele (pausaDoSeguir).
function seguirAgora(): boolean {
  const ui = loja.ui, eu = ui.euAqui;
  return !!eu && ui.seguindo && ui.tela === 'rota' && !pausaDoSeguir() && eu.precisao <= SEGUIR_ATE_M;
}

// Quanto do pino fica acima do ponto da entrega: o pino (30 px, a ponta no ponto) e o balão da parada em cima.
const PINO_E_BALAO = 30 + BALAO_ACIMA;
const FOLGA_DO_PINO = 8;
// O cartão pode crescer depois do primeiro quadro (o conteúdo dele chegando, a máquina lenta: no CI de 06/12 o
// ajuste ao tamanho novo, que mantém o meio, levou o pino 200 px para cima depois de ele já estar à vista). Até
// este tempo depois de abrir, cada mudança de tamanho do mapa confere de novo.
const CONFERIR_O_PINO_MS = 1500;
let pinoParaMostrar: {chave: string; ate: number} | null = null;

function mostrarPinoAberto(m: L.Map, chave: string) {
  const ui = loja.ui;
  if (!ui.pino || ui.pino.join('+') !== chave || ui.tela !== 'rota') return;
  const p = loja.parada(ui.pino[0]);
  if (p?.lat == null || p.lng == null) return;
  m.invalidateSize({pan: false});
  const caixa = m.getContainer().getBoundingClientRect();
  const cartao = document.querySelector('[data-folha="pino"]')?.getBoundingClientRect();
  const faixa = document.querySelector('.sob-o-topo')?.getBoundingClientRect();
  const alto = Math.max(caixa.top, faixa && faixa.height ? faixa.bottom : caixa.top) + PINO_E_BALAO + FOLGA_DO_PINO;
  const baixo = Math.min(caixa.bottom, cartao ? cartao.top : caixa.bottom) - FOLGA_DO_PINO;
  const pt = m.latLngToContainerPoint([p.lat, p.lng]);
  const y = caixa.top + pt.y, x = caixa.left + pt.x;
  // pouco espaço entre a faixa e o cartão (a lista de um pino com muitas paradas deixa 130 px de mapa, e o aviso de
  // cima pode cobrir quase tudo): fica embaixo, que é onde o pino toca o chão, venha ele de cima ou de baixo
  const cabe = baixo - alto > 0;
  const dy = y > baixo ? y - baixo : y < alto ? (cabe ? y - alto : y - baixo) : 0;
  const dx = x < caixa.left + 30 ? x - caixa.left - 30 : x > caixa.right - 30 ? x - caixa.right + 30 : 0;
  if (dx || dy) m.panBy([dx, dy], {animate: true, duration: 0.25});
}

// O número do grupo, no meio do círculo que ele desenhou: é a ordem em que a rota vai passar.
const numeroDoGrupo = (n: number, cor: string) => L.divIcon({
  className: '', iconSize: [28, 28], iconAnchor: [14, 14],
  html: `<div class="num-grupo" style="background:${cor}">${n}</div>`,
});

// O nome da rua no mapa (17/10): de perto, onde o nome da planilha cabe sem amontoar.
const ZOOM_DOS_NOMES = 16;
let medidor: CanvasRenderingContext2D | null = null;
const larguras = new Map<string, number>();
function larguraDoNome(texto: string): number {
  if (!larguras.has(texto)) {
    medidor ??= document.createElement('canvas').getContext('2d');
    if (medidor) medidor.font = '700 12px system-ui, sans-serif';
    larguras.set(texto, medidor ? medidor.measureText(texto).width : texto.length * 7);
  }
  return larguras.get(texto)!;
}

// os pedaços emendados, refeitos só quando chegam nomes novos
let emendados: {de: NomeNoMapa[] | null; ruas: ReturnType<typeof emendar>} = {de: null, ruas: []};

// quanto o mapa está girado agora (aplicarGiro): os nomes das ruas não ficam de cabeça para baixo
let giroDosNomes = 0;

function desenharNomes(m: L.Map, camada: L.LayerGroup) {
  camada.clearLayers();
  const nomes = loja.ui.tela === 'rota' ? loja.ui.nomesNoMapa : [];
  if (!nomes.length || m.getZoom() < ZOOM_DOS_NOMES) return;
  if (emendados.de !== nomes) emendados = {de: nomes, ruas: emendar(nomes)};
  const s = m.getSize();
  const itens = emendados.ruas.map(n => ({texto: n.texto, pixels: n.linha.map(q => m.latLngToContainerPoint(q))}));
  for (const r of rotulosNaTela(itens, {largura: s.x, altura: s.y}, larguraDoNome)) {
    L.marker(m.containerPointToLatLng([r.x, r.y]), {
      icon: L.divIcon({className: '', iconSize: [0, 0], html: `<div class="nome-rua" style="transform:translate(-50%,-50%) rotate(${anguloLegivel(r.angulo, giroDosNomes).toFixed(1)}deg)">${esc(r.texto)}</div>`}),
      interactive: false, keyboard: false, zIndexOffset: -1000,
    }).addTo(camada);
  }
}

// O meio do mapa seguindo ele: adiante, na direção em que ele anda (olharAFrente, em seguir.ts).
// Com o mapa girado, adiante é para cima na tela: o meio vai na direção do giro, pela altura que se vê.
function meioDoSeguir(m: L.Map, eu: {lat: number; lng: number; rumo: number | null}, z: number, giro: number | null = null): L.LatLng {
  let d: {x: number; y: number};
  if (giro != null) {
    const h = m.getContainer().parentElement!.clientHeight * A_FRENTE_ALTURA, r = giro * Math.PI / 180;
    d = {x: Math.sin(r) * h, y: -Math.cos(r) * h};
  } else {
    const t = m.getSize();
    d = olharAFrente(eu.rumo, t.x, t.y);
  }
  return m.unproject(m.project([eu.lat, eu.lng], z).add([d.x, d.y]), z);
}

// O mapa girado (dono, 28/11: "o caminho sempre para cima"). O elemento do mapa gira inteiro e
// cresce até a diagonal da área dele, para os cantos não ficarem vazios; o Leaflet não sabe do giro.
// Por isso só gira no modo de navegar (seguindo, sem cartão de pino, sem tocar no mapa para marcar),
// e arrastar com um dedo fica desligado: o arrasto andaria torto. A pinça é em volta do meio, e o
// meio não muda com o giro.
// O giro na tela anda atrás do destino quadro a quadro (suavizarGiro); `naTela` é o desenhado agora.
const animacao = {naTela: null as number | null, alvo: null as number | null, quadro: 0, antes: 0};

// O giro assentado redesenha os nomes das ruas. Era um `moveend` falso, e o "voltar para ele" do seguir, que
// escuta o `moveend`, recentrava sem animação no meio do deslize: um salto de 20 px a cada curva (30/11).
const GIRO_ASSENTOU = 'giroassentou';

function pintarGiro(el: HTMLElement, angulo: number) {
  el.style.transform = `rotate(${-angulo}deg)`;
  el.style.setProperty('--desgiro', angulo + 'deg');
}

function aplicarGiro(m: L.Map, giro: number | null) {
  const el = m.getContainer(), pai = el.parentElement!;
  if (giro == null) {
    // sair do giro é na hora: quem tocou num pino precisa do mapa certo para o próximo toque
    cancelAnimationFrame(animacao.quadro);
    Object.assign(animacao, {naTela: null, alvo: null, quadro: 0});
    if (!el.classList.contains('girando')) return;
    el.classList.remove('girando');
    for (const k of ['width', 'height', 'left', 'top', 'right', 'bottom', 'transform', '--desgiro']) el.style.removeProperty(k);
    if (giroDosNomes !== 0) { giroDosNomes = 0; m.fire(GIRO_ASSENTOU); }
    return;
  }
  const w = pai.clientWidth, h = pai.clientHeight, d = Math.ceil(Math.hypot(w, h));
  el.classList.add('girando');
  Object.assign(el.style, {width: d + 'px', height: d + 'px', left: (w - d) / 2 + 'px', top: (h - d) / 2 + 'px', right: 'auto', bottom: 'auto'});
  animacao.alvo = giro;
  if (animacao.naTela == null) { animacao.naTela = inicioDoGiro(giro); pintarGiro(el, animacao.naTela); }
  if (animacao.quadro) return;
  animacao.antes = performance.now();
  const passo = (t: number) => {
    if (animacao.alvo == null || animacao.naTela == null) { animacao.quadro = 0; return; }
    animacao.naTela = suavizarGiro(animacao.naTela, animacao.alvo, t - animacao.antes);
    animacao.antes = t;
    pintarGiro(el, animacao.naTela);
    if (animacao.naTela !== animacao.alvo) { animacao.quadro = requestAnimationFrame(passo); return; }
    animacao.quadro = 0;
    // os nomes das ruas, que custam para desenhar, só quando o giro assentou
    if (giroDosNomes !== animacao.naTela) { giroDosNomes = animacao.naTela; m.fire(GIRO_ASSENTOU); }
  };
  animacao.quadro = requestAnimationFrame(passo);
}

// A bolinha de "você está aqui", com a seta do rumo quando ele está andando.
const iconeDeMim = (rumo: number | null) => L.divIcon({
  className: '', iconSize: [26, 26], iconAnchor: [13, 13],
  html: `<div class="eu">${rumo == null ? '' : `<i style="transform:rotate(${Math.round(rumo)}deg) translateY(-17px)"></i>`}</div>`,
});


// Muitos pontos do Admin (dono, 07/12: "o mapa que mostra todas as entregas fica travando no celular"). No celular
// de teste, as 147 entregas de 3 rotas como pinos derrubavam a pinça para 22 quadros por segundo, contra 81 sem
// eles: cada pino é um elemento com sombra e giro, e com o dia todo na tela eram todos de uma vez. Acima de
// PONTOS_EM_PINO viram bolinhas desenhadas numa camada só, com o rótulo dentro, e o toque abre o mesmo balão.
// Poucos (o histórico de um endereço, uma marca) continuam pinos.
export const PONTOS_EM_PINO = 40;
const RAIO_DO_PONTO = 10;
const PontoDesenhado = (L.CircleMarker as any).extend({
  _updatePath(this: any) {
    this._renderer._updateCircle(this);
    const texto: string = this.options.texto, ctx: CanvasRenderingContext2D | undefined = this._renderer._ctx;
    if (!texto || !ctx || this._empty()) return;
    ctx.save();
    ctx.fillStyle = '#fff';
    ctx.font = '700 11px system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, this._point.x, this._point.y + .5, RAIO_DO_PONTO * 2 - 4);
    ctx.restore();
  },
});

interface NoMapa {
  mk: L.Marker;
  sig: string;
  lat: number;
  lng: number;
}

// quantas vezes o mapa redesenhou, para o teste ver o que redesenha a tela (gps-fora-da-rota.spec.ts)
let redesenhos = 0;

// Para onde a bolinha e o mapa deslizam a partir desta leitura, e em quanto tempo: andando, até onde ele
// estará na próxima leitura; devagar, até a leitura. Os dois usam a mesma conta, para ele ficar no meio.
// Fora do componente, com o ritmo e o previsto do mapa passados: só mexe neles, então não muda a cada desenho.
function deslizeDe(eu: NonNullable<typeof loja.ui.euAqui>, ritmo: {ms: number; ultima: number},
  previsto: {current: {quando: number; para: {lat: number; lng: number}} | null}) {
  if (eu.quando !== ritmo.ultima) {
    if (ritmo.ultima) ritmo.ms = ritmoDoGps(ritmo.ms, eu.quando - ritmo.ultima);
    ritmo.ultima = eu.quando;
  }
  const andando = eu.rumo != null && (eu.velocidade ?? 0) >= PREVER_A_PARTIR;
  previsto.current = {quando: eu.quando, para: adiante(eu, ritmo.ms)};
  return {para: previsto.current.para, ms: andando ? ritmo.ms : DESLIZAR_MS};
}

export default function Mapa() {
  const {e, ui} = useLoja();
  redesenhos++;
  const div = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const camadaFundo = useRef<L.LayerGroup | null>(null);
  // os pontos do Admin quando são muitos, desenhados (PONTOS_EM_PINO); tolerância de dedo no toque
  const desenhoDosPontos = useRef<L.Canvas | null>(null);
  const camadaLinha = useRef<L.LayerGroup | null>(null);
  const camadaPinos = useRef<L.LayerGroup | null>(null);
  const camadaEu = useRef<L.LayerGroup | null>(null);
  const camadaLacos = useRef<L.LayerGroup | null>(null);
  const camadaNomes = useRef<L.LayerGroup | null>(null);
  const camadaTracos = useRef<L.LayerGroup | null>(null);
  // o ponto do "Onde estou" esperando o "Pôr aqui" (main.tsx, Armado), e a vez que o mapa já foi até ele
  const previaOndeEstou = useRef<L.CircleMarker | null>(null);
  const previaVez = useRef(0);
  const nomesFeitos = useRef<NomeNoMapa[] | null>(null);
  const lacosFeitos = useRef<Grupo[] | null>(null);
  const pinos = useRef<Record<string, NoMapa>>({});
  const desenhado = useRef('');
  const fundoFeito = useRef('');
  const linhaFeita = useRef('');
  const giro = useRef<number | null>(null);
  // a bolinha dele, um marcador só, e onde ela está desenhada agora (desliza entre as leituras)
  const marcadorEu = useRef<L.Marker | null>(null);
  const rumoDoMarcador = useRef<number | null | undefined>(undefined);
  const euNaTela = useRef<{lat: number; lng: number} | null>(null);
  const deslize = useRef(0);
  // o tempo médio entre leituras do GPS, e a última contada (logica/seguir.ts)
  const ritmo = useRef({ms: RITMO_INICIAL_MS, ultima: 0});
  // o ponto previsto da leitura de agora: o "voltar para ele" do fim de cada mexida centra nele, e não na
  // leitura, senão puxava o mapa uns 10 m para trás num quadro só, no fim de cada deslize
  const previsto = useRef<{quando: number; para: {lat: number; lng: number}} | null>(null);
  // Trocando um deslize pelo da leitura nova: o Leaflet encerra o de antes e avisa o fim da mexida ali
  // mesmo, dentro do panTo, e o "voltar para ele" recentrava sem animação, um salto de 10 px por leitura.
  const trocandoDeslize = useRef(false);
  // o trecho até a próxima, inteiro, e o traço desenhado dele, cortado onde a bolinha está
  const linhaBase = useRef<{trecho: [number, number][]; traco: L.Polyline} | null>(null);
  const linhaComGps = useRef(false);
  const enquadrado = useRef(0);
  const focado = useRef(0);
  // o último pino aberto que já foi posto à vista (mostrarPinoAberto)
  const pinoMostrado = useRef<string | null>(null);
  const marcado = useRef(0);
  const seguido = useRef<Leitura | null>(null);
  const suspeita = useRef<Leitura | null>(null);
  const seguia = useRef(false);
  // os dedos (ou o mouse) na tela agora: enquanto houver um, nada puxa o mapa
  const dedos = useRef(new Set<number>());
  const irMim = useRef(0);
  const [, setZoom] = useState(0);
  const circulando = ui.tela === 'rota' && ui.folha === 'circular';
  // a linha até a próxima começa onde a bolinha está desenhada (aPartirDeMim), a cada quadro do deslize
  const cortarLinha = () => {
    const b = linhaBase.current;
    if (!b) return;
    const [t] = aPartirDeMim([b.trecho], linhaComGps.current ? euNaTela.current : null);
    b.traco.setLatLngs(t);
  };

  useEffect(() => {
    // Vídeo do Luan, 30/11 ("o zoom para onde quer e fica dando umas travadas"): o zoom ia de número em
    // número, e a pinça que parava no 16,3 voltava para o 16 sozinha (a pequena voltava para onde estava); e os
    // pinos sumiam a cada animação de zoom e voltavam no fim. Agora o zoom fica onde os dedos soltam (os botões
    // continuam de 1 em 1) e os pinos acompanham a animação. O `zoomend` lá embaixo continua pondo cada um no
    // seu ponto no fim (14/11).
    const m = L.map(div.current!, {zoomSnap: 0, zoomDelta: 1}).setView([-15.8, -47.9], 4);
    // O mapa vai além do 19 do OpenStreetMap, com o desenho do 19 ampliado: lá os pinos a menos de uns 7 m ainda se
    // cobriam, e só se separavam segurando a pinça além do máximo (dono, 05/12: "só libera se segurar a tela no max").
    // crossOrigin: com CORS o sw.js guarda o pedaço com o tamanho dele (o servidor manda Access-Control-Allow-Origin: *)
    const ruas = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: ZOOM_MAXIMO, maxNativeZoom: 19, attribution: '© OpenStreetMap', updateWhenIdle: true, keepBuffer: 1, crossOrigin: true}).addTo(m);
    // Sem sinal, o pedaço que falhou ficava em branco para sempre: o Leaflet não pede de novo, e nem zoom nem
    // arrasto o refaziam (celular de teste, 21/12). Faltando algum, pede de novo, cada vez mais espaçado (no 4G
    // sem dados o celular continua "online" e não avisa nada), e na hora quando ele avisa que a rede voltou.
    // Só os pedaços que falharam, cada um no seu lugar: pedir o mapa inteiro de novo (`redraw`) apagava também o que
    // estava desenhado, e sem sinal nada voltava. O mapa ficava todo cinza, com os pinos por cima (dono, na rua, 23/12).
    let espera = RUAS_DE_NOVO_MS;
    let marcada: number | undefined;
    const falharam = new Set<HTMLImageElement>();
    const pedirRuas = () => {
      marcada = undefined;
      if (!navigator.onLine) return;
      // o que saiu da tela o Leaflet já tirou do mapa; o que está nele carrega pelo mesmo endereço, e o Leaflet
      // o recebe como o pedaço que esperava
      // eslint-disable-next-line no-self-assign -- dar o mesmo src de novo é o que faz a imagem ser pedida outra vez
      for (const t of [...falharam]) { falharam.delete(t); if (t.isConnected) t.src = t.src; }
    };
    ruas.on('tileerror', ev => {
      falharam.add(ev.tile as HTMLImageElement);
      if (marcada != null) return;
      marcada = window.setTimeout(pedirRuas, espera);
      espera = Math.min(espera * 2, RUAS_DE_NOVO_MAX_MS);
    });
    const voltouARede = () => { clearTimeout(marcada); pedirRuas(); };
    // um pedaço que carregou diz que a rede voltou: os que falharam não esperam a tentativa marcada (até 60 s)
    ruas.on('tileload', ev => {
      falharam.delete(ev.tile as HTMLImageElement);
      espera = RUAS_DE_NOVO_MS;
      if (falharam.size) voltouARede();
    });
    window.addEventListener('online', voltouARede);
    // o trecho que o mapa não tem vai por baixo da linha da rota, como as ruas do mapa
    m.createPane('tracos').style.zIndex = '350';
    camadaTracos.current = L.layerGroup().addTo(m);
    camadaLinha.current = L.layerGroup().addTo(m);
    camadaFundo.current = L.layerGroup().addTo(m);
    desenhoDosPontos.current = L.canvas({padding: .5, tolerance: 8});
    camadaPinos.current = L.layerGroup().addTo(m);
    camadaLacos.current = L.layerGroup().addTo(m);
    camadaNomes.current = L.layerGroup().addTo(m);
    m.on(`zoomend moveend ${GIRO_ASSENTOU}`, () => desenharNomes(m, camadaNomes.current!));
    // O mapa girado é o elemento inteiro girado por CSS (aplicarGiro), e o Leaflet não sabe disso: o
    // ponto do dedo e o arrasto chegam a ele desgirados. Sem isso o arrasto andava torto e o toque
    // marcava a porta no lugar errado, e o arrasto ficava desligado com o mapa girado.
    const daTela = m.mouseEventToContainerPoint.bind(m);
    m.mouseEventToContainerPoint = (ev: MouseEvent) => {
      const g = animacao.naTela;
      if (!g) return daTela(ev);
      const el = m.getContainer(), r = el.getBoundingClientRect();
      const v = paraOMapa(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2), g);
      return L.point(el.clientWidth / 2 + v.x, el.clientHeight / 2 + v.y);
    };
    const arrasto = (m.dragging as unknown as {_draggable: {_updatePosition: () => void}})._draggable;
    const posicionar = arrasto._updatePosition;
    arrasto._updatePosition = function (this: {_newPos: L.Point; _startPos: L.Point; _parentScale: L.Point}) {
      const g = animacao.naTela;
      if (g) {
        // o Leaflet dividiu o deslocamento pela escala da caixa girada (maior): volta, e desgira
        const o = this._newPos.subtract(this._startPos), v = paraOMapa(o.x * this._parentScale.x, o.y * this._parentScale.y, g);
        this._newPos = this._startPos.add(L.point(v.x, v.y));
      }
      posicionar.call(this);
    };
    // Dois dedos girando giram o mapa, como no Google Maps (Luan, pelo dono, 30/11). Seguindo e andando,
    // quem manda é o caminho; fora disso, o giro fica até a bússola voltar o norte.
    const toques = new Map<number, {x: number; y: number}>();
    let torcao: {antes: number; base: number; ativa: boolean} | null = null;
    const anguloDosDedos = () => { const [p, q] = [...toques.values()]; return Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI; };
    const elMapa = m.getContainer();
    const tocou = (ev: PointerEvent) => {
      if (ev.pointerType === 'mouse') return;
      toques.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
      if (toques.size === 2) torcao = {antes: anguloDosDedos(), base: animacao.naTela ?? 0, ativa: false};
    };
    const moveu = (ev: PointerEvent) => {
      if (!toques.has(ev.pointerId)) return;
      toques.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
      if (!torcao || toques.size !== 2) return;
      const ui = loja.ui, eu = ui.euAqui;
      if (seguirAgora() && mapaGira() && eu?.rumo != null) return;
      const d = quantoTorceu(torcao.antes, anguloDosDedos());
      // uns graus de torção numa pinça não giram o mapa
      if (!torcao.ativa) {
        if (Math.abs(d) < TORCER_A_PARTIR) return;
        torcao = {antes: anguloDosDedos(), base: animacao.naTela ?? 0, ativa: true};
        return;
      }
      // o dedo girando no sentido do relógio gira o mapa junto: o giro (que o CSS aplica negativo) desce
      const novo = torcao.base - d;
      ui.giroManual = novo;
      giro.current = novo;
      animacao.naTela = novo;
      aplicarGiro(m, novo);
      pintarGiro(m.getContainer(), novo);
    };
    const soltou = (ev: PointerEvent) => {
      if (!toques.delete(ev.pointerId)) return;
      if (toques.size < 2) {
        if (torcao?.ativa) loja.mudou(false);
        torcao = null;
      }
    };
    elMapa.addEventListener('pointerdown', tocou, true);
    elMapa.addEventListener('pointermove', moveu, true);
    window.addEventListener('pointerup', soltou, true);
    window.addEventListener('pointercancel', soltou, true);
    // O + e o − e o crédito do mapa ficam fora do elemento que gira, no lugar de sempre.
    const fora = document.createElement('div');
    fora.className = 'controles-do-mapa leaflet-container' + (m.getContainer().classList.contains('leaflet-touch') ? ' leaflet-touch' : '');
    m.getContainer().parentElement!.appendChild(fora);
    fora.appendChild(m.getContainer().querySelector('.leaflet-control-container')!);
    // Tocar fora dos pinos: com o "toque no mapa" armado, é o lugar da entrega; com o cartão de
    // um pino aberto, fecha ele, que nem o voltar.
    m.on('click', ev => {
      if (loja.ui.posicionando || loja.ui.marcandoLugar) { tocouNoMapa(ev.latlng.lat, ev.latlng.lng); return; }
      if (loja.ui.pino) voltar();
    });
    // Todo zoom termina com cada pino no seu ponto (vídeos do dono, 14/11). Os pinos não acompanham
    // a animação (markerZoomAnimation: false) e esperam o aviso do fim dela para se reposicionar. A
    // pinça além do zoom máximo volta sozinha e, quando a volta termina na vista de antes, o Leaflet
    // 1.9.4 encerra a animação por um atalho sem esse aviso: os balões voltavam e os pinos ficavam
    // onde estavam no meio da pinça, longe da entrega, até a próxima mexida.
    m.on('zoomend', () => {
      m.eachLayer(l => { if (l instanceof L.Marker) l.setLatLng(l.getLatLng()); });
      setZoom(m.getZoom());
    });
    // "Qualquer mexida ainda para de seguir" (dono, 06/11): arrastar desligava o seguir, e a pinça
    // também, porque no celular o primeiro dedo anda antes de o segundo chegar e isso já conta como
    // arrastar. Agora, com o seguir ligado, arrastar e pinçar são só para olhar: o mapa obedece à
    // mão enquanto houver dedo na tela e, quando o último sai, volta para ele, na distância que a
    // pinça deixou. Desligar o seguir é na mira.
    const voltarParaEle = () => {
      const eu = loja.ui.euAqui;
      // no meio da animação de zoom do fim da pinça, o `moveend` dela é que volta
      // no meio de um deslize do seguir, ele mesmo leva o mapa até ele
      if (trocandoDeslize.current || (m as any)._panAnim?._inProgress) return;
      if (dedos.current.size || !eu || !seguirAgora() || (m as any)._animatingZoom) return;
      const p = previsto.current?.quando === eu.quando ? {...eu, ...previsto.current.para} : eu;
      const meio = meioDoSeguir(m, p, m.getZoom(), giro.current);
      if (m.latLngToContainerPoint(meio).distanceTo(m.getSize().divideBy(2)) < 2) return;
      seguido.current = {lat: eu.lat, lng: eu.lng, quando: eu.quando};
      m.setView(meio, m.getZoom(), {animate: false});
    };
    const el = m.getContainer();
    const desce = (ev: PointerEvent) => { dedos.current.add(ev.pointerId); };
    // na página toda: o dedo pode sair da tela por cima do cartão, fora do mapa
    const sobe = (ev: PointerEvent) => { if (dedos.current.delete(ev.pointerId) && !dedos.current.size) voltarParaEle(); };
    el.addEventListener('pointerdown', desce, true);
    document.addEventListener('pointerup', sobe, true);
    document.addEventListener('pointercancel', sobe, true);
    m.on('moveend', voltarParaEle);
    mapa.current = m;
    const daqui = {
      clicarMapa: (lat: number, lng: number) => m.fire('click', {latlng: L.latLng(lat, lng)}),
      // como pinçar: muda a distância, e seguindo continua nele
      zoom: (z: number) => m.setZoom(z),
      zoomAtual: () => m.getZoom(),
      // a última posição do GPS que o app recebeu
      eu: () => loja.ui.euAqui,
      // como arrastar com o dedo: para de seguir
      irPara: (lat: number, lng: number, z: number) => { pararDeSeguir(); m.setView([lat, lng], z); },
      centro: () => { const c = m.getCenter(); return {lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5)}; },
      // o tamanho que o Leaflet acha que tem: diferente do da caixa, sobra faixa cinza
      tamanho: () => { const s = m.getSize(); return {largura: s.x, altura: s.y}; },
      // onde um ponto cai no mapa, para o teste desenhar em volta dele com o mouse
      pixel: (lat: number, lng: number) => { const p = m.latLngToContainerPoint([lat, lng]); return {x: p.x, y: p.y}; },
      // girar à mão sem os dois dedos, e quanto o mapa está girado na tela agora
      girarAMao: (g: number) => { loja.ui.giroManual = g; loja.mudou(false); },
      giroNaTela: () => animacao.naTela,
      redesenhos: () => redesenhos,
      // os pontos do Admin desenhados na camada só deles (PONTOS_EM_PINO), sem elemento na página
      pontosDesenhados: () => {
        const r: {lat: number; lng: number; rotulo: string}[] = [];
        camadaFundo.current?.eachLayer(l => { if (l instanceof PontoDesenhado) r.push({...(l as any).getLatLng(), rotulo: (l as any).options.texto}); });
        return r.map(x => ({lat: x.lat, lng: x.lng, rotulo: x.rotulo}));
      },
      // os traços da linha da rota que estão desenhados
      linhaDaRota: () => {
        const tracos: [number, number][][] = [];
        camadaLinha.current?.eachLayer(l => { if (l instanceof L.Polyline) tracos.push((l.getLatLngs() as L.LatLng[]).map(q => [q.lat, q.lng])); });
        return tracos;
      },
    };
    (window as any).rotaTeste = daqui;
    // O cartão de baixo muda de altura (o de um pino é mais baixo que o da próxima, minimizar,
    // endereço de três linhas): o Leaflet só sabe do tamanho novo se for avisado, e sem isso
    // deixava cinza a faixa que o mapa ganhou (print do Pedro, 03/10). Escondido, não há tamanho.
    const tamanho = new ResizeObserver(() => {
      if (giro.current != null) aplicarGiro(m, giro.current);
      if (div.current?.offsetWidth) m.invalidateSize();
      if (pinoParaMostrar && Date.now() < pinoParaMostrar.ate) mostrarPinoAberto(m, pinoParaMostrar.chave);
    });
    tamanho.observe(div.current!);
    tamanho.observe(div.current!.parentElement!);
    // Fechar e reabrir o mapa monta outro: sem tirar este daqui, o teste continuava mandando
    // ordem para um mapa já morto e elas sumiam sem erro nenhum.
    return () => {
      tamanho.disconnect();
      fora.remove();
      elMapa.removeEventListener('pointerdown', tocou, true);
      elMapa.removeEventListener('pointermove', moveu, true);
      window.removeEventListener('pointerup', soltou, true);
      window.removeEventListener('pointercancel', soltou, true);
      el.removeEventListener('pointerdown', desce, true);
      document.removeEventListener('pointerup', sobe, true);
      document.removeEventListener('pointercancel', sobe, true);
      window.removeEventListener('online', voltouARede);
      clearTimeout(marcada);
      // #192: no meio de uma animação de zoom, o Leaflet 1.9.4 a encerra por um timer de 250 ms que o remove() não
      // cancela, e o timer lia o painel que o remove() apaga ("_leaflet_pos"). Sem animação em curso, ele sai logo.
      (m as unknown as {_animatingZoom: boolean})._animatingZoom = false;
      m.remove();
      if ((window as any).rotaTeste === daqui) delete (window as any).rotaTeste;
    };
  }, []);

  useEffect(() => {
    const m = mapa.current!, fundo = camadaFundo.current!, camadaP = camadaPinos.current!;
    const comLocal = e.paradas.filter(p => p.lat != null && p.lng != null);
    const limites: [number, number][] = comLocal.filter(p => !p.entregue).map(p => [p.lat!, p.lng!]);
    // A saída é o GPS de quando a rota foi montada (dono, 26/11: "o ponto de saída sempre será nosso GPS,
    // que fica marcando no mapa"): sem pino próprio e fora do enquadramento, que já segue a bolinha do GPS.
    if (e.fim) limites.push([e.fim.lat, e.fim.lng]);
    // as marcas do Admin, e o ponto da entrega de outro dia (TelaAntiga)
    const marcasAdmin = (ui.tela === 'admin' || ui.tela === 'antiga') && ui.marcas ? ui.marcas : null;
    const escolhendo = ui.tela === 'rota' && ui.folha === 'escolher';
    // Arrumando um pino (Luan, 09/12, num condomínio: "ficava apertando os outros pinos"): o toque em cima de
    // outro pino abria o cartão dele e não marcava nada. Os outros ficam translúcidos e o toque passa por todos
    // até o mapa (estilo.css, .arrumando), que marca o lugar; o que está sendo arrumado fica como estava.
    const arrumando = ui.tela === 'rota' && ui.posicionando && ui.posicionando !== 'fim' ? ui.posicionando : '';
    m.getContainer().classList.toggle('arrumando', !!arrumando);
    const escolhidas = escolhendo ? escolhidasValidas(ui.escolhidas, loja.parada) : [];
    const grupos = circulando ? gruposValidos(ui.grupos, loja.parada) : [];
    const cores = coresDosGrupos(e.areas);
    const grupoDe = new Map(grupos.flatMap((g, k) => g.ids.map(id => [id, k] as const)));
    // o pino escolhido com "Ir até aqui", enquanto falta entregar; senão, a próxima da rota
    const escolhido = ui.irAte ? comLocal.find(p => p.id === ui.irAte && !p.entregue) : undefined;
    const alvo = escolhido ?? comLocal
      .filter(p => !p.entregue && !p.adiada)
      .map(p => ({p, i: ondeNaRota(p.id)}))
      .filter((x): x is {p: typeof x.p; i: number} => x.i != null)
      .sort((a, b) => a.i - b.i)[0]?.p;

    const z = m.getZoom();
    // do zoom das casas para cima, casa diferente não divide pino (logica/pinos.ts)
    const noMaximo = z >= ZOOM_DAS_CASAS;
    // os que se cobrem, um pino só: o toque abre a lista (logica/pinos.ts, juntarAsQueSeCobrem)
    const pilhas = juntarAsQueSeCobrem(empilhar(comLocal, q => m.project([q.lat, q.lng], z), q => ondeNaRota(q.id) ?? 1e6, noMaximo, q => q.id === alvo?.id));
    const chaveDe = (g: {ps: {id: string}[]}) => g.ps.map(x => x.id).join('+');
    const cabem = baloesQueCabem(pilhas.map(g => {
      const p = g.ps[0], pt = m.project([p.lat!, p.lng!], z);
      const pendentes = g.ps.filter(x => !x.entregue);
      return {chave: chaveDe(g), x: pt.x, y: pt.y, giro: 0,
        balao: ((pendentes.some(x => x.reclamacoes?.length) ? '! ' : '') + etiquetaDaParada(pendentes)).trim(),
        vez: g.ps.some(x => x.id === alvo?.id) ? -1 : Math.min(...g.ps.map(x => ondeNaRota(x.id) ?? 1e6)),
        apagado: g.ps.every(x => x.entregue || x.adiada)};
    }));
    const desenho = [
      pilhas.map(g => g.ps.map(p => [p.id, p.lat, p.lng, p.entregue, p.adiada, p.precisao, p.area, loja.cor(p), p.stop, p.adicional, p.unidades, rotuloDe(p),
        (p.reclamacoes || []).map(r => r.motivo).join('+'), ehComercial(p)].join(',')).join(';')).join('/'),
      e.inicio && [e.inicio.lat, e.inicio.lng, e.inicio.exibido].join(','),
      e.fim && [e.fim.lat, e.fim.lng, e.fim.exibido].join(','),
      e.rota && e.rota.areas.map(ra => ra.id + ':' + (ra.linha ? ra.linha.length : 0)).join('|'),
      e.areas.map(a => a.id + a.cor).join(','),
      marcasAdmin ? 'admin' + marcasAdmin.vez : '',
      escolhendo ? 'escolhidas' + escolhidas.join(',') : '',
      circulando ? 'grupos' + grupos.map(g => g.ids.join(',')).join('|') : '',
      // o pino destacado muda sem entrega nenhuma com o "Ir até aqui"
      'alvo' + (alvo?.id ?? ''),
      'arrumando' + arrumando,
      // o zoom aproxima ou afasta os pinos, e um balão passa a caber ou deixa de caber
      'baloes' + [...cabem].map(([k, l]) => k + ':' + l).join(','),
    ].join('#');

    if (desenho !== desenhado.current) {
      desenhado.current = desenho;
      const vivos = new Set(pilhas.map(g => g.ps.map(p => p.id).join('+')));
      for (const [chave, v] of Object.entries(pinos.current)) {
        if (vivos.has(chave)) continue;
        v.mk.remove();
        delete pinos.current[chave];
      }
      // A próxima parada é a que ele mais olha e a que menos saltava: num mapa com quarenta
      // pinos iguais, achar qual é exigia ler os números um por um.
      const proxima = alvo?.id;
      for (const g of pilhas) {
        const p = g.ps[0];
        const onde = {lat: p.lat!, lng: p.lng!};
        const giro = 0;
        const chave = g.ps.map(x => x.id).join('+');
        // escolhido para o Maps: a letra que ele vai ter lá, num pino escuro
        const letra = escolhendo ? letraDoPino(escolhidas, g.ps.map(x => x.id)) : '';
        // circulado: a cor que a área do grupo vai ter quando ele montar a rota
        const k = g.ps.map(x => grupoDe.get(x.id)).find(x => x != null);
        const cor = letra ? '#111827' : k != null ? cores[k % cores.length] : loja.cor(p);
        const apagado = p.entregue || !!p.adiada;
        const so = g.ps.length === 1;
        const rotulo = letra || (p.entregue ? '✓' : p.adiada ? '⏸' : rotuloDe(p)) + (so ? '' : `+${g.ps.length - 1}`);
        const duvidosa = g.ps.some(x => DUVIDA.has(x.precisao)) || longeDoProprioCep(g.ps).length ? 'duvida' : g.ps.some(x => QUASE.has(x.precisao)) ? 'quase' : '';
        // "Cliente xarope" (pedido de 28/09): o pino já chega com outra cor, antes de ele tocar
        const xarope = g.ps.some(x => !x.entregue && x.reclamacoes?.length);
        // Escolhendo para o Maps ou circulando, a cor é a resposta da tela e fica cheia. Entregue não
        // tem mais porta a achar.
        const vazio = !escolhendo && !circulando && g.ps.some(x => !x.entregue && x.precisao !== 'confirmado');
        // Comercial (pedido do Luan, 07/11): o formato, não a cor, que já diz a área
        const comercial = g.ps.some(ehComercial);
        const borda = [duvidosa, vazio ? 'nao-verificado' : '', proxima && g.ps.some(x => x.id === proxima) ? 'alvo' : '', xarope ? 'xarope' : '', comercial ? 'comercial' : '',
          arrumando && g.ps.some(x => x.id === arrumando) ? 'arrumando' : ''].filter(Boolean).join(' ');
        const pendentes = g.ps.filter(x => !x.entregue);
        // O Leaflet põe o texto do balão como HTML. O número da parada só entra com dígitos
        // (numeroDaParada), mas essa trava mora longe daqui: escapar aqui não depende dela.
        const balao = cabem.has(chave) ? esc(((xarope ? '! ' : '') + etiquetaDaParada(pendentes)).trim()) : '';
        const lado = cabem.get(chave) ?? 'cima';
        const sig = [onde.lat, onde.lng, rotulo, cor, apagado, borda, balao, giro, lado].join('|');
        const antes = pinos.current[chave];
        if (antes && antes.sig === sig) continue;
        // Entregue ou adiada vai por baixo (Luan, 10/11): no mesmo ponto das que faltam, o pino que
        // saía por último na ordem da rota ficava em cima e levava todo toque, e aproximar não
        // separa dois pinos no mesmo lugar. Acima dos nomes das ruas, que não se tocam.
        // a próxima, que tem o pino só dela, fica por cima das vizinhas que a cobririam
        const camada = apagado ? POR_BAIXO : borda.includes('alvo') ? POR_CIMA : 0;
        if (!antes) {
          const mk = L.marker([onde.lat, onde.lng], {icon: icone(rotulo, cor, apagado, borda, chave, giro, balao, lado), zIndexOffset: camada});
          // O pino abre o cartão de baixo com as entregas dele, os mesmos botões do cartão da
          // próxima. O balão do Leaflet era pequeno para o dedo e montado em texto, à parte.
          mk.on('click', () => {
            if (loja.ui.tela !== 'rota') return;
            if (loja.ui.folha === 'escolher') { tocarParaEscolher(chave.split('+')); return; }
            // circulando, o dedo no pino é o começo de um círculo, não um pedido do cartão
            if (loja.ui.folha === 'circular') return;
            (loja.ui.pino ? trocar : abrir)({pino: chave.split('+'), folha: 'proxima'});
          });
          mk.addTo(camadaP);
          pinos.current[chave] = {mk, sig, lat: onde.lat, lng: onde.lng};
          continue;
        }
        if (antes.lat !== onde.lat || antes.lng !== onde.lng) {
          antes.mk.setLatLng([onde.lat, onde.lng]);
          antes.lat = onde.lat;
          antes.lng = onde.lng;
        }
        antes.mk.setIcon(icone(rotulo, cor, apagado, borda, chave, giro, balao, lado));
        // a mesma pilha pode virar entregue (uma parada só) ou voltar, com o desfazer
        antes.mk.setZIndexOffset(camada);
        antes.sig = sig;
      }

      if (lacosFeitos.current !== (circulando ? ui.grupos : null)) {
        lacosFeitos.current = circulando ? ui.grupos : null;
        const camadaL = camadaLacos.current!;
        camadaL.clearLayers();
        grupos.forEach((g, k) => {
          const cor = cores[k % cores.length];
          L.polygon(g.laco.map(q => [q.lat, q.lng] as [number, number]), {color: cor, weight: 3, fillOpacity: .12, interactive: false}).addTo(camadaL);
          const meio = {lat: g.laco.reduce((s, q) => s + q.lat, 0) / g.laco.length, lng: g.laco.reduce((s, q) => s + q.lng, 0) / g.laco.length};
          L.marker([meio.lat, meio.lng], {icon: numeroDoGrupo(k + 1, cor), interactive: false, zIndexOffset: 1500}).addTo(camadaL);
        });
      }

      const sigFundo = [
        e.inicio && [e.inicio.lat, e.inicio.lng, e.inicio.exibido].join(','),
        e.fim && [e.fim.lat, e.fim.lng, e.fim.exibido].join(','),
        e.areas.map(a => a.id + a.cor).join(','),
        marcasAdmin ? 'admin' + marcasAdmin.vez : '',
      ].join('#');
      if (sigFundo !== fundoFeito.current) {
        fundoFeito.current = sigFundo;
        fundo.clearLayers();
        if (e.fim) L.marker([e.fim.lat, e.fim.lng], {icon: icone('F', '#111827')}).bindPopup('Terminar perto de: ' + esc(e.fim.exibido)).addTo(fundo);
        // o foco fica pino mesmo no meio de muitas: é o assunto (o endereço da revisão no meio da rota de 63)
        const doFoco = new Set(marcasAdmin?.foco || []);
        const resto = marcasAdmin ? marcasAdmin.pontos.filter(x => !doFoco.has(x)) : [];
        if (resto.length > PONTOS_EM_PINO) for (const x of resto) {
          new PontoDesenhado([x.lat, x.lng], {renderer: desenhoDosPontos.current, radius: RAIO_DO_PONTO, color: '#fff', weight: 2,
            fillColor: x.cor, fillOpacity: 1, texto: x.rotulo}).bindPopup(esc(x.texto)).addTo(fundo);
        }
        else for (const x of resto) {
          L.marker([x.lat, x.lng], {icon: icone(x.rotulo, x.cor), zIndexOffset: 1000}).bindPopup(esc(x.texto)).addTo(fundo);
        }
        for (const x of marcasAdmin?.pontos.filter(x => doFoco.has(x)) || []) {
          L.marker([x.lat, x.lng], {icon: icone(x.rotulo, x.cor), zIndexOffset: 2000}).bindPopup(esc(x.texto)).addTo(fundo);
        }
      }
    }

    // A linha vai só até a próxima. Na Rota, com GPS bom, ela começa no entregador (aPartirDeMim) e
    // anda com ele, numa camada só dela, para não redesenhar o resto do fundo a cada leitura.
    linhaComGps.current = ui.tela === 'rota' && !!ui.euAqui && ui.euAqui.precisao <= LINHA_COM_GPS_ATE_M;
    const sigLinha = [
      e.rota && e.rota.areas.map(ra => ra.id + ':' + (ra.linha ? ra.linha.length : 0) + ':' + (ra.linhaDesde ?? 0)).join('|'),
      // a linha some trecho a trecho, a cada entrega
      e.rota && e.rota.areas.map(ra => ra.ordem.map(id => feitaNaLinha(id) ? 1 : 0).join('')).join('|'),
      e.areas.map(a => a.id + a.cor).join(','),
      alvo ? alvo.id : '',
      ui.desvio ? ui.desvio.para + ':' + ui.desvio.linha.length + ':' + ui.desvio.linha[0].join(',') : '',
    ].join('#');
    if (sigLinha !== linhaFeita.current) {
      linhaFeita.current = sigLinha;
      const camadaR = camadaLinha.current!;
      camadaR.clearLayers();
      // só até a próxima (a do cartão); se ele saiu da linha, o caminho refeito de onde ele está
      const c = e.rota && alvo ? destinoDaVez(e.rota, loja.parada, ui.irAte) : null;
      const trecho = c && (ui.desvio?.para === c.id ? ui.desvio.linha : c.trecho);
      linhaBase.current = c && trecho ? {trecho, traco: L.polyline([], {color: loja.area(c.area).cor, weight: 4, opacity: .75, className: 'linha-da-rota'}).addTo(camadaR)} : null;
    }
    cortarLinha();

    const nomes = ui.tela === 'rota' ? ui.nomesNoMapa : null;
    if (nomesFeitos.current !== nomes) {
      nomesFeitos.current = nomes;
      const camadaT = camadaTracos.current!;
      camadaT.clearLayers();
      // desenhado como as ruas do mapa: borda cinza e miolo branco
      for (const n of nomes || []) if (n.traco) {
        L.polyline(n.linha, {pane: 'tracos', color: '#9ca3af', weight: 8, interactive: false, className: 'traco-rua'}).addTo(camadaT);
        L.polyline(n.linha, {pane: 'tracos', color: '#ffffff', weight: 5, interactive: false}).addTo(camadaT);
      }
      desenharNomes(m, camadaNomes.current!);
    }

    // Escondido (outra tela aberta), o mapa não tem tamanho, e enquadrar agora mostrava o mundo
    // inteiro: o pedido espera ele aparecer. Aparecendo, o tamanho de antes já não vale.
    if (!div.current!.offsetWidth) return;
    const eu = ui.euAqui;
    const seguir = seguirAgora();
    // seguindo, pinçar e o + e − aproximam em volta dele, não dos dedos: ele continua no meio. Com
    // o cartão de um pino aberto, é em volta dos dedos, que estão no que ele foi olhar.
    const emVolta = seguir ? 'center' : true;
    m.options.touchZoom = m.options.scrollWheelZoom = m.options.doubleClickZoom = emVolta;
    // seguindo, o arrasto não continua deslizando depois do dedo sair: o mapa volta para ele
    m.options.inertia = !seguir;
    // gira só navegando: seguindo, andando (o GPS dá o rumo) e com a chave ligada nos Ajustes
    const girar = seguir && mapaGira() && eu?.rumo != null && !ui.marcandoLugar;
    const giroAntes = giro.current;
    // seguindo e andando, o giro é o do caminho, e o que ele tinha girado à mão sai
    if (girar) ui.giroManual = null;
    giro.current = girar ? proximoGiro(giro.current, eu!.rumo) : ui.giroManual;
    if (giro.current !== giroAntes) aplicarGiro(m, giro.current);
    // Tocou num pino com o mapa girado (dono, 28/11: "ao clicar em outro pino buga"): o norte voltava
    // girando em volta do meio da tela, e o pino tocado ia parar fora dela. Volta já no pino.
    if (giroAntes != null && giro.current == null && ui.pino) {
      const p = loja.parada(ui.pino[0]);
      m.invalidateSize({pan: true});
      if (p?.lat != null && p.lng != null) m.setView([p.lat, p.lng], m.getZoom(), {animate: false});
    }
    // O pino tocado à vista, acima do cartão que ele abriu (visto no celular de teste, 05/12): o cartão sobe, o
    // mapa encolhe mantendo o meio, e o pino tocado perto do pé ficava atrás do cartão; perto do alto, o balão
    // ficava atrás da faixa da curva. Depois de o cartão assentar, o mapa anda só o que falta.
    // Marcando o lugar, o painel sai (main.tsx): ao terminar, o cartão volta e o pino recém-marcado vai para cima dele
    const aberto = ui.pino && !ui.posicionando ? ui.pino.join('+') : null;
    if (aberto !== pinoMostrado.current) {
      pinoMostrado.current = aberto;
      pinoParaMostrar = aberto && giro.current == null ? {chave: aberto, ate: Date.now() + CONFERIR_O_PINO_MS} : null;
      if (pinoParaMostrar) requestAnimationFrame(() => requestAnimationFrame(() => mostrarPinoAberto(m, aberto!)));
    }
    const voltou = seguir && !seguia.current;
    seguia.current = seguir;
    const pediuEu = ui.irParaMim !== irMim.current;
    const querEnquadrar = ui.enquadrar !== enquadrado.current && limites.length > 0;
    // a mira, a rota nova ou as paradas novas: chega perto dele de novo
    if (pediuEu || querEnquadrar) seguido.current = null;
    irMim.current = ui.irParaMim;
    const ancora = seguido.current;
    // depois de começar, a cada leitura boa (seguir.ts); um salto do GPS espera a próxima confirmar
    let passo = null as ReturnType<typeof passoDoSeguir> | null;
    if (seguir && ancora && !voltou) {
      passo = passoDoSeguir(ancora, eu!, suspeita.current);
      suspeita.current = passo.suspeita;
    }
    // com dedo na tela, o mapa é da mão: a leitura do GPS espera, e o soltar é que volta para ele
    const querSeguir = seguir && !dedos.current.size && (!ancora || voltou || passo?.passo === 'mover' || giro.current !== giroAntes);
    const querFocar = !!ui.focar && ui.focar.vez !== focado.current;
    const querAdmin = !!marcasAdmin && marcasAdmin.vez !== marcado.current;
    // O passo de cada leitura não confere o tamanho: o cartão que muda de altura já avisa o mapa
    // (o ResizeObserver lá em cima), e conferir a cada leitura seria trabalho repetido.
    const comecando = querSeguir && (!ancora || voltou);
    if (querAdmin || querEnquadrar || querFocar || comecando || pediuEu) m.invalidateSize({pan: false});
    if (querAdmin) {
      marcado.current = marcasAdmin!.vez;
      const enquadrar = marcasAdmin!.enquadrar || marcasAdmin!.foco || marcasAdmin!.pontos;
      if (enquadrar.length && !marcasAdmin!.manter) m.fitBounds(enquadrar.map(x => [x.lat, x.lng] as [number, number]), {padding: [40, 40], maxZoom: 17});
    }
    if (querEnquadrar) {
      enquadrado.current = ui.enquadrar;
      // em cima ficam o zoom e a mira: pino ali não se toca
      if (!seguir) m.fitBounds(limites, {paddingTopLeft: [30, 72], paddingBottomRight: [30, 30], maxZoom: 16});
    }
    if (querFocar) {
      focado.current = ui.focar!.vez;
      const p = loja.parada(ui.focar!.id);
      if (p && p.lat != null && p.lng != null) m.setView([p.lat, p.lng], ui.focar!.noZoom ? m.getZoom() : ZOOM_DO_FOCO);
    }
    if (querSeguir) {
      // Ao começar, chega perto, de uma vez: o cartão costuma mudar de altura logo em seguida (a
      // rota acabou de montar), e no meio da animação o ajuste de tamanho se perdia e ele ficava
      // fora do meio. Depois, anda junto na distância que ele escolheu pinçando, sem animação, que
      // é o mais previsível; se os passinhos ficarem feios no celular, testar uma animação curta.
      seguido.current = {lat: eu!.lat, lng: eu!.lng, quando: eu!.quando};
      suspeita.current = null;
      if (!ancora) { const z = Math.max(m.getZoom(), ZOOM_DE_MIM); m.setView(meioDoSeguir(m, eu!, z, giro.current), z, {animate: false}); }
      else if (voltou) m.setView(meioDoSeguir(m, eu!, m.getZoom(), giro.current), m.getZoom());
      // O andar é animado, no tempo de uma leitura do GPS à seguinte, junto com a bolinha (DESLIZAR_MS):
      // o pulo a cada leitura era um tranco, e no mapa girado mais ainda (28/11).
      else {
        const d = deslizeDe(eu!, ritmo.current, previsto);
        trocandoDeslize.current = true;
        try {
          m.panTo(meioDoSeguir(m, {...eu!, ...d.para}, m.getZoom(), giro.current), {animate: true, duration: d.ms / 1000, easeLinearity: 1});
        } finally {
          trocandoDeslize.current = false;
        }
      }
    } else if (pediuEu && eu) m.setView([eu.lat, eu.lng], Math.max(m.getZoom(), ZOOM_DE_MIM));
  });

  // O "Onde estou" do Arrumar só mostra o ponto (21/12): o mapa vai até ele, com um anel em volta da bolinha do GPS. O anel
  // não recebe toque: tocar ali é tocar no mapa, que escolhe o ponto tocado.
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const q = ui.tela === 'rota' && ui.posicionando && ui.ondeEstou?.id === ui.posicionando ? ui.ondeEstou : null;
    if (!q) { previaOndeEstou.current?.remove(); previaOndeEstou.current = null; return; }
    if (!previaOndeEstou.current) previaOndeEstou.current = L.circleMarker([q.lat, q.lng], {radius: 16, color: '#1d4ed8', weight: 3, dashArray: '5 5', fillOpacity: 0.12, interactive: false}).addTo(m);
    else previaOndeEstou.current.setLatLng([q.lat, q.lng]);
    if (previaVez.current !== q.vez) {
      previaVez.current = q.vez;
      m.setView([q.lat, q.lng], Math.max(m.getZoom(), ZOOM_DO_FOCO));
    }
  });

  // Circulando (16/10): um dedo desenha o círculo, e o mapa só mexe com dois. Arrastar com um dedo
  // seria o mesmo gesto de desenhar.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !circulando) return;
    const el = m.getContainer();
    m.dragging.disable();
    el.classList.add('circulando');
    let traco: L.LatLng[] | null = null, linha: L.Polyline | null = null, inicio: L.Point | null = null, longe = 0;
    const largar = () => { traco = null; linha?.remove(); linha = null; };
    const desce = (ev: PointerEvent) => {
      // o segundo dedo é pinça: o círculo que começava não vale. Pelo isPrimary, que o navegador
      // dá, e não contando dedos: a conta dependia de nenhum "levantou" se perder
      if (!ev.isPrimary) { largar(); return; }
      if (ev.button > 0 || (ev.target as Element).closest('.leaflet-control')) return;
      traco = [m.mouseEventToLatLng(ev)];
      inicio = m.mouseEventToContainerPoint(ev);
      longe = 0;
      const cores = coresDosGrupos(loja.e.areas);
      const cor = cores[gruposValidos(loja.ui.grupos, loja.parada).length % cores.length];
      linha = L.polyline(traco, {color: cor, weight: 3, dashArray: '6 6', interactive: false}).addTo(m);
    };
    const anda = (ev: PointerEvent) => {
      if (!traco || !linha || !ev.isPrimary) return;
      traco.push(m.mouseEventToLatLng(ev));
      longe = Math.max(longe, inicio!.distanceTo(m.mouseEventToContainerPoint(ev)));
      linha.setLatLngs(traco);
    };
    const sobe = (ev: PointerEvent) => {
      if (!ev.isPrimary) return;
      const t = traco, grande = longe >= 30;
      largar();
      // toque ou risco curto não é círculo: um aviso a cada toque no mapa só atrapalharia
      if (t && grande && t.length >= 4) fecharLaco(t.map(q => ({lat: q.lat, lng: q.lng})));
    };
    const cancela = () => largar();
    el.addEventListener('pointerdown', desce);
    el.addEventListener('pointermove', anda);
    window.addEventListener('pointerup', sobe);
    el.addEventListener('pointercancel', cancela);
    return () => {
      el.removeEventListener('pointerdown', desce);
      el.removeEventListener('pointermove', anda);
      window.removeEventListener('pointerup', sobe);
      el.removeEventListener('pointercancel', cancela);
      largar();
      m.dragging.enable();
      el.classList.remove('circulando');
    };
  }, [circulando]);

  // uma busca por planilha nova: a ação não repete o que já pediu
  useEffect(() => { if (ui.tela === 'rota') buscarNomesDasRuas(); }, [e.paradas.length, ui.tela]);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    if (!camadaEu.current) camadaEu.current = L.layerGroup().addTo(m);
    const c = camadaEu.current;
    // o círculo da margem de erro é redesenhado a cada leitura; a bolinha, não: ela desliza
    c.eachLayer(l => { if (l !== marcadorEu.current) c.removeLayer(l); });
    cancelAnimationFrame(deslize.current);
    const eu = ui.euAqui;
    if (!eu || ui.tela !== 'rota') {
      if (marcadorEu.current) { c.removeLayer(marcadorEu.current); marcadorEu.current = null; }
      euNaTela.current = null;
      cortarLinha();
      return;
    }
    // o círculo é a margem de erro do GPS: some quando ele é bom, para não virar mancha na tela
    if (eu.precisao > 25) {
      L.circle([eu.lat, eu.lng], {radius: Math.min(300, eu.precisao), color: '#2563eb', weight: 1, fillOpacity: 0.1, interactive: false}).addTo(c);
    }
    if (!marcadorEu.current) {
      marcadorEu.current = L.marker([eu.lat, eu.lng], {icon: iconeDeMim(eu.rumo), interactive: false, zIndexOffset: 2000}).addTo(c);
      rumoDoMarcador.current = eu.rumo;
    } else if (rumoDoMarcador.current !== eu.rumo) {
      marcadorEu.current.setIcon(iconeDeMim(eu.rumo));
      rumoDoMarcador.current = eu.rumo;
    }
    const de = euNaTela.current, {para, ms} = deslizeDe(eu, ritmo.current, previsto);
    const pousar = (p: {lat: number; lng: number}) => { euNaTela.current = p; marcadorEu.current!.setLatLng([p.lat, p.lng]); cortarLinha(); };
    if (!de || haversine(de, para) > DESLIZAR_ATE_M) { pousar(para); return; }
    const inicio = performance.now();
    const quadro = (t: number) => {
      const f = Math.min(1, (t - inicio) / ms);
      pousar({lat: de.lat + (para.lat - de.lat) * f, lng: de.lng + (para.lng - de.lng) * f});
      if (f < 1) deslize.current = requestAnimationFrame(quadro);
    };
    deslize.current = requestAnimationFrame(quadro);
  }, [ui.euAqui, ui.tela]);

  return <div id="map" ref={div} />;
}
