import {haversine} from './geo';
import type {Parada} from './tipos';

export interface PosicaoCompartilhada {
  chave_lugar: string;
  lat: number;
  lng: number;
  // estimado: a porta que quem administra marcou pelo mapa, sem ninguém ter entregado ali (040)
  situacao: 'confirmado' | 'sugestao' | 'estimado';
  motoristas: number;
  entregas?: number;
  // separada: a entrada que o banco separou sozinho, entregue duas vezes no mesmo lugar longe da porta do número (046)
  fonte?: 'admin' | 'correcao' | 'entrega' | 'estimada' | 'separada';
  minha: boolean;
}

export const FONTE_SEPARADA = 'separada sozinha';
export const SEPARADA_SOZINHA = 'Porta desta entrada: duas entregas em dias diferentes caíram aqui, longe da porta do número';
export const JUNTADA_AO_NUMERO = 'Na porta do número: você juntou esta entrega de volta';
// a posição de antes não era a porta do número (a da planilha): ela vem da nuvem, e até lá o cartão não diz que está nela
export const JUNTADA_SEM_A_PORTA = 'Juntada de volta ao número: o pino vai para a porta do número quando ela chegar';
// no aviso da planilha e da barra de pinos novos
export const SEPARADAS_SOZINHAS = (n: number) => `${n} com a porta da própria entrada, onde duas entregas caíram longe da porta do número: confira na porta.`;

// "Juntar à porta do número" (dono, 23/12: "dá a saída manual para o motorista desfazer uma separação automática
// errada, sem depender do Admin"): a entrega deixa de ser separada e o pino volta para onde estava antes da porta
// separada, que é a porta do número. Devolve a chave da entrada, para a nuvem tirar a separação; nulo se não é uma.
export function voltarAPortaDoNumero(p: Parada, chaveDe: (p: Parada) => string | null): string | null {
  if (p.entregue || !p.separada || p.fonte !== FONTE_SEPARADA) return null;
  const entrada = chaveDe(p);
  const antes = p.candidatos.find(c => c.fonte === 'original');
  delete p.separada;
  if (antes) Object.assign(p, {lat: antes.lat, lng: antes.lng, precisao: antes.precisao, fonte: 'original',
    exibido: antes.precisao === 'confirmado' || antes.precisao === 'estimado' ? JUNTADA_AO_NUMERO : JUNTADA_SEM_A_PORTA});
  return entrada;
}

// "Endereço verificado" é o nome que eles já conhecem do Mercado Livre (pedido de 28/09): alguém
// entregou ali, dá para ir com certeza.
export function comoFoiConfirmada(r: PosicaoCompartilhada): string {
  if (r.minha) return r.situacao === 'confirmado' ? 'Endereço verificado (marcado por você)' : 'Posição que você mesmo arrumou aqui';
  if (r.fonte === 'entrega') return (r.entregas || 0) > 1 ? `Endereço verificado: ${r.entregas} entregas feitas aqui` : 'Endereço verificado: já entregaram aqui';
  if (r.fonte === 'admin' || (!r.fonte && r.motoristas <= 1)) return 'Endereço verificado por quem administra';
  // uma correção só não chega aqui como confirmada: precisa de uma entrega feita no mesmo ponto
  if (r.motoristas <= 1) return 'Endereço verificado por outro motorista, na porta';
  return `Endereço verificado por ${r.motoristas} motoristas`;
}

// O que a nuvem traz depois da rota montada (o dono arrumou no computador, outro motorista entregou
// ali), separado pelo que faz com os pinos. O que só verifica a porta onde o pino já está, ou deixa
// uma sugestão no cartão, entra sem perguntar. O que leva o pino para outro lugar espera o motorista
// tocar em Atualizar: a ideia do Pedro, de 13/10, é que seja igual à versão nova do app.
export function separarAsQueMovem(
  paradas: Parada[], resultados: PosicaoCompartilhada[], chaveDe: (p: Parada) => string | null,
): {movem: PosicaoCompartilhada[]; ficam: PosicaoCompartilhada[]; entregas: number} {
  const pendentes = paradas.filter(p => !p.entregue && !ESCOLHA_DO_MOTORISTA.has(p.precisao));
  const movem: PosicaoCompartilhada[] = [], ficam: PosicaoCompartilhada[] = [];
  let entregas = 0;
  for (const r of resultados) {
    const ps = pendentes.filter(p => chaveDe(p) === r.chave_lugar);
    if (!ps.length) continue;
    const leva = (r.situacao === 'confirmado' || r.situacao === 'estimado' || r.minha)
      ? ps.filter(p => p.lat == null || p.lng == null || haversine(p as {lat: number; lng: number}, r) >= 30) : [];
    if (leva.length) { movem.push(r); entregas += leva.length; } else ficam.push(r);
  }
  return {movem, ficam, entregas};
}

// 'manual' é o motorista arrastando o pino agora, neste aparelho: ninguém passa na frente disso.
// 'lembrado' é só o eco do que este navegador guardou — e pode ter vindo de um toque numa opção
// da lista, que é palpite e não sai deste aparelho. Palpite antigo não pode vencer quem foi lá.
const ESCOLHA_DO_MOTORISTA = new Set(['manual']);

export function aplicarCompartilhadas(
  paradas: Parada[], resultados: PosicaoCompartilhada[], chaveDe: (p: Parada) => string | null,
): {confirmadas: number; sugestoes: number; minhas: number; lembradasVerificadas: number; estimadas: number; separadasSozinhas: number} {
  const porChave = new Map(resultados.map(r => [r.chave_lugar, r]));
  // separadasSozinhas: contadas à parte das estimadas, porque não foi quem administra que marcou (celular, 24/12)
  let confirmadas = 0, sugestoes = 0, minhas = 0, lembradasVerificadas = 0, estimadas = 0, separadasSozinhas = 0;
  for (const p of paradas) {
    if (p.entregue || ESCOLHA_DO_MOTORISTA.has(p.precisao)) continue;
    const k = chaveDe(p), r = k ? porChave.get(k) : undefined;
    if (!r) continue;
    const perto = p.lat != null && p.lng != null && haversine(p as {lat: number; lng: number}, r) < 30;
    const antes = () => { if (p.lat != null && p.lng != null) p.candidatos = [{lat: p.lat, lng: p.lng, exibido: 'Posição de antes (planilha ou busca)', precisao: p.precisao, fonte: 'original'}, ...p.candidatos.filter(c => c.fonte !== 'original')]; };
    // A porta que quem administra marcou pelo mapa (dono, 08/12: "essas que estamos na sorte melhor ser diferente"):
    // o pino vai para ela, como a porta do censo, sem chamar de verificada nem travar o Arrumar o pino. A de antes
    // fica em Conferir. Quem entregar ali a verifica; a marca de um motorista em outro lugar ganha dela (posicoes_com).
    if (r.situacao === 'estimado') {
      if (perto && p.precisao === 'estimado') continue;
      antes();
      Object.assign(p, r.fonte === 'separada'
        ? {lat: r.lat, lng: r.lng, precisao: 'estimado', exibido: SEPARADA_SOZINHA, fonte: FONTE_SEPARADA}
        : {lat: r.lat, lng: r.lng, precisao: 'estimado', exibido: 'Estimado por quem administra, pelo mapa', fonte: 'quem administra'});
      delete p.sugestao;
      if (r.fonte === 'separada') separadasSozinhas++; else estimadas++;
      continue;
    }
    // O que o próprio motorista arrumou volta para ele em qualquer aparelho, mesmo sem
    // ninguém mais ter confirmado: arrumar uma entrega só faz sentido se fica arrumada.
    if (r.situacao === 'confirmado' || r.minha) {
      // Só o que alguém entregou ali é verificado. A correção dele que ninguém confirmou volta
      // como "corrigida por você antes", igual à memória do aparelho: chamar de verificada
      // travava os botões de arrumar na Rota por uma posição que ninguém entregou.
      const precisao = r.situacao === 'confirmado' ? 'confirmado' : 'lembrado';
      if (perto && p.precisao === precisao) continue;
      // a que a memória do aparelho trouxe e a nuvem verificou: o aviso a conta uma vez só
      if (p.precisao === 'lembrado' && precisao === 'confirmado') lembradasVerificadas++;
      antes();
      Object.assign(p, {lat: r.lat, lng: r.lng, precisao, exibido: comoFoiConfirmada(r),
        fonte: r.minha ? 'minha correcao' : 'outro motorista'});
      delete p.sugestao;
      // Verificada é verificada, com as entregas dele ou de outro. A dele contava como "a posição
      // que você mesmo já arrumou", e o Pedro (10/10) carregou 13 endereços verificados pelas
      // entregas dele sem ler "verificado" em aviso nenhum.
      if (precisao === 'confirmado') confirmadas++; else minhas++;
    } else if (!perto) {
      p.sugestao = {lat: r.lat, lng: r.lng, distancia: p.lat != null && p.lng != null ? Math.round(haversine(p as {lat: number; lng: number}, r)) : null};
      sugestoes++;
    }
  }
  return {confirmadas, sugestoes, minhas, lembradasVerificadas, estimadas, separadasSozinhas};
}
