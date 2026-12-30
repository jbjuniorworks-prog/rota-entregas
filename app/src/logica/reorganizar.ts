import {haversine} from './geo';
import {CHEGANDO_NA_PORTA_M} from './manobras';
import {blocos, matrizAproximada, otimizar, type Matriz} from './otimizacao';
import type {Estado, Local, Parada, Perna, Ponto, Rota, RotaArea} from './tipos';

// Entregou fora da ordem, e o resto da área volta a ser ordenado a partir dali (dono, 15/11, na
// rota: "a rota não se adapta quando faço um pino diferente"). O cartão da próxima apontava para
// a parada pulada, já para trás dele. Não precisa de rede: os tempos entre as visitas vieram do
// serviço de ruas quando a rota foi montada e ficaram guardados, e a ordem é calculada aqui.
// Seguindo a ordem, nada muda: a lista não fica pulando a cada entrega.

// Pino que andou mais que isto desde a montagem já não é o ponto que o serviço mediu, e a ordem a
// partir dele seria chute. Nesse caso fica como antes: "Refazer a rota", com rede.
export const ANDOU_DEMAIS = 100;
type Visita = NonNullable<RotaArea['tempos']>['visitas'][number];
// Onde a parada estava quando a rota foi montada. Uma visita junta entregas de até 300 m (a mesma chave): o ponto da visita
// é o da primeira, e comparar as outras com ele via pino que andou onde nenhum andou, e deixava passar a que andou para
// perto dele. Rota montada antes de guardar o ponto de cada uma (pts) fica com o da visita.
export function pontoDaMontagem(vi: Visita, id: string): Ponto {
  const pt = vi.pts?.[vi.ids.indexOf(id)];
  return pt ? {lat: pt[0], lng: pt[1]} : vi;
}
// a parada saiu de onde estava na montagem? quem entrou na ordem depois (o pacote separado) conta pelo ponto de quem ela
// segue (ref)
function andouDaMontagem(p: Parada | undefined, vi: Visita, ref: string): boolean {
  return !p || p.lat == null || p.lng == null || haversine(p as Ponto, pontoDaMontagem(vi, ref)) > ANDOU_DEMAIS;
}
// A conta roda no toque do Entreguei: mais que isto e o botão parece travado. Era 300; a busca nova (09/12) usa o
// tempo que tiver, e no celular de teste batia nos 300 em 1 de cada 10 entregas. Com 150 a ordem saiu igual nas 30
// rotas medidas (deixa para trás 9,0% com 40 ms no PC, uns 150 no celular, contra 9,0% com 300).
export const TEMPO_DA_CONTA = 150;

export interface Reorganizada {
  rota: Rota;
  // as pernas das paradas que faltam, na ordem nova
  pernas: Record<string, Perna>;
  area: string;
  // da entrega feita até o fim da área: o caminho da linha nova, para pedir quando houver rede
  pontos: Ponto[];
}

// Chamada antes de `feita` ser marcada como entregue: é o momento em que dá para saber se ela era
// a do cartão.
export function reorganizarDaqui(e: Estado, feita: Parada, tempoMs = TEMPO_DA_CONTA): Reorganizada | null {
  const R = e.rota;
  if (!R || R.ordemDoApp || e.ordemDoApp) return null;
  const k = R.areas.findIndex(ra => ra.ordem.includes(feita.id));
  if (k < 0) return null;
  const ra = R.areas[k], t = ra.tempos;
  if (!t) return null;
  const parada = (id: string) => e.paradas.find(p => p.id === id);
  const falta = (id: string) => id !== feita.id && !parada(id)?.entregue;

  // Na ordem é a do primeiro bloco com alguma por fazer: o mesmo que o cartão da próxima mostra.
  const bs = blocos(ra.ordem, parada);
  const doCartao = bs.find(b => b.some(id => !parada(id)?.entregue));
  if (!doCartao || doCartao.includes(feita.id)) return null;

  const visitaDe = new Map<string, number>();
  t.visitas.forEach((v, i) => v.ids.forEach(id => visitaDe.set(id, i)));
  // Separada depois de montar: entrou na ordem logo depois da original, e segue com ela.
  let anterior = -1, ref = '';
  const daOrdem = ra.ordem.map(id => {
    if (visitaDe.has(id)) { anterior = visitaDe.get(id)!; ref = id; }
    return {id, v: anterior, ref};
  });
  if (daOrdem.some(x => x.v < 0)) return null;

  const vf = daOrdem.find(x => x.id === feita.id)!.v;
  const pendentes: number[] = [];
  for (const x of daOrdem) if (falta(x.id) && x.v !== vf && !pendentes.includes(x.v)) pendentes.push(x.v);
  if (!pendentes.length) return null;

  const andou = (x: {id: string; v: number; ref: string}) => andouDaMontagem(parada(x.id), t.visitas[x.v], x.ref);
  if (andou(daOrdem.find(x => x.id === feita.id)!) || daOrdem.some(x => falta(x.id) && andou(x))) return null;
  if (t.fim && (!e.fim || haversine(e.fim, t.fim) > ANDOU_DEMAIS)) return null;

  const pontosDaMatriz: Ponto[] = [...t.visitas, ...(t.fim ? [t.fim] : [])];
  const M: {dur: Matriz; dist: Matriz} = t.dur && t.dist ? {dur: t.dur, dist: t.dist} : matrizAproximada(pontosDaMatriz);
  const FIM = t.visitas.length;
  const idx = [vf, ...pendentes, ...(t.fim ? [FIM] : [])];
  const seq = otimizar(idx.length, idx.map(i => idx.map(j => M.dur[i][j])), true, !!t.fim, tempoMs).map(i => idx[i]);
  const novas = seq.filter(v => v !== vf && v !== FIM);
  if (novas.every((v, i) => v === pendentes[i])) return null;

  const idsDa = (v: number) => daOrdem.filter(x => x.v === v).map(x => x.id);
  const prontas = daOrdem.filter(x => x.v !== vf && !pendentes.includes(x.v)).map(x => x.id);
  const ordem = [...prontas, ...idsDa(vf), ...novas.flatMap(idsDa)];

  // A perna de cada visita fica na primeira que falta dela; as outras, no mesmo ponto, são zero.
  const pernas: Record<string, Perna> = {};
  for (const id of idsDa(vf)) if (falta(id)) pernas[id] = {dur: 0, dist: 0};
  let fim: Perna | undefined;
  for (let q = 1; q < seq.length; q++) {
    const perna = {dur: M.dur[seq[q - 1]][seq[q]], dist: M.dist[seq[q - 1]][seq[q]]};
    if (seq[q] === FIM) { fim = perna; continue; }
    idsDa(seq[q]).filter(falta).forEach((id, i) => { pernas[id] = i ? {dur: 0, dist: 0} : perna; });
  }

  // O total passa a ser o que já foi feito na ordem velha mais o que falta na nova.
  const soma = (ps: Record<string, Perna>, campo: keyof Perna) =>
    daOrdem.filter(x => falta(x.id)).reduce((s, x) => s + (ps[x.id]?.[campo] || 0), 0);
  const area = (campo: keyof Perna) => soma(pernas, campo) - soma(e.pernas, campo);
  const doFim = (campo: keyof Perna) => t.fim ? (fim?.[campo] || 0) - (R.fim?.[campo] || 0) : 0;
  const nova: RotaArea = {...ra, ordem, linha: null, linhaDesde: prontas.length, dur: ra.dur + area('dur'), dist: ra.dist + area('dist')};
  const rota: Rota = {
    ...R,
    areas: R.areas.map((x, i) => i === k ? nova : x),
    dur: R.dur + area('dur') + doFim('dur'),
    dist: R.dist + area('dist') + doFim('dist'),
    ...(t.fim ? {fim} : {}),
  };
  return {rota, pernas, area: ra.id, pontos: seq.map(v => ({lat: pontosDaMatriz[v].lat, lng: pontosDaMatriz[v].lng}))};
}

// Ao vivo (dono, 30/12, na rua, com a foto do app mandando para a P29 com três pinos do lado dele: "ele ficar preso
// em um pino enquanto você tá do lado de outro é loucura", "estou falando pra aprender ao vivo"). A ordem só mudava na
// entrega fora da ordem; entre uma entrega e outra, por mais que ele andasse para outro lado, a próxima ficava.
// Medido em 37 dias de GPS gravado (149 h entre entregas, a cada 30 s): a próxima na tela era a que ele entregou
// depois em 49% do tempo; refazendo a ordem de onde ele está a cada minuto, 61%, trocando a próxima 5,4 vezes por
// hora (com a regra da chegada abaixo, 60,4% e 4,5 por hora). Somar "o pino do lado" e "indo para outro" dava 62% com o dobro de ida e volta na tela, e aprender no dia qual
// regra acerta mais com ele, 60%: ficou só esta. O histórico ("o que eles entregam depois daqui") acertava 52%.
export const ORDEM_AO_VIVO_MS = 60_000;
// Chegando na próxima, a ordem não muda: é a hora de entregar, não de mandar para outro lado. A mesma distância da faixa
// "Chegando": com 30 m, a próxima podia trocar com a faixa já dizendo que ele estava chegando nela. Na medição, 80 m em
// vez de 30 custaram 0,6 ponto de acerto e tiraram quase uma troca por hora.
export const CHEGANDO_M = CHEGANDO_NA_PORTA_M;
// de onde ele está até a primeira parada não há tempo medido: vai pela linha reta, como na medição
const daqui = (eu: Ponto, v: Ponto) => {
  const dist = haversine(eu, v) * 1.35;
  return {dur: dist / 7, dist};
};

export function reorganizarDoGps(e: Estado, eu: Ponto, tempoMs = TEMPO_DA_CONTA): Reorganizada | null {
  const R = e.rota;
  if (!R || R.ordemDoApp || e.ordemDoApp) return null;
  const parada = (id: string) => e.paradas.find(p => p.id === id);
  const aberta = (id: string) => { const p = parada(id); return !!p && !p.entregue && !p.adiada && p.lat != null && p.lng != null; };
  // a área da próxima, como o cartão da próxima a acha
  const k = R.areas.findIndex(ra => ra.ordem.some(aberta));
  if (k < 0) return null;
  const ra = R.areas[k], t = ra.tempos;
  if (!t) return null;
  const agora = parada(ra.ordem.find(aberta)!)!;
  if (haversine(eu, agora as Ponto) <= CHEGANDO_M) return null;
  const falta = (id: string) => !parada(id)?.entregue;

  const visitaDe = new Map<string, number>();
  t.visitas.forEach((v, i) => v.ids.forEach(id => visitaDe.set(id, i)));
  // quem entrou na ordem depois da montagem (o pacote separado, a de volta do Depois) vai com a visita de quem vem antes
  // dela, e é contra o ponto dessa que se vê se ela está ali (ref)
  let anterior = -1, ref = '';
  const daOrdem = ra.ordem.map(id => {
    if (visitaDe.has(id)) { anterior = visitaDe.get(id)!; ref = id; }
    return {id, v: anterior, ref};
  });
  if (daOrdem.some(x => x.v < 0)) return null;
  const pendentes: number[] = [];
  for (const x of daOrdem) if (falta(x.id) && !pendentes.includes(x.v)) pendentes.push(x.v);
  if (pendentes.length < 2) return null;

  if (daOrdem.some(x => falta(x.id) && andouDaMontagem(parada(x.id), t.visitas[x.v], x.ref))) return null;
  if (t.fim && (!e.fim || haversine(e.fim, t.fim) > ANDOU_DEMAIS)) return null;

  const pontosDaMatriz: Ponto[] = [...t.visitas, ...(t.fim ? [t.fim] : [])];
  const M: {dur: Matriz; dist: Matriz} = t.dur && t.dist ? {dur: t.dur, dist: t.dist} : matrizAproximada(pontosDaMatriz);
  const FIM = t.visitas.length;
  // 0 é ele; os outros, as visitas que faltam e o fim, com os tempos guardados entre elas
  const idx = [...pendentes, ...(t.fim ? [FIM] : [])];
  const D = [[0, ...idx.map(j => daqui(eu, pontosDaMatriz[j]).dur)], ...idx.map(i => [0, ...idx.map(j => M.dur[i][j])])];
  const seq = otimizar(D.length, D, true, !!t.fim, tempoMs).slice(1).map(i => idx[i - 1]);
  const novas = seq.filter(v => v !== FIM);
  const primeiraAberta = (vs: number[]) => vs.find(v => daOrdem.some(x => x.v === v && aberta(x.id)));
  // a mesma próxima: nada muda, nem o resto da lista, que ele vê pulando a cada minuto
  if (primeiraAberta(novas) === primeiraAberta(pendentes)) return null;

  const idsDa = (v: number) => daOrdem.filter(x => x.v === v).map(x => x.id);
  const prontas = daOrdem.filter(x => !pendentes.includes(x.v)).map(x => x.id);
  const ordem = [...prontas, ...novas.flatMap(idsDa)];
  const pernas: Record<string, Perna> = {};
  let fim: Perna | undefined;
  seq.forEach((v, q) => {
    const perna = q ? {dur: M.dur[seq[q - 1]][v], dist: M.dist[seq[q - 1]][v]} : daqui(eu, pontosDaMatriz[v]);
    if (v === FIM) { fim = perna; return; }
    idsDa(v).filter(falta).forEach((id, i) => { pernas[id] = i ? {dur: 0, dist: 0} : {dur: Math.round(perna.dur), dist: Math.round(perna.dist)}; });
  });
  const soma = (ps: Record<string, Perna>, campo: keyof Perna) =>
    daOrdem.filter(x => falta(x.id)).reduce((s, x) => s + (ps[x.id]?.[campo] || 0), 0);
  const area = (campo: keyof Perna) => soma(pernas, campo) - soma(e.pernas, campo);
  const doFim = (campo: keyof Perna) => t.fim ? Math.round(fim?.[campo] || 0) - (R.fim?.[campo] || 0) : 0;
  const nova: RotaArea = {...ra, ordem, linha: null, linhaDesde: prontas.length, dur: ra.dur + area('dur'), dist: ra.dist + area('dist')};
  const rota: Rota = {
    ...R,
    areas: R.areas.map((x, i) => i === k ? nova : x),
    dur: R.dur + area('dur') + doFim('dur'),
    dist: R.dist + area('dist') + doFim('dist'),
    ...(t.fim && fim ? {fim: {dur: Math.round(fim.dur), dist: Math.round(fim.dist)}} : {}),
  };
  return {rota, pernas, area: ra.id, pontos: [{lat: eu.lat, lng: eu.lng}, ...seq.map(v => ({lat: pontosDaMatriz[v].lat, lng: pontosDaMatriz[v].lng}))]};
}

// Um pino do que falta andou mais que ANDOU_DEMAIS desde a montagem (dono, 15/11: "quando mudamos
// pinos, ela reage?"). A ordem foi feita com o ponto velho, e a da entrega fora da ordem não roda
// mais. No histórico, em 26 de 111 dias de rota um pino de parada por entregar andou mais de 100 m
// pelo menos 10 min antes da entrega dela. Refazer pede rede: quando, quem decide é acoes/rota.ts.
export function andouDemais(e: Estado): boolean {
  const R = e.rota;
  if (!R || R.ordemDoApp || e.ordemDoApp) return false;
  for (const ra of R.areas) {
    const t = ra.tempos;
    if (!t) continue;
    const visita = new Map(t.visitas.flatMap(v => v.ids.map(id => [id, v] as const)));
    for (const id of ra.ordem) {
      const p = e.paradas.find(x => x.id === id), v = visita.get(id);
      if (!p || !v || p.entregue || p.adiada || p.lat == null || p.lng == null) continue;
      if (andouDaMontagem(p, v, id)) return true;
    }
  }
  return false;
}

// De onde sai a rota refeita no caminho: de onde ele está, se o GPS é de agora e bom; senão, da
// última entrega. A saída da manhã faria a rota do meio do dia começar do outro lado da cidade.
export const GPS_DE_AGORA = 120_000;
export const GPS_QUE_SERVE = 100;
export function pontoDePartida(e: Estado, eu: {lat: number; lng: number; precisao: number; quando: number} | null, agora: number): Local | null {
  if (eu && agora - eu.quando <= GPS_DE_AGORA && eu.precisao <= GPS_QUE_SERVE)
    return {id: 'inicio', lat: eu.lat, lng: eu.lng, exibido: `Minha localização (±${Math.round(eu.precisao)} m)`};
  const ultima = e.paradas.filter(p => p.entregue && p.entregueEm && p.lat != null && p.lng != null)
    .sort((a, b) => b.entregueEm! - a.entregueEm!)[0];
  if (ultima) return {id: 'inicio', lat: ultima.lat!, lng: ultima.lng!, exibido: 'Onde foi a última entrega'};
  return e.inicio;
}
