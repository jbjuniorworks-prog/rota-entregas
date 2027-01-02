import {haversine} from './geo';
import {marcarSeparada, novoId} from './importar';
import type {Estado, ItemDaParada, Parada, Ponto} from './tipos';

// Um pacote só, da parada que a planilha juntou por ter o mesmo endereço escrito (João, 27/12): a P11 e a P13 do
// mesmo número, uma com a travessa no complemento, a outra sem, viraram um pino. Ele tocou em Entreguei aqui na casa
// da P11 e entregou as duas. Para consertar eram seis toques em dois lugares: Desfazer, Separar, o ✓ de uma, e na
// outra casa o Estou aqui, que ainda mudaria a porta do número. Agora o ✓ de cada pacote entrega só ele, e no pino
// entregue desfaz só ele.

// O ponto da planilha a esta distância do pino não é a mesma casa: é o raio que a medição das planilhas reais separa
// (27/12, 121 planilhas: entre paradas diferentes da Shopee com o mesmo endereço escrito, mediana de 12 m).
export const OUTRO_LUGAR_M = 150;

export const POSICAO_DO_PACOTE = (m: number) => `Posição desta entrega na planilha: a Shopee a pôs em outra parada, a ${m} m do pino que juntava as duas`;

// Tira o pacote i da parada: ele vira uma entrega logo depois dela na sequência, no mesmo ponto. A parada fica com os
// outros, e com o id, a porta que o "aqui" marcou e o Desfazer dela: a desfeita ou entregue sozinha é a nova.
function tirar(e: Estado, p: Parada, i: number): {q: Parada; item: ItemDaParada; ficou?: ItemDaParada} | null {
  const itens = p.itens;
  if (!itens || itens.length < 2 || i < 0 || i >= itens.length) return null;
  const item = itens[i], ficam = itens.filter((_, j) => j !== i);
  // a porta marcada pelo "aqui" é da parada: na nova, o Desfazer dela tiraria a porta da que continua entregue
  const {itens: _i, reclamacoes: _r, portaAntes: _a, portaVerificada: _v, ...resto} = p;
  const q: Parada = {
    ...resto, id: novoId(), candidatos: [...p.candidatos], texto: item.texto, bairro: item.bairro ?? p.bairro, ml: item.ml,
    stop: item.stop, adicional: item.adicional, semNumero: item.semNumero, naGaiola: item.naGaiola, pacotes: item.tn ? [item.tn] : [], unidades: null, separada: true,
  };
  const primeira = ficam[0];
  Object.assign(p, {
    texto: primeira.texto, bairro: primeira.bairro ?? p.bairro, ml: primeira.ml,
    stop: ficam.find(x => x.stop)?.stop ?? null, adicional: ficam.some(x => x.adicional), semNumero: ficam.some(x => x.semNumero) || undefined,
    naGaiola: ficam.every(x => x.naGaiola) || undefined,
    pacotes: (p.pacotes || []).filter(t => t !== item.tn), unidades: ficam.length > 1 ? ficam.length : null,
  });
  if (ficam.length > 1) p.itens = ficam;
  else delete p.itens;
  e.paradas.splice(e.paradas.indexOf(p) + 1, 0, q);
  for (const ra of e.rota?.areas || []) {
    const k = ra.ordem.indexOf(p.id);
    if (k >= 0) ra.ordem.splice(k + 1, 0, q.id);
  }
  return {q, item, ...(ficam.length === 1 ? {ficou: primeira} : {})};
}

// A que continua aberta vai para o ponto dela na planilha quando a Shopee a pôs em outra parada e longe do pino: é o
// que os dados dizem dela. Sem isso, ficava na porta da outra cliente, e o Entreguei aqui de lá não existia. Como
// "manual", como o Só hoje: a porta que chega da nuvem, o censo e o bairro não a levam de volta. O pino juntado
// fica em Conferir, a um toque.
function irParaOPontoDela(aberta: Parada, item: ItemDaParada | undefined, outra: Parada): number | null {
  if (!item || item.lat == null || item.lng == null || aberta.lat == null || aberta.lng == null || aberta.itens) return null;
  const paradasDaOutra = new Set([outra.stop, ...(outra.itens || []).map(x => x.stop)].filter(Boolean));
  if (!item.stop || !paradasDaOutra.size || paradasDaOutra.has(item.stop)) return null;
  const m = Math.round(haversine(aberta as Ponto, item as Ponto));
  if (m <= OUTRO_LUGAR_M) return null;
  aberta.candidatos = [{lat: aberta.lat, lng: aberta.lng, exibido: 'O pino que juntava as duas entregas', precisao: aberta.precisao, fonte: 'original'},
    ...aberta.candidatos.filter(c => c.fonte !== 'original')];
  Object.assign(aberta, {lat: item.lat, lng: item.lng, precisao: 'manual', fonte: 'planilha', exibido: POSICAO_DO_PACOTE(m)});
  delete aberta.precisaoAntes;
  delete aberta.longeDoCep;
  return m;
}

export interface UmPacote {
  // a entrega do pacote tirado: a entregar, ou a desfeita
  q: Parada;
  // a que continua aberta foi para o ponto dela na planilha, a tantos metros
  levadaM: number | null;
}

// O ✓ de um pacote da parada aberta: ele sai para ser entregue sozinho (quem marca é a ação, com o marcarEntregue).
export function tirarParaEntregar(e: Estado, p: Parada, i: number): UmPacote | null {
  if (p.entregue) return null;
  const r = tirar(e, p, i);
  if (!r) return null;
  // a que fica aberta, sozinha, é a que pode estar em outro lugar: a porta geral não é dela se tem complemento
  if (r.ficou) marcarSeparada(p, e.cidade);
  return {q: r.q, levadaM: irParaOPontoDela(p, r.ficou, r.q)};
}

// O ✓ marcado de um pacote da parada entregue: só ele volta para a lista. A parada continua entregue, com a porta
// que o "aqui" marcou.
export function tirarParaDesfazer(e: Estado, p: Parada, i: number): UmPacote | null {
  if (!p.entregue) return null;
  const r = tirar(e, p, i);
  if (!r) return null;
  const {q} = r;
  q.entregue = false;
  q.entregueEm = null;
  marcarSeparada(q, e.cidade);
  return {q, levadaM: irParaOPontoDela(q, r.item, p)};
}


// O desfazer dos dois: o pacote volta para a parada, como ela estava. Não volta se, no meio tempo, a que saiu mudou
// de estado (entregue depois de desfeita, ou o contrário): aí o desfazer seria outra entrega.
export function voltarAoPino(e: Estado, p: Parada, antes: Parada, q: Parada, qEntregue: boolean): boolean {
  if (!!q.entregue !== qEntregue || !!p.entregue !== !!antes.entregue || !e.paradas.includes(q)) return false;
  e.paradas = e.paradas.filter(x => x !== q);
  for (const ra of e.rota?.areas || []) ra.ordem = ra.ordem.filter(id => id !== q.id);
  for (const k of Object.keys(p) as (keyof Parada)[]) delete p[k];
  Object.assign(p, antes);
  return true;
}

// "P11", ou o complemento, ou "o pacote": como a linha da lista o chama
export const nomeDoPacote = (q: Parada) => q.stop ? `a P${q.stop}` : 'o pacote';
