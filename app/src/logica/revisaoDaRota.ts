import {distanciaAoCep, LONGE_DO_PROPRIO_CEP, type PortasDoCenso} from './longeDoCep';
import {haversine} from './geo';
import {MESMA_PORTA, outraPorta} from './outraPorta';
import type {ItemPlanilha} from './planilha';
import {DA_PLANILHA} from './rotulos';
import {chaveLugar} from './texto';
import type {Ponto, Precisao} from './tipos';

// A revisão da rota do dia no Admin (dono, 07/12: "todo serviço que você faça pra mim, eu consiga fazer visualmente
// também"). É o que eu, Claude, fazia por script antes de ele sair, só com o que a nuvem guarda: ela não tem o ponto
// da Shopee de cada pacote, só o pino do app e de onde ele veio (dono, 07/12: "só com a nuvem").
//
// O que pede o olho dele, na ordem:
// - sem-chave: sem número ou sem CEP nem bairro; a porta não tem onde ficar guardada.
// - outro-cliente: o número já tem outra entrada com porta própria longe da porta do número, e a de hoje não tem a
//   dela. Foi o 107 dos Náufragos (06/12): dois clientes no número, a 3,4 km um do outro. Comparar só o complemento
//   da entrega antiga com o de hoje foi medido em 07/12 e recusado: 31 avisos em 145 endereços, quase todos grafias
//   do mesmo lugar ("lot solares", "loteamento solares") ou apartamentos de condomínio.
// - longe-da-shopee: a porta a mais de 500 m do ponto que a planilha deu. Uma das duas está errada: em 720 endereços
//   da semana de 01/12, 21 passavam de 500 m (uns 2 por rota); com 150 m seriam 72, a maioria a Shopee errando numa
//   porta já verificada. Só existe nas planilhas carregadas depois de 07/12, ou na planilha escolhida no Admin.
// - longe-do-cep: sem porta, e o pino da planilha a mais de 10 km das portas do próprio CEP (longeDoCep.ts).
// - sem-porta: primeira vez no endereço; o pino é o da planilha ou do censo (o da Shopee erra em ~20% delas, 04/12).

export interface PacoteParaRevisar {
  chave_lugar: string | null;
  endereco: string;
  bairro: string | null;
  cep: string | null;
  lat: number | null;
  lng: number | null;
  precisao: string | null;
  entregue_em: string | null;
  parada: number | null;
  // o ponto da planilha (fila.ts, PacoteNuvem.linha)
  linha?: {lat?: number; lng?: number} | null;
}

export const LONGE_DA_SHOPEE = 500;

export interface EntregaAntiga {
  chave_lugar: string;
  endereco: string;
  bairro: string | null;
  cep: string | null;
}

export type MotivoDaRevisao = 'sem-chave' | 'outro-cliente' | 'longe-da-shopee' | 'longe-do-cep' | 'sem-porta';

export const MOTIVOS_DA_REVISAO: Record<MotivoDaRevisao, string> = {
  'sem-chave': 'Sem número, ou sem CEP nem bairro: a porta não tem onde ser guardada',
  'outro-cliente': 'A porta do número pode ser de outro cliente',
  'longe-da-shopee': 'A porta longe do ponto da Shopee',
  'longe-do-cep': 'Pino da planilha a mais de 10 km do próprio CEP',
  'sem-porta': 'Primeira vez: o pino é o da planilha',
};
const ORDEM = Object.keys(MOTIVOS_DA_REVISAO) as MotivoDaRevisao[];

export interface ParaRevisar<P extends Ponto = Ponto> {
  motivo: MotivoDaRevisao;
  chave: string | null;
  // a chave da entrada (chave|complemento), quando o pacote tem complemento
  entrada: string | null;
  complemento: string;
  endereco: string;
  paradas: number[];
  pacotes: number;
  pino: Ponto | null;
  porta: P | null;
  // outro-cliente: as outras entradas do número com porta própria, e a distância dela à porta do número
  outros: {complemento: string; metros: number}[];
  // longe-do-cep: a distância do pino às portas do CEP; longe-da-shopee: da porta ao ponto da planilha
  metros: number | null;
  shopee: Ponto | null;
}

const daEntrada = (p: {endereco: string; bairro: string | null; cep: string | null}, chave: string, cidade: string) => {
  const o = outraPorta([{endereco: p.endereco, bairro: p.bairro, cep: p.cep}], chave, cidade);
  return 'chave' in o ? o : {chave: null, complemento: ''};
};

// `portas`: a `posicoes` de agora para as chaves dos pacotes e das entradas deles e das antigas. `antigas`: os pacotes
// entregues nessas chaves em outras rotas. Só as que faltam entregar entram: a revisão é para antes de ir.
export function revisarRota<P extends Ponto>(pacotes: PacoteParaRevisar[], portas: ReadonlyMap<string, P>, antigas: EntregaAntiga[], cidade: string,
  censo: PortasDoCenso | null): {itens: ParaRevisar<P>[]; abertas: number} {
  // as entradas de cada número que têm porta própria longe da porta dele: o número tem mais de um cliente
  const separadas = new Map<string, Map<string, {complemento: string; metros: number}>>();
  for (const a of antigas) {
    const e = daEntrada(a, a.chave_lugar, cidade), geral = portas.get(a.chave_lugar), dela = e.chave ? portas.get(e.chave) : undefined;
    if (!e.chave || !geral || !dela) continue;
    const metros = Math.round(haversine(geral, dela));
    if (metros <= MESMA_PORTA) continue;
    const m = separadas.get(a.chave_lugar) || new Map();
    m.set(e.chave, {complemento: e.complemento, metros});
    separadas.set(a.chave_lugar, m);
  }
  const grupos = new Map<string, ParaRevisar<P>>();
  let abertas = 0;
  for (const p of pacotes) {
    if (p.entregue_em) continue;
    abertas++;
    const e = p.chave_lugar ? daEntrada(p, p.chave_lugar, cidade) : {chave: null, complemento: ''};
    const k = (p.chave_lugar ?? 'texto:' + p.endereco.trim().toLowerCase()) + '|' + e.complemento;
    const g = grupos.get(k);
    if (g) {
      g.pacotes++;
      if (p.parada != null && !g.paradas.includes(p.parada)) g.paradas.push(p.parada);
      continue;
    }
    const pino = p.lat != null && p.lng != null ? {lat: p.lat, lng: p.lng} : null;
    const porta = (e.chave && portas.get(e.chave)) || (p.chave_lugar && portas.get(p.chave_lugar)) || null;
    const shopee = p.linha && typeof p.linha.lat === 'number' && typeof p.linha.lng === 'number' ? {lat: p.linha.lat, lng: p.linha.lng} : null;
    const item: ParaRevisar<P> = {motivo: 'sem-porta', chave: p.chave_lugar, entrada: e.chave, complemento: e.complemento, endereco: p.endereco,
      paradas: p.parada != null ? [p.parada] : [], pacotes: 1, pino, porta, outros: [], metros: null, shopee};
    if (!p.chave_lugar) item.motivo = 'sem-chave';
    else if (porta) {
      const outras = [...(separadas.get(p.chave_lugar) || new Map()).entries()].filter(([k]) => k !== e.chave).map(([, v]) => v);
      const longeDaShopee = shopee ? Math.round(haversine(porta, shopee)) : 0;
      if (!(e.chave && portas.has(e.chave)) && outras.length) {
        item.motivo = 'outro-cliente';
        item.outros = outras.slice(0, 3);
      } else if (longeDaShopee > LONGE_DA_SHOPEE) {
        item.motivo = 'longe-da-shopee';
        item.metros = longeDaShopee;
      } else continue;
    } else {
      const metros = censo && p.cep && pino && DA_PLANILHA.has(p.precisao as Precisao) ? distanciaAoCep(pino, p.cep, censo) : null;
      if (metros != null && metros > LONGE_DO_PROPRIO_CEP) { item.motivo = 'longe-do-cep'; item.metros = Math.round(metros); }
    }
    grupos.set(k, item);
  }
  const primeira = (i: ParaRevisar<P>) => Math.min(...i.paradas, 1e9);
  const itens = [...grupos.values()].sort((a, b) => ORDEM.indexOf(a.motivo) - ORDEM.indexOf(b.motivo) || primeira(a) - primeira(b));
  for (const i of itens) i.paradas.sort((a, b) => a - b);
  return {itens, abertas};
}

// As chaves que a revisão pergunta à `posicoes`: as dos pacotes, as das entradas deles e as das entradas das entregas
// antigas (é por elas que se sabe que o número tem outro cliente separado).
export function chavesParaRevisar(pacotes: PacoteParaRevisar[], antigas: EntregaAntiga[], cidade: string): string[] {
  const chaves = new Set<string>();
  for (const p of [...pacotes, ...antigas]) {
    if (!p.chave_lugar) continue;
    chaves.add(p.chave_lugar);
    const e = daEntrada(p, p.chave_lugar, cidade);
    if (e.chave) chaves.add(e.chave);
  }
  return [...chaves];
}

// A planilha escolhida no Admin (dono, 07/12: "as 3 opções"): revisada antes de qualquer motorista abri-la. A chave é a
// mesma que o celular manda (operacoesDaPlanilha, fila.ts), o pino é o da planilha e o ponto da Shopee também.
export function pacotesDaPlanilha(itens: ItemPlanilha[], cidade: string): PacoteParaRevisar[] {
  const inteiro = (v: unknown) => /^\d{1,6}$/.test(String(v ?? '').trim()) ? +String(v).trim() : null;
  return itens.map(it => ({
    chave_lugar: chaveLugar(it.texto, it.bairro, cidade), endereco: it.endereco || it.texto, bairro: it.bairro || null, cep: it.cep,
    lat: it.lat, lng: it.lng, precisao: 'planilha', entregue_em: null, parada: inteiro(it.parada),
    linha: it.lat != null && it.lng != null ? {lat: it.lat, lng: it.lng} : null,
  }));
}
