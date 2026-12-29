import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import * as A from '../acoes';
import {haversine, RAIO_BLOCO} from '../logica/geo';
import {escolhidasValidas, LETRAS} from '../logica/escolha';
import {coresDosGrupos, gruposValidos} from '../logica/grupos';
import {agruparPorEndereco, blocos, fmtKm, fmtMin, linkMaps, linkMapsVarios, linkWaze, MAPS_MAX, partesDoEndereco, porPerto, trechoDesde, trechos} from '../logica/otimizacao';
import {resumoDoDia} from '../logica/diaNovo';
import {etiquetaDaParada, numerosDaShopee, paradasDaShopee, textoDasParadas} from '../logica/paradasDaShopee';
import {avisoDeAproximar, pinosDoDia} from '../logica/pinos';
import {depoisDaVez, destinoDaVez} from '../logica/linhaQueFalta';
import {manobraDaVez, metrosLegiveis, textoDaManobra} from '../logica/manobras';
import {previsoes, textoDoFim} from '../logica/previsao';
import {DUVIDA, QUASE} from '../logica/rotulos';
import {separadasDoEndereco} from '../logica/importar';
import {FONTE_SEPARADA, SEPARADA_SOZINHA} from '../logica/compartilhadas';
import {analisarLinha, complementoDaParada, decompor, mesmoEndereco} from '../logica/texto';
import {ADS, ENDERECOS_EM_LISTA, gruposDaShopee, LISTA_A_PARTIR, pacotesAMais, type GrupoDaShopee} from '../logica/listaDoPino';
import {MOTIVOS_DO_MOTORISTA, verificadasDoDia, type PortasDaRota} from '../logica/verificacao';
import type {Parada, Ponto, RotaArea} from '../logica/tipos';
import {loja, useLoja} from '../loja';
import {nuvem} from '../servicos/nuvem';
import {AvisoDiaNovo} from './AvisoDiaNovo';
import {rotuloDe} from '../logica/rotulo';
import {AvisoGaiola} from './AvisoGaiola';
import {AvisoLongeDoCep} from './AvisoLongeDoCep';
import {AvisoXarope, BotaoMais, ComentariosDoLugar, DesfazerPorta, hhmm, Icone, LinhaComercial, MarcarXarope, Meta, NoTopo, PortasExplicadas, Tag} from './comuns';

const daRota = () => {
  const R = loja.e.rota;
  return R ? R.areas.flatMap(ra => ra.ordem.map(loja.parada).filter((p): p is Parada => !!p)) : [];
};

// Por entregar, sem local e fora da rota: a rota só leva quem tem posição. Deixada para depois já
// tem o bloco dela.
const semLocal = () => {
  const naRota = new Set(daRota().map(p => p.id));
  return loja.e.paradas.filter(p => p.lat == null && !p.entregue && !p.adiada && !naRota.has(p.id));
};

// O aviso leva até o bloco: na Lista ele fica embaixo, depois das áreas.
const verSemLocal = () => {
  A.abrir({folha: 'lista'});
  setTimeout(() => document.querySelector('[data-sem-local]')?.scrollIntoView({block: 'start'}), 50);
};

export function TopoRota() {
  const {e} = useLoja();
  const R = e.rota;
  // O dia inteiro, não só a rota (dono, 15/11): refeita no meio do dia, a rota só leva as que
  // faltam, e o topo mostrou "0 de 15 entregas" depois de 67 pacotes entregues.
  const todas = e.paradas.length, feitas = e.paradas.filter(p => p.entregue).length;
  const shopee = paradasDaShopee(e.paradas);
  const pinos = pinosDoDia(e.paradas);
  const prev = R ? previsoes(e) : null;
  const ultima = R ? R.areas[R.areas.length - 1] : null;
  const fim = prev && ultima ? prev.porArea[ultima.id] : null;
  const esperando = A.fila.pendentes();
  // há quanto tempo a fila espera: "3 a enviar há 2 h" é sinal de que nada está subindo. Só a partir de 1 minuto
  // (dono, 26/12): com sinal a fila sobe em segundos, e o contador de cada entrega quebrava a linha de cima e fazia o
  // mapa descer 16 px e subir de novo, inclusive nos 432 px do celular de teste.
  const desde = A.fila.desde();
  const minutos = desde ? Math.floor((Date.now() - desde) / 60000) : 0;
  const haQuanto = minutos < 60 ? `há ${minutos} min` : `há ${Math.floor(minutos / 60)} h`;
  // o contador aparece no minuto certo e o "há N min" anda sozinho, sem esperar outro motivo para desenhar o topo
  const [, redesenhar] = useState(0);
  useEffect(() => {
    if (!desde) return;
    const t = setTimeout(() => redesenhar(n => n + 1), 60_000 - ((Date.now() - desde) % 60_000) + 50);
    return () => clearTimeout(t);
  });
  return <div className="topo-rota" data-topo>
    <div className="progresso">
      {R ? <>
        <div className="resumo"><b>{feitas} de {todas} entregas</b>{fim ? <span className={'fim' + (R.desatualizada ? ' velho' : '')} data-fim> · {textoDoFim(fim.fim, feitas, todas)}</span> : null}
          {esperando > 0 && minutos >= 1 ? <span> · <span data-para-enviar>{esperando} a enviar {haQuanto}</span></span> : null}</div>
        {/* Ao lado da barra, as paradas (Luan, 17/11, pelo dono: "ele quer as paradas, não os
            verificados"). No texto de cima, quebrava a linha e o mapa encolhia. Desde 18/11 elas são
            os pinos do mapa, não as paradas da Shopee, que não batiam com o que ele via (`pinosDoDia`).
            Continua só na rota de planilha da Shopee, como era: na lista do Meli o lado fica vazio. O rótulo é
            "lugares" desde 23/12 (dono): cada separada conta como um lugar, e "paradas" lia como as da Shopee. */}
        <div className="linha-barra">
          <div className="barra"><i style={{width: `${todas ? Math.round(feitas * 100 / todas) : 0}%`}} /></div>
          {shopee.total > 0 && <span className="paradas-topo" data-paradas-topo>{pinos.feitos}/{pinos.total} lugares</span>}
        </div>
      </> : <div className="resumo"><b>{e.paradas.length} entrega(s) carregada(s)</b></div>}
    </div>
    <BotaoMais />
  </div>;
}

// Por cima do mapa, só a mira: o "para conferir" foi para o botão Mais (03/10).
// A faixa da próxima curva, em cima do mapa (dono, 27/11, com a foto do Google Maps). Só a curva da
// vez até a próxima parada, e a seguinte quando vem logo depois.
export function FaixaDaCurva() {
  const {e, ui} = useLoja();
  const caixa = useRef<HTMLDivElement>(null);
  // onde a faixa termina, para o + e o − do mapa ficarem logo abaixo (estilo.css, --faixa-baixo). Com a faixa encostada no
  // topo, a mensagem de cima fica por cima do mapa, embaixo dela: o + e o − descem até o fim da mensagem
  useLayoutEffect(() => {
    const raiz = document.documentElement.style;
    const f = caixa.current, area = document.querySelector('.mapwrap');
    if (!f || !area) { for (const v of ['--faixa-baixo', '--faixa-topo', '--faixa-altura']) raiz.removeProperty(v); return; }
    // e onde ela está, para a mira ficar dentro dela com a faixa encostada no topo (estilo.css, #btnEu)
    const rf = f.getBoundingClientRect();
    raiz.setProperty('--faixa-topo', Math.round(rf.top) + 'px');
    raiz.setProperty('--faixa-altura', Math.round(rf.height) + 'px');
    const msg = document.querySelector('#status.on');
    const fim = Math.max(rf.bottom, msg ? msg.getBoundingClientRect().bottom : 0);
    raiz.setProperty('--faixa-baixo', Math.max(10, Math.round(fim - area.getBoundingClientRect().top) + 10) + 'px');
  });
  // Com a lista aberta o mapa é uma tira de 14% da tela, e a faixa, por cima de tudo, cobria o começo da lista e o aviso
  // do Refazer a rota (celular de teste, 21/12). Abrir espaço para ela faria a lista pular a cada mensagem, na hora do
  // toque no check; fora da lista ela volta.
  if (!ui.pino && ui.folha === 'lista') return null;
  // Marcando o lugar de uma entrega, o aviso do "toque no mapa" já ocupa o alto, e com a faixa embaixo dele sobrava uma
  // tira do mapa para o toque (celular de teste, 22/12). Parado, marcando um ponto, a curva não serve.
  if (ui.posicionando) return null;
  const m = ui.manobras, eu = ui.euAqui;
  if (!A.guiaLigado() || !m || !eu || !e.rota || destinoDaVez(e.rota, loja.parada, ui.irAte)?.id !== m.para) return null;
  const porta = loja.parada(m.para);
  const v = manobraDaVez(m.lista, m.passadas, eu, ui.desvio?.para === m.para && porta?.lat != null && porta.lng != null ? {linha: ui.desvio.linha, porta: {lat: porta.lat, lng: porta.lng}} : undefined);
  if (!v) return null;
  const t = textoDaManobra(v.agora);
  // as entregas do mesmo ponto da próxima, como no cartão (blocos)
  const ra = e.rota.areas.find(a => a.ordem.includes(m.para));
  const bloco = ra ? blocos(ra.ordem, loja.parada).find(b => b.includes(m.para)) || [m.para] : [m.para];
  const etiqueta = etiquetaDaParada(bloco.map(loja.parada).filter((p): p is Parada => !!p && !p.entregue));
  // e as duas seguintes, para já pegar os pacotes delas (dono, 06/12)
  const chegando = v.agora.tipo === 'arrive' && !!etiqueta;
  const depois = chegando ? depoisDaVez(e.rota, loja.parada, m.para) : [];
  return <div className="faixa" data-faixa role="status" ref={caixa}>
    <div className="seta" aria-hidden>{t.seta}</div>
    <div className="txt">
      <div className="metros" data-metros>{metrosLegiveis(v.metros)}</div>
      <div className="rua" data-frase>{v.agora.rua && v.agora.tipo !== 'arrive' ? v.agora.rua : t.frase}</div>
      {v.agora.rua && v.agora.tipo !== 'arrive' && <div className="frase">{t.frase}</div>}
      {/* chegando: de qual parada pegar os pacotes (dono, 28/11) */}
      {chegando && <div className="metros" data-etiqueta>{etiqueta}</div>}
    </div>
    {depois.length > 0 && <div className="proximas" data-proximas>Depois: {depois.join(' · ')}</div>}
    {v.depois && <div className="depois" data-depois>Depois, {v.depois.tipo === 'arrive' ? 'chegada' : <span aria-hidden>{textoDaManobra(v.depois).seta}</span>}</div>}
  </div>;
}

export function SobreOMapa() {
  const {ui} = useLoja();
  // azul enquanto o mapa anda junto com ele; apagada, ele desligou ou algo aberto pausa o seguir,
  // e o toque traz o mapa até ele
  // girado à mão, a bússola volta o norte para cima; a agulha aponta para o norte de agora
  const giradoAMao = ui.giroManual != null && Math.abs(((ui.giroManual % 360) + 540) % 360 - 180) < 179;
  return <>
    <button className="redondo" id="btnEu" aria-label="Seguir onde estou" aria-pressed={ui.seguindo && !A.pausaDoSeguir()} onClick={A.centralizarEmMim}><Icone nome="mira" /></button>
    {giradoAMao && <button className="redondo" id="btnNorte" aria-label="Voltar o norte para cima" onClick={A.norteParaCima}>
      <span className="agulha" style={{transform: `rotate(${-ui.giroManual!}deg)`}}>N</span></button>}
  </>;
}

// As entregas de um ponto, cada endereço com os seus botões. Na porta, "Entreguei aqui" entrega e
// marca onde ela fica num toque só; um botão para endereços diferentes marcaria a porta de um no
// lugar do outro, e de longe (pilha da tela, não do chão) marcaria a de outra rua.
function EntregasDoPonto({ps, listaAberta = false}: {ps: Parada[]; listaAberta?: boolean}) {
  const pend = ps.filter(p => !p.entregue);
  const noChao = pend.every(x => haversine(x as Ponto, pend[0] as Ponto) <= RAIO_BLOCO);
  const aproxime = avisoDeAproximar(pend);
  return <>{aproxime && <div className="info" data-aproxime>{aproxime}</div>}
    {agruparPorEndereco(ps).map(g => {
    const abertas = g.ps.filter(p => !p.entregue);
    const ids = g.ps.map(p => p.id).join('+');
    const varias = g.ps.length > 1;
    const quantas = abertas.length > 1 ? ` as ${abertas.length}` : '';
    return <div className="entrega" key={g.chave} data-item={g.ps[0].id}>
      <div className="linha-entrega">
        {/* como no pino do mapa: o primeiro número e quantas mais. Os 23 numa faixa só não
            quebravam linha e espremiam o endereço para fora da tela (12/10) */}
        <div className="badge" style={{background: loja.cor(g.ps[0])}}>{rotuloDe(g.ps[0])}{varias ? `+${g.ps.length - 1}` : ''}</div>
        <div className="txt">
          {/* a parada da Shopee, à vista: é por ela que se acha o pacote no carro (dono, 30/11: "o P4, P5 sempre tem
              que estar à vista"); o número do círculo é a ordem do app */}
          {etiquetaDaParada(abertas.length ? abertas : g.ps) && <span className="etiqueta-parada" data-etiqueta>{etiquetaDaParada(abertas.length ? abertas : g.ps)}</span>}
          <div className="end">{varias ? partesDoEndereco(g.ps).comum : g.ps[0].texto}</div>
          {varias ? <div className="achado">{g.ps.length} entregas · {g.pacotes} pacotes</div> : <><Meta p={g.ps[0]} /><SepararPacotes p={g.ps[0]} /></>}
          {(DUVIDA.has(g.ps[0].precisao) || QUASE.has(g.ps[0].precisao)) && <Tag p={g.ps[0]} />}
          <LinhaComercial ps={g.ps} />
          <AvisoXarope p={g.ps.find(p => p.reclamacoes?.length) || g.ps[0]} />
          <ComentariosDoLugar p={g.ps[0]} />
        </div>
      </div>
      {abertas.length > 0 ? <BotoesDoEndereco abertas={abertas} ids={ids} quantas={quantas} noChao={noChao} /> : <div className="botoes-entrega">
        <span className="feita">Entregue</span>
        <button className="btn contorno" onClick={() => g.ps.forEach(p => A.marcarEntregue(p, false))}>Desfazer</button>
        <button className="btn contorno" onClick={() => A.abrirXarope(g.ps[0])}>Cliente reclamou</button>
      </div>}
      {/* `data-outro-cliente`, não `data-acao`: na entregue, `data-acao` são os botões de entregar */}
      {!abertas.length && g.ps.length === 1 && A.podeSerOutroCliente(g.ps[0])
        && <button className="link" data-outro-cliente={g.ps[0].id} onClick={() => A.eraOutroCliente(g.ps[0])}>Era outro cliente? Separar aqui</button>}
      <DesfazerPorta ps={g.ps} />
      {g.ps.some(p => loja.ui.xarope === p.id) && <MarcarXarope p={g.ps[0]} />}
      {varias ? <EntregasDoEndereco ps={g.ps} aberta={listaAberta} /> : <PacotesDaParada p={g.ps[0]} />}
      <JuntarSeparadas ps={g.ps} />
      <JuntarAPortaDoNumero ps={g.ps} />
    </div>;
  })}</>;
}

// Uma fileira para entregar e outra para ir. Na porta verificada sobra só o Entreguei, e as quatro
// cabem numa fileira, como antes do Maps.
function BotoesDoEndereco({abertas, ids, quantas, noChao}: {abertas: Parada[]; ids: string; quantas: string; noChao: boolean}) {
  const confirmada = abertas[0].precisao === 'confirmado';
  // O Maps com várias paradas só existia na lista desde 02/10, e o dono deu falta dele (16/10). Mas
  // o botão "Maps" levar o trecho todo também atrapalhava: "ao clicar num Maps continua indo pra 9
  // pinos, só quero um" (dono, na rua, 25/11). O "Maps" vai só até este pino, como o Waze; o trecho
  // fica num link à parte, com quantas paradas leva. Sem rota, ou fora dela, não há trecho.
  const R = loja.e.rota;
  const trecho = R && !abertas[0].adiada ? trechoDesde(R.areas.flatMap(a => a.ordem), loja.parada, loja.e.tamTrecho, loja.e.fim, abertas[0].id) : null;
  // o ponto do fim da rota entra no link, mas não é parada para contar
  const paradasDoTrecho = trecho ? trecho.filter(x => x.ids.length).length : 0;
  const entregar = <>
    {/* porta confirmada não se marca de novo na rua: o botão ali é toque errado esperando (28/09) */}
    {noChao && !confirmada && <button className="btn ok" data-acao="aqui" data-ids={ids} onClick={() => { A.contar('balao-aqui'); A.entregueAqui(abertas); }}>Entreguei aqui{quantas}</button>}
    <button className="btn contorno-ok" data-acao="entregue" data-ids={ids} onClick={() => { A.contar('balao-entreguei'); if (abertas.length > 1) A.entregarTodas(abertas); else A.marcarEntregue(abertas[0], true); }}>Entreguei{quantas}</button>
    {!confirmada && <button className="btn contorno" data-acao="arrumar" data-ids={abertas[0].id} onClick={() => A.posicionar(abertas[0].id)}>Arrumar o pino</button>}
  </>;
  // Dentro do app, até este pino, sem mudar a ordem da rota (dono, 30/11). No pino para onde a navegação já
  // vai (a próxima, ou o escolhido), o botão não faria nada.
  const destino = R ? destinoDaVez(R, loja.parada, loja.ui.irAte)?.id : null;
  const mostraIr = !!R && abertas.every(p => p.id !== destino);
  const ir = <>
    {mostraIr && <button className="btn contorno-azul" data-acao="ir-ate-aqui" data-ids={ids} onClick={() => A.irAte(abertas[0].id)}>Ir até aqui</button>}
    {/* "Cadê o botão do Waze?" (Luan, 06/10): ele toca no pino para ir até ele. Um por endereço,
        porque um pino de ruas diferentes tem mais de um destino. Contados, aqui e em todo link
        para o Waze e o Maps (15/11): se eles vão pelo Waze, redesenhar a nossa linha quando ele
        erra a rua não serve a ninguém; medir antes de construir. */}
    <a className="btn contorno-azul" data-acao="waze" data-ids={ids} href={linkWaze(abertas[0] as Ponto)} onClick={() => A.contar('waze')} target="_blank" rel="noopener">Waze</a>
    <a className="btn contorno-azul" data-acao="maps" data-ids={ids} href={linkMaps(abertas[0] as Ponto)} onClick={() => A.contar('maps')} target="_blank" rel="noopener">Maps</a>
    {/* Na porta ele toca no pino, e é ali que procura o Depois (print de 05/10): só o cartão da
        próxima tinha. Adiada, o mesmo lugar traz de volta, que serve de desfazer. */}
    {R && (abertas.some(p => p.adiada)
      ? <button className="btn contorno" data-acao="voltar-rota" data-ids={ids} onClick={() => abertas.forEach(A.voltarParaARota)}>Voltar para a rota</button>
      : <button className="btn contorno" data-acao="depois" data-ids={ids} onClick={() => A.deixarParaDepois(...abertas)}>Depois</button>)}
  </>;
  return <div className="botoes-entrega">
    {/* na porta verificada as quatro cabem numa fileira; com o "Ir até aqui", são cinco: duas fileiras */}
    {confirmada && !mostraIr
      ? <div className="fileira">{entregar}{ir}</div>
      : <><div className="fileira">{entregar}</div><div className="fileira">{ir}</div></>}
    {/* sem porta verificada: pedir a localização ao cliente (dono, 30/11) */}
    {!confirmada && <div className="trecho-maps"><button className="link" data-acao="pedir-localizacao" data-ids={ids} onClick={() => A.pedirLocalizacao(abertas[0])}>Pedir a localização no WhatsApp</button></div>}
    {trecho && paradasDoTrecho > 1 && <div className="trecho-maps">
      <a className="link" data-acao="maps-varios" data-ids={ids} data-pontos={trecho.length} href={linkMapsVarios(trecho.map(x => x.alvo))}
        onClick={() => A.contar('maps-varios')} target="_blank" rel="noopener">Maps com as próximas {paradasDoTrecho}</a>
    </div>}
    {/* Na porta verificada, o conserto fica no cartão (dono, 25/11): por Conferir endereços eram
        seis toques e uma busca digitada. A pergunta dele segura o toque errado; com complemento e
        longe da porta, ela é "qual porta" (acoes/posicoes.ts, estouAqui). */}
    {confirmada && <button className="link" data-acao="porta-errada" data-ids={abertas[0].id} onClick={() => { A.contar('porta-errada'); A.estouAqui(abertas[0]); }}>Porta errada? Estou aqui</button>}
    {/* outro cliente no mesmo número (dono, 01/12): a porta do complemento, sem mexer na do número */}
    {confirmada && abertas.length === 1 && !abertas[0].separada && complementoDaParada(abertas[0].texto, abertas[0].bairro, loja.e.cidade)
      && <button className="link" data-acao="outra-porta" data-ids={abertas[0].id} onClick={() => A.outraPortaAqui(abertas[0])}>Outra porta deste número? Separar aqui</button>}
  </div>;
}

// Cada entrega de um mesmo endereço numa linha: o número, o que é só dela (apartamento, bloco) e os
// pacotes. Fechado quando são muitas, para os botões do endereço continuarem à vista.
function EntregasDoEndereco({ps, aberta = false}: {ps: Parada[]; aberta?: boolean}) {
  const {proprio} = partesDoEndereco(ps);
  const abertas = ps.filter(p => !p.entregue);
  // de paradas diferentes da Shopee, cada linha diz a sua (Luan, 01/12: "quinze da parada 1 e trinta da 2")
  const variasDaShopee = numerosDaShopee(ps).length > 1;
  // aberto também depois de separar: foi para marcar uma por uma que ele separou; e no pino de muitas
  return <><details className="do-endereco" open={aberta || ps.length <= 3 || ps.some(p => p.separada)}>
    <summary>As {ps.length} entregas deste endereço</summary>
    {ps.map((p, i) => <div className={`sub-entrega${p.entregue ? ' feito' : ''}`} key={p.id} data-item={p.id}>
      <span className="badge" style={{background: loja.cor(p)}}>{rotuloDe(p)}</span>
      {variasDaShopee && etiquetaDaParada([p]) && <span className="etiqueta-parada">{etiquetaDaParada([p])}</span>}
      {/* separada, o nome abre o cartão só dela, com o Arrumar o pino */}
      {p.separada
        ? <button className="o-que-muda link" data-acao="ver-uma" onClick={() => A.focar(p.id)}>{proprio[i] || 'Sem complemento'}</button>
        : <span className="o-que-muda">{proprio[i] || 'Sem complemento'}{(p.unidades || 1) > 1 ? ` · ${p.unidades} pacotes` : ''}</span>}
      {p.entregue
        ? <span className="feita">Entregue</span>
        : <>
          {/* separada é porque pode ficar noutro lugar: a porta dela se marca sozinha (26/10) */}
          {p.separada && p.precisao !== 'confirmado' && <button className="btn ok peq" data-acao="aqui-uma" onClick={() => { A.contar('separada-aqui'); A.entregueAqui([p]); }}>Entreguei aqui</button>}
          <button className="quadrado ok" aria-label={`Entregue ${rotuloDe(p)}`} data-acao="entregue-uma" onClick={() => A.marcarEntregue(p, true)}><Icone nome="check" /></button>
        </>}
    </div>)}
  </details>
  {/* "alguns são mesma pessoa e outros não" (dono, 29/10): os pacotes de uma pessoa já vêm numa
      entrega só; separar dá a cada complemento o seu pino e a sua porta */}
  {abertas.length > 1 && abertas.some(p => !p.separada) && <button className="btn contorno" data-acao="separar-entregas" onClick={() => { A.contar('separar-entregas'); A.separarAsEntregas(ps); }}>Separar as {abertas.length} entregas</button>}
  </>;
}

// Os pacotes que a planilha juntou numa parada por terem o mesmo endereço escrito. Podem ser de
// clientes em lugares diferentes (26/10, Chico Mendes 67: a mercearia e o condomínio a 1,4 km):
// separando, cada um ganha o seu Entreguei e a sua porta.
// Cada pacote com o seu ✓ (João, 27/12): entrega só ele, e na parada entregue desfaz só ele. Antes, entregar um
// pedia o Separar, e o Entreguei de uma entregava todas, sem volta a não ser desfazendo tudo.
function PacotesDaParada({p}: {p: Parada}) {
  if (!p.itens || p.itens.length < 2) return null;
  const {proprio} = partesDoEndereco(p.itens.map(it => ({texto: it.texto}) as Parada));
  // de paradas diferentes da Shopee, cada pacote diz a dele: é por ela que o app da Shopee chama
  const variasDaShopee = numerosDaShopee([p]).length > 1;
  const nome = (i: number) => p.itens![i].stop && variasDaShopee ? `P${p.itens![i].stop}` : proprio[i] || 'sem complemento';
  return <>
    <details className="do-endereco" data-pacotes={p.id} open={p.itens.length <= 3}>
      <summary>Os {p.itens.length} pacotes desta parada</summary>
      {p.itens.map((it, i) => <div className={`sub-entrega${p.entregue ? ' feito' : ''}`} key={i} data-pacote={it.tn || i}>
        <span className="o-que-muda">{it.adicional ? <b data-ads>ADS · </b> : variasDaShopee && it.stop ? `P${it.stop} · ` : ''}{it.ml ? `#${it.ml} · ` : ''}{proprio[i] || 'Sem complemento'}</span>
        {p.entregue
          ? <button className="quadrado ok marcado" aria-label={`Desfazer só ${nome(i)}`} data-acao="desfazer-pacote" onClick={() => { A.contar('desfazer-pacote'); A.desfazerUmPacote(p, i); }}><Icone nome="check" /></button>
          : <button className="quadrado ok" aria-label={`Entregue só ${nome(i)}`} data-acao="entregue-pacote" onClick={() => { A.contar('entregue-pacote'); A.entregarUmPacote(p, i); }}><Icone nome="check" /></button>}
      </div>)}
    </details>
  </>;
}

// O Separar fica no alto, junto do endereço: embaixo da lista dos pacotes ficava abaixo da dobra, e só aparecia rolando o
// cartão (celular de teste, 22/12).
function SepararPacotes({p}: {p: Parada}) {
  if (p.entregue || !p.itens || p.itens.length < 2) return null;
  return <div><button className="link" data-acao="separar" onClick={() => { A.contar('separar'); A.separar(p); }}>Separar os {p.itens.length} pacotes</button></div>;
}

// O caminho de volta do Separar (dono, 23/11: "não tem a função de juntar"): enquanto houver
// outra separada aberta no mesmo número, ela e as outras voltam a dividir a porta do endereço.
function JuntarSeparadas({ps}: {ps: Parada[]}) {
  const p = ps.find(q => q.separada && !q.entregue);
  const n = p ? separadasDoEndereco(loja.e, p).length : 0;
  if (!p || n < 2) return null;
  return <button className="btn contorno" data-acao="juntar" onClick={() => { A.contar('juntar'); A.juntar(p); }}>Juntar as {n} entregas deste endereço</button>;
}

// A entrada que o banco separou sozinho (046): o motorista desfaz ali mesmo, sem esperar o Admin (dono, 23/12).
function JuntarAPortaDoNumero({ps}: {ps: Parada[]}) {
  const p = ps.find(q => q.separada && !q.entregue && q.fonte === FONTE_SEPARADA);
  if (!p) return null;
  return <div data-juntar-numero>
    <button className="btn contorno" data-acao="juntar-porta-do-numero" onClick={() => { A.contar('juntar-porta-do-numero'); A.juntarAPortaDoNumero(p); }}>Juntar à porta do número</button>
    <div className="o-que-muda">A entrega volta para a porta do número, e a separação desta entrada sai para todos.</div>
  </div>;
}

// O pino com muitas entregas (logica/listaDoPino.ts): a lista aberta, rolando, e no alto a barra com as
// paradas da Shopee. Em Todas, o cartão de sempre (Entreguei aqui, Separar, Desfazer...) com a lista aberta e
// a parada da Shopee em cada linha; numa parada, só as dela, com o Entreguei dela. O ✓ de cada linha dá baixa
// só naquela, e desfaz.
// Abre baixo, como o cartão de um pino comum, com o mapa e o pino à vista (Pedro, 27/12: "cobre o mapa quase todo,
// eu só quero olhar o número do endereço"). A alça sobe a lista até quase a tela (Luan, 01/12, para dar baixa em
// quarenta), tocando ou arrastando, e escolher uma parada na barra também sobe: ali ele vai dar baixa.
function ListaDoPino({ps}: {ps: Parada[]}) {
  const [aba, setAba] = useState<string | null>(null);
  const [alta, setAlta] = useState(false);
  const grupos = gruposDaShopee(ps);
  const daAba = aba == null ? null : grupos.find(g => g.stop === aba) ?? null;
  const abertas = ps.filter(p => !p.entregue);
  const enderecos = agruparPorEndereco(ps);
  const R = loja.e.rota, destino = R ? destinoDaVez(R, loja.parada, loja.ui.irAte)?.id : null;
  const daVez = enderecos.find(g => g.ps.some(p => p.id === destino && !p.entregue));
  const aproxime = avisoDeAproximar(abertas);
  const {comum, proprio} = partesDoEndereco(ps);
  const indice = new Map(ps.map((p, i) => [p.id, i]));
  // de endereços diferentes no mesmo pino, cada linha diz a rua e o número dela
  const textoDe = (p: Parada) => {
    const i = indice.get(p.id)!, so = proprio[i] || 'Sem complemento';
    if (enderecos.length < 2) return so;
    const d = decompor(analisarLinha(p.texto).texto);
    return `${d.rua}${d.numero ? ', ' + d.numero : ''} · ${so}`;
  };
  const linha = (p: Parada) => <div className={`sub-entrega${p.entregue ? ' feito' : ''}`} key={p.id} data-item={p.id}>
    <span className="badge" style={{background: loja.cor(p)}}>{rotuloDe(p)}</span>
    <span className="o-que-muda">{textoDe(p)}{(p.unidades || 1) > 1 ? ` · ${p.unidades} pacotes` : ''}{aMaisNela(p)}</span>
    {p.entregue
      ? <button className="quadrado ok marcado" aria-label={`Desfazer ${rotuloDe(p)}`} data-acao="desfazer-uma" onClick={() => A.marcarEntregue(p, false)}><Icone nome="check" /></button>
      : <button className="quadrado ok" aria-label={`Entregue ${rotuloDe(p)}`} data-acao="entregue-uma" onClick={() => A.marcarEntregue(p, true)}><Icone nome="check" /></button>}
  </div>;
  // na aba da parada, a entrega que tem uma ADS dentro diz quantas
  const aMaisNela = (p: Parada) => { const n = pacotesAMais(p)?.length; return n ? <b data-ads>{` · ${n} ADS`}</b> : null; };
  // Na aba ADS, a ADS juntada numa entrega numerada é uma linha só dela, e o ✓ entrega só ela (o mesmo ✓ da lista dos
  // pacotes): é o pacote que ele procura, e o resto da entrega pode ser de outra porta.
  const linhasDoAds = (p: Parada) => {
    const is = pacotesAMais(p);
    if (!is) return [linha(p)];
    const {proprio: dela} = partesDoEndereco(p.itens!.map(it => ({texto: it.texto}) as Parada));
    const junto = numerosDaShopee([p]).map(n => `P${n}`).join('+');
    return is.map(i => <div className={`sub-entrega${p.entregue ? ' feito' : ''}`} key={`${p.id}:${i}`} data-item={p.id} data-pacote={p.itens![i].tn || i}>
      <span className="badge" style={{background: loja.cor(p)}}>{rotuloDe(p)}</span>
      <span className="o-que-muda">{dela[i] || 'Sem complemento'}{junto ? ` · junto da ${junto}` : ''}</span>
      {p.entregue
        ? <button className="quadrado ok marcado" aria-label="Desfazer só a ADS" data-acao="desfazer-pacote" onClick={() => { A.contar('desfazer-pacote'); A.desfazerUmPacote(p, i); }}><Icone nome="check" /></button>
        : <button className="quadrado ok" aria-label="Entregue só a ADS" data-acao="entregue-pacote" onClick={() => { A.contar('entregue-pacote'); A.entregarUmPacote(p, i); }}><Icone nome="check" /></button>}
    </div>);
  };
  const entregarGrupo = (g: GrupoDaShopee, texto: string) => <button className="btn contorno-ok" data-acao="entregue-parada" data-parada={g.rotulo}
    disabled={!g.faltam} onClick={() => { A.contar('entregue-parada'); A.entregarTodas(g.ps); }}>{g.faltam ? texto : `Todas da ${g.rotulo} entregues`}</button>;
  return <div className="folha" data-folha="pino" data-lista-do-pino data-alta={alta || undefined}>
    <AlcaDaLista alta={alta} mudar={setAlta} />
    <div className="folha-cab">
      <div className="titulo">Neste pino: {ps.length} entregas</div>
      <button className="quadrado" aria-label="Fechar" onClick={A.voltar}><Icone nome="x" /></button>
    </div>
    {grupos.length > 1 && <div className="abas-paradas" role="tablist" data-abas>
      <button role="tab" aria-selected={aba == null} data-aba="todas" onClick={() => setAba(null)}>Todas<span>{abertas.length}</span></button>
      {grupos.map(g => <button key={g.stop || g.rotulo} role="tab" aria-selected={aba === g.stop} data-aba={g.rotulo} onClick={() => { setAba(g.stop); setAlta(true); }}>{g.rotulo}<span>{g.faltam}</span></button>)}
    </div>}
    {daAba
      ? <>
        <div className="achado">{enderecos.length > 1 ? `${enderecos.length} endereços` : comum}</div>
        {/* o Entreguei da aba ADS entregaria a entrega inteira em que a ADS foi juntada: ali só o ✓ de cada uma */}
        {(daAba.stop !== ADS || daAba.ps.every(p => !pacotesAMais(p))) && entregarGrupo(daAba, `Entreguei as ${daAba.faltam} da ${daAba.rotulo}`)}
        {daAba.stop === ADS ? daAba.ps.flatMap(linhasDoAds) : daAba.ps.map(linha)}
      </>
      : enderecos.length > 1
        ? <>
          {aproxime && <div className="info" data-aproxime>{aproxime}</div>}
          {/* a próxima (ou a do Ir até aqui), se está neste pino, vem aberta: é nela que ele está */}
          {daVez && <><div className="achado">A próxima</div><EntregasDoPonto ps={daVez.ps} /></>}
          {/* "Não aparecia o botão de o Waze ou maps" (Luan, 19/12): o Waze é de um endereço, e está no cartão dele */}
          <div className="achado">{daVez ? 'Também neste pino' : `${enderecos.length} endereços`} · toque no endereço para o Waze e o Entreguei aqui</div>
          {enderecos.filter(g => g !== daVez).map(g => <LinhaDoEndereco key={g.chave} ps={g.ps} />)}
        </>
        : <EntregasDoPonto ps={ps} listaAberta />}
  </div>;
}

// A alça do cartão de muitas entregas: tocar sobe ou baixa a lista; arrastar para cima sobe, para baixo baixa. O
// arrasto que decidiu não vira também um toque (o click vem depois do pointerup).
const ARRASTO_PX = 30;
function AlcaDaLista({alta, mudar}: {alta: boolean; mudar: (alta: boolean) => void}) {
  const inicio = useRef<number | null>(null), arrastou = useRef(false);
  return <button className="puxador alca-da-lista" data-puxar-lista aria-expanded={alta}
    onPointerDown={e => { inicio.current = e.clientY; arrastou.current = false; e.currentTarget.setPointerCapture?.(e.pointerId); }}
    onPointerUp={e => {
      const dy = inicio.current == null ? 0 : e.clientY - inicio.current;
      inicio.current = null;
      if (Math.abs(dy) >= ARRASTO_PX) { arrastou.current = true; mudar(dy < 0); }
    }}
    onPointerCancel={() => { inicio.current = null; }}
    onClick={() => {
      if (arrastou.current) { arrastou.current = false; return; }
      A.contar(alta ? 'baixar-lista-do-pino' : 'subir-lista-do-pino');
      mudar(!alta);
    }}><i />{alta ? 'Baixar a lista' : 'Subir a lista'}</button>;
}

// Um endereço do pino numa linha (dono, 02/12: os pinos que se cobrem viraram um só, e com endereços diferentes o
// cartão empilhava um cartão inteiro por endereço, sete no condomínio). O número, a parada da Shopee, o endereço e
// o ✓, que dá baixa nas dele (e desfaz). Tocar no endereço abre o cartão só dele, com o Entreguei aqui e o Arrumar;
// o voltar traz a lista.
function LinhaDoEndereco({ps}: {ps: Parada[]}) {
  const abertas = ps.filter(p => !p.entregue);
  const {comum, proprio} = partesDoEndereco(ps);
  const partes = comum.split(',').map(x => x.trim()), titulo = partes.slice(0, 2).join(', ');
  // o que diz a casa (bloco, apartamento, referência), sem o bairro e o CEP que a planilha repete
  const daCasa = partes.slice(2).filter(x => x && !/^CEP\b/i.test(x) && x.toLowerCase() !== (ps[0].bairro || '').toLowerCase()).join(', ');
  const resto = ps.length > 1 ? `${ps.length} entregas · ${ps.reduce((n, p) => n + (p.unidades || 1), 0)} pacotes` : proprio[0] || daCasa;
  const etiqueta = etiquetaDaParada(abertas.length ? abertas : ps);
  const p = ps[0];
  return <div className={`sub-entrega linha-endereco${abertas.length ? '' : ' feito'}`} data-endereco={ps.map(x => x.id).join('+')}>
    <span className="badge" style={{background: loja.cor(p)}}>{rotuloDe(p)}{ps.length > 1 ? `+${ps.length - 1}` : ''}</span>
    <button className="o-que-muda abrir-endereco" data-acao="abrir-endereco" onClick={() => A.abrir({pino: ps.map(x => x.id), folha: 'proxima'})}>
      {etiqueta && <span className="etiqueta-parada">{etiqueta}</span>} <b>{titulo}</b>{resto && <small>{resto}</small>}
    </button>
    {abertas.length
      ? <button className="quadrado ok" aria-label={`Entregue ${titulo}`} data-acao="entregue-endereco"
        onClick={() => abertas.length === 1 ? A.marcarEntregue(abertas[0], true) : A.entregarTodas(abertas)}><Icone nome="check" /></button>
      : <button className="quadrado ok marcado" aria-label={`Desfazer ${titulo}`} data-acao="desfazer-endereco" onClick={() => ps.forEach(x => A.marcarEntregue(x, false))}><Icone nome="check" /></button>}
  </div>;
}

function CartaoPino({ids}: {ids: string[]}) {
  const ps = ids.map(loja.parada).filter((p): p is Parada => !!p);
  if (!ps.length) return null;
  // muitas entregas, ou três endereços ou mais no mesmo pino (os que se cobriam): a lista. Dois endereços cabem
  // como sempre, um cartão para cada, com o Entreguei aqui e o Arrumar à mão.
  if (ps.length >= LISTA_A_PARTIR || agruparPorEndereco(ps).length >= ENDERECOS_EM_LISTA) return <ListaDoPino key={ps[0].id} ps={ps} />;
  return <div className="folha" data-folha="pino">
    <div className="folha-cab">
      <div className="titulo">{ps.length > 1 ? `Neste pino: ${ps.length} entregas` : 'Neste pino'}</div>
      <button className="quadrado" aria-label="Fechar" onClick={A.voltar}><Icone nome="x" /></button>
    </div>
    <div className="folha-corpo"><EntregasDoPonto ps={ps} /></div>
  </div>;
}

// Livre para ele escolher (dono, 16/10): o melhor caminho ou a sequência das entregas, e os grupos
// que ele circular por cima de qualquer uma. A sequência ficava escondida numa tela de ajustes que
// ninguém abria.
function EscolhaDaOrdem() {
  const {e, ui} = useLoja();
  return <div className="ordem" role="group" aria-label="Ordem da rota" data-ordem>
    <button className={`chip ${e.ordemDoApp ? '' : 'on'}`} aria-pressed={!e.ordemDoApp} disabled={ui.ocupado} onClick={() => A.mudarOrdem(false)}>Melhor caminho</button>
    <button className={`chip ${e.ordemDoApp ? 'on' : ''}`} aria-pressed={!!e.ordemDoApp} disabled={ui.ocupado} onClick={() => A.mudarOrdem(true)}>Sequência das entregas</button>
  </div>;
}

function CartaoMontar() {
  const {e, ui} = useLoja();
  const semLocal = e.paradas.filter(p => p.lat == null && !p.entregue).length;
  // Ideia do Luan, 19/10: antes de sair, saber quantas já têm a porta certa. Numa linha que já
  // existe: uma a mais tirava o "Escolher pinos para o Maps" da tela em 412×915, e na do título o
  // crédito do mapa cobria a contagem.
  const {verificadas} = verificadasDoDia(e.paradas);
  return <div className="folha" data-folha="montar">
    <div className="titulo">{e.paradas.length} entrega(s) no mapa</div>
    <AvisoDiaNovo />
    <div className="info-contagem">
      <div className="info">A rota sai de onde você está.</div>
      <div className={verificadas ? 'verificado' : 'info'} data-verificadas>{verificadas}/{e.paradas.length} verificados</div>
    </div>
    <AvisoGaiola />
    <AvisoLongeDoCep />
    {semLocal > 0 && <div className="aviso">{semLocal} parada(s) sem local ficarão fora da rota. Corrija em Conferir.</div>}
    {/* um toque e a rota aparece no mapa (dono, 16/10): escolher a ordem e depois montar eram dois
        toques para uma decisão só */}
    <div className="rotulo-montar">Montar a rota pelo:</div>
    <div className="ordem">
      <button className="btn pri" data-montar="melhor" disabled={ui.ocupado} onClick={() => A.montarCom(false)}>Melhor caminho</button>
      <button className="btn contorno-azul" data-montar="sequencia" disabled={ui.ocupado} onClick={() => A.montarCom(true)}>Sequência das entregas</button>
    </div>
    <button className="btn grande-btn" data-circular onClick={A.circularNoMapa}>Circular grupos no mapa</button>
    <button className="link" data-escolher-maps onClick={A.escolherParaMaps}>Escolher pinos para o Maps</button>
  </div>;
}

// Os avisos da rota, numa linha cada. No cartão da próxima vêm depois dos botões: em cima, eles
// empurravam o Entreguei para fora de um cartão que agora é baixo. Na lista, vêm no alto.
function AvisosDaRota() {
  const {e} = useLoja();
  const R = e.rota!;
  const naRota = new Set(R.areas.flatMap(a => a.ordem));
  const foraDaRota = e.paradas.filter(p => !p.entregue && !p.adiada && p.lat != null && !naRota.has(p.id)).length;
  const sem = semLocal().length;
  const prev = previsoes(e);
  const estouro = R.areas.map(ra => loja.area(ra.id)).find(a => prev && prev.porArea[a.id]?.estoura);
  return <>
    <AvisoGaiola />
    <AvisoLongeDoCep />
    {estouro && prev && <div className="aviso vermelho">A área {estouro.nome} não fecha até {estouro.prazo}: previsão de terminar às {hhmm(prev.porArea[estouro.id]!.fim)} ({Math.round(prev.ritmo.segundos / 60)} min por parada, {prev.ritmo.medido ? 'seu ritmo de hoje' : 'estimado'}).</div>}
    {!R.porRuas && <div className="aviso laranja">Rota em linha reta{R.motivoSemRuas ? ` (${R.motivoSemRuas})` : ''}: não sabe de mão única. <button className="link" onClick={A.montarRota}>Tentar de novo</button></div>}
    {R.desatualizada && <div className={`aviso${R.mudouMuito ? ' laranja' : ''}`}>{R.mudouMuito
      ? 'Uma posição mudou muito depois de montar a rota: a sequência pode não valer mais.'
      : 'As posições mudaram depois de montar a rota: a sequência continua valendo, o tempo é que é de antes.'} <button className="link" onClick={A.montarRota}>Refazer a rota</button></div>}
    {foraDaRota > 0 && <div className="aviso">{foraDaRota} parada(s) nova(s) ou corrigida(s) fora da rota. <button className="link" onClick={A.montarRota}>Refazer a rota</button></div>}
    {sem > 0 && <div className="aviso">{sem} parada(s) sem local, fora da rota. <button className="link" data-ver-sem-local onClick={verSemLocal}>Ver</button></div>}
    <AvisoDiaNovo />
  </>;
}

// A caminho de um pino escolhido com "Ir até aqui": diz qual, e volta para a ordem da rota num toque.
function IndoAte() {
  const {ui} = useLoja();
  const p = ui.irAte ? loja.parada(ui.irAte) : undefined;
  if (!p || p.entregue) return null;
  const etiqueta = etiquetaDaParada([p]);
  return <div className="indo-ate" data-indo-ate>
    <span>Indo até {etiqueta || rotuloDe(p)}, fora da ordem da rota.</span>
    <button className="link" data-acao="voltar-para-ordem" onClick={A.voltarParaAOrdem}>Voltar para a ordem da rota</button>
  </div>;
}

function CartaoProxima() {
  const {e, ui} = useLoja();
  const R = e.rota!;
  let agora: {ra: RotaArea; b: string[]; k: number} | null = null;
  for (const ra of R.areas) {
    const bs = blocos(ra.ordem, loja.parada);
    const k = bs.findIndex(b => b.some(id => !loja.parada(id)!.entregue));
    if (k >= 0) { agora = {ra, b: bs[k], k}; break; }
  }
  const faltam = daRota().filter(p => !p.entregue).length;
  const adiadas = e.paradas.filter(p => p.adiada && !p.entregue).length;
  const sem = semLocal().length;
  // por entregar, com posição, e fora da sequência (parada nova, ou a que voltou de depois antes de 27/12): não contava
  // em lugar nenhum, e com a sequência vazia o cartão dava a rota por finalizada com "faltam 0" (dono, 27/12)
  const naRota = new Set(daRota().map(p => p.id));
  const fora = e.paradas.filter(p => !p.entregue && !p.adiada && p.lat != null && !naRota.has(p.id)).length;
  const puxar = <button className="puxador" data-lista onClick={() => A.abrir({folha: 'lista'})}><i />Ver a lista · faltam {faltam + adiadas + sem + fora}</button>;
  if (!agora) {
    // com uma sem local por entregar, "todas feitas" mentia
    const falta = [fora && `${fora} fora da sequência`, adiadas && `${adiadas} deixada(s) para depois`, sem && `${sem} sem local`].filter(Boolean).join(' e ');
    return <div className="folha proxima" data-folha="fim">{puxar}<AvisosDaRota />
      {/* "o app fica nisso mesmo, não finaliza nada" (dono, 16/11): o fim da rota limpa o celular
          para amanhã, sem ter de achar o Resetar no Mais. O botão logo abaixo do resumo: depois dos
          links das portas, saía do cartão em 412×915 */}
      {falta
        ? <>
          <div className="grande">Sequência concluída. Falta(m) {falta}{adiadas || sem ? ', na lista' : ''}.</div>
          <KmDaRota />
          {/* dono, 26/11: o que sobra costuma ser ocorrência; sem o botão, o cartão esperava para sempre */}
          <button className="btn pri" data-encerrar onClick={() => { A.contar('encerrar-com-sobras'); A.encerrarComSobras(); }}>Encerrar a rota</button>
          <div className="info">As que faltam ficam como não entregues. Limpa o celular para a rota de amanhã.</div>
        </>
        : <>
          <div className="grande">Rota finalizada</div>
          <ResumoDoDia />
          <KmDaRota />
          <button className="btn pri" data-encerrar onClick={() => { A.contar('encerrar-rota'); A.encerrarRota(); }}>Encerrar a rota</button>
          <div className="info">Limpa o celular para a rota de amanhã. As portas que você marcou continuam guardadas.</div>
        </>}
      <PortasDasEntregas />
      <AbrirMinhasPortas de="fim" />
    </div>;
  }
  // Indo até um pino escolhido, o cartão é dele, com os botões dele: o "Entreguei aqui" grande da próxima da
  // rota, embaixo da faixa "Indo até", era a entrega errada a um toque.
  const escolhida = ui.irAte ? loja.parada(ui.irAte) : undefined;
  if (escolhida && !escolhida.entregue) {
    const ra = R.areas.find(a => a.ordem.includes(escolhida.id));
    const b = ra && blocos(ra.ordem, loja.parada).find(x => x.includes(escolhida.id));
    agora = {ra: ra || agora.ra, b: b || [escolhida.id], k: -1};
  }
  const indo = !!escolhida && !escolhida.entregue;
  const bp = agora.b.map(loja.parada).filter((p): p is Parada => !!p);
  const pend = bp.filter(p => !p.entregue);
  const alvo = pend[0];
  // minimizado, o mapa fica com a tela: sobra a próxima numa linha, e o toque traz os botões
  if (ui.minimizado && !pend.some(p => p.id === ui.abertoAoChegar)) {
    const etiqueta = etiquetaDaParada(pend);
    return <div className="folha proxima minimizada" data-folha="proxima">
      <IndoAte />
      <button className="linha-minimizada" aria-label="Mostrar a próxima entrega" onClick={() => A.minimizarCartao(false)}>
        <span className="badge" style={{background: loja.cor(alvo)}}>{rotuloDe(alvo)}</span>
        {/* de qual parada pegar os pacotes, à vista sem abrir (dono, 28/11) */}
        {etiqueta && <span className="etiqueta-parada" data-etiqueta>{etiqueta}</span>}
        <span className="end-curto">{alvo.texto}</span>
        <Icone nome="cima" />
      </button>
    </div>;
  }
  const umEndereco = agruparPorEndereco(pend).length === 1;
  const pacotes = pend.reduce((n, p) => n + (p.unidades || 1), 0);
  const daShopee = numerosDaShopee(pend);
  const vizinhas = porPerto(e.paradas, alvo as Ponto, agora.b);
  const perna = e.pernas[agora.b[0]];
  const podeAqui = alvo.precisao !== 'confirmado' && pend.every(x => haversine(x as Ponto, alvo as Ponto) <= RAIO_BLOCO);
  // O cartão da próxima pode ter acabado de aparecer sozinho, no lugar do cartão de um pino: o toque
  // que ia para o outro não entrega esta (TOQUE_PERDIDO_MS).
  const tocar = (fazer: () => void) => () => { if (!A.cartaoAcabouDeTrocar()) fazer(); };
  const entreguei = (classe: string) => <button className={classe} data-acao="entregue" onClick={tocar(() => pend.length > 1 ? A.entregarTodas(pend) : A.marcarEntregue(alvo, true))}>Entreguei{pend.length > 1 ? ` as ${pend.length}` : ''}</button>;
  // O mapa é a maior parte da tela (pedido de 03/10, com o print do Pedro): acima dos botões fica
  // só o que ele lê antes de tocar. Os avisos da rota e o resto vêm depois, rolando o cartão.
  return <div className="folha proxima" data-folha="proxima">
    <NoTopo chave={alvo.id} />
    {/* A faixa do IndoAte tinha 80 px num cartão que não cresce: o Waze e o Depois iam para o corte da tela e o
        Entreguei para baixo dele (celular de teste, 21/12). O rótulo já diz "Indo até"; aqui fica só a volta. */}
    <div className="topo-folha">
      {indo && <button className="voltar-ordem" data-indo-ate data-acao="voltar-para-ordem" onClick={A.voltarParaAOrdem}>Voltar à ordem</button>}
      {puxar}
      <button className="minimizar" aria-label="Minimizar" onClick={() => A.minimizarCartao(true)}><Icone nome="baixo" /></button>
    </div>
    <div className="linha-entrega">
      <div className="badge grande-badge" style={{background: loja.cor(alvo)}}>{rotuloDe(alvo)}</div>
      <div className="txt">
        <div className="rotulo-proxima" data-rotulo-proxima>{indo ? 'Indo até' : 'Próxima'}{daShopee.length ? ` · ${textoDasParadas(daShopee)}` : alvo.adicional ? ' · ADS' : ''}{pacotes > 1 ? ` · ${pacotes} pacotes` : ''}{perna && perna.dur ? ` · ${fmtMin(perna.dur)}` : ''}</div>
        <div className="endereco">{alvo.texto}</div>
        {umEndereco && pend.length <= 1 && <SepararPacotes p={alvo} />}
        {/* junto do endereço, à vista sem rolar: embaixo dos botões o Pedro não via (10/10) */}
        {pend.every(x => x.precisao === 'confirmado') && <div className="verificado" data-confirmada>Endereço verificado</div>}
        {/* de onde veio a posição só importa quando ela é duvidosa */}
        {DUVIDA.has(alvo.precisao) && alvo.exibido && <div className="achado">{alvo.exibido}</div>}
        {QUASE.has(alvo.precisao) && <div className="quase" data-quase>{alvo.precisao === 'censo'
          // até alguém entregar ali, a porta do censo é o lugar mais provável, não o certo (pedido de 01/10)
          ? 'Pino na porta do censo do IBGE, não onde a planilha punha: confira na porta.'
          : alvo.precisao === 'vizinha'
            ? 'Na porta da parada vizinha de mesmo número: confira na porta.'
            // a marca que quem administra fez olhando o mapa (dono, 08/12: "estamos na sorte")
            // a entrada que o banco separou sozinho (046) também chega estimada, mas não foi quem administra que marcou
            : alvo.precisao === 'estimado' && alvo.fonte === FONTE_SEPARADA
              ? `${SEPARADA_SOZINHA}. Confira na porta.`
            : alvo.precisao === 'estimado'
              ? 'Pino estimado por quem administra, pelo mapa: ninguém entregou aqui ainda. Confira na porta.'
            // o número com o nome de um S/N do CEP (23/12): de onde veio o nome
            : alvo.precisao === 'emprestada' && alvo.emprestada?.nome
              ? `Pino na porta de "${alvo.emprestada.nome}", sem número neste CEP, pelo nome: ninguém entregou neste número ainda. Confira na porta.`
            // S/N sem porta própria (21/12): a de outro S/N do mesmo CEP, perto do ponto da planilha
            : alvo.precisao === 'emprestada'
              ? 'Pino estimado pela porta de outro endereço S/N deste CEP: ninguém entregou neste ainda. Confira na porta.'
            : 'Número aproximado: confira na porta.'}</div>}
      </div>
    </div>
    <AvisoXarope p={pend.find(x => x.reclamacoes?.length) || alvo} />
    {umEndereco && <ComentariosDoLugar p={alvo} escrever={false} />}
    {umEndereco ? <>
      {/* na porta confirmada o botão grande é o Entreguei simples: ela não se marca de novo na rua */}
      {podeAqui
        ? <button className="btn ok grande-btn" data-acao="aqui" onClick={tocar(() => { A.contar('balao-aqui'); A.entregueAqui(pend); })}>Entreguei aqui{pend.length > 1 ? ` as ${pend.length}` : ''}</button>
        : entreguei('btn ok grande-btn')}
      <div className="tres">
        <a className="btn contorno-azul" href={linkWaze(alvo as Ponto)} onClick={() => A.contar('waze')} target="_blank" rel="noopener">Waze</a>
        <button className="btn contorno" onClick={() => A.deixarParaDepois(...pend)}>Depois</button>
      </div>
      {/* Um botão de entregar só (dono, 26/11: "cada um só aparecer na hora que precisa"). Quem já
          sabe que entregou na portaria ou ao vizinho tem esta saída antes do toque; depois do
          Entreguei aqui, a mensagem traz o "Não foi na porta". */}
      {podeAqui && <div className="secundarios"><button className="link" data-acao="entregue" data-sem-porta
        onClick={tocar(() => { A.contar('entregar-sem-porta'); return pend.length > 1 ? A.entregarTodas(pend) : A.marcarEntregue(alvo, true); })}>
        Entregar{pend.length > 1 ? ` as ${pend.length}` : ''} sem marcar a porta</button></div>}
      <DesfazerPorta ps={pend} />
      {pend.length > 1 ? <EntregasDoEndereco ps={pend} /> : <PacotesDaParada p={alvo} />}
      <JuntarSeparadas ps={pend} />
      <JuntarAPortaDoNumero ps={pend} />
    </> : <>
      <div className="info">{pend.length} entregas {mesmoEndereco(pend.map(p => p.texto)) ? 'no mesmo endereço' : 'aqui perto'}:</div>
      <EntregasDoPonto ps={pend} />
    </>}
    <AvisosDaRota />
    <div className="secundarios">
      {alvo.precisao !== 'confirmado'
        ? <button className="link" onClick={() => A.estouAqui(alvo)}>Pino errado? Estou aqui</button>
        : <button className="link" data-acao="porta-errada" onClick={() => { A.contar('porta-errada'); A.estouAqui(alvo); }}>Porta errada? Estou aqui</button>}
      {alvo.precisao !== 'confirmado' && <button className="link" data-acao="colar-link" onClick={() => A.colarLinkDoMapa(alvo)}>Colar link do mapa</button>}
      {alvo.precisao !== 'confirmado' && <button className="link" data-acao="pedir-localizacao" onClick={() => A.pedirLocalizacao(alvo)}>Pedir a localização no WhatsApp</button>}
      <a className="link" href={linkMaps(alvo as Ponto)} onClick={() => A.contar('maps')} target="_blank" rel="noopener">Google Maps</a>
      <button className="link" data-escolher-maps onClick={A.escolherParaMaps}>Escolher pinos para o Maps</button>
    </div>
    {vizinhas.length > 0 && <div className="info perto">Aqui perto, fora desta parada: {vizinhas.slice(0, 3).map(v =>
      <button key={v.p.id} className="link" onClick={() => A.focar(v.p.id)}>{v.p.texto.split(',').slice(0, 2).join(',')} ({Math.round(v.distancia)} m)</button>)}{vizinhas.length > 3 ? ` e mais ${vizinhas.length - 3}.` : ''}</div>}
  </div>;
}

function LinhaParada({p}: {p: Parada}) {
  const {ui} = useLoja();
  return <>
    <div className={`parada ${p.entregue ? 'feito' : ''}`} data-item={p.id}>
      <div className="badge" style={{background: loja.cor(p)}}>{rotuloDe(p)}</div>
      {/* sem local não tem pino para abrir */}
      <button className="txt" onClick={() => p.lat != null && A.focar(p.id)}>
        <span className="end">{p.texto}</span><Meta p={p} />
        {(DUVIDA.has(p.precisao) || QUASE.has(p.precisao)) && <Tag p={p} />}
        {p.reclamacoes?.length ? <span className="etiqueta-xarope">Cliente xarope</span> : null}
      </button>
      {!p.entregue && !p.adiada && p.lat != null && loja.e.rota && <button className="quadrado" aria-label="Deixar para depois" onClick={() => A.deixarParaDepois(p)}><Icone nome="pausa" /></button>}
      {/* a reclamação costuma chegar depois de entregue: é na entrega feita que se marca */}
      {p.entregue && <button className="quadrado" aria-label="Cliente xarope" onClick={() => A.abrirXarope(p)}><Icone nome="alerta" /></button>}
      {p.entregue
        ? <button className="quadrado" aria-label="Desfazer" onClick={() => A.marcarEntregue(p, false)}><Icone nome="desfazer" /></button>
        : <button className="quadrado ok" aria-label="Entregue" onClick={() => A.marcarEntregue(p, true)}><Icone nome="check" /></button>}
    </div>
    {ui.xarope === p.id && <MarcarXarope p={p} />}
  </>;
}

function Adiadas() {
  const {e} = useLoja();
  const adiadas = e.paradas.filter(p => p.adiada && !p.entregue);
  if (!adiadas.length) return null;
  return <div className="bloco-lista">
    <div className="area-cab"><span className="txt">Deixadas para depois ({adiadas.length})</span></div>
    {adiadas.map(p => <div key={p.id}>
      <LinhaParada p={p} />
      <div className="linha">
        <button className="btn peq" onClick={() => A.posicionar(p.id)}>Marcar no mapa</button>
        <button className="btn peq" onClick={() => A.estouAqui(p)}>Estou aqui</button>
        <button className="btn peq pri" onClick={() => A.voltarParaARota(p)}>Voltar para a rota</button>
      </div>
    </div>)}
  </div>;
}

// Parada sem pino com a rota andando (14/10): fora da rota, ela não estava em parte nenhuma da
// Lista e não podia ser marcada como entregue. Aqui, com o que põe o local.
function SemLocal() {
  useLoja();
  const sem = semLocal();
  if (!sem.length) return null;
  return <div className="bloco-lista" data-sem-local>
    <div className="area-cab"><span className="txt">Sem local ({sem.length})</span></div>
    {sem.map(p => <div key={p.id}>
      <LinhaParada p={p} />
      <div className="linha">
        <button className="btn peq" onClick={() => A.posicionar(p.id)}>Marcar no mapa</button>
        <button className="btn peq" onClick={() => A.estouAqui(p)}>Estou aqui</button>
      </div>
    </div>)}
  </div>;
}

// A lista inteira, puxada para cima: só existe na tela quando está aberta, e a Rota de 95
// entregas não desenha 95 cartões o tempo todo.
// "Esses dois pinos não verificaram por quê?" (o Luan sempre pergunta ao dono, 29/10): a resposta
// do Admin, aqui, para as entregas dele. Só ao tocar: pergunta à nuvem, e precisa de sinal.
// "43 entregas, das 07:12 às 14:03": o dia em uma linha, no cartão de fim.
function ResumoDoDia() {
  const {e} = useLoja();
  const r = resumoDoDia(e);
  return <div className="info" data-resumo-do-dia>{r.entregas === 1 ? '1 entrega' : `${r.entregas} entregas`}{r.de != null && r.ate != null ? `, das ${hhmm(r.de)} às ${hhmm(r.ate)}` : ''}.</div>;
}

// Luan e João, 27/12: "uma estimativa de quantos km rodaram na rota toda, do primeiro pino ao último" (logica/kmDaRota.ts).
// Também no fim com sobras: o dia costuma acabar com uma ocorrência, e ali o número nunca apareceria.
function KmDaRota() {
  const {e} = useLoja();
  const r = resumoDoDia(e);
  const [estado, setEstado] = useState<A.ResultadoDoKm | 'calculando'>('calculando');
  // a conta espera a sessão voltar (acoes/km.ts): quando ela chega, tenta de novo
  const conta = nuvem.sessao?.user.id;
  const tentar = useCallback(() => { setEstado('calculando'); void A.calcularKm().then(setEstado); }, []);
  useEffect(() => {
    tentar();
    // sem rede no fim da rota: a conta sai sozinha quando a rede volta
    addEventListener('online', tentar);
    return () => removeEventListener('online', tentar);
  }, [tentar, r.entregas, r.ate, conta]);
  const km = A.kmGuardado();
  if (km) return <div className="info" data-km>
    Cerca de {fmtKm(km.ruas)} do primeiro ao último pino, pelas ruas, na ordem das entregas.
    {km.gps != null && ` Pelo caminho gravado: ${fmtKm(km.gps)}.`}</div>;
  if (estado === 'nada') return null;
  if (estado === 'sem-rede') return <div className="info" data-km>O km do primeiro ao último pino sai quando a rede voltar.</div>;
  if (estado === 'falhou') return <div className="info" data-km>Não consegui calcular o km do primeiro ao último pino agora.{' '}
    <button className="link" onClick={tentar}>Tentar de novo</button></div>;
  return <div className="info" data-km>Calculando o km do primeiro ao último pino…</div>;
}

function PortasDasEntregas() {
  const [r, setR] = useState<PortasDaRota | {erro: string} | 'buscando' | null>(null);
  const ver = () => {
    A.contar('portas-ver');
    setR('buscando');
    A.portasDasEntregas().then(setR, err => setR({erro: (err as Error).message}));
  };
  if (!r) return <button className="link" data-portas-ver onClick={ver}>Por que algum pino não verificou?</button>;
  if (r === 'buscando') return <div className="info">Perguntando à nuvem pelas portas…</div>;
  if ('erro' in r) return <div className="aviso">Não consegui ver as portas: {r.erro}. <button className="link" onClick={ver}>Tentar de novo</button></div>;
  return <div data-portas><PortasExplicadas r={r} textos={MOTIVOS_DO_MOTORISTA} /></div>;
}

function Lista() {
  const {e} = useLoja();
  const R = e.rota!;
  const prev = previsoes(e);
  const ultima = R.areas[R.areas.length - 1];
  const velho = R.desatualizada ? 'velho' : '';
  const trechosDe = (ra: RotaArea) => trechos(ra.ordem, loja.parada, e.tamTrecho, ra === ultima ? e.fim : null);
  const naRota = new Set(daRota().map(p => p.id));
  // a sem local entregue também: é daqui que ela se desfaz
  const feitas = [...daRota(), ...e.paradas.filter(p => p.lat == null && !naRota.has(p.id))].filter(p => p.entregue);
  const proximoTrecho = R.areas.map(trechosDe).flat().find(t => t.some(x => x.ids.some(id => !loja.parada(id)!.entregue)));
  return <div className="folha lista" data-folha="lista">
    <button className="puxador" onClick={A.voltar}><i />Voltar ao mapa</button>
    {/* é daqui que uma adiada volta para a rota: o "Refazer" tem de estar à mão */}
    <AvisosDaRota />
    {proximoTrecho && proximoTrecho.length > 1 && <a className="btn contorno-azul" href={linkMapsVarios(proximoTrecho.map(x => x.alvo))} onClick={() => A.contar('maps-varios')} target="_blank" rel="noopener">Abrir as próximas {proximoTrecho.filter(x => x.ids.length).length} no Google Maps</a>}
    <button className="link" data-escolher-maps onClick={A.escolherParaMaps}>Ou escolher os pinos no mapa</button>
    <div className="ordem-da-rota">
      <EscolhaDaOrdem />
      <div className="linha-links">
        <button className="link" data-circular onClick={A.circularNoMapa}>Circular grupos no mapa</button>
        {e.areas.some(a => a.circulo) && <button className="link" data-tirar-grupos onClick={A.tirarGrupos}>Tirar os grupos</button>}
      </div>
    </div>
    {R.areas.map((ra, i) => {
      const a = loja.area(ra.id);
      const ps = ra.ordem.map(loja.parada).filter((p): p is Parada => !!p);
      const pa = prev && prev.porArea[a.id];
      const bs = blocos(ra.ordem, loja.parada).filter(b => b.some(id => !loja.parada(id)!.entregue));
      let n = 0;
      return <div key={ra.id} className="bloco-lista">
        <div className="area-cab" style={{'--c': a.cor} as any}>
          <span className="dot" />
          <span className="txt">{a.nome}{a.prazo ? ' · até ' + a.prazo : ''}</span>
          <span className="info">{ps.filter(p => p.entregue).length}/{ps.length}</span>
          {pa && <span className={`info ${velho}`}>{pa.estoura ? 'atrasa ' : ''}{hhmm(pa.fim)}</span>}
          {R.areas.length > 1 && <>
            <button className="quadrado" disabled={i === 0} aria-label="Subir área" onClick={() => A.moverArea(a.id, -1)}><Icone nome="cima" /></button>
            <button className="quadrado" disabled={i === R.areas.length - 1} aria-label="Descer área" onClick={() => A.moverArea(a.id, 1)}><Icone nome="baixo" /></button>
          </>}
        </div>
        {/* um botão por trecho, do tamanho do número: nove botões de largura inteira empurravam
            a primeira entrega para fora da tela */}
        {bs.length > 0 && <div className="trechos"><span className="info">No Google Maps, por trecho:</span>{trechosDe(ra).map((t, k) => {
          const ini = n + 1;
          n += t.filter(x => x.ids.length).length;
          return <a key={k} className="btn peq contorno-azul" aria-label={`Trecho ${k + 1}, pontos ${ini} a ${n}`} href={linkMapsVarios(t.map(x => x.alvo))} onClick={() => A.contar('maps-varios')} target="_blank" rel="noopener">{ini}–{n}</a>;
        })}</div>}
        {/* só o que falta: a feita vai para o "N entregue(s)" do fim, mesmo com o bloco pela
            metade (pedido de 07/10, ver as feitas no meio atrapalhava) */}
        {bs.length ? bs.map(b => {
          const falta = b.map(id => loja.parada(id)!).filter(p => !p.entregue);
          return <div key={b[0]} className="bloco">
            {falta.length > 1 && <div className="info">{falta.length} entregas {mesmoEndereco(falta.map(p => p.texto)) ? 'no mesmo endereço' : 'perto'}</div>}
            {falta.map(p => <LinhaParada key={p.id} p={p} />)}
          </div>;
        }) : <div className="info">Área concluída.</div>}
      </div>;
    })}
    <Adiadas />
    <SemLocal />
    {feitas.length > 0 && <details className="feitas">
      <summary>{feitas.length} entregue(s)</summary>
      <PortasDasEntregas />
      {feitas.map(p => <LinhaParada key={p.id} p={p} />)}
    </details>}
    <div className="info rodape-lista">{fmtKm(R.dist)} · {fmtMin(R.dur)} dirigindo{R.porRuas ? '' : ' · aproximado'}.{' '}
      {R.ordemDoApp
        ? R.melhorDist != null && R.dist - R.melhorDist > 200
          ? `Você escolheu a sequência das entregas. O melhor caminho faria ${fmtKm(R.melhorDist)}, ${fmtMin(R.melhorDur!)}: ${fmtKm(R.dist - R.melhorDist)} a menos. Toque em "Melhor caminho", no alto da lista, para usá-lo.`
          : 'Você escolheu a sequência das entregas. O melhor caminho não faria diferença hoje.'
        : R.mlDist > 0 ? R.mlDist - R.dist > 200 ? `${fmtKm(R.mlDist - R.dist)} a menos que a sequência das entregas.` : 'A sequência das entregas já estava boa.' : ''}</div>
  </div>;
}

// A tela "Minhas portas verificadas" também daqui (dono, 15/11): no fim da rota, que é quando ele
// quer ver o resultado. Na tela dos pinos fica o "N/M verificados" do topo, só da rota do dia (o
// dono preferiu assim ao atalho no fim da lista). Sem conta não há o que buscar.
function AbrirMinhasPortas({de}: {de: 'fim'}) {
  if (!nuvem.sessao) return null;
  return <button className="link" data-minhas-portas-abrir={de} onClick={() => { A.contar('minhas-portas-' + de); A.abrir({tela: 'verificadas'}); }}>
    Minhas portas verificadas (14 dias)</button>;
}

// Escolher os pinos para o Maps (pedido do dono, 16/10): ele toca nos pinos na ordem em que quer
// ir, e o Maps recebe os mesmos pontos com as mesmas letras. O botão vem antes da lista dos
// escolhidos: com nove, ela passa da altura do cartão.
function CartaoEscolha() {
  const {ui} = useLoja();
  const ps = escolhidasValidas(ui.escolhidas, loja.parada).map(id => loja.parada(id)!);
  const pontos = ps as (Parada & Ponto)[];
  return <div className="folha" data-folha="escolher">
    <div className="folha-cab">
      <div className="titulo">Escolher pinos para o Maps</div>
      <button className="quadrado" aria-label="Sair" onClick={A.voltar}><Icone nome="x" /></button>
    </div>
    <div className="info">Toque nos pinos na ordem em que quer ir, até {MAPS_MAX}. Tocar de novo tira. <b data-quantas>{ps.length} de {MAPS_MAX}</b>.</div>
    {ps.length
      ? <a className="btn pri grande-btn" data-acao="abrir-maps" target="_blank" rel="noopener"
          href={ps.length > 1 ? linkMapsVarios(pontos) : linkMaps(pontos[0])}>Abrir no Maps</a>
      : <button className="btn pri grande-btn" disabled>Abrir no Maps</button>}
    {ps.map((p, i) => <div className="sub-entrega" key={p.id} data-escolhida={p.id}>
      <span className="badge" style={{background: '#111827'}}>{LETRAS[i]}</span>
      <span className="o-que-muda">{p.texto.split(',').slice(0, 2).join(',')}</span>
    </div>)}
  </div>;
}

// Circular grupos no mapa (ideia do Luan, 16/10): numa tela só, ele diz por onde começa e quantas
// leva em cada leva. O botão vem antes dos grupos, como no "Abrir no Maps": com muitos, a lista
// passa da altura do cartão.
function CartaoCircular() {
  const {e, ui} = useLoja();
  const grupos = gruposValidos(ui.grupos, loja.parada);
  const cores = coresDosGrupos(e.areas);
  const pacotes = (ids: string[]) => ids.reduce((n, id) => n + (loja.parada(id)!.unidades || 1), 0);
  const fora = e.paradas.filter(p => !p.entregue && !p.adiada && p.lat != null).length - grupos.reduce((n, g) => n + g.ids.length, 0);
  return <div className="folha" data-folha="circular">
    <div className="folha-cab">
      <div className="titulo">Circular grupos no mapa</div>
      <button className="quadrado" aria-label="Sair" onClick={A.voltar}><Icone nome="x" /></button>
    </div>
    <div className="info">Circule com o dedo as entregas que quer fazer primeiro, depois as seguintes. Dentro de cada grupo, {e.ordemDoApp ? 'segue a sequência das entregas' : 'o app acha a melhor ordem'}. Dois dedos mexem no mapa.</div>
    {/* o Desfazer junto do Montar: embaixo dos grupos, ficava fora do cartão */}
    <div className="linha">
      <button className="btn" data-desfazer-circulo disabled={!grupos.length} onClick={A.desfazerLaco}>Desfazer</button>
      <button className="btn pri" data-acao="montar-grupos" disabled={!grupos.length || ui.ocupado} onClick={A.montarPelosGrupos}>Montar nesta ordem</button>
    </div>
    {grupos.map((g, k) => <div className="sub-entrega" key={k} data-grupo={k + 1}>
      <span className="badge" style={{background: cores[k % cores.length]}}>{k + 1}</span>
      <span className="o-que-muda">{g.ids.length} entrega(s) · {pacotes(g.ids)} pacote(s)</span>
    </div>)}
    {grupos.length > 0 && <div className="info" data-fora>{fora > 0 ? `As outras ${fora} vão por último, ${e.ordemDoApp ? 'na sequência das entregas' : 'na melhor ordem'}.` : 'Todas as entregas estão num grupo.'}</div>}
  </div>;
}

export function FolhaRota() {
  const {e, ui} = useLoja();
  if (ui.folha === 'escolher') return <CartaoEscolha />;
  if (ui.folha === 'circular') return <CartaoCircular />;
  // o pino tocado pode ter sumido (parada removida, rota resetada): aí vale o cartão de sempre
  if (ui.pino && ui.pino.some(id => loja.parada(id))) return <CartaoPino ids={ui.pino} />;
  if (!e.rota) return <CartaoMontar />;
  return ui.folha === 'lista' ? <Lista /> : <CartaoProxima />;
}
