import {arquivosSemNumero, numeroDaParada} from './importar';
import type {ItemPlanilha} from './planilha';

// O plano da gaiola é a planilha do galpão para uma gaiola inteira ("ROTA J-32", 15/12): os pacotes
// de mais de um motorista, com a sequência e a parada de cada um, mas com a posição arredondada
// (-11, -37), que não serve para pino. O que distingue o molde dele é a coluna da gaiola e a da AT
// planejada, que a planilha da rota não tem.
const COLUNA_DO_PLANO = /corridor\s*cage|planned\s*at/i;

export function ehPlanoDaGaiola(cabecalho: readonly unknown[]): boolean {
  return cabecalho.some(c => COLUNA_DO_PLANO.test(String(c)));
}

export interface ArquivoLido {
  itens: ItemPlanilha[];
  plano: boolean;
}

export interface NumerosDoPlano {
  // pacotes que receberam do plano o número de parada
  numeradas: number;
  // pacotes de planilha sem número que o plano não traz: ficam sem número
  foraDoPlano: number;
  // pacotes que o plano traz com mais de um número: ficam sem número, em vez de um palpite
  ambiguas: number;
  // nenhuma planilha da rota veio sem número: o plano ficou de fora
  deFora: boolean;
}

// O plano só empresta os números à planilha da rota que veio sem número nenhum, como a do Luan de 15/12
// (todas "-"), o mesmo estado "sem número" do #214. A planilha numerada, mesmo em parte (96 de 133
// medidas em 23/12, quase sempre com os extras da gaiola sem número), segue como sempre: com um plano só
// visto até hoje, não dá para saber se a numeração dele bate com a da planilha, e misturar as duas
// poderia dar o mesmo número a endereços diferentes.
// O que o plano não traz, ou traz com dois números, continua sem número, não ADS (revisão de 02/01): o
// plano não prova que o pacote é uma entrega a mais, e o motorista vê que falta o número.
// O par é só pelo código do pacote: endereço parecido não é o mesmo pacote.
// As linhas do plano nunca viram parada quando vêm com a planilha da rota: o mesmo pacote entraria
// duas vezes (o código só se compara com o que já estava na rota antes da leitura), uma na posição
// arredondada do plano, e com ele os pacotes dos outros motoristas da gaiola.
export function comPlanoDaGaiola(arquivos: ArquivoLido[]): {itens: ItemPlanilha[]; doPlano: NumerosDoPlano | null} {
  const planos = arquivos.filter(a => a.plano), rotas = arquivos.filter(a => !a.plano);
  if (!planos.length || !rotas.length) return {itens: arquivos.flatMap(a => a.itens), doPlano: null};
  const itensDaRota = rotas.flatMap(a => a.itens);
  const semNumero = arquivosSemNumero(itensDaRota);
  const r: NumerosDoPlano = {numeradas: 0, foraDoPlano: 0, ambiguas: 0, deFora: !semNumero.size};
  if (r.deFora) return {itens: itensDaRota, doPlano: r};
  const doTn = new Map<string, {paradas: Set<string>; sequencias: Set<string | null>}>();
  for (const it of planos.flatMap(a => a.itens)) {
    const parada = numeroDaParada(it.parada);
    if (!it.tn || !parada) continue;
    const ja = doTn.get(it.tn) || {paradas: new Set<string>(), sequencias: new Set<string | null>()};
    ja.paradas.add(parada);
    ja.sequencias.add(it.ml);
    doTn.set(it.tn, ja);
  }
  const itens = itensDaRota.map((it): ItemPlanilha => {
    if (!semNumero.has(it.arquivo)) return it;
    const doPlano = it.tn ? doTn.get(it.tn) : undefined;
    if (doPlano && doPlano.paradas.size === 1 && doPlano.sequencias.size === 1) {
      r.numeradas++;
      return {...it, parada: [...doPlano.paradas][0], ml: [...doPlano.sequencias][0]};
    }
    if (doPlano) r.ambiguas++;
    else r.foraDoPlano++;
    // o arquivo deixa de parecer sem número quando o plano numera os outros: a marca segura este como estava
    return {...it, semNumero: true, ...(doPlano ? {naGaiola: true as const} : {})};
  });
  return {itens, doPlano: r};
}
