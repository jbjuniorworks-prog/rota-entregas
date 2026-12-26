import {devoAnotar, gastoDaBateria, resumirCaminho, type Gasto, type LeituraDaBateria, type MarcaDoCaminho, type PontoDoCaminho, type ResumoDoCaminho} from '../logica/caminho';
import {ENVIAR_COM, guardarPonto, proximoBloco, tirarBloco, type PontoParaEnviar} from '../logica/caminhoNaNuvem';
import {ErroNuvem} from '../logica/fila';
import {CHAVES} from '../logica/guarda';
import {guarda, loja, status} from '../loja';
import * as G from '../servicos/caminhoGuardado';
import {clienteNuvem, nuvem} from '../servicos/nuvem';
import {e} from './base';

// O teste do caminho (dono, 24/11). Ver logica/caminho.ts. Ligado ou desligado vale para este
// celular e esta conta (a chave vai junto na troca de conta). Começado, a bateria é lida a cada 5
// minutos até alguém apagar o teste, gravando ou não: os dias sem gravar são a comparação.

interface Teste {
  gravando: boolean;
  desde: number;
}

const BATERIA_A_CADA = 5 * 60000;
const GUARDA_DIAS = 14;

const conta = () => nuvem.sessao?.user.id || 'sem-conta';
export const testeDoCaminho = () => guarda.ler<Teste | null>(CHAVES.caminho, null);
export const gravandoCaminho = () => !!testeDoCaminho()?.gravando;

// O teste nunca atrapalha a rota: falhou ao guardar, segue sem.
const anota = (loja: G.LojaDoCaminho, valor: unknown) => G.anotar(conta(), loja, valor).catch(() => {});

let ultimo: PontoDoCaminho | undefined;

// Cada leitura do GPS da Rota passa por aqui.
export function anotarNoCaminho(eu: {lat: number; lng: number; precisao: number; quando: number}) {
  if (!gravandoCaminho()) return;
  const novo: PontoDoCaminho = {t: eu.quando, lat: +eu.lat.toFixed(6), lng: +eu.lng.toFixed(6), prec: Math.round(eu.precisao)};
  if (!devoAnotar(ultimo, novo)) return;
  ultimo = novo;
  anota('pontos', novo);
  // Para a nuvem, só com uma rota aberta (037): fora dela é a vida dele, não a entrega.
  if (!e().paradas.length) return;
  const fila = guardarPonto(paraEnviar(), [novo.lat, novo.lng, novo.t, novo.prec]);
  guarda.gravar(CHAVES.caminhoParaEnviar, fila);
  if (fila.length >= ENVIAR_COM) void enviarCaminho();
}

const paraEnviar = () => guarda.ler<PontoParaEnviar[]>(CHAVES.caminhoParaEnviar, []);
export const caminhoParaEnviar = () => paraEnviar().length;

// Os blocos guardados, um de cada vez. Sem sinal, ficam para a próxima; sem a 037 no banco, esperam ela; recusado
// (conta desativada, bloco que o banco não aceita), o bloco sai calado, como a telemetria da busca: não é
// trabalho dele, e repetir não muda a resposta.
let enviandoCaminho = false;
export async function enviarCaminho() {
  if (enviandoCaminho) return;
  enviandoCaminho = true;
  try {
    for (let vez = 0; vez < 20; vez++) {
      const c = clienteNuvem();
      const bloco = proximoBloco(paraEnviar());
      if (!c || !bloco) return;
      try {
        await c.registrarCaminho(bloco.id, bloco.pontos);
      } catch (err) {
        if (!(err instanceof ErroNuvem) || err.deRede || err.ausente) return;
      }
      if (!c.vale()) return;
      guarda.gravar(CHAVES.caminhoParaEnviar, tirarBloco(paraEnviar(), bloco.pontos));
    }
  } finally {
    enviandoCaminho = false;
  }
}

export function marcarNoCaminho(tipo: MarcaDoCaminho['tipo']) {
  if (!testeDoCaminho()) return;
  anota('marcas', {t: Date.now(), tipo} satisfies MarcaDoCaminho);
}

interface Bateria {
  level: number;
  charging: boolean;
}
const temBateria = () => 'getBattery' in navigator;

async function lerBateria() {
  const t = testeDoCaminho();
  if (!t || !temBateria()) return;
  try {
    const b = await (navigator as Navigator & {getBattery(): Promise<Bateria>}).getBattery();
    anota('bateria', {t: Date.now(), nivel: Math.round(b.level * 100), carregando: b.charging, gravando: t.gravando} satisfies LeituraDaBateria);
  } catch { /* sem a leitura da bateria, o teste do caminho só não anota esta */ }
}

let relogio: ReturnType<typeof setInterval> | null = null;
function ligarBateria() {
  if (relogio) return;
  relogio = setInterval(lerBateria, BATERIA_A_CADA);
}
function desligarBateria() {
  if (relogio) clearInterval(relogio);
  relogio = null;
}

// Na abertura do app.
export function iniciarCaminho() {
  document.addEventListener('visibilitychange', () => {
    marcarNoCaminho(document.visibilityState === 'visible' ? 'visivel' : 'escondido');
    // saindo da tela (Waze, tela apagada) pode não voltar tão cedo: manda o que juntou
    if (document.visibilityState === 'hidden') void enviarCaminho();
  });
  // o que ficou de outro dia ou de quando não havia sinal
  setInterval(() => { if (paraEnviar().length) void enviarCaminho(); }, 5 * 60000);
  void enviarCaminho();
  if (!testeDoCaminho()) return;
  G.tirarAntigos(conta(), Date.now() - GUARDA_DIAS * 86400e3).catch(() => {});
  ligarBateria();
  lerBateria();
}

export function trocarCaminho() {
  const t = testeDoCaminho();
  const gravando = !t?.gravando;
  if (!guarda.gravar(CHAVES.caminho, {gravando, desde: t?.desde ?? Date.now()} satisfies Teste)) {
    status('O celular não conseguiu guardar a escolha (falta espaço).', 6000);
    return;
  }
  ultimo = undefined;
  // o GPS fica ligado em todas as telas: a posição de agora é o primeiro ponto, sem esperar ele andar
  if (gravando && loja.ui.euAqui) anotarNoCaminho(loja.ui.euAqui);
  // a leitura na troca separa o tempo gravando do tempo sem gravar
  lerBateria();
  ligarBateria();
  status(gravando ? 'Gravando o caminho. Com rota aberta, ele vai para a nuvem para achar as ruas que faltam no mapa.' : 'Parou de gravar o caminho. A bateria continua sendo lida, para comparar.', 5000);
  loja.mudou(false);
}

export async function apagarTesteDoCaminho() {
  if (!confirm('Apagar o caminho gravado e as leituras da bateria deste celular?')) return;
  desligarBateria();
  ultimo = undefined;
  guarda.gravar(CHAVES.caminho, null);
  try {
    await G.apagar(conta());
    status('Teste do caminho apagado.', 4000);
  } catch {
    status('Não consegui apagar o teste. Tente de novo.', 6000);
  }
  loja.mudou(false);
}

export interface ResultadoDoTeste {
  hoje: ResumoDoCaminho | null;
  // null: este celular não informa a bateria (o iPhone não informa)
  bateria: {gravando: Gasto; semGravar: Gasto} | null;
}

export async function resultadoDoCaminho(agora = Date.now()): Promise<ResultadoDoTeste> {
  const [pontos, marcas, leituras] = await Promise.all([
    G.lerTudo<PontoDoCaminho>(conta(), 'pontos'),
    G.lerTudo<MarcaDoCaminho>(conta(), 'marcas'),
    G.lerTudo<LeituraDaBateria>(conta(), 'bateria'),
  ]);
  const meiaNoite = new Date(agora);
  meiaNoite.setHours(0, 0, 0, 0);
  return {
    hoje: resumirCaminho(pontos.filter(p => p.t >= meiaNoite.getTime()), marcas),
    bateria: temBateria() ? gastoDaBateria(leituras, marcas) : null,
  };
}
