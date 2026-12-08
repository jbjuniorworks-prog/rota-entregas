import {haversine} from './geo';
import {LONGE_DA_SHOPEE} from './revisaoDaRota';
import {DA_PLANILHA} from './rotulos';
import type {Ponto, Precisao} from './tipos';

// O placar da revisão (dono, 07/12: "atualizando todo dia com as rotas feitas"). Depois do dia, cada endereço entregue
// diz quem estava certo: o pino que o app usou ou o ponto da Shopee. A passagem do GPS na entrega é onde ele de fato
// entregou. Com isso o aviso de 500 m (revisaoDaRota.ts) se mede sozinho a cada rota terminada, e o erro da Shopee
// na primeira vez também (04/12: ~20%, medido uma vez à mão).
//
// Só conta o que tem as três posições: o ponto da Shopee (guardado desde 07/12, PacoteNuvem.linha), o pino que o app
// usou (lat/lng do pacote, registrar_posicoes) e a passagem da entrega.

export interface PacoteDoPlacar {
  rota_id: string;
  chave_lugar: string | null;
  endereco: string;
  lat: number | null;
  lng: number | null;
  precisao: string | null;
  entregue_em: string | null;
  linha?: {lat?: number; lng?: number} | null;
}

export interface EntregaDoPlacar extends Ponto {
  rota_id: string;
  chave_lugar: string;
}

// a entrega a até isto de um ponto confirma o ponto
export const ACERTOU_ATE = 100;

export type Resultado =
  // avisados (porta a mais de 500 m da Shopee)
  | 'aviso-shopee-errou' | 'aviso-porta-errada' | 'aviso-nenhum'
  // não avisados, com porta: a entrega longe do pino é a porta errada que passou
  | 'porta-certa' | 'porta-errada-sem-aviso'
  // primeira vez, o pino é o da Shopee
  | 'primeira-shopee-certa' | 'primeira-shopee-errada';

export const RESULTADOS: Record<Resultado, string> = {
  'aviso-shopee-errou': 'Avisados: a porta estava certa, a Shopee errou',
  'aviso-porta-errada': 'Avisados: a porta estava errada, a Shopee acertou',
  'aviso-nenhum': 'Avisados: entregue longe das duas',
  'porta-certa': 'Sem aviso: entregue na porta',
  'porta-errada-sem-aviso': 'Sem aviso: entregue a mais de 100 m da porta',
  'primeira-shopee-certa': 'Primeira vez: a Shopee acertou',
  'primeira-shopee-errada': 'Primeira vez: a Shopee errou por mais de 100 m',
};

export interface LinhaDoPlacar {
  resultado: Resultado;
  rota_id: string;
  chave: string;
  endereco: string;
  pino: Ponto;
  shopee: Ponto;
  entrega: Ponto;
  // da entrega até o pino e até a Shopee
  doPino: number;
  daShopee: number;
}

export function placarDaRevisao(pacotes: PacoteDoPlacar[], entregas: EntregaDoPlacar[]): {linhas: LinhaDoPlacar[]; contagem: Record<Resultado, number>} {
  // a passagem da entrega: da mesma rota, na chave do endereço ou na de uma entrada dele (chave|complemento)
  const entregaDe = (rota: string, chave: string) => entregas.find(o => o.rota_id === rota && (o.chave_lugar === chave || o.chave_lugar.startsWith(chave + '|')));
  const vistos = new Set<string>();
  const linhas: LinhaDoPlacar[] = [];
  for (const p of pacotes) {
    if (!p.entregue_em || !p.chave_lugar || p.lat == null || p.lng == null || !p.linha || typeof p.linha.lat !== 'number' || typeof p.linha.lng !== 'number') continue;
    const k = p.rota_id + '|' + p.chave_lugar;
    if (vistos.has(k)) continue;
    const o = entregaDe(p.rota_id, p.chave_lugar);
    if (!o) continue;
    vistos.add(k);
    const pino = {lat: p.lat, lng: p.lng}, shopee = {lat: p.linha.lat, lng: p.linha.lng}, entrega = {lat: o.lat, lng: o.lng};
    const doPino = Math.round(haversine(entrega, pino)), daShopee = Math.round(haversine(entrega, shopee));
    const primeiraVez = DA_PLANILHA.has(p.precisao as Precisao);
    let resultado: Resultado;
    if (primeiraVez) resultado = daShopee <= ACERTOU_ATE ? 'primeira-shopee-certa' : 'primeira-shopee-errada';
    else if (haversine(pino, shopee) > LONGE_DA_SHOPEE) resultado = doPino <= ACERTOU_ATE ? 'aviso-shopee-errou' : daShopee <= ACERTOU_ATE ? 'aviso-porta-errada' : 'aviso-nenhum';
    else resultado = doPino <= ACERTOU_ATE ? 'porta-certa' : 'porta-errada-sem-aviso';
    linhas.push({resultado, rota_id: p.rota_id, chave: p.chave_lugar, endereco: p.endereco, pino, shopee, entrega, doPino, daShopee});
  }
  const contagem = Object.fromEntries((Object.keys(RESULTADOS) as Resultado[]).map(r => [r, 0])) as Record<Resultado, number>;
  for (const l of linhas) contagem[l.resultado]++;
  return {linhas, contagem};
}
