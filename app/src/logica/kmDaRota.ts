import {haversine} from './geo';
import type {PontoDoCaminho} from './caminho';
import type {Parada, Ponto} from './tipos';

// Quantos km a rota rodou, do primeiro pino ao último (Luan e João, 27/12: "uma estimativa de quantos km rodaram na
// rota toda"). A conta liga os pinos entregues pelas ruas, na ordem em que foram entregues. Medida nas entregas de
// 23, 24 e 27/12 contra o caminho gravado pelo GPS, nos dias em que ele não teve buraco: +36%, +9% e +1%. Nunca
// abaixo: a moto corta caminho que o carro do serviço de rotas não corta. Por isso o cartão diz "cerca de", e mostra
// o do GPS quando o caminho foi gravado inteiro. Fica de fora a ida até o primeiro pino e a volta do último.

// Entregas seguidas a menos que isto são o mesmo lugar: o prédio de 20 entregas é uma parada só no caminho.
export const MESMO_LUGAR_M = 30;
// O serviço de rotas aceita uns 100 pontos num pedido; a rota de 150 lugares vai em pedaços, um emendado no outro.
export const PONTOS_POR_PEDIDO = 80;

// Uma entrega feita, do celular (a parada) ou da nuvem (o pacote, no painel do Admin).
export interface EntregaFeita {
  lat?: number | null;
  lng?: number | null;
  quando: number | null;
}

// Os pinos das entregas feitas, na ordem em que foram entregues, sem repetir o lugar.
export function lugaresDasEntregas(entregas: EntregaFeita[]): Ponto[] {
  const feitas = entregas.filter(x => x.lat != null && x.lng != null && x.quando != null).sort((a, b) => a.quando! - b.quando!);
  const lugares: Ponto[] = [];
  for (const x of feitas) {
    const aqui = {lat: x.lat!, lng: x.lng!};
    if (!lugares.length || haversine(lugares[lugares.length - 1], aqui) > MESMO_LUGAR_M) lugares.push(aqui);
  }
  return lugares;
}

export const lugaresNaOrdem = (paradas: Parada[]): Ponto[] =>
  lugaresDasEntregas(paradas.filter(p => p.entregue).map(p => ({lat: p.lat, lng: p.lng, quando: typeof p.entregueEm === 'number' ? p.entregueEm : null})));

// Os pacotes do painel do dia: a hora da entrega vem da nuvem como texto.
export const lugaresDosPacotes = (pacotes: {lat?: number | null; lng?: number | null; entregue_em: string | null}[]): Ponto[] =>
  lugaresDasEntregas(pacotes.map(p => ({lat: p.lat, lng: p.lng, quando: p.entregue_em ? Date.parse(p.entregue_em) : null})));

// Pedaços com o último ponto de um repetido no começo do seguinte: somados, dão o caminho inteiro.
export function pedacos(pts: Ponto[], n = PONTOS_POR_PEDIDO): Ponto[][] {
  if (pts.length < 2) return [];
  const r: Ponto[][] = [];
  for (let i = 0; i < pts.length - 1; i += n - 1) r.push(pts.slice(i, i + n));
  return r;
}

// Do caminho gravado, só leitura boa: precisão até 50 m, e um salto de mais de 40 m/s (144 km/h) é o GPS pulando.
export const PRECISAO_MAX_M = 50;
const VELOCIDADE_MAX = 40;
// Mais que isto sem ponto, o caminho tem buraco: o km do GPS sairia a menos, e o cartão não mostra.
export const BURACO_MS = 5 * 60_000;

// O km do caminho gravado entre a primeira e a última entrega; null sem ponto ou com buraco no meio.
export function kmDoGps(pontos: PontoDoCaminho[], de: number, ate: number): number | null {
  const ps = pontos.filter(p => p.t >= de && p.t <= ate && p.prec <= PRECISAO_MAX_M).sort((a, b) => a.t - b.t);
  if (ps.length < 2) return null;
  // o caminho tem de cobrir o trecho: começar e acabar perto da primeira e da última entrega
  if (ps[0].t - de > BURACO_MS || ate - ps[ps.length - 1].t > BURACO_MS) return null;
  let metros = 0;
  for (let i = 1; i < ps.length; i++) {
    const dt = (ps[i].t - ps[i - 1].t) / 1000;
    if (dt * 1000 > BURACO_MS) return null;
    const d = haversine(ps[i - 1], ps[i]);
    if (d / Math.max(dt, 1) < VELOCIDADE_MAX) metros += d;
  }
  return metros;
}

// O que o km guardado descreve: se entregou mais uma (ou desfez), a conta é outra.
export const chaveDoKm = (paradas: Parada[]) => {
  const horas = paradas.filter(p => p.entregue && typeof p.entregueEm === 'number').map(p => p.entregueEm!);
  return `${horas.length}:${horas.length ? Math.max(...horas) : 0}`;
};
