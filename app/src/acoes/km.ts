import {chaveDoKm, kmDoGps, lugaresNaOrdem, pedacos} from '../logica/kmDaRota';
import type {PontoDoCaminho} from '../logica/caminho';
import {loja} from '../loja';
import * as G from '../servicos/caminhoGuardado';
import {nuvem} from '../servicos/nuvem';
import {metrosPelasRuas} from '../servicos/ruas';
import {e} from './base';

// O km do primeiro pino ao último, para o cartão de "Rota finalizada" (logica/kmDaRota.ts). Calculado uma vez e
// guardado na rota, com a chave das entregas que ele descreve: reabrir o app sem rede ainda mostra o número.

let calculando = false;

export function kmGuardado() {
  const r = e().rota;
  return r?.km && r.km.chave === chaveDoKm(e().paradas) ? r.km : null;
}

// Sem rede, ou com o serviço de rotas fora, fica para depois, e o cartão diz qual dos dois: "calculando" que nunca
// acaba seria a tela mentindo.
export type ResultadoDoKm = 'feito' | 'sem-rede' | 'falhou' | 'nada';

export async function calcularKm(): Promise<ResultadoDoKm> {
  const r = e().rota;
  if (!r || kmGuardado()) return 'feito';
  if (lugaresNaOrdem(e().paradas).length < 2) return 'nada';
  if (!navigator.onLine) return 'sem-rede';
  // antes de a sessão voltar, o caminho gravado seria lido do banco de "sem-conta", vazio, e o km do GPS ficaria
  // guardado como "não tem" (teste de 27/12, ao reabrir o app no cartão do fim): espera, e a tela tenta de novo
  const conta = nuvem.sessao?.user.id;
  if (calculando || !conta) return 'feito';
  const lugares = lugaresNaOrdem(e().paradas);
  calculando = true;
  try {
    const chave = chaveDoKm(e().paradas);
    const ruas = await metrosPelasRuas(pedacos(lugares));
    if (ruas == null) return navigator.onLine ? 'falhou' : 'sem-rede';
    const horas = e().paradas.filter(p => p.entregue && typeof p.entregueEm === 'number').map(p => p.entregueEm!);
    const pontos = await G.lerTudo<PontoDoCaminho>(conta, 'pontos').catch(() => [] as PontoDoCaminho[]);
    const gps = kmDoGps(pontos, Math.min(...horas), Math.max(...horas));
    // a rota pode ter mudado (encerrada, outra entrega) enquanto o serviço respondia
    if (e().rota !== r || chaveDoKm(e().paradas) !== chave) return 'feito';
    r.km = {chave, ruas, gps, lugares: lugares.length};
    loja.mudou();
    return 'feito';
  } finally {
    calculando = false;
  }
}
