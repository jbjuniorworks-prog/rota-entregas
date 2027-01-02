import {envelhecer} from './avisoDaRota';
import {SEPARADAS_SOZINHAS} from './compartilhadas';
import {planilhasNaRota} from './coresDasPlanilhas';
import {marcarIsoladas, marcarNumerosIncoerentes, marcarPontoGenerico, moverPeloBairro} from './geo';
import {avisoLongeDoCep} from './longeDoCep';
import {hojeEmMaceio} from './painel';
import type {ItemPlanilha} from './planilha';
import type {NumerosDoPlano} from './planoDaGaiola';
import {analisarLinha, chaveDaParada, chaveEndereco, chaveLugar, coordenadaNoTexto, ruaENumero, semLink, soLink} from './texto';
import type {Estado, ItemDaParada, Parada, Precisao} from './tipos';

export const novoId = () => Math.random().toString(36).slice(2, 10);

export const numeroDaParada = (valor: string | null | undefined): string | null =>
  /^\d{1,4}$/.test(String(valor ?? '').trim()) ? String(valor).trim() : null;

export const ehAdicional = (valor: string | null | undefined): boolean => String(valor ?? '').trim() === '-';

// O "-" na coluna Stop é a entrega a mais (ADS) só numa planilha que numera as outras. Na que veio sem número nenhum
// (Marcus, 28/12: 125 pacotes, todos "-"; baixada de novo, veio numerada), a Shopee ainda não tinha numerado, e chamar
// a rota inteira de ADS dizia ao motorista que nenhuma entrega era da rota dele.
export function arquivosSemNumero(itens: Pick<ItemPlanilha, 'arquivo' | 'parada'>[]): Set<string> {
  const numerados = new Set(itens.filter(it => numeroDaParada(it.parada)).map(it => it.arquivo));
  return new Set(itens.filter(it => ehAdicional(it.parada) && !numerados.has(it.arquivo)).map(it => it.arquivo));
}

// A releitura (Marcus, 28/12): a planilha baixada de novo traz o número que a primeira não tinha. A leitura continua só
// acrescentando: o pacote sem número recebe o da planilha nova, ou vira ADS quando ela numera as outras e ele não, e
// nada mais muda: nem o pino, nem a entrega, nem o número que ele já tinha.
function completarNumero(paradas: Parada[], it: ItemPlanilha, comoAds: boolean): 'numero' | 'ads' | null {
  const p = paradas.find(x => x.pacotes?.includes(it.tn!));
  const item = p?.itens?.find(x => x.tn === it.tn);
  const alvo = item ?? p;
  if (!p || !alvo?.semNumero) return null;
  const n = numeroDaParada(it.parada);
  if (!n && !comoAds) return null;
  delete alvo.semNumero;
  if (n) alvo.stop = n;
  else alvo.adicional = true;
  if (item) {
    p.stop = p.stop || p.itens!.find(x => x.stop)?.stop || null;
    if (!n) p.adicional = true;
    if (!p.itens!.some(x => x.semNumero)) delete p.semNumero;
  }
  return n ? 'numero' : 'ads';
}

export interface ResumoPlanilha {
  novas: number;
  juntas: number;
  repetidas: number;
  semPosicao: number;
  longe: number;
  lembradas: number;
  noBairro: number;
  aproximadas: number;
  numeros: number;
  confirmadas: number;
  // a porta que quem administra marcou pelo mapa (040): o pino vai para ela, sem ser verificada
  estimadas?: number;
  // a entrada que o banco separou sozinho (046): estimada também, mas por duas entregas, não por quem administra
  separadasSozinhas?: number;
  // S/N sem porta própria, com o pino na porta antiga de outro S/N do CEP (portaEmprestada.ts)
  emprestadas?: number;
  peloNome?: number;
  sugestoes: number;
  // juntadas pela planilha e separadas sozinhas: alguém já tinha separado e marcado um complemento
  separadas?: number;
  // endereços de cliente que já reclamou (018), vindos da nuvem depois da busca
  xaropes?: number;
  // levadas para a porta do censo do IBGE: a planilha punha o pino a mais de 80 m dela
  censo?: number;
  // rua de nome genérico que a planilha punha longe das portas do próprio CEP, levadas para a porta
  foraDoCep?: number;
  longeDoCep?: number;
  // com o ponto que a planilha repete para vários bairros, e quantas o app já pôs no lugar
  genericas: number;
  genericasNoLugar?: number;
  // planilhas na rota depois desta leitura, quando ela trouxe mais uma: cada uma com a sua cor
  planilhas?: number;
  // pacotes lidos de planilha sem número de parada nenhum, e os que a releitura numerou ou mostrou como ADS
  semNumero?: number;
  numerados?: number;
  viraramAds?: number;
  // o plano da gaiola escolhido junto: quantos números vieram dele (planoDaGaiola.ts)
  doPlano?: NumerosDoPlano;
}

export function adicionarDaPlanilha(
  e: Estado, itens: ItemPlanilha[], aplicarMemoria: (p: Parada) => boolean, agora = Date.now(),
): {resumo: ResumoPlanilha; rotaDe: (it: ItemPlanilha) => string} {
  const existentes = new Set(e.paradas.map(x => chaveEndereco(x.texto)));
  const planilhasAntes = planilhasNaRota(e.paradas);
  // O código do pacote não muda quando o endereço muda. Só pelo texto, a parada editada (ou a que
  // o link colado deixava sem texto) não achava par na releitura e entrava de novo: dois pinos da
  // mesma entrega, e ele teve de apagar um (29/09).
  const pacotesNaRota = new Set(e.paradas.flatMap(x => x.pacotes || []));
  const desta = new Map<string, Parada>();
  // A linha que abriu cada parada: a primeira só vira item quando a segunda chega.
  const primeira = new Map<Parada, ItemPlanilha>();
  // o ponto de cada linha fica no pacote: o pino é o da primeira, e o de um pacote tirado dele pode ser outro (umPacote.ts)
  const pontoDe = (it: ItemPlanilha) => it.lat != null && it.lng != null && !it.aproximada ? {lat: it.lat, lng: it.lng} : {};
  const semNumeroNele = arquivosSemNumero(itens);
  const semNumero = (it: ItemPlanilha) => ehAdicional(it.parada) && (!!it.semNumero || semNumeroNele.has(it.arquivo));
  const comoAds = (it: ItemPlanilha) => ehAdicional(it.parada) && !semNumero(it);
  const itemDe = (it: ItemPlanilha): ItemDaParada => ({tn: it.tn, texto: it.texto, bairro: it.bairro, ml: it.ml, stop: numeroDaParada(it.parada), adicional: comoAds(it), ...(semNumero(it) ? {semNumero: true} : {}), ...(it.naGaiola ? {naGaiola: true} : {}), ...pontoDe(it)});
  const r: ResumoPlanilha = {novas: 0, juntas: 0, repetidas: 0, semPosicao: 0, longe: 0, lembradas: 0, noBairro: 0, aproximadas: 0, numeros: 0, confirmadas: 0, sugestoes: 0, genericas: 0};
  const rotaDe = (it: ItemPlanilha) => it.at || `${it.arquivo}:${agora}`;
  for (const it of itens) {
    if (it.tn && pacotesNaRota.has(it.tn)) {
      r.repetidas++;
      const feito = completarNumero(e.paradas, it, comoAds(it));
      if (feito === 'numero') r.numerados = (r.numerados || 0) + 1;
      if (feito === 'ads') r.viraramAds = (r.viraramAds || 0) + 1;
      continue;
    }
    const chave = chaveEndereco(it.texto);
    const ja = desta.get(chave);
    if (ja) {
      ja.unidades = (ja.unidades || 1) + 1;
      if (it.tn) ja.pacotes!.push(it.tn);
      ja.itens = [...(ja.itens || [itemDe(primeira.get(ja)!)]), itemDe(it)];
      if (!ja.stop) ja.stop = numeroDaParada(it.parada);
      if (comoAds(it)) ja.adicional = true;
      if (semNumero(it)) ja.semNumero = true;
      r.juntas++;
      continue;
    }
    if (existentes.has(chave)) { r.repetidas++; continue; }
    const temCoord = it.lat != null;
    const p: Parada = {
      id: novoId(), area: e.areaAtual, ml: it.ml, stop: numeroDaParada(it.parada), adicional: comoAds(it), ...(semNumero(it) ? {semNumero: true} : {}), ...(it.naGaiola ? {naGaiola: true} : {}), texto: it.texto, bairro: it.bairro, rota: rotaDe(it), pacotes: it.tn ? [it.tn] : [],
      unidades: null, comercial: false, lat: temCoord ? it.lat : null, lng: temCoord ? it.lng : null,
      exibido: !temCoord ? '' : it.aproximada ? 'Posição da planilha com poucas casas decimais: pode errar em até 1 km' : 'Posição da planilha',
      precisao: !temCoord ? 'pendente' : it.aproximada ? 'aproximada' : 'planilha', candidatos: [], entregue: false,
      fonte: temCoord ? 'planilha' : undefined,
      ...(it.cidade.trim() ? {cidade: it.cidade.trim()} : {}),
    };
    const lembrada = aplicarMemoria(p);
    if (!lembrada && p.precisao === 'aproximada') r.aproximadas++;
    e.paradas.push(p);
    desta.set(chave, p);
    primeira.set(p, it);
    r.novas++;
    if (lembrada) r.lembradas++;
    else if (!temCoord) r.semPosicao++;
  }
  if (!e.cidade) { const c = itens.find(i => i.cidade); if (c) e.cidade = c.cidade; }
  const lidasSemNumero = itens.filter(semNumero).length;
  if (lidasSemNumero) r.semNumero = lidasSemNumero;
  const planilhas = planilhasNaRota(e.paradas);
  if (planilhas > 1 && planilhas > planilhasAntes) r.planilhas = planilhas;
  if (r.novas || r.juntas) e.dia = hojeEmMaceio(agora);
  r.genericas = marcarPontoGenerico(e.paradas);
  r.numeros = marcarNumerosIncoerentes(e.paradas);
  r.longe = marcarIsoladas(e.paradas);
  r.noBairro = moverPeloBairro(e.paradas).length;
  // Parada nova não tira ninguém do lugar na sequência: ela entra na conta de "fora da rota",
  // e o segundo lote do dia deixa de custar a rota que o motorista já está fazendo.
  if (e.rota && (r.novas || r.juntas || r.noBairro)) {
    envelhecer(e.rota, !!r.noBairro);
  }
  return {resumo: r, rotaDe};
}

const HERDADA: ReadonlySet<Precisao> = new Set<Precisao>(['confirmado', 'lembrado', 'manual']);

// "Separar" (Pedro e Luan, 26/10): a planilha junta pacotes de clientes diferentes que têm o
// mesmo endereço escrito, e um pino só não serve a uma mercearia e a um condomínio a 1,4 km um do
// outro. Cada pacote vira uma entrega, no mesmo ponto e logo depois dela na sequência, que continua
// de pé. A primeira fica com o id: o pino aberto e o cartão da próxima continuam apontando para ela.
export function separarParada(e: Estado, p: Parada): Parada[] {
  const itens = p.itens;
  if (p.entregue || !itens || itens.length < 2) return [];
  const doItem = (it: ItemDaParada) => ({texto: it.texto, bairro: it.bairro ?? p.bairro, ml: it.ml, stop: it.stop, adicional: it.adicional, semNumero: it.semNumero, naGaiola: it.naGaiola, pacotes: it.tn ? [it.tn] : [], unidades: null, separada: true});
  const novas = itens.slice(1).map(it => {
    const {itens: _, reclamacoes: __, ...resto} = p;
    return {...resto, id: novoId(), candidatos: [...p.candidatos], ...doItem(it)} as Parada;
  });
  Object.assign(p, doItem(itens[0]));
  delete p.itens;
  for (const q of [p, ...novas]) herdouDaGeral(q, e.cidade);
  e.paradas.splice(e.paradas.indexOf(p) + 1, 0, ...novas);
  for (const ra of e.rota?.areas || []) {
    const i = ra.ordem.indexOf(p.id);
    if (i >= 0) ra.ordem.splice(i + 1, 0, ...novas.map(q => q.id));
  }
  return novas;
}

// A porta confirmada (ou arrumada) que a entrega trazia é a do endereço geral: no "Chico Mendes,
// 67" de 26/10, a da mercearia, que o Pedro marcou para os cinco. Ela não é a porta do condomínio,
// e "verificado" escondia dele o Arrumar e o Entreguei aqui de cada uma. A sem complemento
// continua com a chave geral, e com ela.
function herdouDaGeral(q: Parada, cidade: string) {
  if (!HERDADA.has(q.precisao) || chaveDaParada(q, cidade) === chaveLugar(q.texto, q.bairro, cidade)) return;
  Object.assign(q, {precisaoAntes: q.precisao, precisao: 'vizinha', exibido: 'Na porta geral deste endereço, marcada para outra entrega de mesmo número. Confira na porta'});
}

export function marcarSeparada(q: Parada, cidade: string) {
  q.separada = true;
  herdouDaGeral(q, cidade);
}

// "Precisa ter como separar" (dono, 29/10, com a rota do Pedro): a planilha não junta pacotes de
// complementos diferentes, mas as entregas do mesmo número dividiam a porta. Num número com cinco
// lugares (blocos e ruas projetadas), cada Entreguei aqui levava as outras para lá, e o cartão só
// entregava todas juntas. Separadas, cada uma fica com o seu pino e a porta do seu complemento.
// Quem decide é ele, como no Separar dos pacotes: num prédio, os apartamentos dividem a porta.
export function separarEntregas(e: Estado, ps: Parada[]): Parada[] {
  const abertas = ps.filter(p => !p.entregue);
  const mudam = abertas.filter(p => !p.separada);
  if (abertas.length < 2 || !mudam.length) return [];
  for (const q of mudam) marcarSeparada(q, e.cidade);
  return mudam;
}

// O desfazer do "Separar as entregas", se nenhuma foi entregue: cada uma volta a ser como era.
export function juntarEntregas(mudadas: Parada[], antes: Parada[]): boolean {
  if (mudadas.some(q => q.entregue)) return false;
  mudadas.forEach((q, i) => {
    for (const k of Object.keys(q) as (keyof Parada)[]) delete q[k];
    Object.assign(q, antes[i]);
  });
  return true;
}

// "Não tem a função de juntar" (dono, 23/11): separou os 15 pacotes de um condomínio, a planilha
// punha todos a 21 km, e cada pino ficou para arrumar um por um. Juntar devolve as separadas abertas
// do mesmo número à porta do endereço: sem o complemento na chave, arrumar uma leva as outras. Todas
// vão para a posição mais firme que alguma delas tem (a verificada, depois a que ele arrumou); sem
// nenhuma firme, cada uma fica onde está. A entregue fica como está.
const FIRMEZA: Partial<Record<Precisao, number>> = {confirmado: 3, manual: 2, lembrado: 1, estimado: 1};

export function separadasDoEndereco(e: Estado, p: Parada): Parada[] {
  const k = chaveLugar(p.texto, p.bairro, e.cidade);
  if (!k) return [];
  return e.paradas.filter(q => q.separada && !q.entregue && chaveLugar(q.texto, q.bairro, e.cidade) === k);
}

export function juntarSeparadas(e: Estado, p: Parada): {juntadas: Parada[]; porta: Parada | null} {
  const ps = separadasDoEndereco(e, p);
  if (ps.length < 2) return {juntadas: [], porta: null};
  const firme = ps.reduce((a, b) => (FIRMEZA[b.precisao] || 0) > (FIRMEZA[a.precisao] || 0) ? b : a);
  const porta = FIRMEZA[firme.precisao] && firme.lat != null ? firme : null;
  for (const q of ps) {
    delete q.separada;
    if (porta && q !== porta) Object.assign(q, {lat: porta.lat, lng: porta.lng, precisao: porta.precisao, exibido: porta.exibido, fonte: porta.fonte});
  }
  return {juntadas: ps, porta};
}

// O desfazer do "Separar": volta a ser uma parada só, como estava, se nenhuma foi entregue.
export function juntarDeNovo(e: Estado, p: Parada, antes: Parada, novas: Parada[]): boolean {
  if (p.entregue || novas.some(q => q.entregue)) return false;
  const ids = new Set(novas.map(q => q.id));
  e.paradas = e.paradas.filter(q => !ids.has(q.id));
  for (const ra of e.rota?.areas || []) ra.ordem = ra.ordem.filter(id => !ids.has(id));
  for (const k of Object.keys(p) as (keyof Parada)[]) delete p[k];
  Object.assign(p, antes);
  return true;
}

// Sem prometer que a Shopee já numerou: a planilha do Marcus de 28/12 só veio numerada na segunda vez.
export function textoDaReleitura(r: Pick<ResumoPlanilha, 'semNumero' | 'numerados' | 'viraramAds' | 'doPlano'>): string {
  const p = r.doPlano;
  // com números vindos do plano, a ordem já veio dele: o pedido de baixar de novo fica para quando ele não casou nenhum
  const doPlano = !p ? '' : p.deFora ? ' O plano da gaiola ficou de fora: a planilha já tem os números de parada.'
    : !p.numeradas ? ' O plano da gaiola não tem nenhum pacote desta planilha: deve ser de outra gaiola.'
      : ` ${p.numeradas} com o número de parada do plano da gaiola.`
        + (p.foraDoPlano ? ` ${p.foraDoPlano} não estão no plano: ficam sem número.` : '')
        + (p.ambiguas ? ` ${p.ambiguas} com dois números diferentes no plano: ficam sem número.` : '');
  return doPlano + (r.semNumero && !p?.numeradas ? ' A planilha veio sem número de parada: as entregas ficam sem número, não como ADS. Se a Shopee já tiver numerado, baixe de novo e leia por cima: os números entram sem tirar nada da rota.' : '')
    + (r.numerados ? ` ${r.numerados} pacote(s) receberam o número de parada da planilha nova.` : '')
    + (r.viraramAds ? ` ${r.viraramAds} pacote(s) sem número na planilha nova, que numera as outras: são ADS.` : '');
}

export function resumoPlanilha(r: ResumoPlanilha): string {
  return `${r.novas} parada(s) da planilha${r.juntas ? `, ${r.juntas} pacote(s) somado(s) a um mesmo endereço` : ''}${r.repetidas ? `, ${r.repetidas} já existia(m)` : ''}.`
    + (r.lembradas ? ` ${r.lembradas} com a posição que você já tinha corrigido.` : '')
    + (r.confirmadas ? ` ${r.confirmadas} com endereço verificado.` : '')
    + (r.estimadas ? ` ${r.estimadas} com a porta estimada por quem administra: confira na porta.` : '')
    + (r.separadasSozinhas ? ` ${SEPARADAS_SOZINHAS(r.separadasSozinhas)}` : '')
    + (r.peloNome ? ` ${r.peloNome} com o pino na porta de um endereço sem número deste CEP com o mesmo nome: confira na porta.` : '')
    + (r.emprestadas ? ` ${r.emprestadas} sem número com o pino estimado pela porta de outro endereço sem número do CEP: confira na porta.` : '')
    + (r.sugestoes ? ` ${r.sugestoes} com sugestão de outro motorista: veja em Conferir.` : '')
    + (r.separadas ? ` ${r.separadas} endereço(s) com as entregas separadas pelo complemento, como já tinham sido separadas antes.` : '')
    + (r.xaropes ? ` ${r.xaropes} de cliente xarope: veja o pino antes de entregar.` : '')
    + (r.longe ? ` ${r.longe} com posição longe das outras entregas: ${r.noBairro === r.longe ? 'levada(s) para o bairro certo, confira no local.' : r.noBairro ? `${r.noBairro} levada(s) para o bairro certo, confira o pino das outras.` : 'confira o pino antes de sair.'}` : '')
    + (r.aproximadas ? ` ${r.aproximadas} com posição aproximada na planilha: confira o pino.` : '')
    + (r.numeros ? ` ${r.numeros} com número que não bate com a posição: confira.` : '')
    + (r.censo ? ` ${r.censo} levada(s) para a porta do censo do IBGE, longe de onde a planilha punha: confira na porta.` : '')
    + (r.longeDoCep ? ' ' + avisoLongeDoCep(r.longeDoCep) : '')
    + (r.foraDoCep ? ` ${r.foraDoCep} estava(m) longe das portas do próprio CEP: levada(s) para a porta do censo do IBGE, confira.` : '')
    + (r.genericas ? ` ${r.genericas} com um ponto que a planilha repete para bairros diferentes: ${(r.genericasNoLugar || 0) === r.genericas ? 'levada(s) para a porta do censo ou para o bairro, confira no local.' : `${r.genericasNoLugar || 0} levada(s) para a porta do censo ou para o bairro, confira o pino das outras.`}` : '')
    + (r.planilhas ? ` ${r.planilhas} planilhas na rota, cada uma com a sua cor.` : '')
    + textoDaReleitura(r)
    + (r.semPosicao ? ` ${r.semPosicao} sem posição, buscando no mapa…` : '');
}

// A entrega que o endereço de uma localização compartilhada nomeia: mesma rua e mesmo número. Sem
// número, o endereço não nomeia porta nenhuma, e o pino iria sem ele perguntar.
export function entregaDoEndereco(paradas: Parada[], endereco: string): Parada | undefined {
  const k = ruaENumero(endereco);
  if (!k.split('|')[1]) return undefined;
  return paradas.find(x => !x.entregue && ruaENumero(x.texto) === k);
}

// `doLeitor`: as linhas que a leitura de print ou vídeo trouxe (podem estar também em `linhas`).
export function adicionarLinhas(e: Estado, linhas: string[], doLeitor: string[] = [], agora = Date.now()): {novas: number; repetidas: number; arrumadas: number; coladas: Parada[]} {
  const porNumero = new Map(e.paradas.filter(x => x.ml).map(x => [x.ml!, ruaENumero(x.texto)]));
  let novas = 0, repetidas = 0, arrumadas = 0;
  const coladas: Parada[] = [];
  // Cartões iguais na mesma porta são entregas diferentes, e o leitor devolve um por cartão: a linha
  // que a leitura viu N vezes vira até N paradas. Colado ou digitado duas vezes é engano, e continua
  // uma parada só (decisão de 15/10). Já ter na rota conta: ler a mesma gravação de novo não
  // acrescenta nada.
  const chaveDaLinha = (l: string) => chaveEndereco(analisarLinha(coordenadaNoTexto(l) ? semLink(l) : l).texto);
  const naRota = new Map<string, number>(), nestas = new Map<string, number>(), lidas = new Map<string, number>();
  for (const x of e.paradas) { const k = chaveEndereco(x.texto); naRota.set(k, (naRota.get(k) || 0) + 1); }
  for (const l of doLeitor) { const k = chaveDaLinha(l); lidas.set(k, (lidas.get(k) || 0) + 1); }
  for (const l of linhas) {
    if (soLink(l)) continue;
    // Endereço colado junto com um link do mapa: a coordenada é a resposta, não um palpite a
    // conferir. O censo não tem a porta de toda rua, e o dono às vezes chega com ela na mão.
    const coord = coordenadaNoTexto(l);
    const {ml, texto, unidades, comercial} = analisarLinha(coord ? semLink(l) : l);
    if (!texto) continue;
    const chave = chaveEndereco(texto);
    const semComplemento = chave.split('|').slice(0, 2).join('|');
    // Colar a porta de uma parada que já está na lista é conserto, não parada nova. O título que o
    // Google copia vem com CEP e a linha lida do cartão fechado do Meli não vem, então a chave
    // inteira não bate — o que bate é a rua e o número. Sem isto, colar as cinco portas de uma
    // avenida criava cinco paradas a mais em vez de arrumar as cinco que já estavam lá.
    if (coord && semComplemento.replace(/\|/g, '')) {
      const mesmas = e.paradas.filter(x => !x.entregue && ruaENumero(x.texto) === semComplemento);
      if (mesmas.length) {
        for (const x of mesmas) {
          Object.assign(x, {lat: coord.lat, lng: coord.lng, precisao: 'manual',
            fonte: 'link do mapa', exibido: 'Local que você colou do mapa', candidatos: []});
          delete x.sugestao;
          coladas.push(x);
        }
        arrumadas += mesmas.length;
        continue;
      }
    }
    if (ml && porNumero.get(ml) === semComplemento) { repetidas++; continue; }
    const vez = (nestas.get(chave) || 0) + 1;
    nestas.set(chave, vez);
    if (vez > Math.max(1, lidas.get(chave) || 0) || vez <= (naRota.get(chave) || 0)) { repetidas++; continue; }
    if (ml) porNumero.set(ml, semComplemento);
    const p: Parada = {id: novoId(), area: e.areaAtual, ml, texto, unidades, comercial,
      lat: coord ? coord.lat : null, lng: coord ? coord.lng : null,
      exibido: coord ? 'Local que você colou do mapa' : '',
      precisao: coord ? 'manual' : 'pendente', fonte: coord ? 'link do mapa' : undefined,
      candidatos: [], entregue: false};
    e.paradas.push(p);
    if (coord) coladas.push(p);
    novas++;
  }
  if (novas || arrumadas) { marcarIsoladas(e.paradas); if (e.rota) envelhecer(e.rota, false); }
  if (novas) e.dia = hojeEmMaceio(agora);
  return {novas, repetidas, arrumadas, coladas};
}
