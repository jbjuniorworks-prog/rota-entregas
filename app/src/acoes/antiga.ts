import {aplicarComentarios} from '../logica/comentarios';
import {aplicarReclamacoes, clienteDoLugar} from '../logica/reclamacoes';
import type {Parada} from '../logica/tipos';
import {loja, status, type Marca} from '../loja';
import {entregasDaRota, type DaMesmaRota, type EntregaAntiga} from '../servicos/historico';
import {haversine} from '../logica/geo';
import {clienteNuvem, nuvem} from '../servicos/nuvem';
import {contar, enviarFila, fila, ui} from './base';
import {abrir} from './navegacao';
import {comMinhaPosicao, marcarLugar} from './posicoes';

// A entrega de outro dia achada na busca do Conferir (dono, 26/11: "o conferir precisa ter como
// ver no mapa e editar, igual numa rota"; e depois "aparecer igual como se estivesse em rota:
// entregou errado, cliente xarope, comentário, pra o entregador lembrar melhor"). Ela vira uma
// parada só desta tela, com a chave do endereço fixa (`chaveCliente`): o aviso do xarope, a marca e
// o comentário da rota servem nela como estão. A porta e o resto vão pela fila, pela chave.

const marcaDa = (x: EntregaAntiga, lat: number, lng: number): Marca =>
  ({lat, lng, rotulo: x.entregueEm ? '✓' : 'E', texto: x.endereco, cor: x.entregueEm ? '#16a34a' : '#2563eb'});

// O mapa da entrega antiga: onde ela foi marcada, onde a planilha punha o pino (quando são lugares
// diferentes) e, em cinza, as outras entregas da mesma rota (dono, 29/11: "só vi a posição no pino").
const PLANILHA_A_PARTE_M = 15;
// A rota do dia só para quem administra: na rua, o mapa fica com a entrega e o ponto da planilha (dono, 30/11:
// "muito poluída"; e "o motorista que marcou errado precisa da marcação antiga para ver qual é a certa").
const doAdmin = () => nuvem.perfil?.papel === 'admin';
function marcasDaAntiga(x: EntregaAntiga, ponto: {lat: number; lng: number}, daRota: DaMesmaRota[] = []) {
  const foco: Marca[] = [marcaDa(x, ponto.lat, ponto.lng)];
  if (x.planilha && haversine(x.planilha, ponto) > PLANILHA_A_PARTE_M) {
    foco.push({lat: x.planilha.lat, lng: x.planilha.lng, rotulo: 'PL', texto: 'Onde a planilha punha o pino', cor: '#6b7280'});
  }
  if (!doAdmin()) return {pontos: foco, foco, vez: (ui.marcas?.vez || 0) + 1};
  if (x.verificada && haversine(x.verificada, ponto) > PLANILHA_A_PARTE_M) {
    foco.push({lat: x.verificada.lat, lng: x.verificada.lng, rotulo: 'V', texto: 'Porta verificada', cor: '#16a34a'});
  }
  const outras: Marca[] = daRota.filter(o => !(x.codigo && o.codigo === x.codigo)).map(o => ({
    lat: o.lat, lng: o.lng, rotulo: o.sequencia != null ? String(o.sequencia) : '·',
    texto: `${o.parada ? `P${o.parada} · ` : ''}${o.endereco}${o.entregueEm ? ` · entregue às ${new Date(o.entregueEm).toLocaleTimeString('pt-BR', {timeZone: 'America/Maceio', hour: '2-digit', minute: '2-digit'})}` : ' · não entregue'}`,
    cor: '#9ca3af',
  }));
  return {pontos: [...outras, ...foco], foco, vez: (ui.marcas?.vez || 0) + 1};
}

async function rotaDoDia(x: EntregaAntiga) {
  if (!x.rotaId || !doAdmin()) return;
  try {
    const daRota = await entregasDaRota(x.rotaId);
    // fechou ou abriu outra enquanto chegava
    if (ui.antiga !== x || !ui.marcas) return;
    const ponto = ui.marcas.foco?.[0] || x.ponto!;
    ui.rotaDaAntiga = daRota.filter(o => !(x.codigo && o.codigo === x.codigo)).length;
    ui.marcas = marcasDaAntiga(x, ponto, daRota);
    loja.mudou(false);
  } catch {
    // sem rede: fica a entrega sozinha, como antes
  }
}

export function abrirAntiga(x: EntregaAntiga) {
  if (!x.ponto) return;
  contar('antiga-mapa');
  const chave = x.chave ? clienteDoLugar(x.chave, x.endereco) : undefined;
  const p = {
    id: 'antiga', area: '', ml: null, stop: null, texto: x.endereco, bairro: x.bairro || '', lat: x.ponto.lat, lng: x.ponto.lng,
    exibido: '', precisao: 'manual', entregue: !!x.entregueEm, pacotes: x.codigo ? [x.codigo] : [], chaveCliente: chave,
  } as unknown as Parada;
  ui.antiga = x;
  ui.paradaAntiga = p;
  ui.rotaDaAntiga = null;
  ui.marcas = marcasDaAntiga(x, x.ponto);
  abrir({tela: 'antiga'});
  if (chave) void lembrar(p, chave);
  void rotaDoDia(x);
}

// O que já se sabe do endereço: o xarope e os comentários de todos. Sem rede, a tela fica sem eles.
async function lembrar(p: Parada, chave: string) {
  const c = clienteNuvem();
  if (!c) return;
  const [rs, cs] = await Promise.all([c.reclamacoes([chave]).catch(() => null), c.comentarios([chave]).catch(() => null)]);
  if (ui.paradaAntiga !== p) return;
  if (rs) aplicarReclamacoes([p], rs, () => chave);
  if (cs) aplicarComentarios([p], cs, () => chave);
  loja.mudou(false);
}

function gravarPorta(x: EntregaAntiga, chave: string, lat: number, lng: number) {
  fila.enfileirar({tipo: 'correcao', chave, lat, lng});
  enviarFila();
  if (ui.antiga === x) ui.marcas = {pontos: [marcaDa(x, lat, lng)], foco: [marcaDa(x, lat, lng)], vez: (ui.marcas?.vez || 0) + 1};
  loja.mudou(false);
}

const aviso = () => nuvem.perfil?.papel === 'admin' ? 'Passa a valer para todos os motoristas.'
  : 'Os outros motoristas recebem a sua marcação; longe de uma porta verificada, quem administra decide.';

export function marcarPortaDaAntiga() {
  const x = ui.antiga;
  if (!x?.chave) return;
  const chave = x.chave;
  contar('antiga-porta');
  marcarLugar({
    endereco: x.endereco,
    pergunta: `Marcar este ponto como a porta de ${x.endereco}?\n\n${aviso()}`,
    feito: 'Porta marcada. Vai para a nuvem assim que houver internet.',
    gravar: async (lat, lng) => gravarPorta(x, chave, lat, lng),
  });
}

// "Entregou errado?" na porta certa: uma leitura do GPS, como o "Estou aqui" da rota.
export function estouNaPortaDaAntiga() {
  const x = ui.antiga;
  if (!x?.chave || !navigator.geolocation) return;
  const chave = x.chave;
  contar('antiga-aqui');
  // com o GPS ligado em todas as telas, a leitura de agora já está aqui (como no "Estou aqui")
  comMinhaPosicao((lat, lng, accuracy) => {
    if (!confirm(`Marcar onde você está (GPS de ${Math.round(accuracy)} m) como a porta de ${x.endereco}?\n\n${aviso()}`)) { status('Nada gravado.', 3000); return; }
    gravarPorta(x, chave, +lat.toFixed(6), +lng.toFixed(6));
    status('Porta marcada onde você está. Vai para a nuvem assim que houver internet.', 6000);
  }, () => status('Não consegui a sua posição. Use "Marcar no mapa".', 6000), 'Pegando a sua posição…');
}

// O link do ponto no Google Maps, para colar no WhatsApp ou onde precisar (dono, 29/11).
export async function copiarLocalizacao(p: {lat: number; lng: number}) {
  const link = `https://www.google.com/maps?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  contar('antiga-copiar');
  try {
    await navigator.clipboard.writeText(link);
    status('Localização copiada: ' + link, 5000);
  } catch {
    // sem a área de transferência (navegador sem permissão): o link fica na tela para copiar à mão
    status('Não consegui copiar. O link: ' + link, 15000);
  }
}
