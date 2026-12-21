import type {PosicaoCompartilhada} from './compartilhadas';
import {haversine} from './geo';
import {naEmprestada} from './memoria';
import {chavesAntigasSn} from './texto';
import type {Candidato, Parada, Ponto} from './tipos';

// A porta de um S/N com CEP é a do complemento dele desde 21/12 (texto.ts, chaveLugar). Antes, "CEP|sn" era uma
// porta para todo S/N do CEP: a Ed. Reserva Aimoré abriu verificada na porta do "Próximo a Universo do Saber", a
// 7,3 km de onde o Luan entregou. Essa porta antiga continua no banco, e aqui ela só serve de estimativa:
// - perto do ponto da planilha (até 300 m), o pino vai para ela, em laranja, e o ponto da planilha fica em Conferir.
//   A casa da ração ficaria a 62 m, contra 310 m do ponto da Shopee;
// - longe, ou sem ponto da planilha para comparar, o pino fica onde estava, sem verificação, e ela fica só em
//   Conferir, com de onde veio e a distância. Na Reserva Aimoré seriam 1,8 km: nem ela nem a Shopee eram a porta, e
//   o Waze não deve levar a nenhuma das duas como certa.
// Os 300 m são a regra inicial combinada com o dono em 21/12, não um limite medido: o histórico tinha só esses dois.
// Ela nunca é verificada, e não ensina a porta por ter sido usada: memoria.ts recusa guardar o ponto dela.
export const LIMITE_EMPRESTADA = 300;

const ORIGEM = 'a porta de outro endereço S/N deste CEP';
const metros = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m)} m`;

// O ponto que veio na planilha (o da Shopee): o da parada, enquanto ninguém o mudou, ou o guardado em Conferir.
export function pontoDaPlanilha(p: Parada): Ponto | null {
  if (p.fonte === 'planilha' && p.lat != null && p.lng != null) return {lat: p.lat, lng: p.lng};
  const c = p.candidatos.find(x => x.fonte === 'planilha' || (x.fonte === 'original' && (x.precisao === 'planilha' || x.precisao === 'aproximada')));
  return c ? {lat: c.lat, lng: c.lng} : null;
}

// As chaves de antes de 21/12 a perguntar junto com as de hoje.
export function chavesAntigasDasParadas(paradas: Parada[], cidade: string): string[] {
  const ks = new Set<string>();
  for (const p of paradas) {
    if (p.entregue) continue;
    const a = chavesAntigasSn(p, cidade);
    if (!a) continue;
    ks.add(a.geral);
    if (a.separada) ks.add(a.separada);
  }
  return [...ks];
}

// A porta que alguém separou para este complemento antes de 21/12 ("Só esta entrada", "Separar como outra porta")
// é a porta dele: entra com a chave de hoje, quando a de hoje ainda não tem porta. A geral nunca entra aqui.
export function comAsSeparadasAntigas(paradas: Parada[], resultados: PosicaoCompartilhada[], chaveDe: (p: Parada) => string | null,
  cidade: string): PosicaoCompartilhada[] {
  const tem = new Set(resultados.map(r => r.chave_lugar));
  const mais: PosicaoCompartilhada[] = [];
  for (const p of paradas) {
    const k = chaveDe(p), a = chavesAntigasSn(p, cidade);
    if (!k || !a?.separada || tem.has(k)) continue;
    const r = resultados.find(x => x.chave_lugar === a.separada);
    if (!r) continue;
    mais.push({...r, chave_lugar: k});
    tem.add(k);
  }
  return [...resultados, ...mais];
}

const ESCOLHA_DELE = new Set(['manual', 'lembrado', 'confirmado', 'estimado']);

// Depois de aplicarCompartilhadas: o S/N que ficou sem porta própria e cujo CEP tem a porta antiga.
export function aplicarEmprestadas(paradas: Parada[], resultados: PosicaoCompartilhada[], chaveDe: (p: Parada) => string | null,
  cidade: string): {noPino: number; soEmConferir: number} {
  const porChave = new Map(resultados.map(r => [r.chave_lugar, r]));
  let noPino = 0, soEmConferir = 0;
  for (const p of paradas) {
    if (p.entregue || p.soHoje) continue;
    const a = chavesAntigasSn(p, cidade);
    if (!a) continue;
    const k = chaveDe(p);
    // a porta própria chegou, ou ele mesmo escolheu: a emprestada sai de cena. Menos o pino que ficou em cima dela (ele
    // confirmou o "Arrumar" sem mexer): a marca fica, para nenhuma gravação depois ensinar aquele ponto como a porta.
    if ((k && porChave.has(k)) || ESCOLHA_DELE.has(p.precisao)) {
      if (p.emprestada && p.precisao !== 'emprestada' && !naEmprestada(p)) { delete p.emprestada; p.candidatos = p.candidatos.filter(c => c.fonte !== 'porta emprestada'); }
      continue;
    }
    const g = porChave.get(a.geral);
    if (!g) continue;
    const planilha = pontoDaPlanilha(p);
    // sem o ponto da planilha, a distância é até o que a busca achou, quando achou
    const base = planilha ?? (p.lat != null && p.lng != null && p.precisao !== 'emprestada' ? {lat: p.lat, lng: p.lng} : null);
    const distancia = base ? Math.round(haversine(base, g)) : null;
    const emprestada = {lat: g.lat, lng: g.lng, distancia};
    const outras = p.candidatos.filter(c => c.fonte !== 'porta emprestada' && c.fonte !== 'planilha');
    const daPlanilha: Candidato[] = planilha ? [{...planilha, exibido: 'O ponto que veio na planilha', precisao: 'planilha', fonte: 'planilha'}] : [];
    if (planilha && distancia != null && distancia <= LIMITE_EMPRESTADA) {
      Object.assign(p, {lat: g.lat, lng: g.lng, precisao: 'emprestada', fonte: 'porta emprestada', emprestada,
        exibido: `Estimado: ${ORIGEM}, a ${metros(distancia)} do ponto da planilha`});
      // os dois a um toque em Conferir: o da planilha e o emprestado
      p.candidatos = [...daPlanilha, {lat: g.lat, lng: g.lng, exibido: `Estimado: ${ORIGEM}`, precisao: 'emprestada', fonte: 'porta emprestada'}, ...outras];
      delete p.sugestao;
      noPino++;
      continue;
    }
    // longe, ou sem a planilha: o pino fica, e ela só aparece em Conferir, com a origem e a distância
    p.emprestada = emprestada;
    const atual: Candidato[] = !planilha && p.lat != null && p.lng != null && p.precisao !== 'emprestada'
      ? [{lat: p.lat, lng: p.lng, exibido: 'A posição de agora (busca)', precisao: p.precisao, fonte: 'original'}] : [];
    p.candidatos = [...daPlanilha, ...atual.filter(c => !outras.some(o => o.fonte === 'original')), ...outras,
      {lat: g.lat, lng: g.lng, precisao: 'emprestada', fonte: 'porta emprestada',
        exibido: `Só em Conferir: ${ORIGEM}${distancia != null ? `, a ${metros(distancia)} do ${planilha ? 'ponto da planilha' : 'ponto que a busca achou'}` : ''}`}];
    soEmConferir++;
  }
  return {noPino, soEmConferir};
}
