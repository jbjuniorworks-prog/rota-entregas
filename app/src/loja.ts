import {useSyncExternalStore} from 'react';
import {carregarEstado, guardaEm, salvarEstado} from './logica/guarda';
import type {PosicaoCompartilhada} from './logica/compartilhadas';
import {corNaPaleta, type Paleta, paletaDasPlanilhas} from './logica/coresDasPlanilhas';
import type {Grupo} from './logica/grupos';
import type {Manobra} from './logica/manobras';
import type {NomeNoMapa} from './logica/nomesNoMapa';
import type {Estado, Parada} from './logica/tipos';
import type {EntregaAntiga} from './servicos/historico';

// Uma tela por vez, e o mapa só nas que trabalham nele: a Rota e o Admin.
export type Tela = 'inicio' | 'rota' | 'conferir' | 'saida' | 'areas' | 'admin' | 'verificadas' | 'romaneio' | 'caminho' | 'antiga' | 'celular' | 'relato';

export interface Marca {
  lat: number;
  lng: number;
  rotulo: string;
  texto: string;
  cor: string;
}

export interface Ui {
  tela: Tela;
  // o cartão de baixo da Rota: a próxima entrega, a lista inteira puxada para cima, a escolha
  // dos pinos para o Maps, ou os grupos circulados no mapa
  folha: 'proxima' | 'lista' | 'escolher' | 'circular';
  // os pinos escolhidos para o Maps, na ordem dos toques (uma entrega de cada pino)
  escolhidas: string[];
  // os grupos circulados, na ordem do dedo: só viram áreas quando ele manda montar a rota
  grupos: Grupo[];
  // as entregas do pino que ele tocou no mapa: o cartão de baixo passa a ser delas
  pino: string[] | null;
  // o menu Mais aberto por cima da tela
  menu: boolean;
  posicionando: string | null;
  // o toque no mapa do Admin armado para gravar a porta de um endereço como quem administra; quem
  // grava é a tela do Admin, que sabe a chave
  // Fora do Admin (a entrega de outro dia, 26/11), a pergunta e o aviso dizem o que a marca é ali.
  marcandoLugar: {endereco: string; gravar: (lat: number, lng: number) => Promise<void | (() => void)>; pergunta?: string; feito?: string} | null;
  // o "Porta errada? Estou aqui" na porta verificada de uma entrega com complemento, longe dela: a pergunta de qual
  // porta ele marca (acoes/posicoes.ts), com a leitura do GPS que vai valer para a resposta
  qualPorta: {id: string; lat: number; lng: number; precisao: number; metros: number; complemento: string} | null;
  // o pino levado a 300 m ou mais da porta verificada (09/12): só esta entrega, hoje, ou a porta do endereço mudou
  soHoje: {id: string; lat: number; lng: number; metros: number; prefixo: string; exibido: string} | null;
  // a localização que chegou pelo Compartilhar (a do cliente, pelo WhatsApp), esperando ele dizer de qual entrega é
  localRecebido: {lat: number; lng: number} | null;
  // o "Onde estou" da faixa do Arrumar (21/12): o ponto do GPS, à vista no mapa, esperando o "Pôr aqui"
  ondeEstou: {id: string; lat: number; lng: number; precisao: number; vez: number} | null;
  selecionada: string | null;
  soDuvidas: boolean;
  ocupado: boolean;
  aviso: string;
  enquadrar: number;
  // noZoom: vai até o pino sem mudar a distância (marcando o lugar, ele pode ter aproximado para achar a casa)
  focar: {id: string; vez: number; noZoom?: boolean} | null;
  desfazer: (() => void) | null;
  // uma segunda ação ao lado do Desfazer (26/11: "Não foi na porta", que tira só a porta)
  extra: {rotulo: string; fazer: () => void} | null;
  // `foco`: as marcas do assunto, sempre como pino; `enquadrar`: o que o mapa mostra ao abrir (sem ele, o foco, e
  // sem foco, todos os pontos)
  // `manter`: redesenho da atualização sozinha do Admin, sem enquadrar de novo
  marcas: {pontos: Marca[]; vez: number; foco?: Marca[]; enquadrar?: Marca[]; manter?: boolean} | null;
  // Onde o motorista está, e para onde está apontado. O mapa mostrava os pinos e não mostrava
  // ele: sem se ver no meio deles não dá para saber para que lado sair da esquina.
  // velocidade em m/s, só andando (acoes/posicoes.ts): o mapa prevê com ela entre uma leitura e outra
  euAqui: {lat: number; lng: number; precisao: number; rumo: number | null; quando: number; velocidade?: number | null} | null;
  irParaMim: number;
  // o mapa da Rota anda junto com ele, com ele no meio (pedidos de 02/10 e 03/10: "todas as
  // respostas são onde você está"). Arrastar o mapa desliga; a mira liga de novo.
  seguindo: boolean;
  // onde ele estava ao abrir o cartão de um pino (seguir.ts): longe daqui, o cartão fecha
  cartaoDesde: {lat: number; lng: number} | null;
  // quando o cartão do pino fechou sozinho e o da próxima tomou o lugar (acoes/posicoes.ts)
  cartaoTrocouEm: number;
  // o cartão minimizado que abriu sozinho ao chegar nesta parada (acoes/desvio.ts)
  abertoAoChegar: string | null;
  // quantas marcações esperam decisão de quem administra: o número no botão Mais e no Admin
  esperandoAdmin: number;
  // a entrega com a escolha de "cliente xarope" aberta
  xarope: string | null;
  // a entrega de outro dia aberta no mapa, pela busca do Conferir (dono, 26/11)
  antiga: EntregaAntiga | null;
  // ela como parada desta tela, com a chave fixa: o xarope e o comentário da rota servem nela
  paradaAntiga: Parada | null;
  // quantas outras entregas a rota da entrega antiga tinha (acoes/antiga.ts); null enquanto não chegou
  rotaDaAntiga: number | null;
  // a entrega com o campo do comentário aberto (034)
  comentando: string | null;
  // versão publicada mais nova que a que está rodando, com rota andando: a barra de atualizar
  versaoNova: {id: string; quando: string} | null;
  // portas verificadas na nuvem depois da rota montada, que levariam pinos para outro lugar: a
  // barra de atualizar os pinos
  pinosNovos: {resultados: PosicaoCompartilhada[]; entregas: number; separar?: string[]} | null;
  // o nome das ruas do dia onde o mapa mostra outro ou nenhum, e os trechos que ele não desenha
  nomesNoMapa: NomeNoMapa[];
  // o caminho até a próxima refeito de onde ele está, porque saiu da linha (acoes/desvio.ts)
  desvio: {para: string; linha: [number, number][]} | null;
  // o pino que ele escolheu com "Ir até aqui" (acoes/desvio.ts): a navegação vai até ele, a ordem da rota não muda
  irAte: string | null;
  // o giro do mapa feito à mão, com dois dedos (Mapa.tsx); nulo, o norte para cima
  giroManual: number | null;
  // a tela de onde ele abriu o relato, que vai no contexto (acoes/relatos.ts)
  telaAntesDoRelato: string | null;
  // as curvas desse caminho, e quantas ele já fez (a faixa da próxima curva)
  manobras: {para: string; lista: Manobra[]; passadas: number} | null;
  // o Chrome avisou que dá para instalar, e ele não pediu para deixar para depois
  podeInstalar: boolean;
  // o cartão da próxima reduzido a uma linha, e o mapa com quase a tela toda (pedido de 03/10)
  minimizado: boolean;
  // a última gravação da rota no celular falhou (armazenamento cheio): faixa fixa até voltar a gravar
  semEspaco: boolean;
}

// Fica escolhido neste celular: o Android fecha o app quando ele vai para o Waze, e minimizar de
// novo a cada volta seria o mesmo incômodo de antes.
export const MINIMIZADO = 'rota-entregas-cartao-minimizado';
const lerMinimizado = () => { try { return localStorage.getItem(MINIMIZADO) === '1'; } catch { return false; } };

export const guarda = guardaEm(localStorage);
let estado = carregarEstado(guarda);
// Muda a cada troca do estado inteiro (outra conta, "Resetar a rota", desfazer o reset): a resposta
// de uma consulta feita antes não é deste dia e é descartada (revisão de 07/11).
let geracao = 0;
const ui: Ui = {
  tela: estado.paradas.length ? 'rota' : 'inicio', folha: 'proxima', escolhidas: [], grupos: [], pino: null, menu: false,
  // a Conferir que se abre pelo aviso do mapa é a das paradas que precisam dele
  posicionando: null, marcandoLugar: null, qualPorta: null, soHoje: null, localRecebido: null, ondeEstou: null, selecionada: null, soDuvidas: true, ocupado: false, aviso: '', enquadrar: 1, focar: null, desfazer: null, extra: null, marcas: null,
  euAqui: null, irParaMim: 0, seguindo: true, cartaoDesde: null, cartaoTrocouEm: 0, abertoAoChegar: null, esperandoAdmin: 0, xarope: null, antiga: null, paradaAntiga: null, rotaDaAntiga: null, comentando: null, versaoNova: null, pinosNovos: null, nomesNoMapa: [], desvio: null, irAte: null, giroManual: null, telaAntesDoRelato: null, manobras: null, podeInstalar: false,
  minimizado: lerMinimizado(), semEspaco: false,
};

// Revisão de 24/11: com o armazenamento do celular cheio, a rota deixava de ser guardada calada, e o
// Android fecha o app quando ele vai ao Waze: o que ele marcou depois se perdia, entregas e a fila de
// envio juntas. Uma faixa fixa, que outro aviso não apaga, até voltar a gravar.
export const SEM_ESPACO = 'O celular não conseguiu guardar a rota (falta espaço). O que você marcar agora pode se perder ao fechar o app: libere espaço no celular e não feche o app.';
function guardar() {
  ui.semEspaco = !salvarEstado(guarda, estado);
}

let versao = 0;
const ouvintes = new Set<() => void>();
const avisar = () => { versao++; ouvintes.forEach(f => f()); };

let indice: {lista: Parada[]; quantas: number; onde: Map<string, Parada>} | null = null;
// a paleta das planilhas, refeita uma vez por mudança: o mapa pede a cor de cada pino a cada desenho
let paleta: {versao: number; lista: Parada[]; quantas: number; cores: Paleta} | null = null;

export const loja = {
  get e(): Estado { return estado; },
  get geracao() { return geracao; },
  ui,
  mudou(salvar = true) {
    if (salvar) guardar();
    avisar();
  },
  trocarEstado(novo: Estado) {
    estado = novo;
    geracao++;
    guardar();
    avisar();
  },
  parada: (id: string): Parada | undefined => {
    if (!indice || indice.lista !== estado.paradas || indice.quantas !== estado.paradas.length) {
      indice = {lista: estado.paradas, quantas: estado.paradas.length, onde: new Map(estado.paradas.map(p => [p.id, p]))};
    }
    return indice.onde.get(id);
  },
  area: (id: string) => estado.areas.find(a => a.id === id) || estado.areas[0],
  // a cor do pino e do número: a da planilha, quando a área tem mais de uma (19/12)
  cor(p: Pick<Parada, 'area' | 'rota'>): string {
    if (!paleta || paleta.versao !== versao || paleta.lista !== estado.paradas || paleta.quantas !== estado.paradas.length) {
      paleta = {versao, lista: estado.paradas, quantas: estado.paradas.length, cores: paletaDasPlanilhas(estado.areas, estado.paradas)};
    }
    return corNaPaleta(paleta.cores, loja.area(p.area), p);
  },
};

let temporizador: ReturnType<typeof setTimeout> | undefined;
export function status(msg: string, ms?: number, desfazer: (() => void) | null = null, extra: Ui['extra'] = null) {
  ui.aviso = msg;
  ui.desfazer = desfazer;
  ui.extra = extra;
  clearTimeout(temporizador);
  if (msg && ms) temporizador = setTimeout(() => { if (ui.aviso === msg) { ui.aviso = ''; ui.desfazer = null; ui.extra = null; avisar(); } }, ms);
  avisar();
}

// para quem precisa reagir a qualquer mudança fora da tela (acoes/desvio.ts)
export const ouvirMudancas = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

export function useLoja() {
  useSyncExternalStore(f => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => versao);
  return {e: estado, ui};
}
