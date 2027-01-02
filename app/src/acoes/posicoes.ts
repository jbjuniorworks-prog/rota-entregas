import {aplicarCompartilhadas, SEPARADAS_SOZINHAS, separarAsQueMovem, type PosicaoCompartilhada} from '../logica/compartilhadas';
import {aplicarReclamacoes, chaveCliente} from '../logica/reclamacoes';
import {aplicarComentarios} from '../logica/comentarios';
import {aplicarComerciais} from '../logica/comerciais';
import {aplicarEmprestadas, chavesAntigasDasParadas, comAsSeparadasAntigas} from '../logica/portaEmprestada';
import {aplicarPeloNome, cepsParaONome} from '../logica/portaPeloNome';
import {aplicarEntradas} from '../logica/entradaDaPorta';
import {entregueLonge, haversine, longeDaPorta, marcarIsoladas, noPino, passaDaPorta} from '../logica/geo';
import type {Operacao} from '../logica/fila';
import {avisoGuardou, naEmprestada} from '../logica/memoria';
import {medidor} from '../logica/telemetria';
import {hojeEmMaceio} from '../logica/painel';
import {marcarPortasVerificadas, porQueNaoVerificou, type PacoteDaRota, type PortasDaRota} from '../logica/verificacao';
import {chaveCidade, chaveDaParada, chaveLugar, chaveRua, chaveUnidade, complementoDaParada, decompor, linkCurtoDoMapa, mesmoEndereco, nomeDoLugar, posicaoColada} from '../logica/texto';
import {entregaDoEndereco, marcarSeparada, separarParada} from '../logica/importar';
import {MESMA_PORTA} from '../logica/outraPorta';
import {CHAVES} from '../logica/guarda';
import {localDeHoje} from '../logica/localGuardado';
import {portaDesfazivel} from '../logica/desfazerPorta';
import {avisoDoMovimento, fotoDoAviso} from '../logica/avisoDaRota';
import {linkDoWhatsAppPara, mensagemPedirLocalizacao, numeroParaWhatsApp} from '../logica/telefone';
import type {Parada, PortaAntes, Ponto} from '../logica/tipos';
import {guarda, loja, MINIMIZADO, status, type Ui} from '../loja';
import {foraDaRegiao} from '../servicos/geocodificacao';
import {clienteNuvem, nuvem} from '../servicos/nuvem';
import type {ClienteNuvem} from '../logica/fila';
import {contar, desatualizarRota, e, enviarFila, ESPERA_DA_PORTA, fila, memoria, ui, voltarAvisoDaRota} from './base';
import {abrir, alturaAgora, irPara, voltar} from './navegacao';
import {cartaoAoAndar} from '../logica/seguir';
import {avisarPerto} from './aviso';
import {anotarNoCaminho, marcarNoCaminho} from './caminho';
import {vigiarCaminho} from './desvio';
import {ordemAoVivo} from './reorganizar';
import {revisaoComercial} from './comerciais';
import {motivoSemGps} from '../logica/semGps';

export async function consultarCompartilhadas(): Promise<{confirmadas: number; sugestoes: number; minhas: number; lembradasVerificadas: number; estimadas: number; separadasSozinhas: number; emprestadas: number; peloNome: number; xaropes: number}> {
  const vazia = () => ({confirmadas: 0, sugestoes: 0, minhas: 0, lembradasVerificadas: 0, estimadas: 0, separadasSozinhas: 0, emprestadas: 0, peloNome: 0, xaropes: 0});
  const saida = vazia();
  const c = clienteNuvem();
  if (!c) return saida;
  // A resposta só vale para o dia de quem perguntou (revisão de 07/11): se a conta trocou, ou o
  // estado inteiro (resetar a rota, desfazer o reset), ela é descartada sem tocar na tela.
  const geracao = loja.geracao;
  const valeAinda = () => loja.geracao === geracao && c.vale();
  const chaveDe = (p: Parada) => chaveDaParada(p, e().cidade);
  const chaves = [...new Set(e().paradas.filter(p => !p.entregue).map(chaveDe).filter((k): k is string => !!k))];
  if (!chaves.length) return saida;
  // as chaves de S/N de antes de 21/12, só para estimar (portaEmprestada.ts)
  const antigas = chavesAntigasDasParadas(e().paradas, e().cidade);
  let comPorta: Set<string> | null = null;
  try {
    const todas = await medidor.medir('banco', () => c.posicoes([...new Set([...chaves, ...antigas])]));
    if (!valeAinda()) return vazia();
    const r = comAsSeparadasAntigas(e().paradas, todas, chaveDe, e().cidade);
    comPorta = new Set(r.map(x => x.chave_lugar));
    Object.assign(saida, aplicarCompartilhadas(e().paradas, r, chaveDe));
    saida.emprestadas = aplicarEmprestadas(e().paradas, r, chaveDe, e().cidade).noPino;
    if (saida.confirmadas || saida.minhas || saida.estimadas || saida.separadasSozinhas || saida.emprestadas) desatualizarRota();
    // o que a barra oferecia acabou de entrar
    ui.pinosNovos = null;
  } catch { /* sem rede ou sem a migração: ficam as posições que já estavam */ }
  if (!valeAinda()) return vazia();
  // O número com o nome de um S/N do CEP (portaPeloNome.ts). Separada: sem a 045 rodada ela falha calada, e o resto
  // chega mesmo assim. Só depois das portas próprias: a que tem porta não entra.
  try {
    const ceps = comPorta ? cepsParaONome(e().paradas, comPorta, chaveDe, e().cidade) : [];
    if (comPorta && ceps.length) {
      const sn = await medidor.medir('banco', () => c.portasSemNumero(ceps));
      if (!valeAinda()) return vazia();
      saida.peloNome = aplicarPeloNome(e().paradas, sn, comPorta, chaveDe, e().cidade);
      if (saida.peloNome) desatualizarRota();
    }
  } catch { /* sem a 045 ou sem rede: nenhuma vai pelo nome, e o resto segue */ }
  if (!valeAinda()) return vazia();
  // Separada da de cima: sem a 018 rodada ela falha, e as posições têm de chegar mesmo assim.
  // Chave própria: num condomínio a reclamação é do apartamento, não do prédio.
  const clienteDe = (p: Parada) => chaveCliente(p.texto, p.bairro, e().cidade);
  try {
    const clientes = [...new Set(e().paradas.filter(p => !p.entregue).map(clienteDe).filter((k): k is string => !!k))];
    if (clientes.length) {
      const r = await medidor.medir('banco', () => c.reclamacoes(clientes));
      if (!valeAinda()) return vazia();
      saida.xaropes = aplicarReclamacoes(e().paradas, r, clienteDe);
    }
  } catch { /* sem a 018 ou sem rede: sem os xaropes, e o resto segue */ }
  if (!valeAinda()) return vazia();
  // Separada também: sem a 031 rodada ela falha, e o resto chega mesmo assim. As entregues entram:
  // o pino delas continua no mapa e tem de continuar quadrado. O endereço que ele tocar enquanto a
  // consulta vai fica como ele deixou: a resposta é de antes do toque.
  try {
    const todas = [...new Set(e().paradas.map(clienteDe).filter((k): k is string => !!k))];
    if (todas.length) {
      const antes = new Map(todas.map(k => [k, revisaoComercial(k)]));
      const r = await medidor.medir('banco', () => c.comerciais(todas));
      if (!valeAinda()) return vazia();
      const tocadas = new Set(todas.filter(k => revisaoComercial(k) !== antes.get(k)));
      aplicarComerciais(e().paradas, r, clienteDe, fila.comerciais(), new Set(todas), tocadas);
    }
  } catch { /* sem a 031 ou sem rede: sem os comerciais, e o resto segue */ }
  if (!valeAinda()) return vazia();
  // Os comentários do lugar (034), pela mesma chave do xarope. Por último: posta antes do comercial,
  // ela atrasava aquela consulta, e o teste do envio preso em A → B → A (comercial.spec) falhou 3 de 3.
  // Separada: sem a 034 rodada ela falha calada. As entregues entram: o comentário serve a quem volta lá.
  try {
    const clientes = [...new Set(e().paradas.map(clienteDe).filter((k): k is string => !!k))];
    if (clientes.length) {
      const r = await medidor.medir('banco', () => c.comentarios(clientes));
      if (!valeAinda()) return vazia();
      aplicarComentarios(e().paradas, r, clienteDe);
    }
  } catch { /* sem a 034 ou sem rede: sem os comentários, e o resto segue */ }
  if (!valeAinda()) return vazia();
  // A entrada da porta (044), pela chave da porta. Separada: sem a 044 rodada ela falha calada. A rota não é
  // refeita por isso (a ordem mudaria no meio da rua): o caminho até a próxima é pedido de novo, já até a entrada.
  try {
    const r = await medidor.medir('banco', () => c.entradas(chaves));
    if (!valeAinda()) return vazia();
    if (aplicarEntradas(e().paradas, r, chaveDe)) { ui.desvio = null; ui.manobras = null; }
  } catch { /* sem a 044 ou sem rede: sem as entradas, e o resto segue */ }
  if (!valeAinda()) return vazia();
  loja.mudou();
  return saida;
}

// "Se está verificado, já deveria estar separadas" e "o que adiantou ele corrigir o pino?" (dono,
// 26/10): a planilha nova juntava de novo o que o Pedro tinha separado e arrumado. Porta com o
// complemento na chave só existe porque alguém separou aquele endereço, então qualquer uma
// (verificada, sugestão ou a dele mesmo) basta para a parada chegar separada. A porta de cada uma
// segue a regra de sempre. Os condomínios não entram: ninguém separa apartamento por apartamento.
// O mesmo para as entregas de complemento diferente do mesmo número, que a planilha não junta
// (29/10): a que tem porta no seu complemento chega separada, e deixa a porta geral para as outras.
const doItem = (p: Parada, it: {texto: string; bairro?: string}) => chaveDaParada({texto: it.texto, bairro: it.bairro ?? p.bairro, separada: true}, e().cidade);
const geral = (p: Parada) => chaveLugar(p.texto, p.bairro, e().cidade);
const proprias = (p: Parada) => p.itens!.map(it => doItem(p, it)).filter((k): k is string => !!k && k !== geral(p));
const daSolta = (p: Parada) => { const k = doItem(p, p); return k && k !== geral(p) ? k : null; };
const juntada = (p: Parada) => (p.itens?.length || 0) > 1;

// As abertas cujo complemento tem porta na nuvem: as juntadas, a separar em pacotes, e as soltas, a marcar como
// separadas. `portas` são as dos complementos que separam. Sem rede, a exceção sobe.
async function conhecidasParaSeparar(c: ClienteNuvem): Promise<{juntadas: Parada[]; sozinhas: Parada[]; portas: PosicaoCompartilhada[]}> {
  const nada = {juntadas: [], sozinhas: [], portas: []};
  const abertas = e().paradas.filter(p => !p.entregue);
  const juntadas = abertas.filter(juntada);
  const soltas = abertas.filter(p => !p.separada && !juntada(p));
  const chaves = [...new Set([...juntadas.flatMap(proprias), ...soltas.map(daSolta).filter((k): k is string => !!k)])];
  if (!chaves.length) return nada;
  const gerais = [...new Set([...juntadas, ...soltas].map(geral).filter((k): k is string => !!k))];
  const portas = new Map((await c.posicoes([...chaves, ...gerais])).map(r => [r.chave_lugar, r]));
  // A porta do complemento no mesmo lugar que a do endereço não separa nada (dono, 23/11: 21 das 38
  // portas de complemento do banco; o condomínio arrumado apartamento por apartamento voltava em
  // pinos separados no mesmo ponto).
  const separa = (p: Parada, k: string | null) => {
    const porta = k ? portas.get(k) : undefined, doEndereco = portas.get(geral(p) || '');
    return !!porta && (!doEndereco || haversine(porta, doEndereco) > MESMA_PORTA);
  };
  const usadas = new Set<string>();
  const separar = juntadas.filter(p => {
    const ks = proprias(p).filter(k => separa(p, k));
    for (const k of ks) usadas.add(k);
    return ks.length > 0;
  });
  const sozinhas = soltas.filter(p => {
    const k = daSolta(p);
    if (!k || !separa(p, k)) return false;
    usadas.add(k);
    return true;
  });
  return {juntadas: separar, sozinhas, portas: [...usadas].map(k => portas.get(k)!)};
}

function separarConhecidas(juntadas: Parada[], sozinhas: Parada[]): number {
  for (const p of juntadas) separarParada(e(), p);
  for (const p of sozinhas) marcarSeparada(p, e().cidade);
  return juntadas.length + new Set(sozinhas.map(geral)).size;
}

export async function separarAsConhecidas(): Promise<number> {
  const c = clienteNuvem();
  if (!c) return 0;
  let s;
  try { s = await conhecidasParaSeparar(c); } catch { return 0; }
  const n = separarConhecidas(s.juntadas, s.sozinhas);
  if (n) loja.mudou();
  return n;
}

// As portas da nuvem só chegavam ao ler planilha, buscar ou entrar na conta. Em 13/10 o dono
// arrumou no computador um condomínio que a planilha pôs a 4 km, e o Luan, com a rota carregada
// antes, ia lá sem saber. Agora o app pergunta ao abrir e ao voltar para a tela, como faz com a
// versão nova; o que mexe em pino espera ele tocar em Atualizar.
const PINOS_DE_NOVO = 60000;
let pinosPerguntados = 0;
// As portas da barra que ele fechou no ×: a barra não tinha como sair sem Atualizar e ficou mais de 5 min em cima
// do mapa (celular de teste, 21/12). Fechada, ela só volta com outra porta.
let pinosDispensados = '';
const assinaturaDosPinos = (n: NonNullable<typeof ui.pinosNovos>) =>
  [...n.resultados.map(r => r.chave_lugar), ...(n.separar || [])].sort().join(',');

export async function verPinosNovos() {
  if (!navigator.onLine || Date.now() - pinosPerguntados < PINOS_DE_NOVO) return;
  const c = clienteNuvem();
  if (!c) return;
  const chaveDe = (p: Parada) => chaveDaParada(p, e().cidade);
  const chaves = [...new Set(e().paradas.filter(p => !p.entregue).map(chaveDe).filter((k): k is string => !!k))];
  if (!chaves.length) return;
  pinosPerguntados = Date.now();
  // a separada de antes de 21/12 de um S/N vale como a de hoje; a geral antiga só estima, e não vem por aqui
  const antigas = chavesAntigasDasParadas(e().paradas, e().cidade);
  let resultados;
  try { resultados = comAsSeparadasAntigas(e().paradas, await c.posicoes([...new Set([...chaves, ...antigas])]), chaveDe, e().cidade); } catch { return; }
  const {movem, ficam, entregas} = separarAsQueMovem(e().paradas, resultados, chaveDe);
  if (ficam.length) aplicarCompartilhadas(e().paradas, ficam, chaveDe);
  // Dono, 06/12: a porta de um complemento separada depois da rota carregada (o Admin, ou outro motorista no
  // "Só esta entrada") só chegava na planilha seguinte, e o pino ficava na porta do número, de outro cliente,
  // a 3,4 km. Ela vem pela mesma barra: a entrega é separada e o pino vai para a porta dela quando ele toca em
  // Atualizar. Só a porta verificada, ou a dele: é o que a barra promete.
  let sep: Awaited<ReturnType<typeof conhecidasParaSeparar>> = {juntadas: [], sozinhas: [], portas: []};
  try { sep = await conhecidasParaSeparar(c); } catch { /* sem a nuvem, ninguém é separado: a barra só não oferece */ }
  const firmes = new Set(sep.portas.filter(r => r.situacao === 'confirmado' || r.minha).map(r => r.chave_lugar));
  const separar = [...sep.juntadas.filter(p => proprias(p).some(k => firmes.has(k))), ...sep.sozinhas.filter(p => firmes.has(daSolta(p)!))];
  const novos = movem.length || separar.length ? {
    resultados: [...movem, ...sep.portas.filter(r => firmes.has(r.chave_lugar))], entregas: entregas + separar.length,
    separar: separar.map(p => p.id),
  } : null;
  ui.pinosNovos = novos && assinaturaDosPinos(novos) !== pinosDispensados ? novos : null;
  loja.mudou(ficam.length > 0);
}

// O "13/45 verificados" da tela dos pinos (dono, 15/11): a porta da entrega só fica verificada na
// nuvem depois que a marca sobe (10 min, o prazo do Desfazer), e a de cima só pergunta pelas que
// faltam. Esta pergunta pelas entregues ainda sem porta verificada: ao abrir, ao voltar para a
// tela e a cada 3 min com ela aberta (acoes/conta.ts).
export const VERIFICADAS_DE_NOVO = 60000;
let verificadasPerguntadas = 0;

export async function conferirVerificadas() {
  if (!navigator.onLine || document.visibilityState === 'hidden' || Date.now() - verificadasPerguntadas < VERIFICADAS_DE_NOVO) return;
  const c = clienteNuvem();
  if (!c) return;
  const chaveDe = (p: Parada) => chaveDaParada(p, e().cidade);
  const alvo = e().paradas.filter(p => p.entregue && p.precisao !== 'confirmado' && !p.portaVerificada);
  const chaves = [...new Set(alvo.map(chaveDe).filter((k): k is string => !!k))];
  if (!chaves.length) return;
  verificadasPerguntadas = Date.now();
  let resultados;
  try { resultados = await c.posicoes(chaves); } catch { return; }
  const confirmadas = new Set(resultados.filter(r => r.situacao === 'confirmado').map(r => r.chave_lugar));
  if (marcarPortasVerificadas(e().paradas, confirmadas, chaveDe)) loja.mudou();
}

export function dispensarPinosNovos() {
  if (!ui.pinosNovos) return;
  contar('pinos-novos-fechar');
  pinosDispensados = assinaturaDosPinos(ui.pinosNovos);
  ui.pinosNovos = null;
  loja.mudou(false);
}

export function atualizarPinos() {
  const novos = ui.pinosNovos;
  if (!novos) return;
  contar('pinos-novos-atualizar');
  const chaveDe = (p: Parada) => chaveDaParada(p, e().cidade);
  // separadas antes: a chave delas passa a ser a do complemento, que é a da porta nova
  const aSeparar = (novos.separar || []).map(id => loja.parada(id)).filter((p): p is Parada => !!p && !p.entregue);
  separarConhecidas(aSeparar.filter(juntada), aSeparar.filter(p => !juntada(p) && !p.separada));
  const r = aplicarCompartilhadas(e().paradas, novos.resultados, chaveDe);
  const movidas = r.confirmadas + r.minhas + r.estimadas + r.separadasSozinhas;
  ui.pinosNovos = null;
  if (movidas) desatualizarRota();
  loja.mudou();
  status(movidas
    ? `${movidas === 1 ? '1 pino foi' : movidas + ' pinos foram'} para ${r.estimadas === movidas ? 'a porta estimada por quem administra' : r.separadasSozinhas === movidas ? 'a porta da própria entrada' : 'o endereço verificado'}.${e().rota ? ' A ordem da rota não mudou: refaça quando quiser.' : ''}`
    : 'Os pinos já estavam atualizados.', 6000);
}

export function avisoCompartilhadas(r: {confirmadas: number; sugestoes: number; minhas?: number; estimadas?: number; separadasSozinhas?: number; xaropes?: number}): string {
  return (r.confirmadas ? ` ${r.confirmadas} com endereço verificado.` : '')
    + (r.estimadas ? ` ${r.estimadas} com a porta estimada por quem administra: confira na porta.` : '')
    + (r.separadasSozinhas ? ` ${SEPARADAS_SOZINHAS(r.separadasSozinhas)}` : '')
    + (r.minhas ? ` ${r.minhas} com a posição que você mesmo já arrumou.` : '')
    + (r.sugestoes ? ` ${r.sugestoes} com sugestão de outro motorista: veja em Conferir.` : '')
    + (r.xaropes ? ` ${r.xaropes} de cliente xarope: veja o pino antes de entregar.` : '');
}

export function usarSugestao(p: Parada) {
  const s = p.sugestao;
  if (!s) return;
  corrigirPosicao(p, s.lat, s.lng, 'Local do outro motorista usado');
}

export const GPS_PASSAGEM = 40;

function opDoLugar(p: Parada, lat: number, lng: number): Operacao | null {
  const n = nomeDoLugar(p.texto, p.bairro), cidade = chaveCidade(e().cidade);
  if (!n || !cidade) return null;
  return {
    tipo: 'lugar', nomeChave: n.chave, nome: n.nome, cidade,
    lat: +lat.toFixed(6), lng: +lng.toFixed(6), endereco: p.texto.slice(0, 300),
  };
}

export function guardarNome(p: Parada, lat: number, lng: number) {
  const op = opDoLugar(p, lat, lng);
  if (op) fila.enfileirar(op);
}

// `seguia` é o pino de antes de qualquer mudança: é ele que diz se a entrega foi "no pino". No pino da porta emprestada
// de outro S/N (portaEmprestada.ts) a passagem vai, mas não como "no pino": essa sozinha verificaria a porta, e o pino
// estava ali por empréstimo. Com outra entrega no mesmo ponto, ela verifica.
type Seguia = {lat?: number | null; lng?: number | null; precisao?: string};
function opDaPassagem(p: Parada, chave: string, lat: number, lng: number, precisao: number, seguia: Seguia): Operacao {
  const rua = decompor(p.texto).rua;
  // a entrada com complemento que entregou na porta do número: o banco a separa sozinho se ela voltar ao mesmo lugar (046)
  const entrada = !p.separada ? daSolta(p) : null;
  return {
    ...(entrada && entrada.startsWith(chave + '|') ? {chaveEntrada: entrada} : {}),
    tipo: 'observacao', chave, lat: +lat.toFixed(6), lng: +lng.toFixed(6), precisao: Math.round(precisao),
    endereco: p.texto.slice(0, 300), rua: rua.slice(0, 200), ruaChave: chaveRua(rua).slice(0, 200),
    ...(seguia.precisao !== 'emprestada' && noPino(seguia, {lat, lng}) ? {noPino: true} : {}),
  };
}

// A passagem e o lugar de uma entrega esperam o prazo de desfazer antes de entrar na fila.
function segurarPorta(p: Parada, chave: string, lat: number, lng: number, precisao: number, seguia: Seguia) {
  const lugar = opDoLugar(p, lat, lng);
  fila.segurar(p.id, [opDaPassagem(p, chave, lat, lng, precisao, seguia), ...(lugar ? [lugar] : [])], Date.now() + ESPERA_DA_PORTA);
}

export function guardarPassagens(ps: Parada[]) {
  // a do "Só hoje" foi entregue em outro lugar: a passagem levaria esse lugar para a porta do endereço
  const alvos = ps.filter(p => !p.soHoje).map(p => ({p, chave: chaveDaParada(p, e().cidade)})).filter((x): x is {p: Parada; chave: string} => !!x.chave);
  if (!alvos.length) return;
  // Pela mesma porta do "Estou aqui": com o mapa da Rota aberto o GPS já está sendo seguido, e um
  // pedido novo pode ficar sem resposta até estourar o prazo. Pedindo sempre de novo, a passagem
  // de quem entregava com o mapa aberto se perdia calada — achado no teste do "no pino", 28/09.
  // Sem aviso de "Pegando sua localização": o da próxima entrega é que importa agora.
  comMinhaPosicao((lat, lng, precisao) => {
    if (precisao > GPS_PASSAGEM || foraDaRegiao({lat, lng})) return;
    // desfeita enquanto o GPS respondia: não há porta desta entrega para guardar
    // longe demais do pino, o GPS não é a porta: a entrega vale, a passagem não (26/10)
    for (const {p, chave} of alvos) if (p.entregue && loja.parada(p.id) === p && !longeDaPorta(p, {lat, lng})) segurarPorta(p, chave, lat, lng, precisao, p);
    enviarFila();
  }, () => {}, '');
}

export const guardarPassagem = (p: Parada) => guardarPassagens([p]);

// Pedido deles, 28/09: porta confirmada só se arruma de propósito. E não é só o toque errado
// com a mão ocupada: a correção nova de um motorista substitui a anterior dele na nuvem, então
// quem confirmou a porta na entrega e depois arruma sem querer tira a confirmação de todo mundo.
// Cliente que se muda não passa por aqui: o endereço novo é outra chave e chega sem confirmação
// (lembrete do Luan). Arrumar uma confirmada é só para porta que está errada.
// Desde 25/11 o "Porta errada? Estou aqui" fica no próprio cartão ("você percebe o trabalho que é
// pra arrumar um pino?", dono, na rua): antes era só por Conferir endereços, com busca digitada.
// Esta pergunta é o que separa o toque de propósito do toque errado, e por isso é curta: é lida de
// capacete. A correção da conta admin passa na frente de todas na nuvem (`posicoes_com`, 017); a
// de um motorista longe da porta verificada vai para a disputa do Admin.
export function podeMexer(p: Parada): boolean {
  if (p.precisao !== 'confirmado') return true;
  const admin = nuvem.perfil?.papel === 'admin';
  return confirm(`Mudar a porta verificada de ${p.texto.split(',').slice(0, 2).join(',')}?

${admin ? 'Passa a valer para todos os motoristas.' : 'Quem administra vai ver a mudança.'}`);
}

// Arrumar é no mapa: de outra tela (a Conferir, o ponto de chegada, a lista), vai para ele, e
// marcado ou cancelado, volta sozinho para onde estava, para seguir conferindo a próxima. Só se
// ainda estiver no passo que abriu: quem já voltou sozinho levaria um voltar a mais.
let voltarDe = -1;

export function posicionar(alvo: string) {
  const p = alvo === 'fim' || ui.posicionando === alvo ? null : loja.parada(alvo);
  if (p && !podeMexer(p)) return;
  ui.posicionando = ui.posicionando === alvo ? null : alvo;
  // o mapa vai até o pino que se arruma: com o painel fora, ele pode estar em qualquer canto (ou fora) da tela
  if (ui.posicionando && p && p.lat != null && p.lng != null) irAoPino(p.id);
  // O aviso de "toque no mapa" sai do próprio ui.posicionando (main.tsx), e fica enquanto o modo
  // estiver armado: como aviso de 4 s, o modo continuava valendo sem nada na tela.
  voltarDe = -1;
  if (ui.posicionando && (ui.tela !== 'rota' || ui.folha === 'lista')) {
    abrir({tela: 'rota', pino: null, folha: 'proxima'});
    voltarDe = alturaAgora();
  } else loja.mudou(false);
}

// sem mudar o zoom: ele pode ter aproximado para achar a casa. Ao terminar, quem põe o pino acima do cartão que volta é
// o Mapa (mostrarPinoAberto).
function irAoPino(id: string) {
  ui.focar = {id, vez: (ui.focar?.vez || 0) + 1, noZoom: true};
}

function terminouDePosicionar() {
  const ali = voltarDe === alturaAgora();
  voltarDe = -1;
  if (ali) voltar();
}

export function pararDePosicionar() {
  ui.posicionando = null;
  ui.ondeEstou = null;
  loja.mudou(false);
  terminouDePosicionar();
}

// "Marcar como admin" (15/10): a porta de um endereço sem ter a parada no celular. O toque é no
// mapa do próprio Admin.
export function marcarLugar(alvo: NonNullable<typeof ui.marcandoLugar>) {
  ui.marcandoLugar = alvo;
  loja.mudou(false);
}

export function pararDeMarcarLugar() {
  ui.marcandoLugar = null;
  loja.mudou(false);
}

async function gravarLugar(lat: number, lng: number) {
  const alvo = ui.marcandoLugar;
  // desarma antes de perguntar: o segundo toque no mapa não grava de novo
  ui.marcandoLugar = null;
  loja.mudou(false);
  if (!alvo) return;
  if (!confirm(alvo.pergunta || `Gravar este ponto como a porta de ${alvo.endereco}?\n\nPassa a valer para todos os motoristas, na frente das entregas e das marcações de antes.`)) {
    status('Nada gravado.', 3000);
    return;
  }
  try {
    // quem grava pode dar o aviso dele (o Desfazer do Admin); sem ele, o de sempre
    const aviso = await alvo.gravar(+lat.toFixed(6), +lng.toFixed(6));
    if (aviso) { aviso(); return; }
    status(alvo.feito || 'Porta gravada: vale para todos os motoristas. Os celulares recebem ao abrir o app ou voltar para ele.', 6000);
  } catch (err) {
    status('Não gravou: ' + (err as Error).message, 6000);
  }
}

export function tocouNoMapa(lat: number, lng: number) {
  if (ui.marcandoLugar) { gravarLugar(lat, lng); return; }
  const alvo = ui.posicionando;
  if (!alvo) return;
  ui.posicionando = null;
  // o toque no mapa escolhe o ponto, mesmo com o do "Onde estou" à vista
  ui.ondeEstou = null;
  if (alvo === 'fim') {
    e().fim = {id: 'fim', lat, lng, exibido: 'Local marcado no mapa'};
    desatualizarRota();
    loja.mudou();
    status('Ponto final definido. ' + (e().rota ? 'Toque em "Refazer a rota" para a sequência terminar por aqui.' : 'Toque em "Montar a rota".'), 4000);
    terminouDePosicionar();
    return;
  }
  const p = loja.parada(alvo);
  if (!p) return;
  moverPino(p, lat, lng, 'Local definido', 'Posição marcada no mapa');
  terminouDePosicionar();
}

// "Uma forma mais rápida de arrumar assim" (dono, 28/10, com o link que o cliente da Curva do Rio
// mandou): o link copiado no WhatsApp leva o pino direto, sem procurar o lugar no mapa. Só existia
// no Editar da Conferir, e quase ninguém chegava lá. Lê o que ele copiou; sem permissão ou sem link
// copiado, pede para colar.
async function posicaoDoLink(): Promise<Ponto | null> {
  let copiado = '';
  try { copiado = await navigator.clipboard.readText(); } catch { /* sem permissão de ler o copiado: pede para colar */ }
  let lido = await lerLinkDoMapa(copiado);
  if (lido.tipo === 'nada') lido = await lerLinkDoMapa(prompt('Cole aqui o link do mapa:'));
  if (lido.tipo === 'posicao') return {lat: lido.lat, lng: lido.lng};
  if (lido.tipo === 'sem posicao') status(lido.aviso, 10000);
  return null;
}

const SEM_POSICAO = 'Esse link não traz a posição. No Maps, toque e segure no lugar e copie os números que aparecem, ou toque aqui no mapa, no lugar certo.';
const CURTO_SEM_SINAL = 'Sem sinal para abrir o link do Maps. Tente de novo com sinal, ou toque aqui no mapa, no lugar certo.';
// O link curto de endereço de casa leva só o endereço e o código do lugar no Google, e nem a página
// final traz a posição (medido em 12/11 com dois links antigos de rota; os de comércio trazem). O
// banco não tem de onde tirar: o caminho é o mesmo do link longo sem posição.
const CURTO_SEM_POSICAO = 'Esse link do Maps não traz a posição. No Maps, toque e segure no ponto do cliente e copie os números que aparecem, ou toque aqui no mapa, no lugar certo.';
const ABRINDO = 'Abrindo o link do Maps…';

// "Tem que usar os dois, a versão curta e a longa" (dono, 28/10). O longo traz a posição e serve
// sem sinal. O curto, que é o que o Compartilhar do Maps manda, só diz onde é depois de aberto, e o
// celular não consegue abrir: o navegador não deixa ler o destino de link de outro site. Quem abre
// é o banco (027), e o que ele devolve passa pela mesma leitura do longo.
export async function lerLinkDoMapa(texto: string | null): Promise<{tipo: 'posicao'; lat: number; lng: number} | {tipo: 'sem posicao'; aviso: string} | {tipo: 'nada'}> {
  const lido = posicaoColada(texto);
  if (lido.tipo !== 'link sem posicao') return lido;
  const curto = linkCurtoDoMapa(texto || '');
  if (!curto) return {tipo: 'sem posicao', aviso: SEM_POSICAO};
  const c = clienteNuvem();
  if (!c) return {tipo: 'sem posicao', aviso: CURTO_SEM_SINAL};
  status(ABRINDO);
  let aberto: ReturnType<typeof posicaoColada> = {tipo: 'nada'};
  try { aberto = posicaoColada(await c.abrirLinkDoMapa(curto)); } catch { /* o link curto não abriu: cai no aviso de sem posição */ }
  if (ui.aviso === ABRINDO) status('');
  return aberto.tipo === 'posicao' ? aberto : {tipo: 'sem posicao', aviso: CURTO_SEM_POSICAO};
}

// Um link velho esquecido na área de transferência levaria o pino para o lugar de outra entrega.
// Até 3 km é ajuste de porta; mais longe, ele confirma.
function linkLonge(p: Parada, ali: Ponto): boolean {
  if (p.lat == null || p.lng == null) return false;
  const metros = haversine(p as Ponto, ali);
  return passaDaPorta(metros) && !confirm(`O link fica a ${(metros / 1000).toFixed(1).replace('.', ',')} km do pino de agora.\n\nLevar o pino para lá?`);
}

async function linkPara(p: Parada): Promise<Ponto | null> {
  const ali = await posicaoDoLink();
  return !ali || linkLonge(p, ali) ? null : ali;
}

const levarAoLink = (p: Parada, ali: Ponto) => moverPino(p, ali.lat, ali.lng, 'Pino no local do link', 'Local do link do mapa');

// Do cartão da próxima, sem passar pelo Arrumar.
export async function colarLinkDoMapa(p: Parada) {
  contar('colar-link');
  if (!podeMexer(p)) return;
  const ali = await linkPara(p);
  if (!ali) return;
  levarAoLink(p, ali);
  focar(p.id);
}

// Da faixa do Arrumar o pino: no lugar de tocar no mapa. O podeMexer já foi perguntado ao armar.
// Sem link, o modo continua armado: ele ainda pode tocar no mapa ou cancelar.
export async function colarLinkNoArrumar() {
  contar('colar-link');
  const p = ui.posicionando && ui.posicionando !== 'fim' ? loja.parada(ui.posicionando) : null;
  if (!p) return;
  const ali = await linkPara(p);
  // o toque no mapa pode ter resolvido enquanto ele colava
  if (!ali || ui.posicionando !== p.id) return;
  // como o toque no mapa: desarma antes de mexer, e o desenho que sai já é sem a faixa
  ui.posicionando = null;
  levarAoLink(p, ali);
  terminouDePosicionar();
}

// "Eles recebem assim pelo WhatsApp" (dono, 28/10): a localização do cliente, compartilhada para o
// app. Ela não diz de qual entrega é; a faixa mostra as que faltam, da mais perto para a mais longe.
export function escolherEntregaDoLocal(ali: Ponto) {
  ui.localRecebido = ali;
  loja.mudou(false);
}

export function esquecerLocalRecebido() {
  ui.localRecebido = null;
  loja.mudou(false);
}

export function levarAoLocalRecebido(p: Parada) {
  const ali = ui.localRecebido;
  ui.localRecebido = null;
  loja.mudou(false);
  if (ali) levarAoLocal(p, ali);
}

// Escolhida na faixa, ou nomeada pelo endereço que veio junto com a localização.
export function levarAoLocal(p: Parada, ali: Ponto) {
  contar('local-recebido');
  if (!vaiPerguntarSoHoje(p, ali) && !podeMexer(p)) return;
  moverPino(p, ali.lat, ali.lng, 'Pino no local recebido', 'Local recebido pelo Compartilhar');
  focar(p.id);
}

// A localização que chegou antes da rota (12/11): fica no aparelho, só a última, até a rota entrar.
export function guardarLocalSemRota(ali: Ponto, endereco: string | null) {
  guarda.gravar(CHAVES.localGuardado, {lat: ali.lat, lng: ali.lng, endereco, quando: Date.now()});
}

// Com entrega por fazer, a guardada vira o que viraria se tivesse chegado agora: o pino da entrega
// que o endereço nomeia, ou a pergunta "É de qual entrega?". A de outro dia é jogada fora.
export function oferecerLocalGuardado() {
  const bruto = guarda.ler<unknown>(CHAVES.localGuardado, null);
  if (!bruto) return;
  const g = localDeHoje(bruto);
  if (!g) { guarda.gravar(CHAVES.localGuardado, null); return; }
  if (!e().paradas.some(p => !p.entregue)) return;
  guarda.gravar(CHAVES.localGuardado, null);
  const ali = {lat: g.lat, lng: g.lng};
  const dela = g.endereco ? entregaDoEndereco(e().paradas, g.endereco) : undefined;
  if (dela) levarAoLocal(dela, ali);
  else escolherEntregaDoLocal(ali);
}

// Da faixa do "Marcar como admin": a porta de todos no ponto do link, com a mesma pergunta do toque.
export async function colarLinkNoLugar() {
  contar('colar-link');
  const ali = await posicaoDoLink();
  if (ali) await gravarLugar(ali.lat, ali.lng);
}

// O desfazer de 10 s da escolha entre as posições encontradas (Conferir). Não é porta marcada: fica
// só neste celular, e por isso não ganhou o Desfazer do cartão de 25/11.
function prepararDesfazer(p: Parada): () => void {
  const antes = {lat: p.lat, lng: p.lng, precisao: p.precisao, precisaoAntes: p.precisaoAntes, exibido: p.exibido};
  const foto = memoria.fotografar(p);
  return () => {
    if (foto && p.lat != null && p.lng != null) {
      fila.desfazerCorrecao(foto.chave, +p.lat.toFixed(6), +p.lng.toFixed(6));
      memoria.restaurar(foto);
      enviarFila();
    }
    Object.assign(p, antes);
    if (p.adiada) marcarIsoladas(e().paradas);
    else desatualizarRota();
    loja.mudou();
    status('Posição anterior de volta.', 3000);
  };
}

// O que havia antes de o celular mudar a porta, gravado na própria parada: o Desfazer do aviso de
// 10 s e o do cartão, que vale o dia todo (dono, 25/11: "às vezes o cliente fala depois que é uma
// localização errada"), são o mesmo. Tirado antes de qualquer `lembrar`: as entregas do mesmo
// endereço dividem a mesma memória, e a foto tem de ser a de antes do toque.
function guardarMudanca(p: Parada, porta: Ponto, grupo: string, quando: number) {
  p.mudanca = {
    lat: p.lat, lng: p.lng, exibido: p.exibido, precisao: p.precisao, precisaoAntes: p.precisaoAntes, fonte: p.fonte,
    ...(p.sugestao ? {sugestao: p.sugestao} : {}), porta, memoria: memoria.fotografar(p), quando, grupo,
  };
}

// A porta marcada sai da fila, ou da nuvem se já tinha subido, e o pino volta. Sem rede, o pedido
// de apagar espera na fila como qualquer outro: o desfazer não depende de sinal.
function voltarDaPorta(p: Parada, a: PortaAntes) {
  if (a.memoria) {
    fila.desfazerCorrecao(a.memoria.chave, +a.porta.lat.toFixed(6), +a.porta.lng.toFixed(6));
    memoria.restaurar(a.memoria);
  }
  Object.assign(p, {lat: a.lat, lng: a.lng, exibido: a.exibido, precisao: a.precisao, precisaoAntes: a.precisaoAntes, fonte: a.fonte},
    a.sugestao ? {sugestao: a.sugestao} : {});
}

// Volta as entregas que mudaram no mesmo toque desta, as que ainda estão onde o toque pôs.
function desfazerMudanca(p: Parada): number {
  const grupo = p.mudanca?.grupo;
  if (!grupo) return 0;
  const juntas = e().paradas.filter(q => q.mudanca?.grupo === grupo && portaDesfazivel(q)?.de === 'mudanca');
  const aviso = juntas[0]?.mudanca?.aviso;
  for (const q of juntas) {
    voltarDaPorta(q, q.mudanca!);
    delete q.mudanca;
  }
  if (!juntas.length) return 0;
  enviarFila();
  if (juntas.some(q => q.adiada)) marcarIsoladas(e().paradas);
  else voltarAvisoDaRota(aviso);
  loja.mudou();
  return juntas.length;
}

// O Desfazer do cartão (25/11): a porta que este celular marcou hoje volta para onde estava. A
// entrega fica: o cliente que diz depois que o lugar está errado não desfaz a entrega.
export function desfazerAPorta(ps: Parada[]) {
  const vivas = ps.filter(p => portaDesfazivel(p));
  const juntada = ps.find(p => portaDesfazivel(p, undefined, e().paradas)?.de === 'juntar');
  if (juntada) { desfazerOJuntarPeloCartao(juntada); return; }
  if (!vivas.length) return;
  const onde = vivas[0].texto.split(',').slice(0, 2).join(',');
  const soPino = vivas.every(p => portaDesfazivel(p)?.soNestaRota);
  if (!confirm(soPino ? `Voltar o pino de ${onde} para onde estava antes?` : `Desfazer a porta que você marcou em ${onde}?

O pino volta para onde estava antes.`)) return;
  voltarPortas(vivas);
  status('Pino de volta para onde estava antes.', 4000);
}

// Depois de Juntar (celular de teste, 22/12), o do cartão desfazia só a porta de uma: as outras ficavam no ponto juntado
// e a porta do endereço continuava indo para os outros motoristas. O dono (23/12): desfaz o Juntar inteiro, como o
// Desfazer do aviso, e a pergunta diz isso.
function desfazerOJuntarPeloCartao(p: Parada) {
  const {grupo, guardou} = p.juntada!;
  const n = e().paradas.filter(q => q.juntada?.grupo === grupo).length;
  const onde = p.texto.split(',').slice(0, 2).join(',');
  if (!confirm(`Desfazer o Juntar das ${n} entregas de ${onde}?

Elas voltam a ficar separadas, cada uma no pino de antes${guardou ? ', e a porta do endereço sai para os outros motoristas' : ''}.`)) return;
  desfazerJuntar(grupo);
}

// O Desfazer do aviso do Juntar e o do cartão: cada uma volta a ser como era antes, e a porta do endereço que o Juntar
// mandou sai da fila, ou da nuvem se já tinha subido.
export function desfazerJuntar(grupo: string) {
  const juntadas = e().paradas.filter(q => q.juntada?.grupo === grupo);
  if (!juntadas.length) return;
  if (juntadas.some(q => q.entregue)) { status('Não dá para separar de novo: uma delas já foi entregue.', 4000); return; }
  const {porta, memoria: foto} = juntadas[0].juntada!;
  if (foto) {
    fila.desfazerCorrecao(foto.chave, +porta.lat.toFixed(6), +porta.lng.toFixed(6));
    memoria.restaurar(foto);
    enviarFila();
  }
  for (const q of juntadas) {
    const a = q.juntada!.antes;
    for (const k of Object.keys(q) as (keyof Parada)[]) delete q[k];
    Object.assign(q, a);
  }
  desatualizarRota();
  loja.mudou();
  status('Separadas de novo, cada uma com o seu pino.', 3000);
}

// "Não foi na porta" (26/11): logo depois do Entreguei aqui, na mensagem. O toque já diz o que ele
// quer: sem pergunta. A entrega fica; só a porta sai, como no "Desfazer a porta".
export function naoFoiNaPorta(ps: Parada[]) {
  const vivas = ps.filter(p => portaDesfazivel(p));
  if (!vivas.length) return;
  contar('nao-foi-na-porta');
  voltarPortas(vivas);
  status('Entregue, sem marcar a porta: o pino voltou para onde estava.', 4000);
}

function voltarPortas(vivas: Parada[]) {
  for (const p of vivas) {
    const d = portaDesfazivel(p);
    if (d?.de === 'mudanca') desfazerMudanca(p);
    else if (d?.de === 'entrega') {
      desfazerPorta(p);
      // a verificação que a nuvem deu era desta porta, que saiu
      delete p.portaVerificada;
    }
  }
  enviarFila();
  loja.mudou();
}

const JUNTO_DAQUI = 300;
const COLAR_ATE = 25;
// pino que andou mais do que isto não é ajuste de porta: a sequência pode ter deixado de valer
const MUDOU_MUITO = 300;
const CONFIAVEL: ReadonlySet<string> = new Set(['manual', 'lembrado', 'confirmado']);

export function irmasDoMesmoEndereco(p: Parada): Parada[] {
  if (p.lat == null || p.lng == null) return [];
  // separada, irmã é só a de mesmo complemento: levar as outras junto desfaria o que ele separou
  const mesmo = p.separada
    ? (q: Parada) => chaveDaParada(q, e().cidade) === chaveDaParada(p, e().cidade)
    : (q: Parada) => mesmoEndereco([q.texto, p.texto]);
  return e().paradas.filter(q => q !== p && !q.entregue && q.lat != null && q.lng != null
    && mesmo(q) && haversine(q as Ponto, p as Ponto) <= JUNTO_DAQUI);
}

// Duas entregas de endereços diferentes que já estão no mesmo pino não têm o que juntar: quem
// mexe numa delas está separando as duas. Perguntar "virarem uma parada só" ali é o contrário do
// que ele pediu — e prendia o par, porque a zero metro a pergunta voltava a cada tentativa.
const JA_NO_MESMO_PINO = 5;

export function vizinhaJaMarcada(p: Parada, lat: number, lng: number): {q: Parada; metros: number; forte: boolean} | null {
  const empilhada = (q: Parada) => p.lat != null && p.lng != null && haversine(p as Ponto, q as Ponto) <= JA_NO_MESMO_PINO;
  const perto = e().paradas
    .filter(q => q !== p && !q.entregue && q.lat != null && q.lng != null
      && !mesmoEndereco([q.texto, p.texto]) && !empilhada(q))
    .map(q => ({q, metros: haversine({lat, lng}, q as Ponto), forte: CONFIAVEL.has(q.precisao)}))
    .filter(x => x.metros > 0 && x.metros <= COLAR_ATE)
    .sort((a, b) => a.metros - b.metros);
  return perto[0] || null;
}

export function corrigirPosicao(p: Parada, lat: number, lng: number, prefixo = 'Local corrigido', exibido = 'Posição marcada no mapa', extra: Ui['extra'] = null) {
  const vizinha = vizinhaJaMarcada(p, lat, lng);
  const daVizinha = vizinha ? vizinha.q.texto.split(',').slice(0, 3).join(',') : '';
  const juntas: Parada[] = [];
  if (vizinha && vizinha.forte && confirm(`Tem outra entrega já marcada a ${Math.round(vizinha.metros)} m daqui:

${daVizinha}

Pôr esta no mesmo ponto, para as duas virarem uma parada só?`)) {
    lat = vizinha.q.lat!;
    lng = vizinha.q.lng!;
  } else if (vizinha && !vizinha.forte && confirm(`Tem outra entrega a ${Math.round(vizinha.metros)} m daqui, ainda no lugar que veio da planilha:

${daVizinha}

Levar as duas para o ponto que você marcou, para virarem uma parada só?`)) {
    juntas.push(vizinha.q);
  }
  const irmas = irmasDoMesmoEndereco(p);
  if (irmas.length && confirm(`Outras ${irmas.length} entrega(s) deste mesmo endereço estão no lugar antigo.

Levar todas para o ponto novo junto com esta?`)) juntas.push(...irmas);
  const longe = [p, ...juntas].some(x => x.lat != null && x.lng != null && haversine(x as Ponto, {lat, lng}) > MUDOU_MUITO);
  const foto = fotoDoAviso(e().rota);
  const quando = Date.now();
  for (const x of [p, ...juntas]) guardarMudanca(x, {lat, lng}, `${quando}-${p.id}`, quando);
  const desfazer = () => { if (desfazerMudanca(p)) status('Posição anterior de volta.', 3000); };
  let guardou = false;
  for (const x of [p, ...juntas]) {
    delete x.sugestao;
    Object.assign(x, {lat, lng, precisao: 'manual', exibido, fonte: 'motorista'});
    const guardouEsta = memoria.lembrar(x);
    guardou = guardouEsta || guardou;
    // Sem porta guardada não há o que apagar na nuvem: o desfazer só volta o pino (21/12, celular de teste: o
    // "Desfazer a porta" mandava apagar uma marca que nunca subiu, e o cartão dizia "Porta marcada por você").
    if (!guardouEsta && x.mudanca) Object.assign(x.mudanca, {memoria: null, soNestaRota: true});
    // no ponto da porta emprestada, nem o nome do lugar aprende ali (memoria.ts, naEmprestada)
    if (!naEmprestada(x)) guardarNome(x, lat, lng);
  }
  if (p.adiada) marcarIsoladas(e().paradas);
  else {
    desatualizarRota(longe);
    const aviso = avisoDoMovimento(foto, e().rota);
    if (aviso) for (const x of [p, ...juntas]) if (x.mudanca) x.mudanca.aviso = aviso;
  }
  loja.mudou();
  const quantas = juntas.length ? ` (${juntas.length + 1} entregas deste endereço)` : '';
  // A que não estava na ordem (sem local até agora, ou chegada depois de montar) continua fora dela: a rota refeita
  // sozinha só olha os pinos que já estão na rota (logica/reorganizar.ts). Dizer que a sequência está de pé enganava.
  const r = e().rota;
  const foraDaOrdem = !!r && !r.areas.some(a => a.ordem.includes(p.id));
  const depois = p.adiada ? ' Quando quiser, toque em "Voltar para a rota".'
    : foraDaOrdem ? ' Ela ainda está fora da rota: refaça a rota para ela entrar.'
    : r ? ' A sequência continua de pé: só o tempo e a distância ficaram velhos.'
    : prefixo === 'Local corrigido' ? ' Monte a rota de novo.' : '';
  status(prefixo + quantas + avisoGuardou(guardou, p) + depois, 10000, desfazer, extra);
}

// "Só esta entrega, hoje" (dono, 09/12: "uma cliente me mandou a localização do trabalho dela"). Levar o pino até lá
// passava pelo corrigirPosicao, que guarda o ponto como a porta do endereço: o próximo pacote da casa ia para o
// trabalho. Longe assim de uma porta verificada, o app pergunta. Medido em 09/12 nas marcas de 21/09 a 09/12: a 300 m
// ou mais, uns 5 por semana na frota toda; abaixo disso é o ajuste de portão de todo dia, e fica sem pergunta.
export const OUTRO_LUGAR = 300;

// Os caminhos em que o motorista leva o pino passam por aqui. O "Usar a do outro motorista" e a resposta "O endereço
// todo é aqui" vão direto para o corrigirPosicao: ali a escolha já foi feita.
export function moverPino(p: Parada, lat: number, lng: number, prefixo: string, exibido: string, extra: Ui['extra'] = null) {
  if (p.soHoje) { levarSoHoje(p, lat, lng, exibido); return; }
  if (vaiPerguntarSoHoje(p, {lat, lng})) {
    status('');
    ui.soHoje = {id: p.id, lat, lng, metros: Math.round(haversine(p as Ponto, {lat, lng})), prefixo, exibido};
    loja.mudou(false);
    return;
  }
  corrigirPosicao(p, lat, lng, prefixo, exibido, extra);
}

// A pergunta da tela já diz que a porta é verificada e quem vai ver a mudança: o "Mudar a porta verificada?" do
// navegador antes dela seria a mesma pergunta duas vezes.
export const vaiPerguntarSoHoje = (p: Parada, ali: Ponto) => !p.soHoje && p.precisao === 'confirmado'
  && p.lat != null && p.lng != null && haversine(p as Ponto, ali) >= OUTRO_LUGAR;

function respondeuSoHoje() {
  const q = ui.soHoje;
  ui.soHoje = null;
  const p = q && loja.parada(q.id);
  if (!p) loja.mudou(false);
  return q && p ? {q, p} : null;
}

export function soHojeAqui() {
  const r = respondeuSoHoje();
  if (!r) return;
  contar('so-hoje');
  const chave = chaveDaParada(r.p, e().cidade);
  if (chave) {
    fila.enfileirar({tipo: 'soHoje', id: crypto.randomUUID(), chave, unidade: chaveUnidade(r.p.texto), metros: r.q.metros});
    enviarFila();
  }
  levarSoHoje(r.p, r.q.lat, r.q.lng, r.q.exibido);
}

export function mudarAPortaDoEndereco() {
  const r = respondeuSoHoje();
  if (r) corrigirPosicao(r.p, r.q.lat, r.q.lng, r.q.prefixo, r.q.exibido);
}

export function cancelarSoHoje() {
  ui.soHoje = null;
  status('Pino não alterado.', 3000);
  loja.mudou(false);
}

// Só esta parada: as irmãs do endereço são outros apartamentos e outras pessoas, e o trabalho é só desta cliente.
// Nada vai para a memória nem para a nuvem como porta.
function levarSoHoje(p: Parada, lat: number, lng: number, exibido: string) {
  if (!p.soHoje) p.soHoje = {lat: p.lat, lng: p.lng, exibido: p.exibido, precisao: p.precisao, ...(p.fonte ? {fonte: p.fonte} : {})};
  const foto = fotoDoAviso(e().rota);
  Object.assign(p, {lat, lng, precisao: 'manual', exibido: `Só hoje: ${exibido}`, fonte: 'motorista'});
  desatualizarRota(true);
  const aviso = avisoDoMovimento(foto, e().rota);
  loja.mudou();
  const desfazer = () => {
    const a = p.soHoje;
    if (!a || loja.parada(p.id) !== p || p.entregue) return;
    delete p.soHoje;
    Object.assign(p, a);
    if (!a.fonte) delete p.fonte;
    // o aviso de rota velha volta a como estava antes deste movimento, como no Desfazer da porta (#226)
    voltarAvisoDaRota(aviso);
    loja.mudou();
    status('Pino de volta na porta do endereço.', 3000);
  };
  status(`Só hoje: esta entrega vai para o lugar novo. A porta de ${p.texto.split(',').slice(0, 2).join(',').trim()} continua a mesma.`, 10000, desfazer);
}

export const GPS_PRECISO = 50;

// Na porta, posição de dez segundos atrás ainda é a porta. Mais velha que isso, não.
const NA_PORTA = 10000;

// O GPS longe demais do pino (26/10): o aviso diz quanto, e o caminho para arrumar de onde ele está.
// No cartão da próxima não há "Arrumar o pino": ele mora no cartão do pino.
export const longeDemais = (p: Ponto, gps: Ponto) =>
  `Você está a ${(haversine(p, gps) / 1000).toFixed(1).replace('.', ',')} km do pino, longe demais para ser a porta.`;
// João, 30/11 (vídeo, "tentando arrumar um pino e não consegue"): na porta, com o pino da planilha a 6,5 km,
// o "Entreguei aqui" entregou e deixou o pino lá, e ele levou 20 s arrastando o mapa até onde estava. A
// régua dos 3 km continua (é o caso do Pedro na base, 26/10): o que muda é que ele pode dizer, num toque, que
// está na porta. O botão pergunta, com a distância.
export const PINO_AQUI = 'Pôr o pino aqui';
export const ARRUMAR_DE_LONGE = `Se você está na porta desta entrega, toque em "${PINO_AQUI}".`;

export function porOPinoAqui(p: Parada, lat: number, lng: number, precisao: number) {
  if (!loja.parada(p.id)) return;
  // Dono, 06/12: a porta verificada do número era de outro cliente, a 3,4 km, e este botão só perguntava "Mudar a
  // porta verificada?". A marca dele foi para a porta do número e levou junto a do outro cliente. Com complemento,
  // a mesma pergunta de perto: qual porta ele está marcando.
  const complemento = complementoNaVerificada(p);
  if (complemento) { perguntarQualPorta(p, lat, lng, precisao, complemento); return; }
  // longe da porta verificada, a pergunta do Só hoje mostra a distância e tem o Cancelar: as duas caixas antes dela, não
  if (vaiPerguntarSoHoje(p, {lat, lng})) { moverPino(p, lat, lng, 'Local definido', `Sua localização na porta (±${Math.round(precisao)} m)`); return; }
  if (!podeMexer(p)) return;
  const curto = p.texto.split(',').slice(0, 2).join(',');
  const longe = p.lat != null && p.lng != null ? ` O pino está a ${(haversine(p as Ponto, {lat, lng}) / 1000).toFixed(1).replace('.', ',')} km daqui.` : '';
  if (!confirm(`Pôr o pino de ${curto} aqui onde você está?${longe}

Use só se você está na porta desta entrega.`)) {
    status('Pino não alterado.', 3000);
    return;
  }
  corrigirPosicao(p, lat, lng, 'Local definido', `Sua localização na porta (±${Math.round(precisao)} m)`);
}

// "Onde estou", na faixa do "Arrumar o pino". Gravava no toque (30/11); em 21/12, no celular de teste, um toque que
// mirava o alto do mapa caiu nele e gravou a porta no GPS, a 7 km do endereço. Agora ele só leva o mapa ao GPS e mostra
// o ponto; quem grava é o "Pôr aqui", com o ponto e a distância na tela. Medido antes: de 30/11 a 21/12, nenhum
// motorista usou o botão, então o segundo toque não pesa na rua.
export function arrumarOndeEstou() {
  const alvo = ui.posicionando;
  const p = alvo && alvo !== 'fim' ? loja.parada(alvo) : null;
  if (!p) return;
  contar('arrumar-onde-estou');
  comMinhaPosicao((lat, lng, precisao) => {
    if (ui.posicionando !== alvo) return;
    status('');
    ui.ondeEstou = {id: p.id, lat, lng, precisao, vez: (ui.ondeEstou?.vez || 0) + 1};
    loja.mudou(false);
  });
}

export function porOndeEstou() {
  const q = ui.ondeEstou;
  const p = q && ui.posicionando === q.id ? loja.parada(q.id) : null;
  if (!q || !p) return;
  contar('por-onde-estou');
  const margem = Math.round(q.precisao);
  if (margem > GPS_PRECISO && !confirm(`O GPS está impreciso agora (±${margem} m). Pôr o pino aqui mesmo assim?`)) { status('Pino não alterado.', 3000); return; }
  ui.ondeEstou = null;
  ui.posicionando = null;
  moverPino(p, q.lat, q.lng, 'Local definido', `Sua localização na porta (±${margem} m)`);
  terminouDePosicionar();
}

function marcarNaPorta(p: Parada, lat: number, lng: number, precisao: number, perguntarSoHoje = true) {
  // o "Estou aqui" também leva o pino para o GPS: da base, levava para a base. Na porta
  // verificada o cartão não tem "Arrumar o pino": o caminho de longe é o "Marcar no mapa".
  if (longeDaPorta(p, {lat, lng})) {
    status(`${longeDemais(p as Ponto, {lat, lng})} O pino ficou onde estava. ${ARRUMAR_DE_LONGE}`, 10000, null,
      {rotulo: PINO_AQUI, fazer: () => porOPinoAqui(p, lat, lng, precisao)});
    return;
  }
  const margem = Math.round(precisao);
  if (margem > GPS_PRECISO && !confirm(`O GPS está impreciso agora (±${margem} m). Usar mesmo assim como posição desta entrega?

Se puder, espere uns segundos ao ar livre e tente de novo.`)) {
    status('Posição não alterada.', 3000);
    return;
  }
  (perguntarSoHoje ? moverPino : corrigirPosicao)(p, lat, lng, 'Local corrigido pela sua localização', `Sua localização na porta (±${margem} m)`);
}

export function comMinhaPosicao(
  usar: (lat: number, lng: number, precisao: number) => void,
  semGps: (motivo: string) => void = motivo => status('Não consegui o GPS: ' + motivo, 5000),
  esperando = 'Pegando sua localização…',
) {
  // Com o mapa da Rota aberto a posição já vem chegando sozinha: aproveitar a que acabou de
  // chegar poupa o motorista de esperar o GPS de novo na porta — e, com uma vigia ligada, um
  // pedido novo pode ficar sem resposta até estourar o prazo.
  const meu = ui.euAqui;
  if (meu && Date.now() - meu.quando < NA_PORTA) { usar(meu.lat, meu.lng, meu.precisao); return; }
  if (!navigator.geolocation) { semGps('este navegador não dá acesso ao GPS.'); return; }
  if (esperando) status(esperando);
  navigator.geolocation.getCurrentPosition(
    pos => usar(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy),
    err => semGps(motivoSemGps(err)),
    {enableHighAccuracy: true, timeout: 20000, maximumAge: 0});
}

// Pedir a localização ao cliente pelo WhatsApp (logica/telefone.ts). O número que ele copiou do app da Shopee
// aparece já na caixa, para ele conferir: um número velho na área de transferência levaria a mensagem a
// outro cliente. Ele não é guardado.
export async function pedirLocalizacao(p: Parada) {
  contar('pedir-localizacao');
  let copiado = '';
  try { copiado = await navigator.clipboard.readText(); } catch { /* sem permissão de ler o copiado: a pergunta vem sem sugestão */ }
  const sugestao = numeroParaWhatsApp(copiado) ? copiado.trim() : '';
  const digitado = prompt('Número do cliente (copie do app da Shopee):', sugestao);
  if (digitado == null) return;
  const numero = numeroParaWhatsApp(digitado);
  if (!numero) { status('Não reconheci esse número. Confira os dígitos, com o DDD.', 6000); return; }
  window.open(linkDoWhatsAppPara(numero, mensagemPedirLocalizacao(p.texto)), '_blank', 'noopener');
  status('Quando o cliente mandar a localização, use o Compartilhar do WhatsApp para mandar ao app, ou copie o link e toque em "Colar link do mapa".', 10000);
}

// "Separa a porta/pino" na rua (dono, 01/12, na Rua Recanto Evangélico, 30): a porta verificada do número era a de
// outro cliente ("próximo ao bar do china", certa), e a entrega dele ("casa de esquina rosa salmão") era 96 m
// adiante. O "Porta errada? Estou aqui" trocava a porta do número para todos. Aqui, como o "Separar como outra
// porta" do Admin: a entrada do complemento ganha a porta onde ele está, e a do número fica.
export function outraPortaAqui(p: Parada) {
  const complemento = complementoDaParada(p.texto, p.bairro, e().cidade);
  if (!complemento) { status('Esta entrega não tem complemento: não há outra porta para separar.', 5000); return; }
  if (!confirm(`Separar como outra porta?

A entrada "${complemento}" de ${enderecoCurto(p)} passa a ter a porta onde você está. A porta verificada do número continua a mesma, para os outros clientes.`)) return;
  comMinhaPosicao((lat, lng, precisao) => separarAqui(p, complemento, lat, lng, precisao, 'outra-porta-aqui'));
}

// "Cliente diferente com o mesmo número mas não apareceu a opção de registrar novo cliente pra ele" (Luan, 16/12,
// José Faustino 65): quem percebe é depois de entregar, e a entregue não tinha nada para separar. Só onde a porta
// era a verificada do número, com complemento: sem porta verificada, a da entrega já é a do número. Verificada antes
// do "Porta errada" do dia, que é como ele a muda (`mudanca`), ou do Entreguei aqui (`portaAntes`).
export const podeSerOutroCliente = (p: Parada) => p.entregue && !p.separada
  && [p.precisao, p.mudanca?.precisao, p.portaAntes?.precisao].includes('confirmado') && !!complementoDaParada(p.texto, p.bairro, e().cidade);

// A porta que a entrega marcou no número sai (a do outro cliente volta para todos) e a entrada ganha a dela onde
// ele está, como no "Separar aqui" do cartão por entregar.
export function eraOutroCliente(p: Parada) {
  const complemento = complementoDaParada(p.texto, p.bairro, e().cidade);
  if (!complemento || !confirm(`Era outro cliente?

A entrada "${complemento}" de ${enderecoCurto(p)} passa a ter a porta onde você está. A porta verificada do número continua a do outro cliente.`)) return;
  comMinhaPosicao((lat, lng, precisao) => {
    if (loja.parada(p.id) !== p || p.separada || !gpsServeParaSeparar(precisao)) return;
    if (portaDesfazivel(p)) voltarPortas([p]);
    separarJa(p, complemento, lat, lng, precisao, 'outro-cliente-entregue');
  });
}

const enderecoCurto = (p: Parada) => p.texto.split(',').slice(0, 2).join(',').trim();

// A porta do complemento onde ele está, pela chave CEP|número|complemento: a nuvem não tem porta verificada
// nela, então a marca vale sem disputa, e a do número fica para os outros clientes. A próxima planilha com
// esse complemento já chega separada (separarAsConhecidas).
function separarAqui(p: Parada, complemento: string, lat: number, lng: number, precisao: number, botao: string) {
  if (gpsServeParaSeparar(precisao)) separarJa(p, complemento, lat, lng, precisao, botao);
}

function gpsServeParaSeparar(precisao: number) {
  const margem = Math.round(precisao);
  if (margem <= GPS_PRECISO || confirm(`O GPS está impreciso agora (±${margem} m). Separar aqui mesmo assim?`)) return true;
  status('Porta não separada.', 3000);
  return false;
}

function separarJa(p: Parada, complemento: string, lat: number, lng: number, precisao: number, botao: string) {
  marcarSeparada(p, e().cidade);
  contar(botao);
  portaDaEntrega([p], lat, lng, precisao, false);
  status(`Separada: a entrada "${complemento}" tem a porta dela, aqui. A porta de ${enderecoCurto(p)} continua a mesma para os outros clientes.`, 8000);
}

// Dono, 05/12: "não foi lido o resto do endereço da pessoa pra diferenciar dos pinos verificados". Na porta
// verificada do número que era de outro cliente, o "Porta errada? Estou aqui" só sabia trocar a do número, e
// com a conta de motorista isso vira disputa no Admin; o "Separar aqui" do cartão não foi usado nenhuma vez.
// Na porta verificada, com complemento, a mais de 30 m dela (até ali a nuvem a trata como a mesma porta), ele
// diz qual porta está marcando. Sem complemento, perto da porta, ou longe demais para ser a porta: como antes.
const complementoNaVerificada = (p: Parada) => p.precisao === 'confirmado' && !p.separada && p.lat != null && p.lng != null
  ? complementoDaParada(p.texto, p.bairro, e().cidade) : '';

function perguntarQualPorta(p: Parada, lat: number, lng: number, precisao: number, complemento: string) {
  status('');
  ui.qualPorta = {id: p.id, lat, lng, precisao, metros: Math.round(haversine(p as Ponto, {lat, lng})), complemento};
  loja.mudou(false);
}

export function estouAqui(p: Parada) {
  const complemento = complementoNaVerificada(p);
  if (!complemento) {
    if (!podeMexer(p)) return;
    comMinhaPosicao((lat, lng, precisao) => marcarNaPorta(p, lat, lng, precisao));
    return;
  }
  comMinhaPosicao((lat, lng, precisao) => {
    if (loja.parada(p.id) !== p) return;
    const metros = haversine(p as Ponto, {lat, lng});
    if (longeDaPorta(p, {lat, lng})) { marcarNaPorta(p, lat, lng, precisao); return; }
    if (metros <= MESMA_PORTA) {
      if (podeMexer(p)) marcarNaPorta(p, lat, lng, precisao);
      else status('');
      return;
    }
    perguntarQualPorta(p, lat, lng, precisao, complemento);
  });
}

function respondeuQualPorta() {
  const q = ui.qualPorta;
  ui.qualPorta = null;
  const p = q && loja.parada(q.id);
  if (!p) loja.mudou(false);
  return q && p ? {q, p} : null;
}

export function soEstaPortaAqui() {
  const r = respondeuQualPorta();
  if (r) separarAqui(r.p, r.q.complemento, r.q.lat, r.q.lng, r.q.precisao, 'porta-so-desta');
}

// O caminho de antes, sem a pergunta do podeMexer: a resposta já foi esta.
export function enderecoTodoAqui() {
  const r = respondeuQualPorta();
  if (!r) return;
  contar('porta-do-endereco-todo');
  // De longe a pergunta veio do "Pôr o pino aqui": ele já disse que está na porta, e o marcarNaPorta voltaria ao
  // aviso de longe demais.
  if (longeDaPorta(r.p, r.q)) corrigirPosicao(r.p, r.q.lat, r.q.lng, 'Local definido', `Sua localização na porta (±${Math.round(r.q.precisao)} m)`);
  else marcarNaPorta(r.p, r.q.lat, r.q.lng, r.q.precisao, false);
}

export function cancelarQualPorta() {
  ui.qualPorta = null;
  status('Porta não alterada.', 3000);
}

// A porta vista por quem acabou de entregar nela. Correção e passagem saem da MESMA leitura, e é
// esse par no mesmo ponto que a `posicoes` da nuvem aceita como confirmação: o próximo motorista
// já recebe a porta confirmada, sem esperar um segundo motorista passar lá. Longe do pino que ele
// seguia (`deLonge`), metade dessas portas estava errada (12/12): a nuvem a guarda como sugestão até
// outra entrega cair no mesmo ponto (043). Sem as perguntas de juntar do `corrigirPosicao`: estas já
// saíram da rota, não há parada para juntar com elas.
// `daEntrega`: falso no "Separar aqui", que é de propósito e fica com o peso de quem administra (042).
export function portaDaEntrega(ps: Parada[], lat: number, lng: number, precisao: number, daEntrega = true): {guardou: boolean; deLonge: boolean} {
  const longe = ps.some(x => x.lat != null && x.lng != null && haversine(x as Ponto, {lat, lng}) > MUDOU_MUITO);
  const foto = fotoDoAviso(e().rota);
  // todas antes de lembrar qualquer uma: as do mesmo endereço dividem a mesma memória
  const quando = Date.now();
  const antes: PortaAntes[] = ps.map(p => ({
    lat: p.lat, lng: p.lng, exibido: p.exibido, precisao: p.precisao, precisaoAntes: p.precisaoAntes, fonte: p.fonte,
    ...(p.sugestao ? {sugestao: p.sugestao} : {}), porta: {lat, lng}, memoria: memoria.fotografar(p), quando,
  }));
  let guardou = false, deLonge = false;
  ps.forEach((p, i) => {
    const seguia = {lat: p.lat, lng: p.lng, precisao: p.precisao};
    const desta = daEntrega && entregueLonge(seguia, {lat, lng});
    deLonge ||= desta;
    delete p.sugestao;
    Object.assign(p, {lat, lng, precisao: 'manual', exibido: `Sua localização na porta (±${Math.round(precisao)} m)`, fonte: 'motorista', portaAntes: antes[i]});
    guardou = memoria.lembrar(p, quando, true, daEntrega, desta) || guardou;
    const chave = chaveDaParada(p, e().cidade);
    if (chave) segurarPorta(p, chave, lat, lng, precisao, seguia);
  });
  if (ps.some(p => p.adiada)) marcarIsoladas(e().paradas);
  else {
    desatualizarRota(longe);
    const aviso = avisoDoMovimento(foto, e().rota);
    if (aviso) for (const p of ps) if (p.portaAntes) p.portaAntes.aviso = aviso;
  }
  enviarFila();
  loja.mudou();
  return {guardou, deLonge};
}

// Todo desfazer da entrega passa aqui, do aviso ou da lista, e a porta que o "aqui" marcou volta
// junto: a correção sai da fila (ou é apagada na nuvem) e o pino volta para onde estava. Antes, só
// o aviso de 10 s voltava a porta, e pela lista o pino errado ficava (05/10).
export function desfazerPorta(p: Parada) {
  const a = p.portaAntes;
  if (!a) return;
  delete p.portaAntes;
  // mexido depois do "aqui" (Arrumar, Estou aqui): é outra decisão dele, e fica
  if (p.lat !== a.porta.lat || p.lng !== a.porta.lng) return;
  voltarDaPorta(p, a);
  if (a.memoria) enviarFila();
  if (p.adiada) marcarIsoladas(e().paradas);
  else voltarAvisoDaRota(a.aviso);
}

// O rumo só vale quando ele está andando: parado, o GPS devolve lixo ou nada, e uma seta que
// gira sozinha na esquina é pior do que seta nenhuma.
const ANDANDO = 0.8;

// Um toque começado no cartão do pino que fechou sozinho não pode entregar a próxima que apareceu no
// lugar. Um segundo cobre o toque que já estava a caminho.
export const TOQUE_PERDIDO_MS = 1000;
export const cartaoAcabouDeTrocar = () => Date.now() - ui.cartaoTrocouEm < TOQUE_PERDIDO_MS;

export function seguirMinhaPosicao(): () => void {
  if (!navigator.geolocation) return () => {};
  const avisadas = new Set<string>();
  marcarNoCaminho('rota');
  const vigia = navigator.geolocation.watchPosition(pos => {
    const {latitude, longitude, accuracy, heading, speed} = pos.coords;
    ui.euAqui = {
      lat: latitude, lng: longitude, precisao: accuracy, quando: Date.now(),
      rumo: heading != null && Number.isFinite(heading) && (speed || 0) > ANDANDO ? heading : (ui.euAqui?.rumo ?? null),
      velocidade: speed != null && Number.isFinite(speed) && speed > ANDANDO ? speed : null,
    };
    avisarPerto(ui.euAqui, avisadas);
    anotarNoCaminho(ui.euAqui);
    ordemAoVivo();
    vigiarCaminho();
    // Com o cartão de um pino aberto o seguir pausa; longe de onde abriu, ele já foi embora: fecha
    // e o mapa volta para ele. Não com o seguir desligado por ele, nem com o toque no mapa armado.
    if (ui.pino && ui.tela === 'rota' && ui.seguindo && !ui.posicionando) {
      // o lugar do cartão conta só com entrega por fazer nele: entregue, quem anda já está indo embora
      const p = ui.pino.map(id => loja.parada(id)).find(x => x && !x.entregue && x.lat != null && x.lng != null);
      const r = cartaoAoAndar(ui.cartaoDesde, ui.euAqui, p ? {lat: p.lat!, lng: p.lng!} : null);
      ui.cartaoDesde = r.desde;
      if (r.fechar) { ui.cartaoTrocouEm = Date.now(); irPara('rota'); return; }
    }
    // A bolinha, a linha a partir dele e o seguir só existem na Rota. Nas outras telas a leitura fica
    // guardada sem redesenhar: no Admin, cada uma redesenhava centenas de endereços e os pinos do dia
    // (dono, 05/12: "está travando o mapa das entregas"). Voltando para a Rota, a troca de tela já
    // redesenha com a leitura mais nova.
    if (ui.tela === 'rota') loja.mudou(false);
  }, () => {}, {enableHighAccuracy: true, maximumAge: 5000, timeout: 20000});
  return () => { navigator.geolocation.clearWatch(vigia); marcarNoCaminho('fora'); };
}

// O que pausa o seguir na Rota, com ele ligado: ali ele está olhando ou fazendo outra coisa, e ao
// sair o mapa volta para ele. O mapa (seguirAgora) e a mira leem daqui, para não discordarem: a
// mira acesa com o mapa parado foi o que o Pedro viu em 07/11.
export function pausaDoSeguir(): 'cartao' | 'lista' | 'modo' | null {
  if (ui.tela !== 'rota') return null;
  // tocar no mapa é o próprio modo: escolher pinos, circular grupos, o lugar da entrega
  if (ui.posicionando || ui.folha === 'escolher' || ui.folha === 'circular') return 'modo';
  if (ui.pino) return 'cartao';
  if (ui.folha === 'lista') return 'lista';
  return null;
}

// A mira liga e desliga o seguir (dono, 06/11): arrastar e pinçar não desligam mais, então é aqui
// que ele solta o mapa para olhar outro lugar. Ligando, leva o mapa até ele já. Com o seguir
// pausado ela fica apagada, porque o mapa não segue, e o toque não desliga nada (07/11: desligava,
// sem mudar a tela, e o segundo toque centrava uma vez só). O cartão e a lista são só para olhar:
// fecham, e o mapa volta a segui-lo num toque. Num modo de tocar no mapa, largar seria perder o que
// ele fez: o mapa vai até ele, e segue quando ele sair do modo.
export function centralizarEmMim() {
  const pausa = pausaDoSeguir();
  if (ui.seguindo && !pausa) { pararDeSeguir(); return; }
  ui.seguindo = true;
  if (pausa === 'cartao' || pausa === 'lista') irPara('rota');
  if (!ui.euAqui) { status('Ainda não sei onde você está. Deixe o GPS pegar uns segundos.', 4000); loja.mudou(false); return; }
  ui.irParaMim++;
  loja.mudou(false);
}

// O mapa para de andar sozinho. Chamado pela mira acesa, e pelo `irPara` dos testes.
export function pararDeSeguir() {
  if (!ui.seguindo) return;
  ui.seguindo = false;
  loja.mudou(false);
}

// O cartão da próxima vira uma linha e o mapa fica com a tela; um toque na linha traz de volta.
export function minimizarCartao(sim: boolean) {
  ui.minimizado = sim;
  // minimizou de novo o que abriu sozinho na chegada: fica minimizado (abrirAoChegar não reabre)
  if (sim) ui.abertoAoChegar = null;
  try { if (sim) localStorage.setItem(MINIMIZADO, '1'); else localStorage.removeItem(MINIMIZADO); } catch { /* sem espaço ou modo privado: só não lembra a escolha */ }
  // para saber no Admin se alguém usa
  if (sim) contar('minimizar');
  loja.mudou(false);
}

// Mostra a entrega no mapa, com o cartão dela embaixo. De outra tela, vai para a Rota.
export function focar(id: string) {
  // Não desliga o seguir: o cartão do pino aberto já o pausa, e ao fechar o mapa volta para ele.
  // Desligado, só a mira trazia o mapa de volta, e quem trabalha pela Lista via o mapa parado na
  // última parada que olhou (relato do dono, 15/10).
  ui.selecionada = id;
  ui.focar = {id, vez: (ui.focar?.vez || 0) + 1};
  abrir({tela: 'rota', pino: [id], folha: 'proxima'});
}

export function escolherCandidato(p: Parada, k: number) {
  if (!podeMexer(p)) return;
  const c = p.candidatos[k];
  const longe = p.lat != null && p.lng != null && haversine(p as Ponto, c) > MUDOU_MUITO;
  const desfazer = prepararDesfazer(p);
  // Escolher a posição da planilha contra o censo (ou contra o bairro) é decisão dele: como
  // 'planilha', o censo a levaria de novo na próxima vez que o app abrisse.
  Object.assign(p, {lat: c.lat, lng: c.lng, exibido: c.exibido, precisao: c.fonte === 'planilha' ? 'manual' : c.precisao, fonte: 'escolhida na lista'});
  const guardou = memoria.lembrar(p, Date.now(), false);
  status('Local escolhido' + (guardou
    ? ' e guardado neste celular. Para valer para os outros motoristas, use "Marcar no mapa" ou toque em "Estou aqui" na porta.'
    : avisoGuardou(false, p)), 10000, desfazer);
  desatualizarRota(longe);
  loja.mudou();
  focar(p.id);
}

// "Esses dois pinos não verificaram por quê?" (o Luan sempre pergunta ao dono, 29/10): a conta do
// Admin, com as entregas deste celular, a resposta da nuvem para cada porta e as marcas dele desde
// o dia da primeira entrega. A chave é a da parada: separada, a do complemento.
export async function portasDasEntregas(): Promise<PortasDaRota> {
  const c = clienteNuvem();
  if (!c) throw new Error('sem sinal agora');
  const cidade = e().cidade;
  const pacotes: PacoteDaRota[] = e().paradas.flatMap(p => Array.from({length: p.unidades || 1}, () => ({
    chave_lugar: chaveDaParada(p, cidade), endereco: p.texto, lat: p.lat, lng: p.lng,
    entregue_em: p.entregue ? new Date(p.entregueEm || Date.now()).toISOString() : null,
  })));
  const feitos = pacotes.filter(x => x.entregue_em);
  const chaves = [...new Set(feitos.map(x => x.chave_lugar).filter((k): k is string => !!k))];
  const confirmadas = new Set(chaves.length ? (await c.posicoes(chaves)).filter(r => r.situacao === 'confirmado').map(r => r.chave_lugar) : []);
  // o dia em Aracaju, que é UTC-3 o ano todo
  const primeira = Math.min(...feitos.map(x => Date.parse(x.entregue_em!)));
  const desde = feitos.length ? `${hojeEmMaceio(primeira)}T03:00:00.000Z` : new Date().toISOString();
  const {passagens, correcoes} = await c.minhasMarcas(desde);
  return porQueNaoVerificou(pacotes, confirmadas, passagens, correcoes);
}
