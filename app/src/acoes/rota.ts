import {haversine, longeDaPorta, NO_PINO, proximaAPe} from '../logica/geo';
import {diaCurto, oQueFazerNoDiaNovo} from '../logica/diaNovo';
import {backupRecente, CHAVES, estadoVazio, resetarDia} from '../logica/guarda';
import {aplicarGrupos, circular, gruposValidos, tirarGrupos as tirarOsGrupos} from '../logica/grupos';
import {juntarDeNovo, juntarEntregas, juntarSeparadas, novoId, separadasDoEndereco, separarEntregas, separarParada} from '../logica/importar';
import {ondeEncaixar} from '../logica/encaixar';
import {montarRota as calcularRota} from '../logica/montagem';
import {linkWaze} from '../logica/otimizacao';
import {hojeEmMaceio} from '../logica/painel';
import {CORES} from '../logica/rotulos';
import {chaveDaParada, faltaNaChave} from '../logica/texto';
import {voltarAPortaDoNumero} from '../logica/compartilhadas';
import {nomeDoPacote, tirarParaDesfazer, tirarParaEntregar, voltarAoPino} from '../logica/umPacote';
import type {Parada, Ponto} from '../logica/tipos';
import {guarda, loja, status, type Ui} from '../loja';
import {foraDaRegiao} from '../servicos/geocodificacao';
import {nuvem} from '../servicos/nuvem';
import {linhaDaRota, matriz} from '../servicos/ruas';
import {contar, desatualizarRota, e, enviarFila, fila, memoria, ui} from './base';
import {abrir, irPara, telaBase, trocar} from './navegacao';
import {pedirLinhas, SEGUE_DAQUI, seguirDaqui, voltarOrdem} from './reorganizar';
import {ARRUMAR_DE_LONGE, comMinhaPosicao, PINO_AQUI, porOPinoAqui, consultarCompartilhadas, desfazerJuntar, desfazerPorta, GPS_PASSAGEM, guardarPassagem, guardarPassagens, longeDemais, naoFoiNaPorta, portaDaEntrega} from './posicoes';
import {registrarComoFicou} from './registro';
import {aprenderEntrada} from './desvio';
import {motivoSemGps} from '../logica/semGps';

// Quando vale a posição que o mapa já vem seguindo, em vez de pedir uma nova ao GPS.
const RECENTE = 30000;
// Num computador o navegador se localiza pela rede, não por satélite, e erra quilômetros. Isso
// não é defeito nosso — calar sobre o tamanho do erro é. Recusar a posição grosseira e pedir
// outra também não resolve: vem da mesma fonte, e com a vigia ligada o pedido novo fica sem
// resposta até estourar o prazo. Então usa e diz de quanto foi o erro.
const SAIDA_RUIM = 1000;

const saidaRuim = (m: number) =>
  `A sua localização veio com ±${m >= 2000 ? Math.round(m / 100) / 10 + ' km' : m + ' m'} de margem — esse aparelho se localizou pela internet, não por satélite. Num computador é assim mesmo. No celular, ligue a localização precisa e toque em "Refazer a rota".`;

function saidaDefinida(precisao: number) {
  const m = Math.round(precisao);
  if (m > SAIDA_RUIM) {
    status(saidaRuim(m), 14000);
    return;
  }
  const naTela = !!e().rota && !ui.ocupado;
  status(naTela
    ? `Localização definida (±${m} m). A rota continua na tela; toque em "Refazer a rota" para a sequência sair daqui.`
    : `Localização definida (±${m} m).`, naTela ? 8000 : 3000);
}

// Devolve a margem da posição usada, ou null quando ela chegou tarde demais para valer.
export function gps(aindaVale: () => boolean = () => true): Promise<number | null> {
  return new Promise((ok, falha) => {
    if (!navigator.geolocation) { status('Este navegador não dá acesso ao GPS.', 3000); falha(new Error('sem GPS')); return; }
    // Com o mapa da Rota aberto a posição já está chegando sozinha: pedir de novo faz o motorista
    // esperar o GPS à toa — e, com uma vigia ligada, o pedido novo pode nem ser respondido.
    const meu = ui.euAqui;
    if (meu && Date.now() - meu.quando < RECENTE && aindaVale()) {
      e().inicio = {id: 'inicio', lat: meu.lat, lng: meu.lng, exibido: `Minha localização (±${Math.round(meu.precisao)} m)`};
      desatualizarRota();
      ui.enquadrar++;
      loja.mudou();
      saidaDefinida(meu.precisao);
      ok(meu.precisao);
      return;
    }
    status('Pegando sua localização…');
    navigator.geolocation.getCurrentPosition(pos => {
      if (!aindaVale()) {
        status('A localização chegou depois que a rota ficou pronta. Toque em "Refazer a rota" para ela sair de onde você está.', 8000);
        ok(null);
        return;
      }
      e().inicio = {id: 'inicio', lat: pos.coords.latitude, lng: pos.coords.longitude, exibido: `Minha localização (±${Math.round(pos.coords.accuracy)} m)`};
      desatualizarRota();
      ui.enquadrar++;
      loja.mudou();
      saidaDefinida(pos.coords.accuracy);
      ok(pos.coords.accuracy);
    }, err => {
      status('Não consegui o GPS: ' + motivoSemGps(err), 5000);
      falha(err);
    }, {enableHighAccuracy: true, timeout: 20000});
  });
}

const PRAZO_DO_GPS = 20000;

function comPrazo<T>(promessa: Promise<T>, ms: number): Promise<T> {
  return Promise.race([promessa, new Promise<T>((_, falha) => setTimeout(() => falha(new Error('o GPS não respondeu')), ms))]);
}

export async function montarRota() {
  if (ui.ocupado) return;
  if (!e().paradas.some(p => !p.entregue && p.lat != null)) { status('Nenhuma parada com local encontrado.', 3000); return; }
  ui.ocupado = true;
  // Refazer não pode piorar: sem rede a sequência sai em linha reta e, até aqui, não tinha volta.
  const antes = e().rota ? {rota: e().rota!, pernas: e().pernas} : null;
  // A saída é onde ele está, pega aqui na hora: não há botão para isso antes (02/10, "todas as
  // respostas são onde você está"). Margem grande avisa no fim, senão o "Rota pronta" apagava.
  // Sempre, desde 16/10 (dono): o endereço de saída digitado ficava guardado no celular e valia
  // escondido nos dias seguintes, e a tela onde se trocava ninguém usava.
  let margem: number | null = null;
  try {
    let noPrazo = true;
    try { margem = await comPrazo(gps(() => noPrazo), PRAZO_DO_GPS); } catch { noPrazo = false; e().inicio = null; }
    const ruim = margem != null && margem > SAIDA_RUIM ? ' ' + saidaRuim(Math.round(margem)) : '';
    const rota = await calcularRota(e(), {matriz, linha: linhaDaRota}, m => status(m));
    // fica registrado se a rota saiu com as ruas de verdade ou em linha reta, e por quê:
    // rota em linha reta parece rota ruim, e até agora só dava para descobrir perguntando ao motorista
    registrarComoFicou(rota.porRuas ? null : rota.motivoSemRuas || 'sem motivo anotado');
    enviarFila();
    if (antes && antes.rota.porRuas && !rota.porRuas) {
      status('Rota pronta, mas sem acesso às ruas: usei distância em linha reta. A de antes saiu pelas ruas.' + ruim, 15000, () => {
        e().rota = antes.rota;
        e().pernas = antes.pernas;
        loja.mudou();
        status('A rota de antes voltou. O tempo e a distância dela são de antes das suas correções.', 5000);
      });
    } else status((rota.porRuas ? 'Rota pronta!' : 'Rota pronta (sem acesso às ruas: usei distância aproximada).') + ruim, ruim ? 14000 : 3500);
  } catch (err) {
    // a montagem zera as pernas antes de começar: se ela falhou no meio, a rota de antes ficava
    // na tela sem os tempos de trecho. As estimativas voltam junto com ela.
    if (antes && e().rota === antes.rota) e().pernas = antes.pernas;
    status('Erro ao montar rota: ' + (err as Error).message, 5000);
  }
  ui.ocupado = false;
  // rota nova: o mapa volta a mostrar ele e a primeira entrega
  ui.seguindo = true;
  // De outra tela (Ponto de saída, Áreas), vai para a Rota. Já nela, fica onde está: a lista que
  // ele abriu enquanto a rota era refeita fechava sozinha quando ela ficava pronta.
  if (ui.tela !== 'rota') irPara('rota');
  ui.enquadrar++;
  loja.mudou();
}

// Diz se a ordem da rota mudou: refeita a partir desta entrega, ou de volta à de antes ao desfazê-la.
export function marcarEntregue(p: Parada, entregue: boolean, avisarProxima = true, comGps = true): boolean {
  // antes de marcar, que é quando dá para saber se ela era a do cartão
  const mudou = entregue ? !p.entregue && seguirDaqui(p) : !!p.entregue && voltarOrdem(p);
  p.entregue = entregue;
  p.entregueEm = entregue ? Date.now() : null;
  // Tocou em Arrumar e entregou sem tocar no mapa: o modo ficava armado, e o toque seguinte no
  // mapa, até para fechar o balão, levava o pino da entrega feita para onde o dedo caiu. Com a
  // Leudy, 29/09: a porta que o GPS guardou na entrega foi para o mato meio minuto depois.
  if (entregue && ui.posicionando === p.id) ui.posicionando = null;
  // Desfeita, por aviso ou pela lista: a porta que esperava o prazo não vai mais, e a que o
  // "aqui" marcou volta. Nesta ordem, já não entregue: a volta da posição recalcula as isoladas,
  // e parada entregue não entra na conta — o aviso de "longe" sumia de quem voltou para a lista.
  // A porta verificada de uma entrega desfeita não conta mais no topo: volta a ser uma que falta,
  // e a de cima (verPinosNovos) é que diz se o pino dela é verificado.
  if (!entregue) { fila.soltar(p.id); desfazerPorta(p); delete p.portaVerificada; }
  // um pulso curto confirma o toque sem olhar a tela; o de 200 ms é o de "próxima a pé"
  if (entregue) { try { navigator.vibrate?.(35); } catch { /* aparelho sem vibração */ } }
  loja.mudou();
  if (entregue && avisarProxima) {
    const proxima = e().rota?.areas.flatMap(a => a.ordem).map(loja.parada).find(x => x && !x.entregue && x.lat != null);
    const d = proximaAPe(p, proxima);
    // Uma mensagem só: o aviso tem uma vaga, e o do desfazer apagaria o de "dá para ir a pé".
    const aPe = d && proxima ? ` Próxima a ~${d} m: ${proxima.texto.split(',').slice(0, 2).join(',')}. Dá para ir a pé.` : '';
    status('Entregue.' + (mudou ? ' ' + SEGUE_DAQUI : '') + aPe, aPe || mudou ? 7000 : 6000, () => {
      status(desfeita('Entrega desfeita.', marcarEntregue(p, false, false, false)), 3000);
    });
    if (aPe) { try { navigator.vibrate?.(200); } catch { /* aparelho sem vibração */ } }
  }
  // por onde ele chegou, se não foi pelo fim da linha do app (044): antes de a porta andar para o GPS
  if (entregue) aprenderEntrada(p);
  if (entregue && comGps) guardarPassagem(p);
  if (p.rota && p.pacotes && p.pacotes.length) {
    fila.enfileirar({tipo: 'entregue', rota: p.rota, tns: p.pacotes, quando: entregue ? new Date(p.entregueEm!).toISOString() : null});
    enviarFila();
  }
  // a linha da ordem refeita sem rede: cada entrega é uma nova chance de ter rede
  if (entregue) void pedirLinhas();
  return mudou;
}

const desfeita = (texto: string, voltou: boolean) => texto + (voltou ? ' A ordem de antes voltou.' : '');

// Pela busca do Conferir, passado o aviso. Pergunta antes: a porta que a entrega marcou volta junto, e entregar de novo
// com o Entreguei aqui, longe da casa, marcaria a porta onde ele estiver.
export function desfazerEntrega(p: Parada) {
  if (!p.entregue) return;
  if (!confirm(`Desfazer a entrega?

${p.texto}

Se ela marcou a porta, a porta volta também.`)) return;
  status(desfeita('Entrega desfeita.', marcarEntregue(p, false, false, false)), 4000);
}

export function entregarTodas(ps: Parada[]) {
  const faltando = ps.filter(p => !p.entregue);
  if (!faltando.length) return;
  const pacotes = faltando.reduce((n, p) => n + (p.unidades || 1), 0);
  if (!confirm(`Marcar como entregue tudo desta parada?

${faltando.length} entrega(s), ${pacotes} pacote(s).`)) return;
  const mudou = faltando.map(p => marcarEntregue(p, true, false, false)).some(Boolean);
  guardarPassagens(faltando);
  status(`${faltando.length} entrega(s) marcada(s) aqui.${mudou ? ' ' + SEGUE_DAQUI : ''} Se sobrou alguma, desfaça na lista.`, 6000, () => {
    status(desfeita('Entregas desfeitas.', faltando.map(p => marcarEntregue(p, false, false, false)).some(Boolean)), 3000);
  });
}

// O botão da porta, no balão do pino. Eram dois toques em lugares diferentes — "Estou aqui" no
// cartão, "Entreguei" no outro — e cada um lia o GPS de novo: bastava a segunda leitura vir ruim
// para a porta chegar nos outros motoristas só como sugestão.
export function entregueAqui(ps: Parada[]) {
  const alvo = ps.filter(p => !p.entregue);
  if (!alvo.length) return;
  const pacotes = alvo.reduce((n, p) => n + (p.unidades || 1), 0);
  if (alvo.length > 1 && !confirm(`Marcar como entregue tudo deste endereço, com a porta aqui onde você está?

${alvo.length} entrega(s), ${pacotes} pacote(s).`)) return;
  // A entrega é fato e não espera o GPS, que parado na porta pode levar uns segundos.
  const daqui = alvo.map(p => marcarEntregue(p, true, false, false)).some(Boolean) ? ' ' + SEGUE_DAQUI : '';
  const quantas = alvo.length > 1 ? ` as ${alvo.length}` : '';
  const desfazerEntrega = () => alvo.map(p => marcarEntregue(p, false, false, false)).some(Boolean);
  const soEntregue = (motivo: string, depois = '', extra: Ui['extra'] = null) => status(`Entregue${quantas}. ${motivo} O pino ficou onde estava.${depois ? ' ' + depois : ''}${daqui}`, extra ? 12000 : 8000, () => {
    status(desfeita('Entrega desfeita.', desfazerEntrega()), 3000);
  }, extra);
  comMinhaPosicao((lat, lng, precisao) => {
    // desfeita ou resetada enquanto o GPS respondia: a porta já não é desta entrega
    const todas = alvo.filter(p => p.entregue && loja.parada(p.id) === p);
    if (!todas.length) return;
    // a do "Só hoje" foi entregue no lugar de hoje (09/12): a porta do endereço não aprende esse lugar
    const vivas = todas.filter(p => !p.soHoje);
    if (!vivas.length) { soEntregue('Só hoje em outro lugar: a porta do endereço não muda.'); return; }
    const margem = Math.round(precisao);
    // Com margem maior que a da passagem, a nuvem fica só com a correção, e correção sozinha chega
    // nos outros como sugestão. Mexer no pino assim não é o que o botão promete.
    if (precisao > GPS_PASSAGEM) { soEntregue(`O GPS está impreciso agora (±${margem} m).`); return; }
    if (foraDaRegiao({lat, lng})) { soEntregue('O GPS deu um ponto fora da região das entregas.'); return; }
    const longe = vivas.find(p => longeDaPorta(p, {lat, lng}));
    if (longe) { soEntregue(longeDemais(longe as Ponto, {lat, lng}), ARRUMAR_DE_LONGE, {rotulo: PINO_AQUI, fazer: () => porOPinoAqui(longe, lat, lng, precisao)}); return; }
    // A porta verificada que o "Porta errada" do dia tirou do lugar: a mais de NO_PINO dela, a marca de motorista
    // chega à nuvem como disputa (030) e o dono decide. Na Estrada Aguachuma, 66 (18/12), o Luan leu "porta
    // confirmada", e a porta dos outros continuou a 750 m.
    const emDisputa = nuvem.perfil?.papel !== 'admin' && vivas.some(p => p.mudanca?.precisao === 'confirmado'
      && p.mudanca.lat != null && p.mudanca.lng != null && haversine({lat: p.mudanca.lat, lng: p.mudanca.lng}, {lat, lng}) > NO_PINO);
    const {guardou, deLonge} = portaDaEntrega(vivas, lat, lng, precisao);
    // longe do pino a nuvem guarda como sugestão (043): dizer "confirmada" seria mentir
    status(`Entregue${quantas}, com a porta marcada aqui (±${margem} m).` + (!guardou
      ? ` ${faltaNaChave(vivas[0].texto)}, a porta vale só para hoje.`
      : emDisputa ? ' Vai para o dono conferir. Para os outros motoristas, a porta não muda até ele decidir.'
      : deLonge ? ' Longe do pino: vai para os outros como sugestão, até outra entrega confirmar.'
        : ' Vai para os outros motoristas como porta confirmada.') + daqui, 10000, () => {
      // desfazer a entrega volta a porta junto (desfazerPorta, em marcarEntregue)
      status(desfeita('Desfeito: a entrega voltou para a lista e o pino para onde estava.', desfazerEntrega()), 4000);
    }, {rotulo: 'Não foi na porta', fazer: () => naoFoiNaPorta(vivas)});
  }, motivo => soEntregue(`Não consegui o GPS: ${motivo}`), `Entregue${quantas}. Marcando a porta pelo GPS…${daqui}`);
}

// Os pacotes de uma parada, um por entrega (26/10): cada um com o seu Entreguei e a sua porta. A
// porta que a nuvem já guardou para o complemento de cada uma chega logo em seguida.
export async function separar(p: Parada) {
  const antes = structuredClone(p);
  const novas = separarParada(e(), p);
  if (!novas.length) return;
  const todas = [p, ...novas];
  // O cartão do pino aberto guarda os ids que tinha: as novas ficavam de fora até fechar e abrir o pino (celular de
  // teste, 22/12).
  if (ui.pino?.includes(p.id)) trocar({pino: [...ui.pino, ...novas.map(q => q.id)]});
  const onde = todas.map(q => `${q.lat},${q.lng}`);
  const juntar = () => {
    if (!juntarDeNovo(e(), p, antes, novas)) { status('Não dá para juntar de novo: uma delas já foi entregue.', 4000); return; }
    loja.mudou();
    status('Voltou a ser uma parada só.', 3000);
  };
  loja.mudou();
  // "pede pra marcar no mapa?" (dono, 26/10): o aviso diz o que dá para fazer, não pede nada
  const separada = `Separada em ${todas.length} entregas, cada uma com o seu pino. Toque no pino de uma para arrumar só ela.`;
  status(separada, 10000, juntar);
  await consultarCompartilhadas();
  const foram = todas.filter((q, i) => `${q.lat},${q.lng}` !== onde[i]).length;
  if (foram) status(`${separada} ${foram === 1 ? '1 já foi' : foram + ' já foram'} para a porta guardada do complemento.`, 10000, juntar);
}

// O ✓ de um pacote da parada juntada (João, 27/12): entrega só ele, num toque, sem Separar antes. A outra continua
// aberta, e vai para o ponto dela na planilha quando a Shopee a pôs em outra parada, longe (umPacote.ts).
export function entregarUmPacote(p: Parada, i: number) {
  const antes = structuredClone(p);
  const r = tirarParaEntregar(e(), p, i);
  if (!r) return;
  const {q, levadaM} = r;
  // O cartão fica com o que está no pino: a que foi para o ponto dela sai dele (celular de teste, 27/12: ele
  // continuava "Neste pino: 2 entregas", com ela dentro, a 423 m dali).
  if (ui.pino?.includes(p.id)) trocar({pino: [...ui.pino.filter(id => !levadaM || id !== p.id), q.id]});
  if (levadaM) desatualizarRota(true);
  const daqui = marcarEntregue(q, true, false) ? ' ' + SEGUE_DAQUI : '';
  const foi = levadaM ? ` ${maiuscula(nomeDoPacote(p))} foi para o ponto dela na planilha, a ${levadaM} m, com o pino dela.` : '';
  status(`Entregue só ${nomeDoPacote(q)}.${foi}${daqui}`, 8000, () => {
    const voltou = marcarEntregue(q, false, false, false);
    if (!voltarAoPino(e(), p, antes, q, false)) { status(desfeita('Entrega desfeita.', voltou), 3000); return; }
    if (ui.pino?.includes(q.id)) trocar({pino: [...ui.pino.filter(id => id !== q.id && id !== p.id), p.id]});
    if (levadaM) desatualizarRota(true);
    loja.mudou();
    status(desfeita('Entrega desfeita: os pacotes voltaram a ser uma parada só.', voltou), 3000);
  });
}

// O ✓ marcado de um pacote da parada entregue: o Entreguei de uma levou as duas, e só esta volta para a lista. A
// entregue continua entregue, com a porta que o "aqui" marcou.
export function desfazerUmPacote(p: Parada, i: number) {
  const antes = structuredClone(p);
  const r = tirarParaDesfazer(e(), p, i);
  if (!r) return;
  const {q, levadaM} = r;
  if (ui.pino?.includes(p.id) && !levadaM) trocar({pino: [...ui.pino, q.id]});
  const avisar = (quando: string | null) => {
    if (!q.rota || !q.pacotes?.length) return;
    fila.enfileirar({tipo: 'entregue', rota: q.rota, tns: q.pacotes, quando});
    enviarFila();
  };
  avisar(null);
  desatualizarRota(!!levadaM);
  loja.mudou();
  const foi = levadaM ? ` Foi para o ponto dela na planilha, a ${levadaM} m, com o pino dela.` : ' Ela ficou no mesmo pino.';
  status(`${maiuscula(nomeDoPacote(q))} voltou para a lista; a outra continua entregue.${foi}`, 8000, () => {
    if (!voltarAoPino(e(), p, antes, q, false)) { status('Não dá para desfazer: ela já foi entregue.', 4000); return; }
    if (ui.pino?.includes(q.id)) trocar({pino: ui.pino.filter(id => id !== q.id)});
    avisar(antes.entregueEm ? new Date(antes.entregueEm).toISOString() : null);
    desatualizarRota(!!levadaM);
    loja.mudou();
    status('Desfeito: entregue junto, como antes.', 3000);
  });
  // a porta guardada do complemento dela, se houver, chega como no Separar
  if (!levadaM) void consultarCompartilhadas().then(() => loja.mudou());
}

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// A separação sozinha do banco (046) desfeita pelo motorista: a entrega volta para a porta do número, e a nuvem tira a
// separação desta entrada para todos. Pela fila: sem sinal, vai quando a rede voltar.
export async function juntarAPortaDoNumero(p: Parada) {
  if (!confirm(`Juntar esta entrega à porta do número?

Ela volta para a porta do número, e a separação desta entrada sai para todos os motoristas.`)) return;
  const entrada = voltarAPortaDoNumero(p, q => chaveDaParada(q, e().cidade));
  if (!entrada) return;
  fila.enfileirar({tipo: 'juntarSeparada', entrada});
  enviarFila();
  desatualizarRota(true);
  loja.mudou();
  status('Juntada à porta do número. A separação desta entrada saiu para todos.', 6000);
  // A posição de antes da separação pode ser a da planilha, não a porta do número: ao ler a planilha, a entrada é
  // separada antes de as portas chegarem (celular, 24/12: o pino ficou a 320 m da porta). Com a chave do número de
  // volta, a porta dele vem da nuvem; sem rede, fica a de antes, e o cartão não diz que está na porta.
  await consultarCompartilhadas();
  loja.mudou();
}

// "Não tem a função de juntar" (dono, 23/11): as separadas abertas do número voltam a dividir a
// porta do endereço. A posição firme de uma delas (a que ele arrumou) vira a porta do endereço
// também na nuvem: na próxima planilha, arrumar uma vez vale para todas.
export function juntar(p: Parada) {
  const antes = new Map(separadasDoEndereco(e(), p).map(q => [q, structuredClone(q)]));
  const {juntadas, porta} = juntarSeparadas(e(), p);
  if (!juntadas.length) return;
  // sem o complemento, a chave da porta é a do endereço
  const foto = porta ? memoria.fotografar(porta) : null;
  const guardou = porta ? memoria.lembrar(porta) : false;
  // Com a porta, o Juntar fica gravado em cada uma: o Desfazer do cartão vale o dia todo e desfaz o Juntar inteiro
  // (dono, 23/12). Sem ela, nada mudou de lugar nem foi para a nuvem, e o cartão não tem porta para desfazer.
  const grupo = novoId();
  if (porta && porta.lat != null && porta.lng != null) {
    const j = {grupo, quando: Date.now(), porta: {lat: porta.lat, lng: porta.lng}, memoria: foto, guardou};
    for (const [q, a] of antes) {
      delete a.juntada;
      q.juntada = {...j, antes: a};
    }
  }
  desatualizarRota(!!porta);
  loja.mudou();
  const desfazer = () => {
    if (porta) { desfazerJuntar(grupo); return; }
    if (juntadas.some(q => q.entregue)) { status('Não dá para separar de novo: uma delas já foi entregue.', 4000); return; }
    for (const [q, a] of antes) {
      for (const k of Object.keys(q) as (keyof Parada)[]) delete q[k];
      Object.assign(q, a);
    }
    desatualizarRota();
    loja.mudou();
    status('Separadas de novo, cada uma com o seu pino.', 3000);
  };
  status(`Juntadas as ${juntadas.length} entregas deste endereço${!porta ? '' : porta.precisao === 'confirmado' ? ' na porta verificada de uma delas' : ' no ponto arrumado de uma delas'}. Arrumar o pino de uma agora leva todas.`
    + (guardou ? ' Esse ponto vai como porta do endereço para os outros motoristas.' : ''), 10000, desfazer);
}

// As entregas de complemento diferente do mesmo número, cada uma com o seu pino e a sua porta
// (29/10), com o mesmo aviso e o mesmo desfazer do Separar dos pacotes.
export async function separarAsEntregas(ps: Parada[]) {
  const antes = ps.map(p => structuredClone(p));
  const mudadas = separarEntregas(e(), ps);
  if (!mudadas.length) return;
  const abertas = ps.filter(p => !p.entregue);
  const onde = abertas.map(q => `${q.lat},${q.lng}`);
  const juntar = () => {
    if (!juntarEntregas(mudadas, mudadas.map(q => antes[ps.indexOf(q)]))) { status('Não dá para juntar de novo: uma delas já foi entregue.', 4000); return; }
    loja.mudou();
    status('Voltaram a dividir a porta do endereço.', 3000);
  };
  loja.mudou();
  const separadas = `Separadas em ${abertas.length} entregas, cada uma com o seu pino e a sua porta. Toque no pino de uma para arrumar só ela.`;
  status(separadas, 10000, juntar);
  await consultarCompartilhadas();
  const foram = abertas.filter((q, i) => `${q.lat},${q.lng}` !== onde[i]).length;
  if (foram) status(`${separadas} ${foram === 1 ? '1 já foi' : foram + ' já foram'} para a porta guardada do complemento.`, 10000, juntar);
}

// Do cartão da próxima vêm todas as do endereço: adiando só a primeira, o cartão voltava com o
// mesmo endereço, e "Depois" parecia não ter funcionado.
export function deixarParaDepois(...ps: Parada[]) {
  const ids = new Set(ps.map(p => p.id));
  const rota = e().rota;
  // onde cada uma estava: o desfazer devolve ao mesmo lugar da sequência, sem refazer a rota
  const lugares = new Map(rota ? rota.areas.map(ra => [ra.id, ra.ordem.flatMap((id, i) => ids.has(id) ? [[id, i] as const] : [])]) : []);
  ps.forEach(p => { p.adiada = true; });
  if (rota) for (const ra of rota.areas) ra.ordem = ra.ordem.filter(id => !ids.has(id));
  if (ui.selecionada && ids.has(ui.selecionada)) ui.selecionada = null;
  loja.mudou();
  status(`${ps.length > 1 ? `Deixadas para depois as ${ps.length}. Estão` : 'Deixada para depois. Ela está'} no fim da lista, em "Deixadas para depois", para você arrumar a localização.`, 6000, () => {
    ps.forEach(p => { p.adiada = false; });
    // "Voltar para a rota" pede Refazer; isto é desfazer um toque errado, então volta de onde saiu
    if (rota && e().rota === rota) for (const ra of rota.areas) {
      for (const [id, i] of lugares.get(ra.id) || []) if (!ra.ordem.includes(id)) ra.ordem.splice(Math.min(i, ra.ordem.length), 0, id);
    }
    loja.mudou();
    status('De volta ao mesmo lugar da sequência.', 3000);
  });
}

// Volta direto para a sequência, no trecho que falta, onde desvia menos (logica/encaixar.ts). Pedia "Refazer a rota",
// que precisa de rede: sem ele, a parada ficava fora da sequência e o cartão dava a rota por finalizada (dono, 27/12).
// A ordem continua valendo; as estimativas é que envelhecem.
export function voltarParaARota(p: Parada) {
  p.adiada = false;
  const rota = e().rota;
  const ra = rota && !rota.areas.some(a => a.ordem.includes(p.id)) && p.lat != null
    ? rota.areas.find(a => a.id === p.area) ?? rota.areas[rota.areas.length - 1] : undefined;
  if (ra) {
    const j = ondeEncaixar(ra.ordem, p, loja.parada);
    ra.ordem.splice(j, 0, p.id);
    if (ra.linhaDesde != null && j < ra.linhaDesde) ra.linhaDesde++;
    desatualizarRota();
  }
  loja.mudou();
  status(ra ? 'De volta à sequência da rota.' : 'De volta. Toque em "Refazer a rota" para ela entrar na sequência.', 4000);
}

export function resetar() {
  if (!confirm('Quer resetar mesmo?\n\nTodas as paradas e a rota de hoje serão apagadas, para você carregar a planilha, o PDF ou os prints de novo. As posições que você corrigiu continuam guardadas.')) return;
  ui.posicionando = null;
  loja.trocarEstado(resetarDia(guarda, e()));
  irPara('inicio');
  status('Rota resetada. Carregue a planilha, o PDF ou os prints. Dá para desfazer nos próximos 10 minutos.', 7000);
}

// Com entrega por fazer (dono, 26/11): o que sobra no fim costuma ser ocorrência e não vai fechar,
// e esperar não acabava a rota. Encerra do mesmo jeito, depois de dizer quantas ficam.
export function encerrarComSobras() {
  const faltam = e().paradas.filter(p => !p.entregue).length;
  if (faltam && !confirm(`${faltam === 1 ? 'Falta 1 entrega' : `Faltam ${faltam} entregas`}. Encerrar a rota mesmo assim?\n\nElas ficam como não entregues. Dá para desfazer logo depois.`)) return;
  encerrarRota();
}

// "Encerrar a rota" do cartão de fim e "Começar do zero" do dia seguinte: o reset, sem a pergunta
// do Mais, porque a rota acabou; o Desfazer fica no aviso pelo mesmo prazo do backup.
export function encerrarRota(msg = 'Rota encerrada. O celular está pronto para a rota de amanhã.') {
  ui.posicionando = null;
  loja.trocarEstado(resetarDia(guarda, e()));
  irPara('inicio');
  // desfeito, volta para a rota: na tela de começo, a rota devolvida ficava escondida
  status(msg, 10000, () => { desfazerReset(); irPara(telaBase()); });
}

// Ao abrir o app e ao voltar para ele: a rota de ontem toda feita sai sozinha; com entrega por
// fazer, o aviso do dia novo pergunta (é a tela que lê a regra, aqui só se redesenha).
export function virarODia() {
  const v = oQueFazerNoDiaNovo(e());
  if (v.acao === 'limpar') {
    contar('dia-novo-limpo');
    encerrarRota(`A rota de ${diaCurto(v.dia)} foi encerrada: todas as entregas estavam feitas.`);
  } else if (v.acao === 'perguntar') loja.mudou(false);
}

export function continuarADeOntem() {
  contar('dia-novo-continuar');
  e().dia = hojeEmMaceio();
  loja.mudou();
}

export function desfazerReset() {
  const b = backupRecente(guarda);
  if (!b) { status('O prazo para desfazer passou.', 3000); return; }
  localStorage.removeItem(CHAVES.backup);
  ui.enquadrar++;
  loja.trocarEstado(Object.assign(estadoVazio(), b.estado));
  status('Rota restaurada.', 3000);
}

export async function moverArea(id: string, delta: number) {
  const ordem = e().rota!.areas.map(ra => ra.id);
  const i = ordem.indexOf(id), j = i + delta;
  if (i < 0 || j < 0 || j >= ordem.length) return;
  [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  e().areas = ordem.map(loja.area).concat(e().areas.filter(a => !ordem.includes(a.id)));
  e().areasManual = true;
  await montarRota();
}

// Circular grupos no mapa (ideia do Luan, 16/10): um passo, que o voltar desfaz como a escolha
// dos pinos para o Maps. O mapa fica como ele deixou: ele aproximou para ver as entregas que vai
// circular. Enquadrando tudo, com a saída da rota de antes junto, o mapa afastava até elas virarem
// um pino só (dono, 16/10).
export function circularNoMapa() {
  contar('circular');
  abrir({tela: 'rota', folha: 'circular', pino: null});
}

export function fecharLaco(laco: Ponto[]) {
  const r = circular(gruposValidos(ui.grupos, loja.parada), laco, e().paradas);
  ui.grupos = r.grupos;
  if (r.aviso) status(r.aviso, 4000);
  loja.mudou(false);
}

export function desfazerLaco() {
  ui.grupos = ui.grupos.slice(0, -1);
  loja.mudou(false);
}

export async function montarPelosGrupos() {
  const grupos = gruposValidos(ui.grupos, loja.parada);
  if (!grupos.length || ui.ocupado) return;
  aplicarGrupos(e(), grupos, novoId);
  // fora do modo antes de montar: o cartão que aparece é o da próxima, já no primeiro grupo
  irPara('rota');
  loja.mudou();
  await montarRota();
}

export async function tirarGrupos() {
  if (ui.ocupado || !tirarOsGrupos(e())) return;
  loja.mudou();
  await montarRota();
}

// Melhor caminho ou a sequência das entregas (parada 1, 2, 3): escolha dele, no cartão de montar e
// na lista. Com a rota pronta, trocar já refaz: é para ver a outra ordem agora.
export async function mudarOrdem(doApp: boolean) {
  if (ui.ocupado || !!e().ordemDoApp === doApp) return;
  e().ordemDoApp = doApp;
  loja.mudou();
  if (e().rota) await montarRota();
}

// Do cartão de montar: a ordem escolhida já monta, e a rota aparece no mapa (dono, 16/10).
export async function montarCom(doApp: boolean) {
  if (ui.ocupado) return;
  e().ordemDoApp = doApp;
  loja.mudou();
  await montarRota();
}

export async function copiarRota() {
  let texto = '';
  for (const ra of e().rota!.areas) {
    const a = loja.area(ra.id);
    const ps = ra.ordem.map(loja.parada).filter((p): p is Parada => !!p && !p.entregue);
    if (!ps.length) continue;
    const emoji = (CORES.find(c => c[1] === a.cor) || ['', '', '⚪'])[2];
    texto += `${emoji} *${a.nome}*${a.prazo ? ' (até ' + a.prazo + ')' : ''}\n`;
    texto += ps.map((p, i) => `${i + 1}. ${p.ml ? '#' + p.ml + ' ' : ''}${p.texto}\n${linkWaze(p as any)}`).join('\n') + '\n\n';
  }
  try {
    await navigator.clipboard.writeText(texto.trim());
    status('Rota copiada! Cole no WhatsApp.', 3000);
  } catch {
    status('Não consegui copiar.', 3000);
  }
}
