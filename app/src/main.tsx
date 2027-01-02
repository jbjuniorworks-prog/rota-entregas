import {createRoot} from 'react-dom/client';
import {Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode} from 'react';
import './estilo.css';
import * as A from './acoes';
import {Cabecalho, NoTopo} from './componentes/comuns';
import {TelaEntrar} from './componentes/Conta';
import {Escudo} from './componentes/Escudo';
import {MenuMais} from './componentes/MenuMais';
import {PerguntaDaPorta} from './componentes/PerguntaDaPorta';
import {PerguntaSoHoje} from './componentes/PerguntaSoHoje';
import {TelaAreas, TelaCelular, TelaSaida} from './componentes/TelaAjustes';
import {TelaRelato} from './componentes/TelaRelato';
import {TelaConferir} from './componentes/TelaConferir';
import {TelaInicio} from './componentes/TelaInicio';
import {TelaRomaneio} from './componentes/TelaRomaneio';
import {TelaCaminho} from './componentes/TelaCaminho';
import {TelaVerificadas} from './componentes/TelaVerificadas';
import {CartaoAntiga, TopoAntiga} from './componentes/TelaAntiga';
import {FaixaDaCurva, FolhaRota, SobreOMapa, TopoRota} from './componentes/TelaRota';
import {guarda, loja, SEM_ESPACO, status, useLoja} from './loja';
import {criarRegistroDeErros, descarteComoErro, ouvirErros} from './logica/erros';
import {haversine} from './logica/geo';
import {metrosLegiveis} from './logica/manobras';
import {rotuloDe} from './logica/rotulo';
import type {Parada, Ponto} from './logica/tipos';
import {guardarLeitor} from './servicos/arquivos';
import {nuvem} from './servicos/nuvem';
import {destravarSom} from './servicos/som';

const Mapa = lazy(() => import('./componentes/Mapa'));
const TelaAdmin = lazy(() => import('./componentes/Admin').then(m => ({default: m.TelaAdmin})));

class EscudoDoMapa extends Component<{children: ReactNode}, {caiu: boolean}> {
  state = {caiu: false};
  static getDerivedStateFromError() { return {caiu: true}; }
  render() {
    if (!this.state.caiu) return this.props.children;
    return <div className="semmapa">
      <div>Não consegui carregar o mapa. O resto do app funciona: dá para conferir, marcar entregue e abrir no Maps.</div>
      <button className="btn peq" onClick={() => location.reload()}>Tentar de novo</button>
    </div>;
  }
}

function depoisDeAparecer(fazer: () => void) {
  const ocioso = (window as unknown as {requestIdleCallback?: (f: () => void, o?: {timeout: number}) => void}).requestIdleCallback;
  if (ocioso) ocioso(fazer, {timeout: 3000});
  else setTimeout(fazer, 300);
}

// Diz qual pino o próximo toque no mapa vai mudar, até ele tocar ou cancelar.
function Armado({alvo}: {alvo: string}) {
  const p = alvo === 'fim' ? null : loja.parada(alvo);
  const gps = p && loja.ui.ondeEstou?.id === alvo ? loja.ui.ondeEstou : null;
  // O ponto do "Onde estou" já está no mapa: grava só com o "Pôr aqui" (21/12). Tocar no mapa ainda escolhe outro ponto.
  if (p && gps) {
    const longe = p.lat != null && p.lng != null ? ` Fica a ${metrosLegiveis(haversine(p as Ponto, gps))} do pino.` : '';
    return <div className="armado" data-armado>
      <span>{`Seu GPS (±${Math.round(gps.precisao)} m) está no ponto azul.${longe} Pôr o pino de ${rotuloDe(p)} ali?`}</span>
      <button className="btn peq" data-acao="por-onde-estou" onClick={A.porOndeEstou}>Pôr aqui</button>
      <button className="btn peq" onClick={A.pararDePosicionar}>Cancelar</button>
    </div>;
  }
  return <div className="armado" data-armado>
    <span>{p ? `Toque no mapa, no local da entrega ${rotuloDe(p)} · ${p.texto.split(',').slice(0, 2).join(',')}.` : 'Toque no mapa, onde você quer terminar.'}</span>
    {p && <button className="btn peq" data-acao="onde-estou" onClick={A.arrumarOndeEstou}>Onde estou</button>}
    {p && <button className="btn peq" data-acao="colar-link" onClick={A.colarLinkNoArrumar}>Colar link do mapa</button>}
    <button className="btn peq" onClick={A.pararDePosicionar}>Cancelar</button>
  </div>;
}

// A localização que chegou pelo Compartilhar: as entregas que faltam, da mais perto do local para a
// mais longe, e as sem pino no fim (pode ser justamente a que precisa dele).
function LocalRecebido({ali}: {ali: {lat: number; lng: number}}) {
  const faltam = loja.e.paradas.filter(p => !p.entregue);
  const longe = (p: Parada) => p.lat == null || p.lng == null ? Infinity : haversine(p as Ponto, ali);
  const ordem = faltam.map(p => ({p, m: longe(p)})).sort((a, b) => a.m - b.m).slice(0, 6);
  const quanto = (m: number) => m === Infinity ? 'sem pino' : m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
  return <div className="armado local-recebido" data-local-recebido>
    <span>Local recebido. É de qual entrega?</span>
    {ordem.map(({p, m}) => <button key={p.id} className="btn peq" data-ids={p.id} onClick={() => A.levarAoLocalRecebido(p)}>
      {rotuloDe(p)} · {p.texto.split(',').slice(0, 2).join(',')} · {quanto(m)}</button>)}
    <button className="btn peq" onClick={A.esquecerLocalRecebido}>Cancelar</button>
  </div>;
}

function Status() {
  const {ui} = useLoja();
  return <div id="status" className={ui.semEspaco || ui.aviso || ui.posicionando || ui.marcandoLugar || ui.localRecebido || ui.versaoNova || ui.pinosNovos || ui.podeInstalar ? 'on' : ''}>
    {ui.semEspaco && <div className="aviso vermelho" data-sem-espaco>{SEM_ESPACO}</div>}
    {/* o convite espera a mensagem de uma ação sair: na faixa limitada à tira de mapa (lista puxada), ele ficava à
        vista e empurrava a mensagem, com o Desfazer, para a parte que só aparece rolando */}
    {ui.podeInstalar && !ui.aviso && <div className="instalar" data-instalar>
      <span>Instale o app: fica com ícone na tela inicial, abre em tela cheia, e o Compartilhar do WhatsApp manda os prints direto para cá.</span>
      <span className="botoes"><button className="btn peq pri" onClick={A.instalarApp}>Instalar</button><button className="btn peq" onClick={A.instalarDepois}>Agora não</button></span>
    </div>}
    {ui.versaoNova && <div className="versao-nova" data-versao-nova>
      <span>Versão nova do app, de {ui.versaoNova.quando}. A rota continua como está.</span>
      <button className="btn peq" onClick={() => A.atualizarApp(ui.versaoNova!.id)}>Atualizar</button>
    </div>}
    {ui.pinosNovos && <div className="pinos-novos" data-pinos-novos>
      <span>{ui.pinosNovos.entregas === 1 ? 'Endereço verificado na nuvem para 1 entrega' : `Endereços verificados na nuvem para ${ui.pinosNovos.entregas} entregas`}. O Atualizar leva o pino até lá; a rota continua como está.</span>
      <button className="btn peq" onClick={A.atualizarPinos}>Atualizar</button>
      <button className="fechar-aviso" aria-label="Fechar sem mudar os pinos" data-fechar-pinos onClick={A.dispensarPinosNovos} />
    </div>}
    {ui.posicionando && <Armado alvo={ui.posicionando} />}
    {ui.localRecebido && <LocalRecebido ali={ui.localRecebido} />}
    {ui.marcandoLugar && <div className="armado" data-armado>
      <span>Toque no mapa, no lugar certo de {ui.marcandoLugar.endereco}.</span>
      <button className="btn peq" data-acao="colar-link" onClick={A.colarLinkNoLugar}>Colar link do mapa</button>
      <button className="btn peq" onClick={A.pararDeMarcarLugar}>Cancelar</button>
    </div>}
    {/* Dono, 26/11: o resumo da leitura ficava parado em cima do mapa, sem prazo para sumir. O "×"
        fecha qualquer mensagem; o símbolo vem do CSS, para não entrar no texto da mensagem. */}
    {ui.aviso && <div className="aviso-linha" data-aviso>
      <span>{ui.aviso}{ui.desfazer && <> <button className="btn peq" style={{marginLeft: 8}} onClick={ui.desfazer}>Desfazer</button></>}
        {ui.extra && <> <button className="btn peq" data-extra style={{marginLeft: 8}} onClick={ui.extra.fazer}>{ui.extra.rotulo}</button></>}</span>
      <button className="fechar-aviso" aria-label="Tirar a mensagem" data-fechar-aviso onClick={() => status('')} />
    </div>}
  </div>;
}

function App() {
  const {ui} = useLoja();
  const [carregaMapa, setCarregaMapa] = useState(false);
  // Aberto uma vez, o mapa fica montado e só se esconde: desmontando a cada ida à Conferir, ele
  // voltava baixando o mapa de novo, refazendo os 80 pinos e perdendo o zoom que ele tinha dado.
  // E não é baixado antes de alguém precisar dele — o começo do dia, sem rota, não tem mapa.
  const jaTeveMapa = useRef(false);
  useEffect(() => { A.iniciar(); }, []);
  // o mapa vem depois da primeira pintura: abrir o app não espera o Leaflet
  useEffect(() => { depoisDeAparecer(() => setCarregaMapa(true)); }, []);
  // Dono, 27/11: "pode deixar ativo o GPS o tempo todo, testamos deixando gravando e não come
  // bateria". O GPS ficava só na Rota: voltando da Conferir ou do Mais, a bolinha, a linha a partir
  // dele e o Entreguei aqui esperavam o GPS pegar de novo. Com a localização já liberada, ele fica
  // ligado em qualquer tela; sem ela, só a Rota pede, como antes, para o app não abrir perguntando.
  const [gpsLiberado, setGpsLiberado] = useState(false);
  useEffect(() => {
    navigator.permissions?.query({name: 'geolocation'}).then(s => {
      const ver = () => setGpsLiberado(s.state === 'granted');
      ver();
      s.onchange = ver;
    }).catch(() => {});
  }, []);
  const gpsLigado = gpsLiberado || ui.tela === 'rota';
  useEffect(() => gpsLigado ? A.seguirMinhaPosicao() : undefined, [gpsLigado]);
  const pf = nuvem.perfil;
  if ((!nuvem.sessao && !nuvem.lembrada) || (nuvem.sessao && pf && !pf.ativo)) return <>
    <TelaEntrar />
    <div id="status" className={'flutua' + (ui.aviso ? ' on' : '')}>{ui.aviso}</div>
  </>;
  const comMapa = ui.tela === 'rota' || ui.tela === 'admin' || ui.tela === 'antiga';
  if (comMapa) jaTeveMapa.current = true;
  const folha = ui.tela === 'rota' ? ` folha-${ui.pino ? 'pino' : ui.folha}` : '';
  // Marcando o lugar de uma entrega, o painel sai e o mapa fica com a tela; o aviso de cima diz qual é e tem o Cancelar.
  // Com o cartão do pino aberto, o mapa à vista era uma tira de ~190 px (celular de teste, 22/12).
  const marcando = ui.tela === 'rota' && ui.posicionando ? ' marcando' : '';
  return <div id="app" className={`tela-${ui.tela}${folha}${marcando}`}>
    <div className="cima">
      <Escudo jeito="parte" chave={ui.tela}>
        {ui.tela === 'rota' && <TopoRota />}
        {ui.tela === 'admin' && <Cabecalho titulo="Admin" />}
        {ui.tela === 'antiga' && <TopoAntiga />}
        {/* a mensagem e a faixa da curva, uma embaixo da outra: a mensagem cobria a seta e os metros
            logo depois de cada entrega */}
        <div className="sob-o-topo">
          <Status />
          {ui.tela === 'rota' && <FaixaDaCurva />}
        </div>
      </Escudo>
    </div>
    {jaTeveMapa.current && <div className="mapwrap" hidden={!comMapa}>
      <EscudoDoMapa><Suspense fallback={null}>{carregaMapa && <Mapa />}</Suspense></EscudoDoMapa>
      {ui.tela === 'rota' && <SobreOMapa />}
    </div>}
    {/* o Admin abre aqui dentro: um erro dele, ou do arquivo dele que não carregou, fica no painel */}
    <div id="painel"><Escudo jeito="parte" chave={ui.tela}>
      <NoTopo chave={ui.tela + (ui.pino ? '|' + ui.pino.join(',') : '')} />
      {ui.tela === 'rota' && <FolhaRota />}
      {ui.tela === 'inicio' && <TelaInicio />}
      {ui.tela === 'conferir' && <TelaConferir />}
      {ui.tela === 'saida' && <TelaSaida />}
      {ui.tela === 'areas' && <TelaAreas />}
      {ui.tela === 'verificadas' && <TelaVerificadas />}
      {ui.tela === 'romaneio' && <TelaRomaneio />}
      {ui.tela === 'caminho' && <TelaCaminho />}
      {ui.tela === 'celular' && <TelaCelular />}
      {ui.tela === 'relato' && <TelaRelato />}
      {ui.tela === 'antiga' && <CartaoAntiga />}
      {ui.tela === 'admin' && <Suspense fallback={<div className="info">Abrindo…</div>}><TelaAdmin /></Suspense>}
    </Escudo></div>
    <Escudo jeito="janela">{ui.menu && <MenuMais />}</Escudo>
    <Escudo jeito="janela"><PerguntaDaPorta /></Escudo>
    <Escudo jeito="janela"><PerguntaSoHoje /></Escudo>
  </div>;
}

// antes de desenhar: o Chrome pode avisar que dá para instalar logo que a página carrega
A.ouvirInstalacao();
// o som do aviso perto do pino só toca depois de um toque na tela (servicos/som.ts)
addEventListener('pointerdown', destravarSom, {capture: true, passive: true});
// com a rede de volta: a linha da ordem refeita sem rede, e a rota que um pino deixou para trás
// (acoes/reorganizar.ts)
addEventListener('online', () => { void A.pedirLinhas(); A.agendarRefazer(); A.buscarAoVoltarARede(); });
// Os erros de JavaScript ficam guardados no celular (logica/erros.ts). Antes do primeiro desenho, para pegar o dele.
const registroDeErros = criarRegistroDeErros(guarda, () => ({tela: loja.ui.tela, versao: __VERSAO__.id}));
ouvirErros(window, registroDeErros.registrar);
// e o que a fila joga fora, com o tipo e o código (revisão de 01/01)
A.fila.aoDescartar(d => { registroDeErros.registrar(descarteComoErro(d), 'erro'); });
createRoot(document.getElementById('raiz')!, {
  // O erro que um escudo pega não chega mais ao navegador sozinho, e o teste de tela, que falha com qualquer erro
  // de JavaScript, deixaria de ver o defeito (escudo.spec.ts). Entra no registro como erro de desenho e segue como
  // erro solto, para o console e o teste; o registro não o conta de novo.
  onCaughtError: erro => {
    registroDeErros.registrar(erro, 'tela');
    if (typeof reportError === 'function') reportError(erro);
    else setTimeout(() => { throw erro; });
  },
}).render(<Escudo jeito="raiz"><App /></Escudo>);
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  addEventListener('load', guardarLeitor);
  // O que carregou antes de o service worker assumir não ficou guardado (sw.js, 'message'): sem isso, aberto uma vez
  // com sinal e reaberto sem sinal, o app ficava em tela branca.
  const mandarOsCarregados = () => navigator.serviceWorker.ready.then(reg => reg.active?.postMessage({
    guardar: performance.getEntriesByType('resource').map(r => r.name).filter(n => n.startsWith(location.origin)),
  })).catch(() => {});
  void mandarOsCarregados();
  navigator.serviceWorker.addEventListener('controllerchange', () => void mandarOsCarregados());
}
