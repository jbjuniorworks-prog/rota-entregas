// Piso de sanidade em metros. Medido em 527 entregas reais: deixa passar 99,6% das posições boas
// e ainda pega o erro que motivou isto (6,2 km, Jabotiana lida como Cidade Nova). A distância
// entre a porta de verdade e o pino da rua que a busca costuma responder tem p99 de 1.180 m no
// censo de Aracaju, então 3 km também cobre esse uso com folga.
export const LONGE_DA_ANCORA = 3000;

import {DA_PLANILHA, DUVIDA, NO_NUMERO} from './rotulos';
import {chaveLugar, decompor, emCondominio, letraDaPorta, mesmaRua, normal, ruaDoComplemento, ruaGenerica, TIPOS_RUA} from './texto';
import type {Candidato, Parada, Ponto, Precisao} from './tipos';

export const RAIO_BLOCO = 10;
export const RAIO_VISITA = 25;

// Entrega marcada com o GPS a até isto do pino que ele seguia: o pino estava certo, e a nuvem
// dá o endereço como verificado com essa entrega só (017). É o mesmo raio de "mesmo ponto" dela.
export const NO_PINO = 30;

// Contra o pino que ele SEGUIA, o de antes de mexer: o "Entreguei aqui" leva o pino para o GPS, e
// comparado depois dava sempre 0 m, toda passagem "no pino" (revisão de 05/10).
export function noPino(seguia: {lat?: number | null; lng?: number | null}, gps: Ponto): boolean {
  return seguia.lat != null && seguia.lng != null && haversine({lat: seguia.lat, lng: seguia.lng}, gps) <= NO_PINO;
}
// O Entreguei a isto ou mais do pino que ele seguia vai para a nuvem como `longe` (043): chega aos outros como
// sugestão, e só confirma a porta quando outra entrega cai no mesmo ponto. Medido em 12/12, em 9.175 entregas, contra a
// entrega seguinte de outro motorista na mesma casa: até 150 m, 3% erradas; de 150 m a 1 km, 50%; acima, 65%.
export const LONGE_DA_ENTREGA = 150;
export function entregueLonge(seguia: {lat?: number | null; lng?: number | null}, gps: Ponto): boolean {
  return seguia.lat != null && seguia.lng != null && haversine({lat: seguia.lat, lng: seguia.lng}, gps) >= LONGE_DA_ENTREGA;
}
// Pedro, 26/10: pôs em dia, na base, a rota da manhã, e o "Entreguei aqui" gravou como porta da
// mercearia e de um condomínio da Chico Mendes o lugar onde ele estava, a 18 km, com GPS de ±4 m.
// Mais longe que isto do pino que ele seguia, o GPS não é a porta de ninguém: a entrega vale, e
// porta, passagem e verificação ficam como estavam. É a mesma régua do piso de sanidade, e
// deixa passar a correção de 1,4 km da mercearia, que estava certa. Só a mais: em 3 km, vale.
// Pino que o próprio app já põe em dúvida (longe das outras, aproximado, só pelo bairro) fica de
// fora: é o pino que está errado, às vezes por quilômetros, e o GPS na porta é o conserto dele.
export const LONGE_DA_PORTA = LONGE_DA_ANCORA;
export const passaDaPorta = (metros: number): boolean => metros > LONGE_DA_PORTA;
export const longeDaPorta = (seguia: {lat?: number | null; lng?: number | null; precisao?: Precisao}, gps: Ponto): boolean =>
  seguia.lat != null && seguia.lng != null && !(seguia.precisao && DUVIDA.has(seguia.precisao))
  && passaDaPorta(haversine({lat: seguia.lat, lng: seguia.lng}, gps));

export const MESMO_LUGAR = 150;
export const PERTO_A_PE = 300;
export const ISOLADA_MIN = 7000;
export const ISOLADA_FATOR = 4;

export function haversine(a: Ponto, b: Ponto): number {
  const R = 6371000, r = (x: number) => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b), n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}

const comPosicao = (p: Parada): p is Parada & Ponto => p.lat != null && p.lng != null;

// Um grupo inteiro longe do meio da rota é outra parte dela, não uma parada perdida. A rota da
// Leudy (09/10) tinha 15 entregas no Jatobá a 13 km das outras: todas marcadas, e as 14 de bairro
// achado foram levadas para um ponto do mapa a 13 km delas. Nas 2.224 paradas das planilhas
// guardadas, das 18 marcadas, 15 eram esse grupo (14 vizinhas a 2 km cada); as outras 3 não tinham
// vizinha nenhuma a 2 km, e continuam marcadas.
export const VIZINHAS_RAIO = 2000, VIZINHAS_MIN = 2;

// Longe também é a parada longe das outras do mesmo bairro, com elas juntas, mesmo perto do meio
// da rota: duas ADS do Jatobá vieram com um ponto do centro da Barra, a 12,8 km das outras 15 do
// bairro, que estão a menos de 400 m do meio delas (Leudy, 09/10). Medido nas planilhas guardadas,
// contra as entregas: entre 2 e 5 km das outras do bairro a planilha acertou 8 de 9 (bairro grande);
// a mais de 5 km, com o bairro junto, só sobram essas duas e a ADS do Robalo de 19/09, entregue a
// 510 m do meio do bairro e a 12 km da planilha.
export const LONGE_DO_BAIRRO = 5000, BAIRRO_JUNTO = 1500, BAIRRO_MIN = 3;

// Duas paradas seguidas com o mesmo número em ruas diferentes são o mesmo lugar: o prédio de esquina
// ou o condomínio com uma rua de cada lado ("Rua Z 166" e "Rua Josepha Andrade Irmã Fontes 166").
// Medido nas planilhas de 18/09 a 11/10: de 75 pares, 69 a menos de 50 m no mapa do Meli e nenhum a
// mais de 300 m. Quando uma tem a porta e a outra só um palpite, o palpite vai para a porta da
// outra: a Rua Quirino 260 ficou a 700 m da Via Férrea 260, que estava no condomínio (11/10). O que
// o motorista arrumou é sempre a porta, nunca o palpite.
const PORTA_FIRME: ReadonlySet<Precisao> = new Set<Precisao>([...NO_NUMERO, 'censo']);
// 'numero' não: é o pino da planilha posto em dúvida, e nas 2 vezes que a regra o moveria (25/09 e
// 27/09, condomínios) ele estava mais perto da entrega que a porta da vizinha.
const PALPITE: ReadonlySet<Precisao> = new Set<Precisao>(['rua', 'bairro', 'aproximada', 'ruim', 'nao', 'vizinha']);
export function juntarVizinhasDeMesmoNumero(paradas: Parada[]): Parada[] {
  const porta = (p: Parada) => {
    const d = decompor(p.texto);
    return {rua: d.rua, numero: d.numero ? d.numero + letraDaPorta(p.texto, d.numero) : null};
  };
  // Seguidas na sequência do Meli. A ADS não tem lugar nela, vem no fim da planilha: estar logo
  // depois de outra não diz nada. A da planilha sem número também não tem (29/12): fica como a ADS, e a posição dos
  // pinos não muda com o rótulo novo (geo.test.ts cobra).
  const seguidas = (a: Parada, b: Parada) => {
    if (a.adicional || b.adicional || a.semNumero || b.semNumero) return false;
    const [na, nb] = [a, b].map(p => /^\d+$/.test(p.stop || p.ml || '') ? +(p.stop || p.ml)! : null);
    return na == null || nb == null || Math.abs(na - nb) <= 1;
  };
  const movidas: Parada[] = [];
  for (let i = 1; i < paradas.length; i++) {
    const a = paradas[i - 1], b = paradas[i], pa = porta(a), pb = porta(b);
    if (!pa.numero || pa.numero !== pb.numero || mesmaRua(pa.rua, pb.rua) || mesmaRua(pb.rua, pa.rua) || !seguidas(a, b)) continue;
    for (const [firme, palpite, rua] of [[a, b, pa.rua], [b, a, pb.rua]] as const) {
      if (!PORTA_FIRME.has(firme.precisao) || !comPosicao(firme) || !PALPITE.has(palpite.precisao) || palpite.entregue) continue;
      if (palpite.lat === firme.lat && palpite.lng === firme.lng) break;
      const vizinha: Candidato = {lat: firme.lat, lng: firme.lng, precisao: 'vizinha', fonte: 'vizinha',
        exibido: `Na porta da parada vizinha, ${rua} ${pa.numero}: mesmo número, prédio de esquina ou condomínio com duas ruas. Confira na porta`};
      // a posição de antes continua como opção em Conferir
      const antes: Candidato[] = comPosicao(palpite) && palpite.precisao !== 'vizinha'
        && !palpite.candidatos.some(c => c.lat === palpite.lat && c.lng === palpite.lng)
        ? [{lat: palpite.lat, lng: palpite.lng, precisao: palpite.precisao, fonte: palpite.fonte || '', exibido: palpite.exibido || 'A posição de antes'}] : [];
      palpite.candidatos = [vizinha, ...antes, ...palpite.candidatos.filter(c => c.fonte !== 'vizinha')];
      Object.assign(palpite, {lat: vizinha.lat, lng: vizinha.lng, precisao: 'vizinha', fonte: 'vizinha', exibido: vizinha.exibido});
      movidas.push(palpite);
      break;
    }
  }
  return movidas;
}

// Também é aqui que a vizinha de mesmo número vai para a porta da outra: é por onde passa toda
// mudança de posição, da busca, da planilha e do pino que o motorista arrumou.
export function marcarIsoladas(paradas: Parada[]): number {
  for (const p of paradas) if (p.precisao === 'longe') p.precisao = p.precisaoAntes || 'planilha';
  juntarVizinhasDeMesmoNumero(paradas);
  const com = paradas.filter(p => comPosicao(p) && !p.entregue) as (Parada & Ponto)[];
  if (com.length < 4) return 0;
  const centro = {lat: mediana(com.map(p => p.lat)), lng: mediana(com.map(p => p.lng))};
  const ds = com.map(p => haversine(p, centro));
  const limite = Math.max(ISOLADA_MIN, ISOLADA_FATOR * mediana(ds));
  const longeDoBairro = (p: Parada & Ponto) => {
    const b = bairroDe(p);
    const outras = b ? com.filter(q => q !== p && bairroDe(q) === b) : [];
    if (outras.length < BAIRRO_MIN) return false;
    const meio = {lat: mediana(outras.map(q => q.lat)), lng: mediana(outras.map(q => q.lng))};
    return mediana(outras.map(q => haversine(q, meio))) <= BAIRRO_JUNTO && haversine(p, meio) > LONGE_DO_BAIRRO;
  };
  const temVizinhas = (p: Parada & Ponto, conta: (q: Parada) => boolean) =>
    com.filter(q => q !== p && conta(q) && haversine(p, q) <= VIZINHAS_RAIO).length >= VIZINHAS_MIN;
  let n = 0;
  com.forEach((p, i) => {
    // a verificada tem entrega feita ali: abrir o app com a regra nova não a põe em dúvida de novo
    if (p.precisao === 'manual' || p.precisao === 'confirmado') return;
    const longeDaRota = ds[i] > limite && !temVizinhas(p, () => true);
    // vizinha de outro bairro não prova nada: o ponto padrão do centro tem entregas de verdade em volta
    if (!longeDaRota && !(longeDoBairro(p) && !temVizinhas(p, q => bairroDe(q) === bairroDe(p)))) return;
    p.precisaoAntes = p.precisao;
    p.precisao = 'longe';
    n++;
  });
  return n;
}

// A rota lida antes de 09/10 já levou o grupo inteiro para o bairro do mapa, e atualizar o app
// não o trazia de volta. Ao abrir, volta para o ponto da planilha a parada que tinha vizinhas lá:
// conta-se pelo ponto de planilha de cada uma, porque o grupo todo foi levado junto.
export function voltarDoBairro(paradas: Parada[]): Parada[] {
  const original = (p: Parada) => p.precisao === 'bairro' && p.fonte === 'bairro'
    ? p.candidatos.find(c => c.fonte === 'planilha' && c.precisao === 'longe') : undefined;
  const daPlanilha = paradas.map(p => original(p) || (comPosicao(p) ? p : null));
  const voltaram: Parada[] = [];
  paradas.forEach((p, i) => {
    const o = original(p);
    if (!o || p.entregue) return;
    const vizinhas = daPlanilha.filter((q, j) => j !== i && q && haversine(o, q) <= VIZINHAS_RAIO).length;
    if (vizinhas < VIZINHAS_MIN) return;
    Object.assign(p, {lat: o.lat, lng: o.lng, precisao: 'planilha', fonte: 'planilha', exibido: 'Posição da planilha'});
    p.candidatos = [];
    voltaram.push(p);
  });
  return voltaram;
}

export function moverParaOBairro(p: Parada, ponto: Ponto, bairro: string) {
  const original = {lat: p.lat!, lng: p.lng!, exibido: 'Posição que veio na planilha (longe das outras entregas)', precisao: 'longe' as const, fonte: 'planilha'};
  p.candidatos = [{lat: ponto.lat, lng: ponto.lng, exibido: `Pelo bairro ${bairro}`, precisao: 'bairro', fonte: 'bairro'}, original];
  Object.assign(p, {lat: ponto.lat, lng: ponto.lng, precisao: 'bairro', fonte: 'bairro',
    exibido: `Posição pelo bairro ${bairro}: a planilha mandava para longe. Confira no local.`});
  delete p.pontoGenerico;
}

// A cidade pela faixa do CEP, para a linha que não diz a cidade: colada, de print, ou de rota
// carregada antes de a parada guardar a dela. Aracaju (490xx) e Barra dos Coqueiros (4914x)
// conferidas em 2.837 linhas de 32 planilhas, sem uma divergência; Socorro e São Cristóvão são as
// faixas dos Correios, sem linha de planilha ainda.
const CIDADE_DO_CEP: [RegExp, string][] = [[/^490/, 'Aracaju'], [/^4910/, 'São Cristóvão'], [/^4914/, 'Barra dos Coqueiros'], [/^4916/, 'Nossa Senhora do Socorro']];
export function cidadeDoCep(cep: string | null | undefined): string | null {
  const c = String(cep || '').replace(/\D/g, '');
  return CIDADE_DO_CEP.find(([faixa]) => faixa.test(c))?.[1] ?? null;
}

// a da linha da planilha; senão a do CEP; senão a que o app guardou
export const cidadeDaParada = (p: Parada, padrao: string): string => p.cidade || cidadeDoCep(decompor(p.texto).cep) || padrao;

// Bairro para comparar: a planilha escreve o mesmo de vários jeitos ("Espaço Tropical-",
// "Espaco Tropical").
const bairroDe = (p: Parada) => normal(p.bairro || '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

// A planilha às vezes dá o mesmo ponto para entregas de bairros diferentes: a do Jeferson (05/10)
// pôs 8 linhas de 7 bairros da Barra dos Coqueiros na rotatória, e o mapa mostrava as cinco
// paradas num pino só. Não é a porta de ninguém. Medido em 32 planilhas: os outros pontos
// repetidos são portaria de condomínio, com no máximo 2 bairros, e esses continuam juntos.
export const BAIRROS_NO_MESMO_PONTO = 3;

export function marcarPontoGenerico(paradas: Parada[]): number {
  const grupos = new Map<string, Parada[]>();
  for (const p of paradas) {
    if (!DA_PLANILHA.has(p.precisao) || !comPosicao(p) || p.entregue) continue;
    const k = `${p.lat},${p.lng}`;
    grupos.set(k, [...(grupos.get(k) || []), p]);
  }
  let n = 0;
  for (const ps of grupos.values()) {
    const bairros = new Set(ps.map(bairroDe).filter(Boolean)).size;
    if (bairros < BAIRROS_NO_MESMO_PONTO) continue;
    for (const p of ps) {
      Object.assign(p, {precisao: 'aproximada', pontoGenerico: true,
        exibido: `A planilha deu este mesmo ponto para entregas de ${bairros} bairros: não é a porta`});
      n++;
    }
  }
  return n;
}

export function levarGenericaAoBairro(p: Parada, ponto: Ponto) {
  p.candidatos = [{...ponto, exibido: `Pelo bairro ${p.bairro}`, precisao: 'bairro', fonte: 'bairro'},
    {lat: p.lat!, lng: p.lng!, exibido: 'O ponto que veio na planilha (o mesmo para vários bairros)', precisao: 'aproximada', fonte: 'planilha'}];
  Object.assign(p, {...ponto, precisao: 'bairro', fonte: 'bairro',
    exibido: `Posição pelo bairro ${p.bairro}: a planilha deu o mesmo ponto para vários bairros. Confira no local.`});
  delete p.pontoGenerico;
}

// Achou a rua pela busca de endereço: um ponto da rua dela vale mais que o meio do bairro.
export function levarGenericaParaARua(p: Parada, c: Candidato) {
  p.candidatos = [c, {lat: p.lat!, lng: p.lng!, exibido: 'O ponto que veio na planilha (o mesmo para vários bairros)', precisao: 'aproximada', fonte: 'planilha'}];
  Object.assign(p, {lat: c.lat, lng: c.lng, precisao: c.precisao, fonte: c.fonte, exibido: c.exibido});
  delete p.pontoGenerico;
}

// O que o censo não achou vai para junto das outras entregas do mesmo bairro, com posição boa:
// é o que a planilha sabe de onde fica o bairro.
export function moverGenericasPeloBairro(paradas: Parada[]): Parada[] {
  const movidas: Parada[] = [];
  for (const p of paradas) {
    if (!p.pontoGenerico || p.precisao !== 'aproximada' || p.entregue || !bairroDe(p)) continue;
    const vizinhos = paradas.filter(q => q !== p && !q.pontoGenerico && comPosicao(q) && !DUVIDA.has(q.precisao) && bairroDe(q) === bairroDe(p)) as (Parada & Ponto)[];
    if (!vizinhos.length) continue;
    levarGenericaAoBairro(p, {lat: mediana(vizinhos.map(q => q.lat)), lng: mediana(vizinhos.map(q => q.lng))});
    movidas.push(p);
  }
  return movidas;
}

export function moverPeloBairro(paradas: Parada[]): Parada[] {
  const movidas: Parada[] = [];
  for (const p of paradas) {
    if (p.precisao !== 'longe' || !p.bairro || !DA_PLANILHA.has(p.precisaoAntes!)) continue;
    // o mesmo bairro de quem marcou: com "Jatobá)" e "Jatobá" diferentes, a parada ficava marcada
    // e sem ter para onde ir
    const vizinhos = paradas.filter(q => q !== p && comPosicao(q) && q.precisao !== 'longe' && bairroDe(q) === bairroDe(p)) as (Parada & Ponto)[];
    if (!vizinhos.length) continue;
    moverParaOBairro(p, {lat: mediana(vizinhos.map(q => q.lat)), lng: mediana(vizinhos.map(q => q.lng))}, p.bairro);
    movidas.push(p);
  }
  return movidas;
}

// Rodovia fica de fora: o portão do condomínio leva o número da rodovia e a casa lá dentro outro
// (Leudy, 09/10: 10 vermelhos na Rodovia Edilson Távora, 7300 e 1120 no mesmo portão). Medido nas
// planilhas guardadas, contra as entregas: das marcadas e já entregues, o ponto estava certo nas 4
// de rodovia. Em avenida, em 8 de 9 (condomínio com portão na avenida), mas a 9ª era um erro de
// verdade (220 m); em rua, em 6 de 10. As duas ficam, e a avenida está no ABERTO.md.
const NUMERACAO_DE_PORTAO = /^(rodovia|rod)$/;

export function marcarNumerosIncoerentes(paradas: Parada[]): number {
  const porRua = new Map<string, {p: Parada & Ponto; n: number}[]>();
  for (const p of paradas) {
    if (p.precisao !== 'planilha' || !comPosicao(p)) continue;
    const d = decompor(p.texto);
    if (!d.numero) continue;
    const rua = normal(d.rua);
    if (NUMERACAO_DE_PORTAO.test(rua.split(/[\s.]+/)[0])) continue;
    if (!porRua.has(rua)) porRua.set(rua, []);
    porRua.get(rua)!.push({p, n: +d.numero});
  }
  const marcadas = new Set<Parada>();
  for (const lista of porRua.values()) for (const a of lista) for (const b of lista) {
    if (Math.abs(a.n - b.n) >= 300 && haversine(a.p, b.p) < 30) { marcadas.add(a.p); marcadas.add(b.p); }
  }
  marcadas.forEach(p => { p.precisao = 'numero'; });
  return marcadas.size;
}

// A planilha às vezes erra a porta por centenas de metros, sem nada que a denuncie: dentro do
// bairro, perto das outras entregas (Luan, 01/10: 168 m e 773 m). O censo é a segunda opinião,
// e também erra, então quem desempata é a rua: as outras portas dela no censo. Medido em 196
// portas confirmadas na entrega com o número exato no censo e a rua batendo. Com planilha e
// censo a mais de 80 m, foram 10 casos. Nos 6 em que a planilha errava (91 a 754 m da porta),
// ela estava a 71 m ou mais de qualquer porta da rua: tinha posto o pino fora dela. Em 3 dos 4 em
// que a planilha acertava, ela estava a até 50 m de uma porta da rua, e quem errava o número era o
// censo. Errado com esta regra sobra um: planilha certa a 152 m da porta mais perto no censo.
// Os dois limites saíram desses 10 casos; o ABERTO.md pede medir de novo.
// Medido de novo em 09/10, nas planilhas de 18/09 a 09/10, contra o GPS das entregas: com a
// planilha em cima da rua e a mais de 80 m da porta, o censo acertou 13 e a planilha 6 (nenhum,
// 1); fora da rua, 21 a 7. A rua não separava quem acerta, e a planilha em cima da rua passou a ir
// para o censo também. Ela continua de opção em Conferir, e o aviso diz qual dos dois casos era.
// Repassado depois em 24 planilhas reais (1572 paradas), contra o GPS de cada entrega. Os que
// pioravam eram de dois tipos, e ficam de fora:
// - rua de nome genérico, como "Rua B1" ou "Rua Onze": o censo achava outra rua de mesmo nome, e
//   o pino pulava de 1,5 a 6 km;
// - condomínio de casas ou blocos: veja `emCondominio`.
export const CENSO_DISCORDA = 80;
export const FORA_DA_RUA = 60;

// Primeira metade, sem as outras portas da rua: a planilha longe da porta que o censo dá.
export function discordaDaPorta(p: Parada, porta: Candidato | null): number | null {
  if (!porta || p.precisao !== 'planilha' || p.entregue || !comPosicao(p)) return null;
  const daPlanilha = decompor(p.texto).rua;
  if (ruaGenerica(daPlanilha) || emCondominio(p.texto)) return null;
  if (!porta.rua || !mesmaRua(daPlanilha, porta.rua)) return null;
  const d = haversine(p, porta);
  return d > CENSO_DISCORDA ? d : null;
}

export function planilhaForaDaRua(p: Parada, porta: Candidato | null, rua: Ponto[]): number | null {
  const d = discordaDaPorta(p, porta);
  if (d == null || !comPosicao(p)) return null;
  return Math.min(...rua.map(x => haversine(p, x))) > FORA_DA_RUA ? d : null;
}

// A planilha fica como opção em 2. Conferir: das 50 levadas medidas em 09/10, em 13 quem acertava
// era ela. `metros` nulo: o ponto da planilha era o mesmo para vários bairros, e não há distância
// que conte. `naRua`: a planilha estava na rua certa, em outro trecho; o aviso não diz "fora da rua".
export function levarParaAPortaDoCenso(p: Parada & Ponto, porta: Candidato, metros: number | null, naRua = false) {
  p.candidatos = [porta, metros == null
    ? {lat: p.lat, lng: p.lng, exibido: 'O ponto que veio na planilha (o mesmo para vários bairros)', precisao: 'aproximada', fonte: 'planilha'}
    : {lat: p.lat, lng: p.lng, exibido: 'A posição que veio na planilha', precisao: 'planilha', fonte: 'planilha'}];
  Object.assign(p, {lat: porta.lat, lng: porta.lng, precisao: 'censo', fonte: 'IBGE',
    exibido: metros == null
      ? 'Porta do censo do IBGE: a planilha deu o mesmo ponto para vários bairros. Confira na porta'
      : `Porta do censo do IBGE: a planilha punha este pino a ${Math.round(metros)} m, ${naRua ? 'em outro trecho da mesma rua' : 'fora da rua'}. Confira na porta`});
  delete p.pontoGenerico;
}

// Quando a planilha e o censo concordam no lugar (até 80 m), quem acerta a casa é o censo: ele
// marca a porta, e a planilha costuma cair umas casas para o lado. Medido em 417 portas marcadas
// na entrega (02/10), nas planilhas de 18/09 a 02/10. Mediana de 12 m para 9 m, 80% de 27 m para
// 20 m, e de 112 para 86 endereços a mais de 20 m da porta. 36 melhoram, 8 pioram um pouco e
// nenhum piora mais de 30 m. Só casa: no prédio o censo marca a porta lá dentro do terreno, e a
// entrega é na portaria, onde a planilha já estava (7 dos 15 que pioravam eram prédios).
export function refinoPeloCenso(p: Parada, porta: Candidato | null): number | null {
  if (!porta || porta.predio || p.precisao !== 'planilha' || p.entregue || !comPosicao(p)) return null;
  const daPlanilha = decompor(p.texto).rua;
  if (ruaGenerica(daPlanilha) || emCondominio(p.texto)) return null;
  if (!porta.rua || !mesmaRua(daPlanilha, porta.rua)) return null;
  const d = haversine(p, porta);
  return d <= CENSO_DISCORDA ? d : null;
}

// Verde: com as duas fontes concordando não há o que conferir. A planilha fica como opção.
export function refinarPeloCenso(p: Parada & Ponto, porta: Candidato, metros: number) {
  p.candidatos = [porta, {lat: p.lat, lng: p.lng, exibido: 'A posição que veio na planilha', precisao: 'planilha', fonte: 'planilha'}];
  Object.assign(p, {lat: porta.lat, lng: porta.lng, precisao: 'exato', fonte: 'IBGE',
    exibido: `Porta do censo do IBGE, a ${Math.round(metros)} m de onde a planilha punha`});
}

// Rua de nome genérico ("Rua B") fica de fora da conferência pela rua, mas não pelo CEP: a
// planilha do Pedro (08/10) pôs uma Rua B do Industrial noutra Rua B, perto do aeroporto, a 11,7
// km, e a do Luan (09/10) pôs uma Rua E a 460 m da porta, noutra rua, e o app não disse nada.
// Medido nas planilhas de 18/09 a 09/10 contra o GPS das entregas: longe do próprio CEP, quem
// costuma errar é o CEP (21 de 27 entregas a mais de 1 km dele foram no ponto da planilha), e por
// isso a regra pede mais. Rua de nome genérico, o censo com a porta exata do CEP, na rua de mesmo
// nome e no bairro que a planilha diz, e a planilha a mais de 100 m de toda porta do CEP: 13
// paradas, 7 já entregues, e nas 7 a entrega foi mais perto da porta do censo (em 6, a até 22 m
// dela; a Rua E do Luan, a 4 m). Abaixo de 100 m aparece a planilha certa (um condomínio, que já
// fica de fora). O bairro separa o caso em que o CEP é que estava errado: Santa Maria no censo para uma
// entrega do Aruana, feita no ponto da planilha.
export const LONGE_DO_CEP = 100;
const soLetras = (s: string) => normal(s).replace(/[^a-z0-9]/g, '');

// O mesmaRua deixa de fora as palavras vazias, e na "Rua E" a única palavra é o "e": a rua ficava
// sem nome nenhum e não batia com nada (Luan, 09/10). Aqui o nome genérico é só a letra, e conta.
// E conta como começo do nome achado: "Rua B" é a "Rua B Moradas do Rio Doce" do censo, mas
// "Travessa E" não é a "Travessa Trinta e Um de Março", que só tem um "e" no meio.
const palavrasDoNome = (rua: string) => normal(rua).replace(TIPOS_RUA, '').replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean);
const mesmaRuaGenerica = (pedida: string, achada: string) => {
  const a = palavrasDoNome(pedida), b = palavrasDoNome(achada);
  return a.length > 0 && a.every((w, i) => b[i] === w);
};

export function foraDasPortasDoCep(p: Parada, porta: Candidato | null, doCep: Ponto[]): number | null {
  if (!porta || !porta.rua || p.precisao !== 'planilha' || p.entregue || !comPosicao(p) || !doCep.length) return null;
  const d = decompor(p.texto);
  if (!ruaGenerica(d.rua) || !mesmaRuaGenerica(d.rua, porta.rua)) return null;
  const bairro = soLetras(porta.bairro || '');
  if (!bairro || !(soLetras(p.bairro || '') + soLetras(p.texto)).includes(bairro)) return null;
  return Math.min(...doCep.map(x => haversine(p, x))) > LONGE_DO_CEP ? haversine(p, porta) : null;
}

export function levarParaAPortaDoCep(p: Parada & Ponto, porta: Candidato, metros: number) {
  levarParaAPortaDoCenso(p, porta, metros);
  const distancia = metros < 1000 ? `${Math.round(metros)} m` : `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
  p.exibido = `Porta do censo do IBGE: a planilha punha este pino a ${distancia}, longe das portas do CEP dela. Confira na porta`;
}

export interface Censo {
  porta: (cep: string, numero: string, cidade: string) => Promise<Candidato | null>;
  // cara: varre o censo inteiro, então só vai para quem já discorda da porta
  rua: (rua: string, perto: Ponto, cidade: string) => Promise<Ponto[]>;
  // as portas do CEP, para a rua de nome genérico: sem ele, ela fica de fora como antes
  cep?: (cep: string, cidade: string) => Promise<Ponto[]>;
  // a rua do endereço no censo, e a porta da rua do complemento no bairro escrito
  existe?: (rua: string, cidade: string) => Promise<boolean | null>;
  noBairro?: (rua: string, numero: string, bairro: string, cidade: string) => Promise<Candidato | null>;
}

// Pedro, 11/10: "Recanto dos Cajueiros, 24, Rua M atrás do GBarbosa, Santa Maria". A rua do
// endereço não existe no censo, e a do complemento existe em dez bairros; no bairro escrito, com o
// número exato, a 13 m de onde ele entregou. A planilha estava na Rua M de outro bairro, a 1,9 km.
// Nas 2.130 paradas das planilhas guardadas, foi a única que a regra moveu.
async function levarParaARuaDoComplemento(ps: Parada[], rua: string, numero: string, cidade: string, censo: Censo, levadas: Parada[]): Promise<boolean> {
  const daRua = ruaDoComplemento(ps[0].texto);
  if (!daRua || !ps[0].bairro || !censo.existe || !censo.noBairro) return false;
  try {
    if ((await censo.existe(rua, cidade)) !== false) return false;
    const porta = await censo.noBairro(daRua, numero, ps[0].bairro, cidade);
    if (!porta) return false;
    for (const p of ps) {
      if (p.precisao !== 'planilha' || p.entregue || !comPosicao(p)) continue;
      const metros = haversine(p, porta);
      if (metros <= CENSO_DISCORDA) continue;
      levarParaAPortaDoCenso(p as Parada & Ponto, porta, metros);
      p.exibido = `Porta do censo do IBGE na ${porta.rua}, que o complemento diz, no bairro ${porta.bairro}: a planilha punha este pino a ${Math.round(metros)} m, noutra rua. Confira na porta`;
      levadas.push(p);
    }
    return true;
  } catch {
    return false;
  }
}

// O mesmo número decide junto. Com complementos diferentes (o bloco, a casa), metade num pino e
// metade no outro seria pior que qualquer um dos dois.
// levadas: a planilha punha a mais de 80 m da porta, fora da rua ou em outro trecho dela; refinadas:
// as duas concordavam.
export async function levarParaOCenso(paradas: Parada[], cidade: string, censo: Censo): Promise<{levadas: Parada[]; refinadas: Parada[]; genericas: Parada[]; foraDoCep: Parada[]}> {
  const porLugar = new Map<string, Parada[]>();
  for (const p of paradas) {
    if (p.entregue || !(p.precisao === 'planilha' || (p.pontoGenerico && p.precisao === 'aproximada'))) continue;
    const k = chaveLugar(p.texto, p.bairro, cidade);
    if (k) porLugar.set(k, [...(porLugar.get(k) || []), p]);
  }
  const levadas: Parada[] = [], refinadas: Parada[] = [], genericas: Parada[] = [], foraDoCep: Parada[] = [];
  for (const ps of porLugar.values()) {
    if (ps.some(p => emCondominio(p.texto))) continue;
    const d = decompor(ps[0].texto);
    // a cidade da entrega, não a que o app guardou de ontem
    const daCidade = cidadeDaParada(ps[0], cidade);
    if (d.numero && await levarParaARuaDoComplemento(ps, d.rua, d.numero, daCidade, censo, levadas)) continue;
    if (!d.cep || !d.numero) continue;
    if (ruaGenerica(d.rua)) {
      if (!censo.cep) continue;
      try {
        const porta = await censo.porta(d.cep, d.numero, daCidade);
        if (!porta) continue;
        const doCep = await censo.cep(d.cep, daCidade);
        for (const p of ps) {
          const metros = foraDasPortasDoCep(p, porta, doCep);
          if (metros != null) { levarParaAPortaDoCep(p as Parada & Ponto, porta, metros); foraDoCep.push(p); }
        }
      } catch { /* o censo deste CEP não carregou: as paradas ficam onde estão */ }
      continue;
    }
    try {
      const porta = await censo.porta(d.cep, d.numero, daCidade);
      if (!porta) continue;
      // O ponto genérico já se sabe que não é a porta: a do censo, sendo da mesma rua, vale mais
      // a qualquer distância.
      for (const p of ps) {
        if (!p.pontoGenerico || !porta.rua || !mesmaRua(d.rua, porta.rua)) continue;
        levarParaAPortaDoCenso(p as Parada & Ponto, porta, null);
        genericas.push(p);
      }
      for (const p of ps) {
        const metros = refinoPeloCenso(p, porta);
        if (metros != null) { refinarPeloCenso(p as Parada & Ponto, porta, metros); refinadas.push(p); }
      }
      if (!ps.some(p => discordaDaPorta(p, porta) != null)) continue;
      // as portas da rua não decidem mais se vai (09/10), só o que o aviso diz
      const rua = await censo.rua(d.rua, porta, daCidade);
      for (const p of ps) {
        const metros = discordaDaPorta(p, porta);
        if (metros == null) continue;
        levarParaAPortaDoCenso(p as Parada & Ponto, porta, metros, planilhaForaDaRua(p, porta, rua) == null);
        levadas.push(p);
      }
    } catch { /* o censo desta rua não carregou: as paradas ficam onde estão */ }
  }
  return {levadas, refinadas, genericas, foraDoCep};
}

export function proximaAPe(feita: Parada, proxima: Parada | undefined): number | null {
  if (!proxima || !comPosicao(feita) || !comPosicao(proxima)) return null;
  const d = haversine(feita, proxima);
  return d <= RAIO_BLOCO || d > PERTO_A_PE ? null : Math.round(d / 10) * 10 || 10;
}
