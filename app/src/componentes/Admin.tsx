import {Fragment, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {cidadeDoCep, haversine} from '../logica/geo';
import {contarConferencia, totalDe, type ItemEmConferencia, type MotoristaEmConferencia} from '../logica/conferencia';
import {CHAVES} from '../logica/guarda';
import {lugaresDosPacotes, pedacos} from '../logica/kmDaRota';
import {fmtKm} from '../logica/otimizacao';
import {montarHistorico, type EntradaDoLugar, type Historico} from '../logica/historicoDoLugar';
import {outraPorta} from '../logica/outraPorta';
import {mapaDaRevisao, type PontoDaRota} from '../logica/mapaDaRevisao';
import {ACERTOU_ATE, RESULTADOS, type LinhaDoPlacar, type Resultado} from '../logica/placarDaRevisao';
import {LONGE_DA_SHOPEE, MOTIVOS_DA_REVISAO, pacotesDaPlanilha, type MotivoDaRevisao, type PacoteParaRevisar, type ParaRevisar} from '../logica/revisaoDaRota';
import {lerPlanilhas} from '../servicos/arquivos';
import {metrosPelasRuas} from '../servicos/ruas';
import {hojeEmMaceio, type Dia, type LinhaDoDia, type ParaConferir, type SemLocal, type Suspeita} from '../logica/painel';
import type {RelatoDaNuvem} from '../logica/relatos';
import {MOTIVOS, type PortasDaRota, type VerificadasDoMotorista} from '../logica/verificacao';
import {faltaNaChave} from '../logica/texto';
import * as A from '../acoes';
import {origemDaPorta, porQuePrecisaDeVoce, situacaoDoLugar, triar} from '../logica/triagem';
import {guarda, loja, status, useLoja, type Marca} from '../loja';
import * as Adm from '../servicos/admin';
import {nuvem} from '../servicos/nuvem';
import {PortasExplicadas} from './comuns';
import {ProcurarEntrega} from './EntregasAntigas';

const CORES_MOTORISTA = ['#1d4ed8', '#db2777', '#ea580c', '#0d9488', '#7c3aed', '#65a30d'];
// a mesma cor para o mesmo motorista em todo o Admin: na lista, nas marcadas e no mapa do dia
const coresDe = (lista: Adm.Motorista[] | null) => (id: string) => CORES_MOTORISTA[Math.max(0, (lista || []).findIndex(m => m.id === id)) % CORES_MOTORISTA.length];
const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
const hora = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
const diaExtenso = (dia: string) => new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', {weekday: 'short', day: '2-digit', month: '2-digit'});

// `manter`: redesenha sem mexer no mapa nem na página, para a atualização sozinha do dia não tirar ele de onde
// estava olhando
function mostrarNoMapa(pontos: Marca[], quadro: {foco?: Marca[]; enquadrar?: Marca[]; manter?: boolean} = {}) {
  if (!pontos.length) { if (!quadro.manter) status('Nada com posição para mostrar.', 3000); return; }
  loja.ui.marcas = {pontos, foco: quadro.foco, enquadrar: quadro.enquadrar, vez: (loja.ui.marcas?.vez || 0) + 1, ...(quadro.manter ? {manter: true} : {})};
  if (window.innerWidth < 900 && !quadro.manter) window.scrollTo(0, 0);
  loja.mudou(false);
}

function useTrabalho() {
  const [ocupado, setOcupado] = useState('');
  async function correr<T>(nome: string, f: () => Promise<T>, ok?: string): Promise<T | undefined> {
    if (ocupado) return;
    setOcupado(nome);
    try {
      return await tentar(f, ok);
    } finally {
      setOcupado('');
    }
  }
  return {ocupado, correr, fazendo: (nome: string) => ocupado === nome};
}

async function tentar<T>(f: () => Promise<T>, ok?: string): Promise<T | undefined> {
  try {
    const r = await f();
    if (ok) status(ok, 3000);
    return r;
  } catch (err) {
    status('Não deu certo: ' + (err as Error).message, 6000);
  }
}

export function TelaAdmin() {
  useLoja();
  const [motoristas, setMotoristas] = useState<Adm.Motorista[] | null>(null);
  const [rotas, setRotas] = useState<Adm.RotaResumo[] | null>(null);
  const [lugares, setLugares] = useState<Adm.LugarCorrigido[] | null>(null);
  const [conferencia, setConferencia] = useState<MotoristaEmConferencia[] | {erro: string} | null>(null);
  const [dia, setDia] = useState<Dia | {erro: string} | null>(null);
  const [erro, setErro] = useState('');
  // A visita anterior, lida uma vez ao abrir: o "novo" continua na tela enquanto ele está aqui,
  // e a hora desta visita só é gravada depois que as marcações chegaram de verdade.
  const [visto] = useState(() => guarda.ler<number | null>(CHAVES.adminVisto, null));

  const [lendo, setLendo] = useState(false);
  // a hora em que o painel do dia chegou, pela carga inteira ou pela atualização sozinha
  const [diaEm, setDiaEm] = useState<number | null>(null);
  const lendoAgora = useRef(false);
  const motoristasAgora = useRef<Adm.Motorista[]>([]);
  // Cada carga tem a sua vez: a resposta de uma anterior, chegando atrasada, não mexe na tela da
  // atual. Antes uma ação no meio da carga (Aprovar, Marcar, Apagar) pedia outra e era ignorada.
  const vez = useRef(0);
  // Cada parte entra na tela quando chega: esperar as três segurava o "Precisa de você" atrás da
  // contagem das rotas, a parte mais lenta (11/10). Uma que falha não esconde as outras.
  const carregar = async () => {
    const minha = ++vez.current;
    const atual = () => vez.current === minha;
    setErro('');
    setLendo(true);
    lendoAgora.current = true;
    const falha = (err: unknown) => { if (atual()) setErro((err as Error).message); };
    const pMotoristas = Adm.listarMotoristas();
    const pRotas = Adm.listarRotasDoPeriodo();
    await Promise.all([
      pMotoristas.then(m => { if (atual()) { setMotoristas(m); motoristasAgora.current = m; } }, falha),
      // O painel do dia sai da lista de rotas, sem esperar a contagem delas, que ele não usa (revisão
      // de 19/10). Um erro nele fica nele. Os nomes dos motoristas dizem de quem é a planilha.
      pRotas.then(async r => {
        const ms = await pMotoristas.catch(() => [] as Adm.Motorista[]);
        const d = await Adm.resumoDeHoje(r, ms.filter(m => m.papel === 'motorista').map(m => m.nome)).catch(err => ({erro: (err as Error).message}));
        if (!atual()) return;
        setDia(d);
        setDiaEm(Date.now());
        // O mapa do Admin abre no dia, e o Atualizar refaz o dia, enquanto ele não pediu outra coisa. Dia
        // sem posição nenhuma não abre: o "Nada com posição para mostrar" a cada carga apagava o aviso
        // de quem tinha acabado de agir (o encerrar a conferência, no teste do GitHub de 19/10).
        if (!('erro' in d) && d.pontos.length && (!loja.ui.marcas || loja.ui.marcas.vez === vezDoDia)) verDiaNoMapa(d, coresDe(ms), rotaNoMapa);
        // sem as rotas, o dia também é erro: antes ficava vazio, e o "Esperando você" contava para sempre
      }, err => { falha(err); if (atual()) setDia({erro: (err as Error).message}); }),
      pRotas.then(Adm.contarRotas).then(r => { if (atual()) setRotas(r); }, falha),
      Adm.listarCorrecoes().then(l => {
        if (!atual()) return;
        setLugares(l);
        guarda.gravar(CHAVES.adminVisto, Date.now());
        // Os nomes que faltam chegam depois, sem segurar as decisões. Falhando, fica o endereço
        // escrito pela chave, e nenhum aviso cobre o de quem acabou de agir.
        Adm.completarNomes(l).then(comNome => { if (atual()) setLugares(comNome); }, () => {});
      }, falha),
      // sem a 022 rodada ela falha, e o resto do Admin tem de abrir mesmo assim
      Adm.listarEmConferencia().then(c => { if (atual()) setConferencia(c); }, err => { if (atual()) setConferencia({erro: (err as Error).message}); }),
    ]);
    if (atual()) { setLendo(false); lendoAgora.current = false; }
  };
  // Ao vivo (dono, 19/12: "como fazemos pra deixar 100% atualizado essa parte ao vivo?"): o celular manda cada
  // entrega na hora, e o Admin só lia ao abrir e no Atualizar. Com a tela à vista, o dia se refaz sozinho a cada
  // 30 s e ao voltar para ela. Só o dia: as marcações e a conferência, onde ele decide, não mudam debaixo do dedo.
  // Falhando (sem rede), a tabela de antes fica, com a hora em que chegou.
  const atualizarDia = async () => {
    if (lendoAgora.current || document.visibilityState !== 'visible') return;
    const minha = vez.current;
    try {
      const ms = motoristasAgora.current;
      const d = await Adm.resumoDeHoje(await Adm.listarRotasDoPeriodo(), ms.filter(m => m.papel === 'motorista').map(m => m.nome));
      if (vez.current !== minha || lendoAgora.current) return;
      setDia(d);
      setDiaEm(Date.now());
      if (loja.ui.marcas && loja.ui.marcas.vez === vezDoDia) verDiaNoMapa(d, coresDe(ms), rotaNoMapa, true);
    } catch {
      // fica a de antes; a próxima tentativa é daqui a 30 s
    }
  };
  const atualizarDiaAgora = useRef(atualizarDia);
  atualizarDiaAgora.current = atualizarDia;
  useEffect(() => {
    const t = setInterval(() => void atualizarDiaAgora.current(), DIA_A_CADA);
    const voltou = () => { if (document.visibilityState === 'visible') void atualizarDiaAgora.current(); };
    document.addEventListener('visibilitychange', voltou);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', voltou); };
  }, []);
  // aberto de novo, o Admin volta a mostrar o dia de todos; só o Atualizar mantém o motorista escolhido
  useEffect(() => { rotaNoMapa = undefined; carregar(); }, []);
  const nConferir = Array.isArray(conferencia) ? contarConferencia(conferencia) : 0;
  // o número da aba acompanha o que ele acabou de confirmar, aprovar ou apagar
  useEffect(() => {
    if (!lugares) return;
    loja.ui.esperandoAdmin = triar(lugares, Date.now(), null).decidir.length + nConferir;
    loja.mudou(false);
  }, [lugares, nConferir]);

  if (nuvem.perfil?.papel !== 'admin') return <div className="corpo"><div className="info">Só quem administra vê esta tela.</div></div>;
  const corDe = coresDe(motoristas);
  const t = lugares ? triar(lugares, Date.now(), visto) : null;
  const doLugar = {corDe, recarregar: carregar, novo: t ? t.novo : () => false};

  // Painel (dono, 19/10): os números do dia no alto; embaixo, o que espera decisão ao lado das rotas
  // de hoje, em duas colunas no computador e uma embaixo da outra no celular. O que os motoristas
  // mexeram vem antes de 14 dias de rotas; o que é de vez em quando (motoristas, base de ruas,
  // medição dos botões) fica fechado, a um toque.
  const doDia = dia && !('erro' in dia) ? dia : null;
  // Revisão de 08/11 (print do dono: o cartão dizia 1 e a linha embaixo "Nada esperando você"): o
  // cartão e a linha contam o mesmo, e só quando as três partes chegaram, para não dizer "nada"
  // antes de saber. Cada parte sabe a seção onde se resolve. Uma fonte que falhou (o painel do dia,
  // "Em conferência") não vira zero: as partes dela ficam de fora, e o total é dito incompleto.
  const diaFalhou = !!dia && 'erro' in dia;
  const confFalhou = !!conferencia && !Array.isArray(conferencia);
  const falhas = [
    ...(diaFalhou ? [{curto: 'o painel do dia', aviso: 'O painel do dia não carregou: paradas sem local e rotas para conferir não foram contadas.'}] : []),
    ...(confFalhou ? [{curto: '"Em conferência"', aviso: '"Em conferência" não carregou: as marcações em conferência não foram contadas.'}] : []),
  ];
  const pendencias: Pendencia[] | null = t && conferencia && dia ? [
    {secao: SECAO_DECIDIR, n: t.decidir.length, um: 'decisão', varios: 'decisões'},
    ...(confFalhou ? [] : [{secao: 'Em conferência', n: nConferir, um: 'marcação em conferência', varios: 'marcações em conferência'}]),
    ...(doDia ? [
      {secao: 'Paradas de hoje sem local', n: doDia.semLocal.length, um: 'parada sem local', varios: 'paradas sem local'},
      {secao: 'Rotas para conferir', n: doDia.paraConferir.length, um: 'rota para conferir', varios: 'rotas para conferir'},
    ] : []),
  ].filter(p => p.n > 0) : null;
  const esperando = pendencias ? pendencias.reduce((n, p) => n + p.n, 0) : null;
  const incompleto = falhas.length > 0;
  const decidir = t && <Lugares key="decidir" titulo={`${SECAO_DECIDIR} (${t.decidir.length})`} lista={t.decidir} aberta={t.decidir.length > 0} decidir {...doLugar}
    vazio="Nenhuma marcação esperando decisão." />;
  return <div className="corpo">
    <h2>Administração</h2>
    <div className="linha" style={{marginTop: 0}}><button className="btn" onClick={carregar} disabled={lendo}>{lendo ? 'Buscando…' : '↻ Atualizar'}</button></div>
    <ProcurarEntrega />
    {erro && <div className="aviso">Não consegui carregar: {erro}</div>}
    {(!motoristas || !rotas || !lugares) && !erro && <div className="info">Carregando…</div>}
    <NumerosDoDia dia={dia} esperando={esperando} faltam={falhas.map(f => f.curto)} pendencias={pendencias || []} />
    <div className="painel-colunas">
      <div>
        {t && <div className={esperando || (esperando != null && incompleto) ? 'aviso laranja' : 'info'} data-resumo>
          {esperando == null ? 'Contando o que espera você…'
            // "Nada nas marcações" só com as fontes de marcação inteiras: decisões e "Em conferência"
            : incompleto ? <>{esperando ? <><b>Pelo menos {esperando} esperando você:</b> {pendencias!.map(contar).join(', ')}. </> : confFalhou ? '' : 'Nada nas marcações. '}
              {falhas.map(f => f.aviso).join(' ')}</>
              : esperando ? <><b>{esperando} esperando você:</b> {pendencias!.map(contar).join(', ')}.</>
                : 'Nada esperando você.'}
          {visto != null && (t.novas
            ? ` ${t.novas} marcação(ões) nova(s) desde ${dataHora(new Date(visto).toISOString())}.`
            : ` Nada novo desde ${dataHora(new Date(visto).toISOString())}.`)}
        </div>}
        {/* o que pede ação primeiro: o "Precisa de você" vazio vai para depois das que têm o que fazer */}
        <div data-pendencias>
          {t && t.decidir.length > 0 && decidir}
          {conferencia && <EmConferencia estado={conferencia} corDe={corDe} recarregar={carregar} />}
          {doDia && <ParadasSemLocal lista={doDia.semLocal} recarregar={carregar} />}
          {doDia && <RotasParaConferir lista={doDia.paraConferir} recarregar={carregar} />}
          {t && !t.decidir.length && decidir}
        </div>
        {t && <MarcadasPorMotorista lista={t.recentes} visto={visto} {...doLugar} />}
      </div>
      <div>
        <RotasDeHoje dia={dia} corDe={corDe} diaEm={diaEm} />
        {/* depois do que espera decisão: a busca é de quando ele já sabe o que quer arrumar */}
        <ProcurarLugar />
        <RevisarPlanilha />
        <PlacarDaRevisao />
      </div>
    </div>
    <RelatosDosMotoristas />
    <ErrosDoApp />
    {rotas && <Rotas lista={rotas} />}
    {t && t.outras.length > 0 && <Lugares titulo={`Marcações mais antigas (${t.outras.length})`} lista={t.outras} {...doLugar} vazio="" />}
    {motoristas && <Motoristas lista={motoristas} recarregar={carregar} />}
    <Apagadas />
    <BaseDeRuas />
    <UsoDosBotoes />
  </div>;
}

const de = (a: number, b: number) => <>{a}<small> de {b}</small></>;

const SECAO_DECIDIR = 'Precisa de você';
interface Pendencia {secao: string; n: number; um: string; varios: string}
const contar = (p: Pendencia) => `${p.n} ${p.n === 1 ? p.um : p.varios}`;

// Abre antes de rolar: rolar até uma seção fechada mostrava só o título dela.
function irPara(secao: string) {
  const el = document.querySelector<HTMLDetailsElement>(`details[data-secao="${CSS.escape(secao)}"]`);
  if (!el) return;
  el.open = true;
  el.scrollIntoView({block: 'start'});
}

// O toque no número: o bloco das pendências, com as que têm o que fazer abertas. As que têm vêm
// primeiro, então com uma parte só o bloco começa nela.
function irParaPendencias(pendencias: Pendencia[]) {
  for (const p of pendencias) {
    const el = document.querySelector<HTMLDetailsElement>(`details[data-secao="${CSS.escape(p.secao)}"]`);
    if (el) el.open = true;
  }
  document.querySelector('[data-pendencias]')?.scrollIntoView({block: 'start'});
}

function NumerosDoDia({dia, esperando, faltam, pendencias}: {dia: Dia | {erro: string} | null; esperando: number | null; faltam: string[]; pendencias: Pendencia[]}) {
  const d = dia && !('erro' in dia) ? dia : null;
  const incompleto = faltam.length > 0;
  return <>
    {dia && 'erro' in dia && <div className="aviso">Não consegui montar o painel do dia: {dia.erro}</div>}
    <div className="kpis" data-painel>
      <div className="kpi" data-kpi="rotas">
        <div className="kpi-num">{d ? d.linhas.length : '…'}</div>
        <div className="kpi-nome">Rotas hoje</div>
        <div className="kpi-sub">{d ? `${d.naRua} motorista(s) na rua agora` : ''}</div>
      </div>
      <div className="kpi" data-kpi="entregues">
        <div className="kpi-num">{d ? de(d.entregues, d.pacotes) : '…'}</div>
        <div className="kpi-nome">Entregues hoje</div>
        {d && d.pacotes > 0 && <div className="barra"><i style={{width: `${Math.round(100 * d.entregues / d.pacotes)}%`}} /></div>}
      </div>
      <div className="kpi" data-kpi="verificados">
        <div className="kpi-num">{d ? de(d.verificados, d.enderecos) : '…'}</div>
        <div className="kpi-nome">Endereços verificados</div>
        <div className="kpi-sub">nas rotas de hoje</div>
      </div>
      {/* botões lado a lado, nenhum dentro do outro: o número leva às pendências, cada parte à sua seção */}
      {/* com uma fonte em erro, o número é "pelo menos" (N+) ou "?", nunca um 0 que pareça completo */}
      <div className={`kpi${esperando || (esperando != null && incompleto) ? ' atencao' : ''}`} data-kpi="esperando">
        {esperando
          ? <button className="kpi-botao" data-ir="pendencias" onClick={() => irParaPendencias(pendencias)}>
            <div className="kpi-num">{esperando}{incompleto ? '+' : ''}</div>
            <div className="kpi-nome">Esperando você</div>
          </button>
          : <><div className="kpi-num">{esperando == null ? '…' : incompleto ? '?' : 0}</div><div className="kpi-nome">Esperando você</div></>}
        <div className="kpi-sub">
          {pendencias.map((p, i) => <Fragment key={p.secao}>{i > 0 && ', '}<button className="link" data-ir={p.secao} onClick={() => irPara(p.secao)}>{contar(p)}</button></Fragment>)}
          {esperando != null && incompleto && <span data-incompleto>{esperando ? '; ' : ''}sem {entre(faltam)}, o total está incompleto</span>}
          {esperando === 0 && !incompleto && 'nada para resolver'}
        </div>
      </div>
    </div>
  </>;
}

const SITUACAO: Record<LinhaDoDia['situacao'], string> = {'terminou': 'var(--ok)', 'na rua': 'var(--pri)', 'parada': 'var(--laranja)', 'não começou': '#6b7280'};
// a hora exata está na coluna Última: a etiqueta cabe estreita
const duracao = (min: number) => min < 60 ? `${min} min` : `${Math.floor(min / 60)}h`;
const textoDaSituacao = (l: LinhaDoDia) => l.situacao === 'parada' ? `Parada há ${duracao(l.parada)}`
  : l.situacao === 'na rua' ? 'Na rua' : l.situacao === 'terminou' ? 'Terminou' : 'Não começou';

const DIA_A_CADA = 30_000;

function RotasDeHoje({dia, corDe, diaEm}: {dia: Dia | {erro: string} | null; corDe: (id: string) => string; diaEm: number | null}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [revisando, setRevisando] = useState<string | null>(null);
  return <section className="cartao-painel" data-secao="Rotas de hoje">
    <div className="cab-cartao"><h3>Rotas de hoje</h3>
      {dia && !('erro' in dia) && dia.pontos.length > 0 && <button className="link" data-dia-no-mapa onClick={() => verDiaNoMapa(dia, corDe)}>Ver o dia no mapa</button>}</div>
    {diaEm != null && <div className="info" data-dia-em>Atualiza sozinho a cada 30 s. Última às {new Date(diaEm).toLocaleTimeString('pt-BR')}.</div>}
    {!dia && <div className="info">Carregando…</div>}
    {dia && 'erro' in dia && <div className="info">Sem o painel do dia; as rotas estão mais abaixo.</div>}
    {dia && !('erro' in dia) && !dia.linhas.length && <div className="info">Nenhuma rota enviada hoje.</div>}
    {dia && !('erro' in dia) && dia.linhas.length > 0 && <div className="tabela-rolar"><table className="tabela-dia">
      <thead><tr><th>Motorista</th><th>Entregues</th><th>Verificados</th><th>Última</th><th>Situação</th></tr></thead>
      <tbody>{dia.linhas.map(l => <Fragment key={l.id}>
        <tr data-rota-hoje={l.id}>
          {/* dono, 07/12: "clicando enquanto eles fazem: o mapa só mostrar a rota clicada e os que foram entregues" */}
          <td>{dia && !('erro' in dia) && dia.pontos.some(p => p.rota_id === l.id)
            ? <button className="link nome-no-mapa" data-rota-no-mapa={l.id} onClick={() => verDiaNoMapa(dia, corDe, l.id)}><b>{l.motorista}</b></button>
            : <b>{l.motorista}</b>}<div className="achado">{l.arquivo || 'sem arquivo'}</div>
            {l.entregues < l.pacotes && <button className="link" data-revisar={l.id} aria-expanded={revisando === l.id}
              onClick={() => setRevisando(revisando === l.id ? null : l.id)}>{revisando === l.id ? 'Fechar a revisão' : 'Revisar a rota'}</button>}</td>
          <td>{l.entregues}/{l.pacotes}{l.pacotes > 0 && <div className="barra"><i style={{width: `${Math.round(100 * l.entregues / l.pacotes)}%`}} /></div>}
            {dia && !('erro' in dia) && <KmNoPainel pontos={dia.pontos.filter(p => p.rota_id === l.id)} rota={l.id} />}</td>
          {/* o porquê dos que faltam, num toque (dono, 29/10) */}
          <td>{l.entregues > 0
            ? <button className="link" data-porque-abrir={l.id} aria-expanded={aberta === l.id} onClick={() => setAberta(aberta === l.id ? null : l.id)}>{l.verificados}/{l.enderecos}</button>
            : `${l.verificados}/${l.enderecos}`}</td>
          <td>{l.ultima ? hora(l.ultima) : '—'}</td>
          <td><span className="tag" style={{background: SITUACAO[l.situacao]}} data-situacao={l.situacao}>{textoDaSituacao(l)}</span></td>
        </tr>
        {aberta === l.id && <tr><td colSpan={5}><PorQueNaoVerificou rota={{id: l.id, dia: hojeEmMaceio(), motorista_id: l.motorista_id}} /></td></tr>}
        {revisando === l.id && <tr><td colSpan={5}><RevisaoDaRota rotaId={l.id} /></td></tr>}
      </Fragment>)}</tbody>
    </table></div>}
  </section>;
}

// O km do primeiro ao último pino, o mesmo do cartão do fim no celular (Luan, 27/12). Só no toque: o painel se refaz a
// cada 30 s, e calcular sozinho chamaria o serviço de rotas por motorista a cada vez. Pelos pinos entregues até agora,
// na ordem das entregas; refeito no toque, já que a rota anda.
function KmNoPainel({pontos, rota}: {pontos: Dia['pontos']; rota: string}) {
  const [estado, setEstado] = useState<{metros: number} | 'calculando' | 'falhou' | 'sem-rede' | null>(null);
  const lugares = lugaresDosPacotes(pontos);
  if (lugares.length < 2) return null;
  const calcular = () => {
    if (!navigator.onLine) { setEstado('sem-rede'); return; }
    setEstado('calculando');
    void metrosPelasRuas(pedacos(lugares)).then(m => setEstado(m == null ? 'falhou' : {metros: m}));
  };
  if (estado === 'calculando') return <div className="achado" data-km-painel={rota}>Calculando o km…</div>;
  if (estado && typeof estado === 'object') return <div className="achado" data-km-painel={rota}>Cerca de {fmtKm(estado.metros)} do 1º ao último pino
    {' '}<button className="link" onClick={calcular}>Refazer</button></div>;
  return <div className="achado" data-km-painel={rota}>
    {estado === 'falhou' && 'Não consegui calcular. '}{estado === 'sem-rede' && 'Sem rede. '}
    <button className="link" data-km-calcular={rota} onClick={calcular}>{estado ? 'Tentar de novo' : 'Ver o km'}</button></div>;
}

// O motorista novo em conferência (022): o que ele marcou ou entregou e mudaria a porta para os
// outros espera aqui. Um por um o que leva a porta para onde ele marcou; as entregas no pino da
// rota, que só confirmam o pino que ele seguia, num toque só. E, de qualquer motorista, a marca
// longe de uma porta verificada (030): sem "Aprovar", porque aprovada ela pode trocar a porta ou
// não, conforme a contagem. Quem decide define a posição dela como porta, ou apaga.
function EmConferencia({estado, corDe, recarregar}: {estado: MotoristaEmConferencia[] | {erro: string}; corDe: (id: string) => string; recarregar: () => void}) {
  const {ocupado, correr, fazendo} = useTrabalho();
  // Apagar de um em um era um saco com as 33 do César de 16/10 (pedido do dono): escolhe várias
  // e apaga juntas, com a mesma pergunta antes.
  const [escolhidas, setEscolhidas] = useState<Set<string>>(() => new Set());
  if (!Array.isArray(estado)) return <details data-secao="Em conferência">
    <summary>Em conferência</summary>
    <div className="aviso">Não consegui ver as marcações em conferência: {estado.erro}</div>
  </details>;
  const chaveDe = (g: MotoristaEmConferencia, i: ItemEmConferencia) => g.id + '|' + i.chave_lugar;
  const escolher = (chaves: string[], sim: boolean) => setEscolhidas(antes => {
    const s = new Set(antes);
    for (const k of chaves) if (sim) s.add(k); else s.delete(k);
    return s;
  });
  // só as que ainda estão na lista: a decidida some quando a lista volta
  const escolhidasDe = (g: MotoristaEmConferencia) => [...g.disputas, ...g.mexem, ...g.noPino].filter(i => escolhidas.has(chaveDe(g, i)));
  const decidir = async (g: MotoristaEmConferencia, itens: ItemEmConferencia[], aprovar: boolean, nome = (aprovar ? 'ok' : 'x') + g.id + itens[0].chave_lugar) => {
    const onde = itens.length === 1 ? itens[0].endereco : `${itens.length} endereços`;
    if (!aprovar && !confirm(`Apagar o que ${g.nome} marcou em ${onde}?

A entrega continua registrada, mas a posição dela não vale para ninguém.`)) return;
    const n = await correr(nome, () => Adm.decidirMarcas(g.id, itens.map(i => i.chave_lugar), aprovar));
    if (n === undefined) return;
    escolher(itens.map(i => chaveDe(g, i)), false);
    const varias = itens.length > 1 ? itens.length : 0;
    status(aprovar
      ? (varias ? `Aprovadas as ${varias}: valem para todos os motoristas.` : 'Aprovada: vale para todos os motoristas.')
      : (varias ? `Apagadas as ${varias}: não valem para ninguém.` : 'Apagada: não vale para ninguém.'), 4000);
    recarregar();
  };
  // Grava a marcação de quem administra no ponto da marca, como o "Marcar como admin": vence a
  // contagem. E tira da conferência o que o motorista marcou no endereço, como o Separar: na Rua
  // Três, 123 (24/11) eram duas marcas a 249 m uma da outra, a outra continuava em disputa com a
  // porta nova, o cartão voltava igual e cada toque trocava a porta de lado (6 vezes até 25/11).
  const definir = async (g: MotoristaEmConferencia, i: ItemEmConferencia) => {
    if (!confirm(`Definir a posição que ${g.nome} marcou como a porta de ${i.endereco}?

Ela passa a valer para todos os motoristas, como marcação sua. As outras marcas de ${g.nome} neste endereço saem da conferência.`)) return;
    const feito = await correr('def' + g.id + i.chave_lugar, async () => {
      await Adm.confirmarPosicao(i.chave_lugar, i.lat, i.lng);
      await Adm.decidirMarcas(g.id, [i.chave_lugar], false);
      return true;
    }, 'Porta definida: vale para todos os motoristas.');
    if (feito) recarregar();
  };
  // Outra entrada do mesmo número (dono, 21/11: Chico Mendes 100 e 15, Matapoã 42): a marca dele
  // vira a porta do complemento do pacote dele e sai da disputa. A porta geral não muda, e o
  // celular usa a nova ao ler a próxima planilha com esse complemento (separarAsConhecidas).
  const separar = async (g: MotoristaEmConferencia, i: ItemEmConferencia) => {
    const nome = 'sep' + g.id + i.chave_lugar;
    const achada = await correr(nome, async () => outraPorta(await Adm.pacotesDaMarca(g.id, i.chave_lugar), i.chave_lugar, loja.e.cidade));
    if (achada === undefined) return;
    if ('motivo' in achada) {
      status(achada.motivo === 'sem complemento' ? `O pacote de ${g.nome} em ${i.endereco} não tem complemento: não há outra porta para separar.`
        : achada.motivo === 'várias entradas' ? `${g.nome} tinha neste número entregas de entradas diferentes (${achada.complementos.map(c => `"${c}"`).join(', ') || 'uma sem complemento'}): não dá para saber de qual é a marca. Defina a posição como porta ou apague.`
        : `Não achei o pacote de ${g.nome} neste endereço: não separo sem saber a entrada.`, 8000);
      return;
    }
    if (!confirm(`Separar como outra porta?

A entrada "${achada.complemento}" de ${i.endereco} passa a ter a porta onde ${g.nome} marcou. A porta geral não muda.

Vale para as próximas planilhas com esse complemento. A marca de ${g.nome} sai da disputa.`)) return;
    const feito = await correr(nome, async () => {
      await Adm.confirmarPosicao(achada.chave, i.lat, i.lng);
      await Adm.decidirMarcas(g.id, [i.chave_lugar], false);
      return true;
    }, `Separada: a entrada "${achada.complemento}" tem a porta dela.`);
    if (feito) recarregar();
  };
  const verNoMapa = (g: MotoristaEmConferencia, i: ItemEmConferencia) => mostrarNoMapa([
    {lat: i.lat, lng: i.lng, rotulo: g.nome.slice(0, 2), texto: `${g.nome} · ${i.endereco}`, cor: corDe(g.id)},
    ...(i.pino_lat != null && i.pino_lng != null ? [{lat: i.pino_lat, lng: i.pino_lng, rotulo: 'R', texto: `Pino da rota de ${g.nome} · ${i.endereco}`, cor: '#6b7280'}] : []),
    ...(i.lat_antes != null && i.lng_antes != null ? [{lat: i.lat_antes, lng: i.lng_antes, rotulo: 'P', texto: `A porta que vale hoje · ${i.endereco}`, cor: '#16a34a'}] : []),
  ]);
  const item = (g: MotoristaEmConferencia, i: ItemEmConferencia) => <div className={escolhidas.has(chaveDe(g, i)) ? 'item escolhida' : 'item'} key={i.chave_lugar} data-conferir={i.chave_lugar}>
    <label className="escolher orig">
      <input type="checkbox" checked={escolhidas.has(chaveDe(g, i))} onChange={ev => escolher([chaveDe(g, i)], ev.target.checked)} />
      {i.endereco}
    </label>
    {i.disputa && <span className="tag" style={{background: '#dc2626'}} data-disputa>em disputa</span>}
    <div className="achado">{dataHora(i.criado_em)} · {i.texto}</div>
    {i.mesmoPonto && <div className="aviso" data-mesmo-ponto>Marcada do mesmo ponto que outros {i.mesmoPonto.enderecos - 1} endereços, de {i.mesmoPonto.ruas} ruas diferentes. Confira antes de aprovar.</div>}
    <div className="linha">
      <button className="btn peq" onClick={() => verNoMapa(g, i)}>Ver no mapa</button>
      {i.disputa
        ? <button className="btn peq pri" onClick={() => definir(g, i)} disabled={!!ocupado}>{fazendo('def' + g.id + i.chave_lugar) ? 'Definindo…' : 'Definir esta posição como porta'}</button>
        : !i.no_pino && <button className="btn peq pri" onClick={() => decidir(g, [i], true)} disabled={!!ocupado}>{fazendo('ok' + g.id + i.chave_lugar) ? 'Aprovando…' : 'Aprovar'}</button>}
      {i.disputa && <button className="btn peq" onClick={() => separar(g, i)} disabled={!!ocupado}>{fazendo('sep' + g.id + i.chave_lugar) ? 'Separando…' : 'Separar como outra porta'}</button>}
      <button className="btn peq" onClick={() => decidir(g, [i], false)} disabled={!!ocupado}>{fazendo('x' + g.id + i.chave_lugar) ? 'Apagando…' : 'Apagar'}</button>
    </div>
  </div>;
  const total = contarConferencia(estado);
  // quem está em conferência aparece em Motoristas: vazia, a seção só empurrava o resto para baixo
  if (!total) return null;
  return <details open data-secao="Em conferência">
    <summary>Em conferência ({total})</summary>
    <div className="info">O que os motoristas em conferência marcaram ou entregaram e mudaria a porta para os outros. Só vale depois que você aprovar. A marca longe de uma porta verificada fica em disputa, de qualquer motorista: você define a posição dela como porta, separa como outra porta (quando é outra entrada do mesmo número) ou apaga.</div>
    {estado.map(g => <div key={g.id} data-conferencia={g.nome}>
      <div className="area-cab"><span className="txt">{g.nome} · {totalDe(g)} endereço(s)</span></div>
      {g.disputas.map(i => item(g, i))}
      {g.mexem.length > 1 && <div className="linha"><button className="btn peq" data-escolher-todas onClick={() => escolher(g.mexem.map(i => chaveDe(g, i)), true)}>Escolher as {g.mexem.length}</button></div>}
      {g.mexem.map(i => item(g, i))}
      {g.noPino.length > 0 && <>
        <div className="linha"><button className="btn pri" data-aprovar-no-pino onClick={() => decidir(g, g.noPino, true)} disabled={!!ocupado}>
          {fazendo('ok' + g.id + g.noPino[0].chave_lugar) ? 'Aprovando…' : `Aprovar as ${g.noPino.length} entregues no pino da rota`}</button></div>
        <details data-no-pino>
          <summary>Ver as {g.noPino.length} entregues no pino</summary>
          {g.noPino.map(i => item(g, i))}
        </details>
      </>}
      {/* presa embaixo enquanto a lista dele passa: com 33, o botão no fim ficava fora da tela */}
      {escolhidasDe(g).length > 0 && <div className="linha lote" data-lote>
        <button className="btn apagar" onClick={() => decidir(g, escolhidasDe(g), false, 'lote' + g.id)} disabled={!!ocupado}>
          {fazendo('lote' + g.id) ? 'Apagando…' : escolhidasDe(g).length === 1 ? 'Apagar a escolhida' : `Apagar as ${escolhidasDe(g).length} escolhidas`}</button>
        <button className="btn" onClick={() => escolher(escolhidasDe(g).map(i => chaveDe(g, i)), false)}>Desmarcar</button>
      </div>}
    </div>)}
  </details>;
}

// A porta que o Pedro verificou no lugar errado (15/10) só se arrumava carregando a planilha dele.
// Aqui o endereço se acha no que a nuvem guarda, com a porta que vale hoje e de onde ela vem, e a
// certa se grava como quem administra, tocando no mapa desta tela.
function ProcurarLugar() {
  const [busca, setBusca] = useState('');
  const [estado, setEstado] = useState<'parado' | 'procurando' | {erro: string} | Adm.LugarAchado[]>('parado');
  const [historico, setHistorico] = useState<string | null>(null);
  const procurar = async (texto: string) => {
    if (!texto.trim()) return;
    setEstado('procurando');
    try {
      setEstado(await Adm.procurarLugares(texto));
    } catch (err) {
      setEstado({erro: navigator.onLine ? (err as Error).message : 'sem internet'});
    }
  };
  const verPorta = (l: Adm.LugarAchado) => mostrarNoMapa(l.porta ? [{lat: l.porta.lat, lng: l.porta.lng, rotulo: 'P', texto: `A porta de hoje · ${l.endereco}`, cor: '#16a34a'}] : []);
  const marcar = (l: Adm.LugarAchado) => {
    if (l.porta) verPorta(l);
    else if (window.innerWidth < 900) window.scrollTo(0, 0);
    // depois de gravar, procura de novo: a porta nova aparece com a origem dela
    const texto = busca;
    marcarComVolta(l.endereco, l.chave, {marcou: () => procurar(texto), desfez: () => procurar(texto)});
  };
  return <details open data-secao="Procurar um endereço">
    <summary>Procurar um endereço</summary>
    <form className="linha" onSubmit={ev => { ev.preventDefault(); procurar(busca); }}>
      <input type="search" aria-label="Procurar um endereço" placeholder="Rua e número, ou CEP e número" value={busca} onChange={ev => setBusca(ev.target.value)} />
      <button className="btn" type="submit" disabled={estado === 'procurando' || !busca.trim()}>{estado === 'procurando' ? 'Procurando…' : 'Procurar'}</button>
    </form>
    <div className="info">Procura no que a nuvem guarda de todos os motoristas: planilhas, marcações e entregas.</div>
    {typeof estado === 'object' && !Array.isArray(estado) && <div className="aviso">Não consegui procurar: {estado.erro}</div>}
    {Array.isArray(estado) && !estado.length && <div className="info">Nada na nuvem com isso.</div>}
    {Array.isArray(estado) && estado.map(l => {
      const o = origemDaPorta(l.porta);
      return <div className="item" key={l.chave} data-lugar-achado={l.chave}>
        <div className="orig">{l.endereco}</div>
        {l.bairro && <div className="achado">{l.bairro}</div>}
        <span className="tag" style={{background: o.cor}}>{o.texto}</span>
        <div className="achado">{o.detalhe}</div>
        <div className="linha">
          {l.porta && <button className="btn peq" onClick={() => verPorta(l)}>Ver no mapa</button>}
          <button className="btn peq pri" onClick={() => marcar(l)}>Marcar como admin</button>
          <button className="btn peq" data-ver-historico aria-expanded={historico === l.chave}
            onClick={() => setHistorico(h => h === l.chave ? null : l.chave)}>{historico === l.chave ? 'Fechar histórico' : 'Ver histórico'}</button>
        </div>
        {historico === l.chave && <HistoricoDoLugar l={l} />}
      </div>;
    })}
  </details>;
}

// a cidade pelo CEP da chave: no Admin, quase sempre sem rota aberta, a do app fica vazia
const linkDeBusca = (chave: string, endereco: string, bairro: string) => 'https://www.google.com/maps/search/?api=1&query='
  + encodeURIComponent([endereco, bairro, cidadeDoCep(chave.split('|')[0]) || loja.e.cidade].filter(Boolean).join(', '));

// O aviso do que foi apagado, com o Desfazer que devolve da lixeira. Sem a 039, apagou como antes: sem volta.
function avisarApagada(msg: string, lixo: number | null, depois: () => void) {
  if (lixo == null) { status(msg, 4000); return; }
  status(msg, 15000, async () => {
    status('Devolvendo…');
    const r = await tentar(() => Adm.devolverDaLixeira(lixo));
    if (r) status(Adm.textoDaVolta(r), 6000);
    depois();
  });
}

// A marca que se grava de longe, tocando no mapa ou colando o link do Google (dono, 08/12: "essas assim que estamos na
// sorte melhor ser diferente"): vai como estimada (040), não verificada, e tem 15 s de Desfazer, que a tira pela
// lixeira. Até o motorista tocar em Atualizar, o pino dele nem mudou.
interface MarcadaAgora {chave: string; endereco: string; id: number; quando: number}
interface AoMarcar {marcou: (m: MarcadaAgora | null) => void; desfez: (m: MarcadaAgora) => void}
function marcarComVolta(endereco: string, chave: string, ao: AoMarcar) {
  A.marcarLugar({endereco,
    pergunta: `Gravar este ponto como a porta estimada de ${endereco}?\n\nOs motoristas veem o pino aqui, em laranja, como estimado. Quem entregar aqui o verifica; a marca de um motorista em outro lugar ganha dele.`,
    gravar: async (lat, lng) => {
      const {id, estimada} = await Adm.estimarPosicao(chave, lat, lng);
      const m = id == null ? null : {chave, endereco, id, quando: Date.now()};
      ao.marcou(m);
      const msg = estimada ? 'Porta estimada gravada. Os celulares só mudam o pino quando o motorista toca em Atualizar.' : 'Porta gravada: ' + Adm.FALTA_040 + '.';
      return () => status(msg, 15000, m ? () => { desfazerMarca(m, ao.desfez); } : null);
    }});
}
async function desfazerMarca(m: MarcadaAgora, desfez: (m: MarcadaAgora) => void) {
  status('Desfazendo…');
  const lixo = await tentar(() => Adm.apagarComVolta('correcoes', [m.id]));
  if (lixo === undefined) return;
  status('Desfeito: a porta voltou a ser a de antes.', 4000);
  desfez(m);
}

// O que eu (Claude) lia por script para achar a porta de outro cliente (dono, 07/12): cada marca, cada entrega com o
// complemento que a planilha escreveu, cada passagem e os comentários, com a distância até a porta de hoje.
const LONGE_DA_PORTA_M = 100;
const daPorta = (m: number | null) => m == null ? 'sem porta para comparar' : `${fmtKm(m)} da porta de hoje`;
const classeDaDistancia = (m: number | null) => m != null && m > LONGE_DA_PORTA_M ? 'achado longe' : 'achado';
function HistoricoDoLugar({l}: {l: Adm.LugarAchado}) {
  const [h, setH] = useState<Historico | 'lendo' | {erro: string}>('lendo');
  // depois de marcar ou desfazer uma entrada, lê de novo: a porta dela vem da `posicoes`, como no celular
  const [vez, setVez] = useState(0);
  const {ocupado, correr, fazendo} = useTrabalho();
  useEffect(() => {
    let vivo = true;
    const porta = l.porta ? {lat: l.porta.lat, lng: l.porta.lng} : null;
    Adm.historicoDoLugar(l.chave, loja.e.cidade, porta).then(
      d => { if (vivo) setH(montarHistorico(d)); },
      err => { if (vivo) setH({erro: navigator.onLine ? (err as Error).message : 'sem internet'}); });
    return () => { vivo = false; };
  }, [l, vez]);
  if (h === 'lendo') return <div className="info" data-historico>Lendo o histórico…</div>;
  if ('erro' in h) return <div className="aviso" data-historico>Não consegui ler o histórico: {h.erro}</div>;
  const nada = !h.marcas.length && !h.entregas.length && !h.passagens.length && !h.comentarios.length;
  // a porta de hoje por último: o marcador de cima é o último, e ela costuma estar no mesmo ponto das entregas
  const verNoMapa = () => mostrarNoMapa([
    ...h.marcas.map(m => ({...m.ponto, rotulo: 'M', texto: `Marca de ${m.quem}, ${dataHora(m.quando)}${m.complemento ? ` · porta de: ${m.complemento}` : ''}`, cor: '#1d4ed8'})),
    ...h.entregas.filter(e => e.ponto).map(e => ({...e.ponto!, rotulo: 'E', texto: `Entrega de ${e.quem}, ${diaExtenso(e.dia)} · ${e.complemento || 'sem complemento'}`, cor: '#ea580c'})),
    ...h.passagens.map(o => ({...o.ponto, rotulo: 'G', texto: `GPS de ${o.quem}, ${dataHora(o.quando)}`, cor: '#6b7280'})),
    ...(l.porta ? [{lat: l.porta.lat, lng: l.porta.lng, rotulo: 'P', texto: `A porta de hoje · ${l.endereco}`, cor: '#16a34a'}] : []),
  ]);
  // A porta de uma entrada (dono, 07/12): o que eu gravava por script como chave|complemento. A porta do número não muda.
  const marcarEntrada = (e: EntradaDoLugar) => {
    if (e.porta) mostrarNoMapa([{lat: e.porta.lat, lng: e.porta.lng, rotulo: 'P', texto: `A porta de "${e.complemento}" · ${l.endereco}`, cor: '#7c3aed'}]);
    else if (window.innerWidth < 900) window.scrollTo(0, 0);
    marcarComVolta(`${l.endereco} (${e.complemento})`, e.chave, {marcou: () => setVez(v => v + 1), desfez: () => setVez(v => v + 1)});
  };
  const desfazer = async (e: EntradaDoLugar) => {
    if (!confirm(`Desfazer a separação de "${e.complemento}"?

As marcas da porta desta entrada são apagadas e as passagens do GPS nela ficam recusadas. A entrega volta a usar a porta do número (${l.endereco}).

Vale para as próximas planilhas. Quem já está com a rota aberta continua com o pino onde está.`)) return;
    const r = await correr('desfazer' + e.chave, () => Adm.desfazerSeparacao(l.chave, e.chave),
      `Separação desfeita: "${e.complemento}" volta a usar a porta do número.`);
    if (r) setVez(v => v + 1);
  };
  // Apagar com volta (dono, 07/12): o que eu apagava por script guardando a linha antes
  const apagar = async (tabela: Adm.TabelaDaLixeira, id: number, oque: string) => {
    if (!confirm(`Apagar ${oque}?

A linha vai para a lixeira do banco: dá para desfazer logo depois, ou mais tarde em "Apagadas pelo Admin".`)) return;
    const lixo = await correr('apagar' + tabela + id, () => Adm.apagarComVolta(tabela, [id]));
    if (lixo === undefined) return;
    avisarApagada(oque[0].toUpperCase() + oque.slice(1) + ' apagada.', lixo, () => setVez(v => v + 1));
    setVez(v => v + 1);
  };
  const situacaoDaEntrada = (e: EntradaDoLugar) => !e.porta ? 'Usa a porta do número.'
    : !e.separada ? 'Tem porta própria, mas no mesmo ponto da porta do número: não separa.'
    : `Separada: porta própria${e.metros == null ? '' : ` a ${fmtKm(e.metros)} da porta do número`} (${origemDaPorta(e.porta).texto.toLowerCase()}).`;
  return <div className="historico" data-historico>
    {nada && <div className="info">Nada guardado neste endereço: nenhuma marca, entrega, passagem ou comentário.</div>}
    {h.complementos.length > 1 && <div className="aviso" data-complementos>
      Entregas com {h.complementos.length} complementos diferentes neste número: pode ser mais de um cliente na mesma porta.
    </div>}
    {h.entradas.length > 0 && <div data-historico-entradas>
      <div className="orig">Entradas deste número ({h.entradas.length})</div>
      <div className="info">Cada complemento que as planilhas trouxeram. A separada tem a porta dela, e o celular põe a entrega lá ao ler a planilha.</div>
      {h.entradas.map(e => <div key={e.chave} className="item" data-entrada={e.complemento}>
        <div><b>{e.complemento}</b>{e.pacotes ? ` · ${e.pacotes} pacote(s)` : ''}</div>
        <div className={e.separada ? 'achado' : 'info'} data-situacao-entrada>{situacaoDaEntrada(e)}</div>
        <div className="linha">
          <button className="btn peq pri" data-marcar-entrada onClick={() => marcarEntrada(e)} disabled={!!ocupado}>{e.porta ? 'Mudar a porta desta entrada' : 'Marcar a porta desta entrada'}</button>
          {e.porta && <button className="btn peq apagar" data-desfazer-separacao onClick={() => desfazer(e)} disabled={!!ocupado}>{fazendo('desfazer' + e.chave) ? 'Desfazendo…' : 'Desfazer separação'}</button>}
        </div>
      </div>)}
    </div>}
    {h.marcas.length > 0 && <div data-historico-marcas>
      <div className="orig">Marcas de porta ({h.marcas.length})</div>
      {h.marcas.map((m, i) => <div key={i} className={classeDaDistancia(m.metros)} data-marca>
        {m.quem} · {dataHora(m.quando)} · {daPorta(m.metros)}{m.complemento ? ` · porta própria de: ${m.complemento}` : ''}{m.estado ? ` · ${m.estado}` : ''}
        {m.id != null && <> <button className="link" data-apagar-marca onClick={() => apagar('correcoes', m.id!, `a marca de ${m.quem} de ${dataHora(m.quando)}`)} disabled={!!ocupado}>Apagar</button></>}
      </div>)}
    </div>}
    {h.entregas.length > 0 && <div data-historico-entregas>
      <div className="orig">Entregas ({h.entregas.length})</div>
      {h.entregas.map((e, i) => <div key={i} className={classeDaDistancia(e.metros)} data-entrega>
        {diaExtenso(e.dia)} · {e.quem} · <b>{e.complemento || 'sem complemento'}</b>{e.pacotes > 1 ? ` · ${e.pacotes} pacotes` : ''} · pino a {e.metros == null ? '?' : daPorta(e.metros)}
      </div>)}
    </div>}
    {h.passagens.length > 0 && <div data-historico-passagens>
      <div className="orig">Passagens do GPS ({h.passagens.length})</div>
      {h.passagens.map((o, i) => <div key={i} className={classeDaDistancia(o.metros)} data-passagem>
        {o.quem} · {dataHora(o.quando)} · {daPorta(o.metros)}{o.precisao != null ? ` · GPS ±${Math.round(o.precisao)} m` : ''}{o.estado ? ` · ${o.estado}` : ''}
        {o.id != null && <> <button className="link" data-apagar-passagem onClick={() => apagar('observacoes', o.id!, `a passagem de ${o.quem} de ${dataHora(o.quando)}`)} disabled={!!ocupado}>Apagar</button></>}
      </div>)}
    </div>}
    {h.comentarios.length > 0 && <div data-historico-comentarios>
      <div className="orig">Comentários ({h.comentarios.length})</div>
      {h.comentarios.map((c, i) => <div key={i} className="achado" data-comentario-historico>
        {dataHora(c.quando)} · {c.texto}{c.complemento ? ` · na porta de: ${c.complemento}` : ''}
      </div>)}
    </div>}
    <div className="linha">
      {!nada && <button className="btn peq" data-historico-mapa onClick={verNoMapa}>Ver tudo no mapa</button>}
      {/* o que eu fazia no Google antes de gravar uma porta: achar o cliente pelo endereço. De lá, tocar e segurar no
          lugar, copiar, e voltar em "Marcar como admin" > "Colar link do mapa" */}
      <a className="btn peq" data-google-maps href={linkDeBusca(l.chave, l.endereco, l.bairro)} target="_blank" rel="noopener noreferrer">Procurar no Google Maps</a>
    </div>
  </div>;
}

// Os nomes gravados no banco ficaram os de antes da tela nova (02/10): o balão do pino virou o
// cartão de baixo, e o "Ver" da Conferir virou "Ver no mapa".
const NOME_DO_BOTAO: Record<string, string> = {'conferir-desfazer': 'Desfazer a entrega (busca do Conferir)', 'conferir-entreguei-aqui': 'Entreguei aqui (busca do Conferir)', 'conferir-entreguei': 'Entreguei (busca do Conferir)', waze: 'Waze', maps: 'Google Maps (uma parada)', 'maps-varios': 'Google Maps (várias paradas)', ver: 'Ver no mapa', mapa: 'Marcar no mapa', aqui: 'Estou aqui', editar: 'Editar', remover: 'Remover',
  'balao-aqui': 'Entreguei aqui', 'ordem-ao-vivo': 'Próxima trocada pelo GPS (sozinha)', 'balao-entreguei': 'Entreguei (cartão do pino)', busca: 'Busca em Todos os endereços', 'busca-antiga': 'Procurar nos dias anteriores',
  minimizar: 'Minimizar o cartão (mapa na tela toda)', 'escolher-maps': 'Escolher pinos para o Maps', circular: 'Circular grupos no mapa',
  separar: 'Separar os pacotes da parada', 'separar-entregas': 'Separar as entregas do endereço', juntar: 'Juntar as separadas do endereço', 'separada-aqui': 'Entreguei aqui (uma separada)', 'porta-so-desta': 'Porta errada: só esta entrada', 'porta-do-endereco-todo': 'Porta errada: o endereço todo', 'outro-cliente-entregue': 'Era outro cliente (depois de entregue)', 'colar-link': 'Colar link do mapa', 'local-recebido': 'Local recebido pelo Compartilhar', 'portas-ver': 'Por que algum pino não verificou', 'minhas-portas': 'Minhas portas verificadas', 'minhas-portas-fim': 'Minhas portas verificadas (fim da rota)',
  romaneio: 'Conferir romaneio', 'romaneio-copiar': 'Copiar a lista do romaneio',
  'pinos-novos-atualizar': 'Atualizar os pinos verificados na nuvem', 'pinos-novos-fechar': 'Fechar o aviso de pinos verificados'};

// Para parar de decidir no chute quais botões ficam na frente do cartão. Mostra quanto cada um
// é usado e qual costuma vir depois de qual — dois botões que andam sempre juntos são, na
// prática, um fluxo só. Não há endereço nem pacote aqui: só nome de botão e contagem.
function UsoDosBotoes() {
  const [dados, setDados] = useState<{lista: Adm.UsoDoBotao[]; diasComDado: number} | null>(null);
  const {ocupado, correr, fazendo} = useTrabalho();
  const buscar = () => correr('uso', () => Adm.usoDosBotoes(), undefined).then(d => d && setDados(d));
  const maior = dados ? Math.max(1, ...dados.lista.map(b => b.total)) : 1;
  return <details>
    <summary>Uso dos botões do cartão</summary>
    <div className="info">Quantas vezes cada botão foi usado e qual veio logo depois dele. Serve para decidir com medida, não com opinião, quais ficam à mão.</div>
    <div className="linha"><button className="btn" onClick={buscar} disabled={!!ocupado}>{fazendo('uso') ? 'Buscando…' : dados ? '↻ Atualizar' : 'Ver a medição'}</button></div>
    {dados && !dados.lista.length && <div className="info">Ainda não chegou nada. Começa a contar assim que os motoristas usarem os botões com esta versão.</div>}
    {dados && dados.lista.length > 0 && <>
      <div className="info">{dados.diasComDado} dia(s) com dado, últimos 30.</div>
      {dados.lista.map(b => <div className="item" key={b.botao}>
        <div><b>{NOME_DO_BOTAO[b.botao] || b.botao}</b> · {b.total} vez(es)</div>
        <div className="barra" style={{height: 6, borderRadius: 99, background: 'var(--bd)', overflow: 'hidden', margin: '4px 0'}}>
          <i style={{display: 'block', height: '100%', width: `${Math.round(b.total * 100 / maior)}%`, background: 'var(--pri)'}} />
        </div>
        {b.depois.length > 0 && <div className="achado">Depois dele: {b.depois.map(d =>
          `${NOME_DO_BOTAO[d.botao] || d.botao} ${d.vezes}× (${Math.round(d.vezes * 100 / b.total)}%)`).join(' · ')}</div>}
      </div>)}
    </>}
  </details>;
}

// Os números da base só quando a seção abre (revisão de 19/10): a contagem levava 1,9 s e era pedida
// ao abrir o Admin, com a seção fechada, disputando o servidor com o que ele veio ver.
function BaseDeRuas() {
  const [c, setC] = useState<Adm.Cobertura | null>(null);
  const [estado, setEstado] = useState<'fechada' | 'contando' | 'pronta' | {erro: string}>('fechada');
  const {correr, fazendo} = useTrabalho();
  const ver = async () => {
    setEstado('contando');
    try { setC(await Adm.cobertura()); setEstado('pronta'); } catch (err) { setEstado({erro: (err as Error).message}); }
  };
  const nomear = async () => {
    const r = await correr('nomear', () => Adm.nomearRuas());
    if (r) status(r.trechos ? `${r.trechos} trecho(s) ganharam nome, em ${r.ruas} rua(s).` : 'Nenhum trecho novo para nomear ainda.', 6000);
  };
  const criar = async () => {
    const r = await correr('criar', () => Adm.criarRuasDasEntregas());
    if (r) status(r.gravadas
      ? `${r.gravadas} rua(s) que nenhum mapa tinha, desenhadas com ${r.pontos} entrega(s) de vocês.`
      : 'Nenhuma rua nova ainda: é preciso ter entregado em duas portas diferentes da mesma rua.', 8000);
    ver();
  };
  return <details data-secao="Nossa base de ruas" onToggle={ev => { if ((ev.currentTarget as HTMLDetailsElement).open && estado === 'fechada') ver(); }}>
    <summary>Nossa base de ruas</summary>
    {/* contando, nada de número: zero ali pareceria uma contagem pronta */}
    {estado === 'contando' && !c && <div className="info" data-contando>Contando a base de ruas…</div>}
    {typeof estado === 'object' && <div className="aviso" data-erro-base>Não consegui contar a base de ruas: {estado.erro}{' '}
      <button className="link" onClick={ver}>Tentar de novo</button></div>}
    {c && <>
      <div className="info">{c.ruas_com_nome} ruas com nome · {c.trechos_sem_nome} trechos ainda sem nome{c.trechos_nossos ? ` · ${c.trechos_nossos} nomeados pelas entregas de vocês` : ''}</div>
      <div className="info">{c.passagens} entregas marcadas na porta, em {c.lugares} endereços · {c.lugares_confirmados} já com posição confirmada</div>
      <div className="linha">
        <button className="btn" onClick={nomear} disabled={fazendo('nomear')}>{fazendo('nomear') ? 'Nomeando…' : 'Nomear ruas com as entregas'}</button>
        <button className="btn" onClick={criar} disabled={fazendo('criar')}>{fazendo('criar') ? 'Desenhando…' : 'Criar rua que falta no mapa'}</button>
      </div>
      <div className="info">A segunda cria o trecho de uma rua que <b>não existe em mapa nenhum</b>, usando as entregas já feitas nela. Precisa de duas portas diferentes da mesma rua.</div>
      <div className="info">Para trazer (ou atualizar) as ruas de uma cidade, no computador: <code>npm run ruas -- Aracaju</code>.</div>
    </>}
  </details>;
}

// A lixeira (039): o que o Admin apagou, para devolver depois do Desfazer de 15 s. Lida só ao abrir.
function Apagadas() {
  const [r, setR] = useState<Adm.Apagada[] | 'fechada' | 'lendo' | {erro: string}>('fechada');
  const {ocupado, correr, fazendo} = useTrabalho();
  const ler = () => { setR('lendo'); Adm.lixeira().then(setR, err => setR({erro: (err as Error).message})); };
  const devolver = async (a: Adm.Apagada) => {
    const r = await correr('devolver' + a.id, () => Adm.devolverDaLixeira(a.id));
    if (r === undefined) return;
    status(Adm.textoDaVolta(r), 6000);
    ler();
  };
  return <details data-secao="Apagadas pelo Admin" onToggle={ev => { if ((ev.currentTarget as HTMLDetailsElement).open && r === 'fechada') ler(); }}>
    <summary>Apagadas pelo Admin</summary>
    {r === 'lendo' && <div className="info">Lendo a lixeira…</div>}
    {typeof r === 'object' && !Array.isArray(r) && <div className="aviso">Não consegui ler a lixeira: {r.erro}</div>}
    {Array.isArray(r) && !r.length && <div className="info">Nada apagado pelo Admin.</div>}
    {Array.isArray(r) && r.map(a => <div className="item" key={a.id} data-apagada={a.id}>
      <div className="orig">{a.linhas.length > 1
        ? (a.tabela === 'correcoes' ? 'Marcas' : 'Passagens do GPS') + ` (${a.linhas.length})`
        : (a.tabela === 'correcoes' ? 'Marca' : 'Passagem do GPS')} · {a.linhas[0]?.chave_lugar}</div>
      <div className="achado">Apagada em {dataHora(a.apagado_em)} · feita em {a.linhas[0] ? dataHora(a.linhas[0].criado_em) : '?'}</div>
      <div className="linha">
        {a.linhas[0] && <button className="btn peq" onClick={() => mostrarNoMapa(a.linhas.map(x => ({lat: x.lat, lng: x.lng, rotulo: a.tabela === 'correcoes' ? 'M' : 'G', texto: `Apagada · ${x.chave_lugar}`, cor: '#6b7280'})))}>Ver no mapa</button>}
        <button className="btn peq pri" data-devolver onClick={() => devolver(a)} disabled={!!ocupado}>{fazendo('devolver' + a.id) ? 'Devolvendo…' : 'Devolver'}</button>
      </div>
    </div>)}
  </details>;
}

function Motoristas({lista, recarregar}: {lista: Adm.Motorista[]; recarregar: () => void}) {
  const {ocupado, correr, fazendo} = useTrabalho();
  const mudar = async (m: Adm.Motorista) => {
    if (m.ativo && !confirm(`Desativar ${m.nome}? A pessoa deixa de enviar rotas e correções, e as dela deixam de valer para os outros.`)) return;
    await correr(m.id, () => Adm.mudarAtivo(m.id, !m.ativo), m.ativo ? `${m.nome} desativado(a).` : `${m.nome} ativado(a).`);
    recarregar();
  };
  const conferir = async (m: Adm.Motorista) => {
    if (!confirm(m.conferir
      ? `Encerrar a conferência de ${m.nome}?

O que a pessoa marcar ou entregar daqui em diante vale na hora para os outros. O que já está esperando continua esperando você.`
      : `Pôr ${m.nome} em conferência?

Daqui em diante, o que a pessoa marcar ou entregar só vale para os outros depois que você aprovar.`)) return;
    await correr('c' + m.id, () => Adm.mudarConferir(m.id, !m.conferir), m.conferir ? `${m.nome}: conferência encerrada.` : `${m.nome} em conferência.`);
    recarregar();
  };
  // O que era `npm run motoristas -- senha`, `-- admin` e `-- motorista` no computador (29/10).
  const [senha, setSenha] = useState<{id: string; nome: string; senha: string} | null>(null);
  const gerarSenha = async (m: Adm.Motorista) => {
    if (!confirm(`Gerar senha nova para ${m.nome}?\n\nA senha de agora deixa de valer no próximo login. Quem já está dentro do app continua dentro.`)) return;
    const s = await correr('s' + m.id, () => Adm.novaSenha(m.id));
    if (s) setSenha({id: m.id, nome: m.nome, senha: s});
  };
  const copiarSenha = async () => {
    if (!senha) return;
    const texto = `Sua senha nova do app de rota:\n${location.origin}${location.pathname}\nSenha: ${senha.senha}`;
    try { await navigator.clipboard.writeText(texto); status('Copiado. Cole no WhatsApp do motorista.', 3000); } catch { status('Não consegui copiar: anote a senha.', 4000); }
  };
  const papel = async (m: Adm.Motorista) => {
    const novo = m.papel === 'admin' ? 'motorista' : 'admin';
    if (!confirm(novo === 'admin'
      ? `Tornar ${m.nome} administrador?\n\nA pessoa passa a ver e mudar tudo aqui no Admin: as portas de todos, as contas e as rotas.`
      : `Voltar ${m.nome} a motorista?\n\nA pessoa perde o Admin.`)) return;
    await correr('p' + m.id, () => Adm.mudarPapel(m.id, novo), novo === 'admin' ? `${m.nome} agora é administrador.` : `${m.nome} voltou a ser motorista.`);
    recarregar();
  };
  return <details>
    <summary>Motoristas ({lista.filter(m => m.papel === 'motorista').length})</summary>
    {lista.map(m => <div className="item" key={m.id} data-motorista={m.nome}>
      <div className="txt"><b>{m.nome}</b>{m.papel === 'admin' ? ' · administrador' : ''}
        <div className="achado">{m.ativo ? 'ativo' : 'desativado'}</div>
        {m.papel === 'motorista' && m.conferir && <span className="tag" style={{background: '#ea580c'}}>em conferência</span>}</div>
      <div className="linha">
        {/* sem a 022 rodada o perfil não traz o campo, e o botão não aparece */}
        {m.papel === 'motorista' && m.conferir != null && <button className="btn peq" onClick={() => conferir(m)} disabled={!!ocupado}>
          {fazendo('c' + m.id) ? 'Só um momento…' : m.conferir ? 'Encerrar conferência' : 'Pôr em conferência'}</button>}
        {m.id !== nuvem.perfil?.id && <button className="btn peq" onClick={() => mudar(m)} disabled={!!ocupado}>{fazendo(m.id) ? 'Só um momento…' : m.ativo ? 'Desativar' : 'Ativar'}</button>}
        {m.papel === 'motorista' && <button className="btn peq" data-senha-nova onClick={() => gerarSenha(m)} disabled={!!ocupado}>{fazendo('s' + m.id) ? 'Gerando…' : 'Senha nova'}</button>}
        {m.id !== nuvem.perfil?.id && <button className="btn peq" data-papel onClick={() => papel(m)} disabled={!!ocupado}>
          {fazendo('p' + m.id) ? 'Só um momento…' : m.papel === 'admin' ? 'Voltar a motorista' : 'Tornar administrador'}</button>}
      </div>
      {senha?.id === m.id && <div className="aviso" data-senha-gerada>
        Senha nova de <b>{senha.nome}</b>: <b data-senha>{senha.senha}</b>
        <div className="info">Ela só aparece agora. Copie e mande para o motorista.</div>
        <div className="linha"><button className="btn peq" onClick={copiarSenha}>Copiar para o WhatsApp</button></div>
      </div>}
    </div>)}
    <NovaConta recarregar={recarregar} />
  </details>;
}

// Colar o e-mail e sair com a senha (pedido de 03/10): a mensagem já vai pronta para o WhatsApp,
// com o endereço do app. A senha só aparece aqui, uma vez: o banco guarda só o embaralhado dela.
function NovaConta({recarregar}: {recarregar: () => void}) {
  const [email, setEmail] = useState('');
  const [nome, setNome] = useState('');
  const [criada, setCriada] = useState<(Adm.ContaNova & {email: string}) | null>(null);
  const {correr, fazendo} = useTrabalho();
  const criar = async () => {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { status('Cole o e-mail do motorista.', 4000); return; }
    const conta = await correr('criar', () => Adm.criarMotorista(e, nome.trim()));
    if (!conta) return;
    setCriada({...conta, email: e});
    setEmail('');
    setNome('');
    recarregar();
  };
  const copiar = async () => {
    if (!criada) return;
    const texto = `Seu acesso ao app de rota:\n${location.origin}${location.pathname}\nE-mail: ${criada.email}\nSenha: ${criada.senha}`;
    try { await navigator.clipboard.writeText(texto); status('Copiado. Cole no WhatsApp do motorista.', 3000); } catch { status('Não consegui copiar: anote a senha.', 4000); }
  };
  return <div className="item" data-nova-conta>
    <b>Criar conta de motorista</b>
    <input type="email" inputMode="email" autoComplete="off" aria-label="E-mail do motorista" placeholder="Cole o e-mail" value={email} onChange={ev => setEmail(ev.target.value)} />
    <input type="text" autoComplete="off" aria-label="Nome do motorista" placeholder="Nome (se vazio, usa o começo do e-mail)" value={nome} onChange={ev => setNome(ev.target.value)} />
    <button className="btn pri" onClick={criar} disabled={fazendo('criar')}>{fazendo('criar') ? 'Criando…' : 'Criar conta'}</button>
    {criada && <div className="aviso" data-conta-criada>
      Conta criada: <b>{criada.nome}</b> ({criada.email})<br />Senha: <b data-senha>{criada.senha}</b>
      <div className="info">Ela só aparece agora. Copie e mande para o motorista.</div>
      <div className="linha"><button className="btn peq" onClick={copiar}>Copiar para o WhatsApp</button></div>
    </div>}
  </div>;
}

// "Por que alguns pinos que eles finalizam a rota toda não ficam verificados" (dono, 29/10): o
// porquê de cada endereço entregue sem a porta verificada, num toque, em vez de pedir a medição.
function PorQueNaoVerificou({rota}: {rota: {id: string; dia: string; motorista_id?: string | null}}) {
  const [r, setR] = useState<PortasDaRota | {erro: string} | null>(null);
  // Pelos campos, não pelo objeto: quem chama monta a rota a cada desenho (Minhas portas), e depender dela buscaria
  // as portas de novo a cada leitura do GPS.
  const {id, dia, motorista_id} = rota;
  const ver = useCallback(() => {
    setR(null);
    Adm.portasDaRota({id, dia, motorista_id}).then(setR, err => setR({erro: (err as Error).message}));
  }, [id, dia, motorista_id]);
  useEffect(ver, [ver]);
  if (!r) return <div className="info" data-porque-buscando>Buscando as portas desta rota…</div>;
  if ('erro' in r) return <div className="aviso">Não consegui ver as portas desta rota: {r.erro} <button className="link" onClick={ver}>Tentar de novo</button></div>;
  return <div data-porque={rota.id}><PortasExplicadas r={r} textos={MOTIVOS} /></div>;
}

// A revisão da rota do dia (dono, 07/12): o que eu, Claude, conferia por script antes de ele sair, com o que a nuvem
// guarda. Só as que faltam entregar; cada uma com o mapa, o histórico do endereço e a marca de quem administra.
type Revisao = Awaited<ReturnType<typeof Adm.revisaoDaRota>>;
type ItemDaRevisao = ParaRevisar<Adm.PortaDaRevisao>;
function RevisaoDaRota({rotaId}: {rotaId: string}) {
  const [r, setR] = useState<Revisao | {erro: string} | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    setR(null);
    Adm.revisaoDaRota(rotaId, loja.e.cidade).then(x => { if (vivo) setR(x); }, err => { if (vivo) setR({erro: navigator.onLine ? (err as Error).message : 'sem internet'}); });
    return () => { vivo = false; };
  }, [rotaId, vez]);
  // a rota do motorista no mapa de cada endereço: lida uma vez, no primeiro Ver no mapa
  const daRota = useMemo(() => {
    let lida: Promise<PontoDaRota[]> | null = null;
    return () => lida ??= Adm.pacotesDaRota(rotaId).then(ps => ps.filter(p => p.lat != null && p.lng != null).map(p => ({
      lat: p.lat!, lng: p.lng!, endereco: p.endereco, parada: p.parada ?? null, entregue: !!p.entregue_em,
    })), err => { lida = null; throw err; });
  }, [rotaId]);
  return <ListaDaRevisao id={rotaId} r={r} recarregar={() => setVez(v => v + 1)} daRota={daRota} />;
}

// A planilha escolhida aqui (dono, 07/12: "as 3 opções"): revisada antes de qualquer motorista abri-la no app.
function RevisarPlanilha() {
  const [itens, setItens] = useState<PacoteParaRevisar[] | null>(null);
  const [nome, setNome] = useState('');
  const [r, setR] = useState<Revisao | {erro: string} | null>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (!itens) return;
    let vivo = true;
    setR(null);
    Adm.revisaoDaPlanilha(itens, loja.e.cidade).then(x => { if (vivo) setR(x); }, err => { if (vivo) setR({erro: navigator.onLine ? (err as Error).message : 'sem internet'}); });
    return () => { vivo = false; };
  }, [itens, vez]);
  const escolher = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const lidos = await lerPlanilhas([f]);
      if (!lidos.length) { status('Nenhuma entrega lida nesta planilha.', 5000); return; }
      setNome(f.name);
      setItens(pacotesDaPlanilha(lidos, loja.e.cidade));
    } catch (err) {
      status('Não consegui ler a planilha: ' + (err as Error).message, 6000);
    }
  };
  return <details data-secao="Revisar uma planilha">
    <summary>Revisar uma planilha</summary>
    <div className="info">Escolha a planilha da rota: o Admin confere cada endereço com as portas da nuvem e com o ponto da Shopee, antes de qualquer motorista abrir.</div>
    <label className="btn">Escolher a planilha<input type="file" data-revisar-planilha accept=".xlsx,.xls,.csv,.txt" onChange={escolher} hidden /></label>
    {itens && <div className="achado" data-planilha-revisada>{nome} · {itens.length} pacote(s)</div>}
    {itens && <ListaDaRevisao id="planilha" r={r} recarregar={() => setVez(v => v + 1)} daRota={async () => itens
      .filter(p => p.lat != null && p.lng != null).map(p => ({lat: p.lat!, lng: p.lng!, endereco: p.endereco, parada: p.parada, entregue: false}))} />}
  </details>;
}

// O placar da revisão (dono, 07/12: "atualizando todo dia com as rotas feitas"): a cada abertura do Admin, as entregas
// dos 14 dias dizem se o aviso de 500 m acerta e quanto a Shopee erra na primeira vez. E o último dia antes de hoje
// mostra o que saiu errado nele, para arrumar antes da próxima rota.
const ERROS_DO_PLACAR: Resultado[] = ['aviso-porta-errada', 'porta-errada-sem-aviso', 'primeira-shopee-errada', 'aviso-nenhum'];
function PlacarDaRevisao() {
  const [p, setP] = useState<Adm.Placar | {erro: string} | null>(null);
  const [vez, setVez] = useState(0);
  const [aberto, setAberto] = useState<Resultado | null>(null);
  const [historico, setHistorico] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    setP(null);
    Adm.placarDoPeriodo().then(x => { if (vivo) setP(x); }, err => { if (vivo) setP({erro: navigator.onLine ? (err as Error).message : 'sem internet'}); });
    return () => { vivo = false; };
  }, [vez]);
  const hoje = hojeEmMaceio();
  const ok = p && !('erro' in p) ? p : null;
  const diaDe = (l: LinhaDoPlacar) => ok?.rotas.get(l.rota_id)?.dia || '';
  const ontem = ok ? ok.linhas.map(diaDe).filter(d => d && d < hoje).sort().pop() || null : null;
  const deOntem = ok && ontem ? ok.linhas.filter(l => diaDe(l) === ontem && ERROS_DO_PLACAR.includes(l.resultado)) : [];
  const c = ok?.contagem;
  const avisados = c ? c['aviso-shopee-errou'] + c['aviso-porta-errada'] + c['aviso-nenhum'] : 0;
  const primeira = c ? c['primeira-shopee-certa'] + c['primeira-shopee-errada'] : 0;
  const pct = (n: number, de: number) => de ? ` (${Math.round(n / de * 100)}%)` : '';
  const item = (l: LinhaDoPlacar) => {
    const r = ok!.rotas.get(l.rota_id), k = l.rota_id + l.chave;
    const verNoMapa = () => mostrarNoMapa([
      ...(l.pino.lat !== l.shopee.lat || l.pino.lng !== l.shopee.lng ? [{...l.pino, rotulo: 'R', texto: `O pino da rota · ${l.endereco}`, cor: '#6b7280'}] : []),
      {...l.shopee, rotulo: 'S', texto: `O ponto da Shopee · ${l.endereco}`, cor: '#ea580c'},
      {...l.entrega, rotulo: 'E', texto: `Onde entregou · ${l.endereco}`, cor: '#16a34a'},
    ]);
    return <div className="item" key={k} data-placar-item={l.chave}>
      <div className="orig">{l.endereco}</div>
      <div className="achado">{r ? `${r.motorista}, ${diaExtenso(r.dia)}. ` : ''}Entregue a {fmtKm(l.doPino)} do pino da rota e a {fmtKm(l.daShopee)} do ponto da Shopee.</div>
      <div className="linha">
        <button className="btn peq" onClick={verNoMapa}>Ver no mapa</button>
        {ERROS_DO_PLACAR.includes(l.resultado) && <button className="btn peq pri" data-placar-marcar onClick={() => {
          verNoMapa();
          marcarComVolta(l.endereco, l.chave, {marcou: () => {}, desfez: () => {}});
        }}>Marcar como admin</button>}
        <button className="btn peq" aria-expanded={historico === k} onClick={() => setHistorico(h => h === k ? null : k)}>{historico === k ? 'Fechar histórico' : 'Ver histórico'}</button>
      </div>
      {historico === k && <HistoricoDoLugar l={{chave: l.chave, endereco: l.endereco, bairro: '', porta: null} as Adm.LugarAchado} />}
    </div>;
  };
  return <details data-secao="Placar da revisão">
    <summary>Placar da revisão{deOntem.length ? ` · ${deOntem.length} de ${diaExtenso(ontem!)} para conferir` : ''}</summary>
    {!p && <div className="info" data-placar-lendo>Contando as entregas…</div>}
    {p && 'erro' in p && <div className="aviso">Não consegui contar: {p.erro} <button className="link" onClick={() => setVez(v => v + 1)}>Tentar de novo</button></div>}
    {ok && !ok.linhas.length && <div className="info" data-placar>Nada para contar ainda: o placar começa com as planilhas abertas depois de 07/12, que guardam o ponto da Shopee, quando o motorista entrega.</div>}
    {ok && ok.linhas.length > 0 && c && <div data-placar>
      <div className="info">{ok.linhas.length} endereço(s) entregue(s) nos últimos 14 dias, cada um comparando onde entregou com o pino da rota e com o ponto da Shopee (vale a até {ACERTOU_ATE} m).</div>
      {avisados > 0 && <div className="achado" data-placar-aviso>O aviso de porta longe da Shopee ({LONGE_DA_SHOPEE} m): em {avisados}, a porta estava certa em {c['aviso-shopee-errou']}{pct(c['aviso-shopee-errou'], avisados)} e a Shopee em {c['aviso-porta-errada']}{pct(c['aviso-porta-errada'], avisados)}.</div>}
      {primeira > 0 && <div className="achado" data-placar-primeira>Primeira vez no endereço: a Shopee errou por mais de {ACERTOU_ATE} m em {c['primeira-shopee-errada']} de {primeira}{pct(c['primeira-shopee-errada'], primeira)}.</div>}
      {(Object.keys(RESULTADOS) as Resultado[]).filter(r => c[r]).map(r => <div key={r} data-placar-resultado={r}>
        <button className="link" aria-expanded={aberto === r} onClick={() => setAberto(a => a === r ? null : r)}>{RESULTADOS[r]}: {c[r]}</button>
        {aberto === r && ok.linhas.filter(l => l.resultado === r).map(item)}
      </div>)}
      {ontem && <div data-placar-ontem={ontem}>
        <div className="orig">{diaExtenso(ontem)}: {deOntem.length ? `${deOntem.length} entrega(s) longe do pino da rota, para conferir a porta` : 'nada longe do pino da rota'}</div>
        {deOntem.map(item)}
      </div>}
    </div>}
  </details>;
}

function ListaDaRevisao({id, r, recarregar, daRota}: {id: string; r: Revisao | {erro: string} | null; recarregar: () => void; daRota: () => Promise<PontoDaRota[]>}) {
  const [historico, setHistorico] = useState<string | null>(null);
  // as marcadas de longe nesta revisão: somem da lista ao ganhar porta, e aqui ficam com o Apagar à mão
  const [marcadas, setMarcadas] = useState<MarcadaAgora[]>([]);
  // um objeto por leitura: o histórico lê de novo quando recebe outro
  const chaveDoItem = (i: ItemDaRevisao) => (i.entrada || i.chave || i.endereco) + i.paradas.join(',');
  const lugares = useMemo(() => new Map(r && !('erro' in r) ? r.itens.filter(i => i.chave).map(i =>
    [chaveDoItem(i), {chave: i.chave!, endereco: i.endereco, bairro: '', porta: i.porta} as Adm.LugarAchado]) : []), [r]);
  if (!r) return <div className="info" data-revisao-lendo>Revisando…</div>;
  if ('erro' in r) return <div className="aviso">Não consegui revisar: {r.erro} <button className="link" onClick={recarregar}>Tentar de novo</button></div>;
  const tirar = (m: MarcadaAgora) => { setMarcadas(l => l.filter(x => x.id !== m.id)); recarregar(); };
  const listaDasMarcadas = marcadas.length > 0 && <div data-marcadas-agora>
    <div className="orig">Marcadas agora ({marcadas.length})</div>
    {marcadas.map(m => <div className="item" key={m.id} data-marcada={m.chave}>
      <div>{m.endereco}</div>
      <div className="achado">Marcada por você às {hora(new Date(m.quando).toISOString())}. Quem já carregou a rota só vê a mudança se tocar em Atualizar.</div>
      <div className="linha"><button className="btn peq apagar" data-apagar-marcada onClick={() => desfazerMarca(m, tirar)}>Apagar esta marca</button></div>
    </div>)}
  </div>;
  if (!r.itens.length) return <div data-revisao={id}>
    {listaDasMarcadas}
    <div className="info">Nada a conferir nas {r.abertas} entregas que faltam: todas com porta, perto do ponto da Shopee, e nenhum número com outro cliente separado.</div>
  </div>;
  const nome = (i: ItemDaRevisao) => `${i.paradas.length ? 'P' + i.paradas.join(', P') + ' · ' : ''}${i.endereco}`;
  // o endereço no meio da rota (dono, 08/12): sem a rota, ao menos o endereço
  const verNoMapa = async (i: ItemDaRevisao) => {
    let rota: PontoDaRota[] = [];
    try { rota = await daRota(); } catch { status('Não consegui ler a rota: no mapa, só este endereço.', 4000); }
    const m = mapaDaRevisao(i, rota);
    mostrarNoMapa(m.pontos, m);
  };
  // na entrada de outro cliente, a marca vai para a porta dela (chave|complemento); a do número fica
  const marcar = (i: ItemDaRevisao) => {
    const chave = i.motivo === 'outro-cliente' && i.entrada ? i.entrada : i.chave!;
    if (i.pino || i.porta) verNoMapa(i); else if (window.innerWidth < 900) window.scrollTo(0, 0);
    marcarComVolta(i.motivo === 'outro-cliente' ? `${i.endereco} (${i.complemento})` : i.endereco, chave, {
      marcou: m => { if (m) setMarcadas(l => [m, ...l]); recarregar(); },
      desfez: tirar,
    });
  };
  const porque = (i: ItemDaRevisao) =>
    i.motivo === 'outro-cliente' ? `Este número tem outra entrada com porta própria: ${i.outros.map(o => `"${o.complemento}", a ${fmtKm(o.metros)} da porta do número`).join('; ')}. Esta ("${i.complemento}") ainda usa a porta do número.`
    : i.motivo === 'longe-da-shopee' ? `A porta está a ${fmtKm(i.metros!)} do ponto da Shopee: uma das duas está errada.`
    : i.motivo === 'longe-do-cep' ? `O pino está a ${fmtKm(i.metros!)} das portas do CEP: a planilha e o CEP discordam.`
    : i.motivo === 'sem-porta' ? 'Ninguém entregou aqui ainda: o pino é o da planilha ou do censo.'
    : 'Não dá para guardar a porta: confira o endereço na planilha.';
  const item = (i: ItemDaRevisao) => {
    const k = chaveDoItem(i), lugar = lugares.get(k);
    // na primeira vez, nada diz que o ponto da Shopee está errado: marcar é o segundo botão, não o primeiro
    const classe = i.motivo === 'sem-porta' ? 'btn peq' : 'btn peq pri';
    return <div className="item" key={k} data-revisar-item={i.entrada || i.chave || i.endereco}>
      <div className="orig">{nome(i)}</div>
      <div className="achado">{porque(i)}</div>
      <div className="linha">
        {(i.pino || i.porta) && <button className="btn peq" data-revisar-mapa onClick={() => verNoMapa(i)}>Ver no mapa</button>}
        {i.chave && <button className={classe} data-revisar-marcar onClick={() => marcar(i)}>{i.motivo === 'outro-cliente' ? 'Marcar a porta desta entrada' : 'Marcar como admin'}</button>}
        {lugar && <button className="btn peq" aria-expanded={historico === k} onClick={() => setHistorico(h => h === k ? null : k)}>{historico === k ? 'Fechar histórico' : 'Ver histórico'}</button>}
      </div>
      {lugar && historico === k && <HistoricoDoLugar l={lugar} />}
    </div>;
  };
  const grupos = (Object.keys(MOTIVOS_DA_REVISAO) as MotivoDaRevisao[]).map(m => [m, r.itens.filter(i => i.motivo === m)] as const).filter(([, l]) => l.length);
  return <div data-revisao={id}>
    {listaDasMarcadas}
    <div className="info">{r.itens.length} endereço(s) a conferir nas {r.abertas} entregas que faltam.</div>
    {grupos.map(([m, lista]) => m === 'sem-porta'
      // Dono, 08/12, numa rota de Mosqueiro só com primeiras vezes: "possa ser que esteja errado ai atrapalha mais que
      // ajuda". Fechado: abre quem quer olhar uma por uma.
      ? <details key={m} data-revisao-motivo={m}>
        <summary>{MOTIVOS_DA_REVISAO[m]} ({lista.length})</summary>
        <div className="info" data-primeira-vez>Ninguém entregou nestes endereços ainda: o pino é o ponto da Shopee, e o motorista verifica ao entregar. Marque só quando o mapa com a rota ou o Google mostrarem outro lugar: daqui, a marca é um palpite.</div>
        {lista.map(item)}
      </details>
      : <div key={m} data-revisao-motivo={m}>
        <div className="orig">{MOTIVOS_DA_REVISAO[m]} ({lista.length})</div>
        {lista.map(item)}
      </div>)}
  </div>;
}

// Os verificados de cada motorista nos 14 dias (comandos do Admin, 29/10), medidos antes por
// script a cada pedido. O porquê de cada endereço continua em "Portas verificadas", rota por rota.
function VerificadasPorMotorista({lista}: {lista: Adm.RotaResumo[]}) {
  const [r, setR] = useState<VerificadasDoMotorista[] | {erro: string} | null>(null);
  const ver = () => {
    setR(null);
    Adm.verificadasDoPeriodo(lista).then(setR, err => setR({erro: (err as Error).message}));
  };
  useEffect(ver, [lista]);
  if (!r) return <div className="info" data-verificadas-buscando>Contando as portas de cada motorista…</div>;
  if ('erro' in r) return <div className="aviso">Não consegui contar as portas: {r.erro} <button className="link" onClick={ver}>Tentar de novo</button></div>;
  if (!r.length) return <div className="info">Nenhuma entrega de motorista nestes 14 dias.</div>;
  return <div data-verificadas>
    {r.map(m => <div className="item" key={m.motorista_id} data-verificadas-de={m.motorista}>
      <b>{m.motorista}</b> · {m.verificados} de {m.entregues} endereço(s) entregue(s) com a porta verificada ({Math.floor(m.verificados / m.entregues * 100)}%), em {m.rotas} rota(s)
    </div>)}
    <div className="achado">O porquê de cada endereço está em "Portas verificadas", em cada rota abaixo.</div>
  </div>;
}

function Rotas({lista}: {lista: Adm.RotaResumo[]}) {
  const [aberta, setAberta] = useState<string | null>(null);
  const [portas, setPortas] = useState<string | null>(null);
  const [porMotorista, setPorMotorista] = useState(false);
  const [pacotes, setPacotes] = useState<Adm.PacoteAdmin[]>([]);
  const {ocupado, correr, fazendo} = useTrabalho();
  const abrir = async (r: Adm.RotaResumo) => {
    if (aberta === r.id) { setAberta(null); return; }
    const ps = await correr('abrir' + r.id, () => Adm.pacotesDaRota(r.id));
    if (ps) { setPacotes(ps); setAberta(r.id); }
  };
  const verNoMapa = async (r: Adm.RotaResumo) => {
    const ps = await correr('mapa' + r.id, () => Adm.pacotesDaRota(r.id));
    if (ps) mostrarNoMapa(ps.filter(p => p.lat != null && p.lng != null).map((p, i) => ({
      lat: p.lat!, lng: p.lng!, rotulo: p.entregue_em ? '✓' : String(p.sequencia ?? i + 1),
      texto: `${p.endereco}${p.entregue_em ? ` · entregue ${hora(p.entregue_em)}` : ''}`, cor: p.entregue_em ? '#16a34a' : '#6b7280',
    })));
  };
  const dias = [...new Set(lista.map(r => r.dia))];
  return <details open>
    <summary>Rotas dos últimos 14 dias ({lista.length})</summary>
    {!lista.length && <div className="info">Nenhuma rota enviada ainda.</div>}
    {lista.length > 0 && <div className="linha">
      <button className="btn peq" data-verificadas-abrir onClick={() => setPorMotorista(!porMotorista)}>{porMotorista ? 'Fechar' : 'Portas verificadas por motorista'}</button>
    </div>}
    {porMotorista && <VerificadasPorMotorista lista={lista} />}
    {dias.map(d => <div key={d}>
      <div className="area-cab"><span className="txt">{diaExtenso(d)}</span></div>
      {lista.filter(r => r.dia === d).map(r => <div className="item" key={r.id} data-rota={r.id}>
        <div><b>{r.motorista}</b> · {r.entregues}/{r.pacotes} entregues</div>
        <div className="achado">{r.arquivo || 'sem arquivo'} · enviada {hora(r.criado_em)}</div>
        <div className="linha">
          <button className="btn peq" onClick={() => abrir(r)} disabled={!!ocupado}>{fazendo('abrir' + r.id) ? 'Buscando…' : aberta === r.id ? 'Fechar' : 'Ver entregas'}</button>
          <button className="btn peq" onClick={() => verNoMapa(r)} disabled={!!ocupado}>{fazendo('mapa' + r.id) ? 'Buscando…' : 'Ver no mapa'}</button>
          {r.entregues > 0 && <button className="btn peq" data-porque-abrir={r.id} onClick={() => setPortas(portas === r.id ? null : r.id)}>{portas === r.id ? 'Fechar as portas' : 'Portas verificadas'}</button>}
        </div>
        {portas === r.id && <PorQueNaoVerificou rota={r} />}
        {aberta === r.id && <div style={{marginTop: 8}}>{pacotes.map((p, i) => <div className={`parada ${p.entregue_em ? 'feito' : ''}`} key={i}>
          <div className="txt"><div>{p.endereco}</div><div className="achado">{[p.bairro, p.spx_tn, p.entregue_em && 'entregue ' + hora(p.entregue_em)].filter(Boolean).join(' · ')}</div></div>
        </div>)}</div>}
      </div>)}
    </div>)}
  </details>;
}

interface PropsDosLugares {
  titulo: string;
  lista: Adm.LugarCorrigido[];
  vazio: string;
  aberta?: boolean;
  decidir?: boolean;
  novo: (l: Adm.LugarCorrigido) => boolean;
  corDe: (id: string) => string;
  recarregar: () => void;
}

function Lugares({titulo, lista, vazio, aberta, decidir, novo, corDe, recarregar}: PropsDosLugares) {
  const {ocupado, correr, fazendo} = useTrabalho();
  // de 20 em 20: 342 endereços numa semana de outubro viravam uma página sem fim
  const [quantos, setQuantos] = useState(20);
  const confirmar = async (l: Adm.LugarCorrigido, m: Adm.Marcacao) => {
    await correr('ok' + l.chave + m.motorista_id, () => Adm.confirmarPosicao(l.chave, m.lat, m.lng), 'Posição confirmada: agora vale para todos os motoristas.');
    recarregar();
  };
  const apagar = async (l: Adm.LugarCorrigido, m: Adm.Marcacao) => {
    if (!confirm(`Apagar a marcação de ${m.nome} para ${l.endereco || 'este endereço'}?`)) return;
    const lixo = await correr('x' + l.chave + m.motorista_id, () => Adm.apagarMarcas(l.chave, m));
    if (lixo === undefined) return;
    avisarApagada('Marcação apagada.', lixo, recarregar);
    recarregar();
  };
  return <details open={aberta} data-secao={titulo.replace(/\s*\(\d+\)$/, '')}>
    <summary>{titulo}</summary>
    {decidir && <div className="info">Uma porta vale para todos quando dois motoristas marcam no mesmo ponto (até 30 m), quando um marca e alguém entrega ali, ou quando você confirma.</div>}
    {!lista.length && vazio && <div className="info">{vazio}</div>}
    {lista.slice(0, quantos).map(l => {
      const s = situacaoDoLugar(l);
      const motivo = porQuePrecisaDeVoce(l);
      return <div className="item" key={l.chave} data-lugar={l.chave}>
        {/* sem o nome ainda (ou sem nome nenhum), o endereço escrito pela chave, em cinza */}
        <div className={l.nomeProvisorio ? 'orig provisorio' : 'orig'} title={l.nomeProvisorio ? 'Buscando o nome deste endereço' : undefined}>{novo(l) && <span className="tag" style={{background: '#1d4ed8', marginRight: 6}}>novo</span>}{l.endereco || l.chave}</div>
        <div className="achado">{l.bairro}</div>
        <span className="tag" style={{background: s.cor}}>{s.texto}</span>
        {decidir && motivo && <div className="aviso laranja" style={{margin: '6px 0'}}>{motivo}</div>}
        {l.marcacoes.map(m => {
          const escolhida = l.escolhida && haversine(l.escolhida, m) < 1;
          const longe = l.escolhida && !escolhida ? haversine(l.escolhida, m) : 0;
          return <div className="parada" key={m.motorista_id} data-marcacao={m.nome}>
            <div className="dot" style={{'--c': corDe(m.motorista_id)} as any} />
            <div className="txt">
              <div><b>{m.nome}</b>{m.papel === 'admin' ? ' (você)' : ''}{escolhida ? ' · ✓ a que vale' : ''}</div>
              <div className="achado">{dataHora(m.criado_em)}{m.vezes > 1 ? ` · corrigiu ${m.vezes}x` : ''}{longe ? ` · a ${fmtKm(longe)} da que vale` : ''}</div>
            </div>
            {!(escolhida && l.situacao === 'confirmado') && <button className="btn peq pri" onClick={() => confirmar(l, m)} disabled={!!ocupado}>{fazendo('ok' + l.chave + m.motorista_id) ? 'Confirmando…' : 'Confirmar'}</button>}
            <button className="btn peq" onClick={() => apagar(l, m)} disabled={!!ocupado}>{fazendo('x' + l.chave + m.motorista_id) ? 'Apagando…' : 'Apagar'}</button>
          </div>;
        })}
        <div className="linha"><button className="btn peq" onClick={() => mostrarNoMapa(l.marcacoes.map(m => ({
          lat: m.lat, lng: m.lng, rotulo: m.nome.slice(0, 2), texto: `${m.nome} · ${l.endereco || l.chave}`, cor: corDe(m.motorista_id),
        })))}>Ver no mapa</button></div>
      </div>;
    })}
    {lista.length > quantos && <div className="linha"><button className="btn peq" data-mais onClick={() => setQuantos(q => q + 20)}>Mostrar mais {Math.min(20, lista.length - quantos)} de {lista.length - quantos}</button></div>}
  </details>;
}

// Uma linha por motorista (dono, 19/10: "a lista gigante"). Cada marcação já vale ou vira sugestão
// sozinha; o que pede decisão está em Precisa de você. Aqui é para conferir quando ele quiser.
function MarcadasPorMotorista({lista, visto, ...doLugar}: {lista: Adm.LugarCorrigido[]; visto: number | null} & Pick<PropsDosLugares, 'novo' | 'corDe' | 'recarregar'>) {
  const agora = Date.now();
  const por = new Map<string, {id: string; nome: string; lugares: Adm.LugarCorrigido[]; ja: Set<string>; marcas: Marca[]; ultima: number; novos: number}>();
  for (const l of lista) for (const m of l.marcacoes) {
    if (m.papel === 'admin' || agora - Date.parse(m.criado_em) > 7 * 864e5) continue;
    let g = por.get(m.motorista_id);
    if (!g) por.set(m.motorista_id, g = {id: m.motorista_id, nome: m.nome, lugares: [], ja: new Set(), marcas: [], ultima: 0, novos: 0});
    // novo é o que este motorista marcou depois da visita anterior, não outro no mesmo endereço
    if (!g.ja.has(l.chave)) { g.ja.add(l.chave); g.lugares.push(l); if (visto != null && Date.parse(m.criado_em) > visto) g.novos++; }
    g.marcas.push({lat: m.lat, lng: m.lng, rotulo: m.nome.slice(0, 2), texto: `${m.nome} · ${l.endereco || l.chave} · ${dataHora(m.criado_em)}`, cor: doLugar.corDe(m.motorista_id)});
    g.ultima = Math.max(g.ultima, Date.parse(m.criado_em));
  }
  const grupos = [...por.values()].sort((a, b) => b.lugares.length - a.lugares.length || a.nome.localeCompare(b.nome));
  // fechada ao abrir (revisão de 08/11): é para conferir quando ele quiser, e aberta empurrava as
  // pendências para fora da tela
  return <details data-secao="Marcadas pelos motoristas nos últimos 7 dias">
    <summary>Marcadas pelos motoristas nos últimos 7 dias ({lista.length})</summary>
    {!lista.length && <div className="info">Nenhuma porta marcada nos últimos 7 dias.</div>}
    {lista.length > 0 && <div className="info">Cada marcação já vale ou vira sugestão sozinha; o que pede decisão está em Precisa de você.</div>}
    {grupos.map(g => <div className="item" key={g.id} data-marcadas-de={g.nome}>
      <div><span className="dot-motorista" style={{background: doLugar.corDe(g.id)}} /><b>{g.nome}</b> · {g.lugares.length} endereço(s){g.novos ? ` · ${g.novos} novo(s)` : ''}</div>
      <div className="achado">Última em {dataHora(new Date(g.ultima).toISOString())}</div>
      <div className="linha"><button className="btn peq" onClick={() => mostrarNoMapa(g.marcas)}>Ver todas no mapa</button></div>
      <Lugares titulo={`Ver a lista (${g.lugares.length})`} lista={g.lugares} vazio="" {...doLugar} />
    </div>)}
  </details>;
}

// O mapa do dia (dono, 19/10): a cor do motorista, a mesma do resto do Admin, a entregue com ✓ e a
// por fazer com a inicial dele em cinza, num pino só por endereço. Não é ao vivo: o celular só manda
// a posição na entrega. Guarda qual desenho é o do dia, para o Atualizar trocar só ele.
let vezDoDia = -1;
// a rota de um motorista que ele escolheu ver: o Atualizar redesenha ela, e não o dia todo
let rotaNoMapa: string | undefined;
// Sem `soRota`, o dia de todos; com ela, só a rota daquele motorista: as entregues com a cor dele e ✓, as que faltam em cinza.
function verDiaNoMapa(dia: Dia, corDe: (id: string) => string, soRota?: string, manter = false) {
  const cor = new Map(dia.linhas.map(l => [l.id, corDe(l.motorista_id || '')]));
  const nome = new Map(dia.linhas.map(l => [l.id, l.motorista]));
  const um = new Map<string, Marca & {feitos: number; total: number}>();
  for (const p of dia.pontos) {
    if (soRota && p.rota_id !== soRota) continue;
    const k = p.rota_id + '|' + (p.chave_lugar ?? p.endereco);
    const m = um.get(k) || {lat: p.lat!, lng: p.lng!, rotulo: '', texto: '', cor: '', feitos: 0, total: 0};
    m.total++;
    if (p.entregue_em) m.feitos++;
    const tudo = m.feitos === m.total;
    Object.assign(m, {rotulo: tudo ? '✓' : (nome.get(p.rota_id) || '?').slice(0, 1).toUpperCase(), cor: tudo ? cor.get(p.rota_id)! : '#9ca3af',
      texto: `${nome.get(p.rota_id)} · ${p.endereco}${tudo ? ' · entregue' : m.feitos ? ` · ${m.feitos} de ${m.total} entregues` : ''}`});
    um.set(k, m);
  }
  mostrarNoMapa([...um.values()].map(({feitos, total, ...m}) => m), {manter});
  vezDoDia = loja.ui.marcas?.vez ?? -1;
  rotaNoMapa = soRota && um.size ? soRota : undefined;
}

function ParadasSemLocal({lista, recarregar}: {lista: SemLocal[]; recarregar: () => void}) {
  if (!lista.length) return null;
  const marcar = (p: SemLocal) => {
    if (window.innerWidth < 900) window.scrollTo(0, 0);
    marcarComVolta(p.endereco, p.chave!, {marcou: recarregar, desfez: recarregar});
  };
  return <details open data-secao="Paradas de hoje sem local">
    <summary>Paradas de hoje sem local ({lista.length})</summary>
    <div className="info">Não encontradas: ficaram fora da rota do motorista. Marcada por você, a porta vale para todos, e o celular dele recebe quando ele voltar ao app.</div>
    {lista.map(p => <div className="item" key={p.rota_id + (p.chave ?? p.endereco)} data-sem-local={p.chave ?? p.endereco}>
      <div className="orig">{p.endereco}</div>
      <div className="achado">{[p.bairro, p.motorista, p.pacotes > 1 ? `${p.pacotes} pacotes` : ''].filter(Boolean).join(' · ')}</div>
      {p.chave
        ? <div className="linha"><button className="btn peq pri" onClick={() => marcar(p)}>Marcar como admin</button></div>
        : <div className="achado">{faltaNaChave(p.endereco)}: a porta marcada não fica guardada. Só o motorista, no celular dele, põe o pino para hoje.</div>}
    </div>)}
  </details>;
}

const entre = (xs: string[]) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
const aspas = (xs: string[]) => entre(xs.map(x => `"${x}"`));

// O título diz o que o nome do arquivo tem, não de quem a planilha é. A repetida com o mesmo AT não chega aqui: sai do
// painel (dono, 12/12).
function tituloDaSuspeita(s: Suspeita): string {
  if (s.tipo === 'outro dia') return `Data ${s.dia} no nome do arquivo`;
  if (s.tipo === 'repetida') return 'Mesmo nome de arquivo de outra rota de hoje';
  return s.nomes.length === 1 ? `${aspas(s.palavras)} no nome do arquivo` : 'Nome de outro motorista no nome do arquivo';
}

// O que se sabe e o que não se achou, separados. A comparação é só pelo nome do arquivo: não diz que
// a lista é a mesma, nem quem a abriu, nem que as contas se misturaram.
function explicacaoDaRota(r: ParaConferir): string[] {
  const s = r.suspeita;
  const quando = (p: {criado_em: string | null; entregues: number}) =>
    `${p.criado_em ? `, aberta às ${hora(p.criado_em)}` : ''}, com ${p.entregues ? `${p.entregues} entrega(s)` : 'nenhuma entrega'}`;
  if (s.tipo === 'outro dia') return [`O nome do arquivo tem a data ${s.dia}, e não a de hoje.`];
  if (s.tipo === 'repetida') return [r.parecida
    ? `Outra rota de hoje tem o mesmo nome de arquivo: a da conta de ${r.parecida.motorista}${quando(r.parecida)}.`
    : 'Outra rota de hoje tem o mesmo nome de arquivo.', 'A comparação é só pelo nome do arquivo: esta rota não tem o número (AT).'];
  if (s.nomes.length > 1) return [s.palavras.length > 1
    ? `O nome do arquivo tem ${aspas(s.palavras)}, de motoristas diferentes: não dá para dizer de qual é.`
    : `O nome do arquivo tem ${aspas(s.palavras)}, primeiro nome de mais de um motorista (${entre(s.nomes)}): não dá para dizer de qual é.`,
  'Por isso não procurei a mesma planilha na conta de nenhum deles.'];
  const dono = s.nomes[0];
  return [`O nome do arquivo tem ${aspas(s.palavras)}, e a conta é de ${r.motorista}.`,
    r.parecida ? `Na conta de ${dono}, hoje, há uma rota com o mesmo nome de arquivo${quando(r.parecida)}.`
      : `Na conta de ${dono}, não encontrei hoje uma rota com o mesmo nome de arquivo.`,
    'A comparação é só pelo nome do arquivo.'];
}

const COR_PARA_CONFERIR = '#ea580c';

// Os relatos que os motoristas mandaram pelo Mais (dono, 30/11).
function RelatosDosMotoristas() {
  const [lista, setLista] = useState<RelatoDaNuvem[] | null | 'erro' | 'lendo'>('lendo');
  // abre sozinha quando chega relato sem resolver; depois fica como ele deixou (resolver o último não fecha)
  const [aberta, setAberta] = useState(false);
  const ler = () => {
    Adm.relatosRecentes().then(l => { setLista(l); if (l?.some(r => !r.resolvido)) setAberta(true); }, () => setLista('erro'));
  };
  useEffect(ler, []);
  const pendentes = Array.isArray(lista) ? lista.filter(r => !r.resolvido).length : 0;
  return <details open={aberta} onToggle={ev => setAberta(ev.currentTarget.open)} data-relatos>
    <summary>Relatos dos motoristas{pendentes ? ` (${pendentes} sem resolver)` : ''}</summary>
    {lista === 'lendo' && <div className="info">Carregando…</div>}
    {lista === 'erro' && <div className="aviso">Não consegui ler os relatos.</div>}
    {lista === null && <div className="info">Falta rodar a migração 035_relatos.sql no Supabase. Os relatos mandados até lá esperam no celular de quem mandou.</div>}
    {Array.isArray(lista) && !lista.length && <div className="info">Nenhum relato nos últimos 30 dias.</div>}
    {Array.isArray(lista) && lista.length > 0 && <div className="relatos">
      {lista.map(r => <div key={r.id} className={`item${r.resolvido ? ' resolvido' : ''}`} data-relato-item>
        <div><b>{r.motorista}</b> · {new Date(r.quando).toLocaleString('pt-BR', {timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'})}</div>
        <div style={{whiteSpace: 'pre-wrap'}}>{r.texto}</div>
        <div className="info">{[r.contexto.tela && `tela ${String(r.contexto.tela)}`, r.contexto.versao && `versão ${String(r.contexto.versao)}`, r.contexto.online === false && 'sem internet'].filter(Boolean).join(' · ')}</div>
        <ErrosDoRelato erros={r.contexto.erros} />
        <button className="btn peq" onClick={() => { void Adm.marcarRelato(r.id, !r.resolvido).then(ler); }}>{r.resolvido ? 'Reabrir' : 'Resolvido'}</button>
      </div>)}
    </div>}
  </details>;
}

// Os últimos erros do celular de quem mandou o relato (contextoDoRelato), para ler o relato junto do que quebrou.
function ErrosDoRelato({erros}: {erros: unknown}) {
  if (!Array.isArray(erros) || !erros.length) return null;
  const lista = erros.filter((x): x is {assinatura: string; vezes: number} => !!x && typeof x.assinatura === 'string');
  if (!lista.length) return null;
  return <div className="info" data-relato-erros>Erros no celular: {lista.map(x => `${x.assinatura.split(' @ ')[0]} (${x.vezes}×)`).join(' · ')}</div>;
}

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', {timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});

// Os erros de JavaScript dos celulares (047), do que aparece em mais motoristas para o de menos. Fechado de início:
// é para quem cuida do app, não para a decisão do dia.
function ErrosDoApp() {
  const [lista, setLista] = useState<Adm.ErroDoApp[] | null | 'erro' | 'lendo'>('lendo');
  useEffect(() => { Adm.errosRecentes().then(setLista, () => setLista('erro')); }, []);
  const n = Array.isArray(lista) ? lista.length : 0;
  return <details data-erros>
    <summary>Erros do app{n ? ` (${n} ${n === 1 ? 'tipo' : 'tipos'} em 7 dias)` : ''}</summary>
    {lista === 'lendo' && <div className="info">Carregando…</div>}
    {lista === 'erro' && <div className="aviso">Não consegui ler os erros.</div>}
    {lista === null && <div className="info">Falta rodar a migração 047_erros_do_celular.sql no Supabase. Até lá os erros esperam no celular de cada motorista.</div>}
    {Array.isArray(lista) && !lista.length && <div className="info">Nenhum erro nos últimos 7 dias.</div>}
    {Array.isArray(lista) && lista.length > 0 && <div className="relatos">
      {lista.map(x => <div key={x.assinatura} className="item" data-erro-item>
        <div><b>{x.nome}: {x.mensagem}</b></div>
        <div>{x.vezes === 1 ? '1 vez' : `${x.vezes} vezes`} · {x.motoristas.join(', ')} · {x.dias_com_erro === 1 ? '1 dia' : `${x.dias_com_erro} dias`} · último {quando(x.ultimo)}</div>
        <div className="info">{[ORIGEM_DO_ERRO[x.origem] ?? x.origem, `tela ${x.telas.join(', ')}`, `versão ${x.versoes.join(', ')}`].join(' · ')}</div>
        {x.pilha.length > 0 && <pre className="pilha">{x.pilha.join('\n')}</pre>}
      </div>)}
    </div>}
  </details>;
}
const ORIGEM_DO_ERRO: Record<string, string> = {erro: 'erro solto', promessa: 'promessa recusada', tela: 'desenho (escudo)'};

function RotasParaConferir({lista, recarregar}: {lista: ParaConferir[]; recarregar: () => void}) {
  const {ocupado, correr, fazendo} = useTrabalho();
  // qual rota está no mapa, pela vez do desenho: outro desenho (o dia, outra rota) apaga o "Mostrando"
  const [noMapa, setNoMapa] = useState<{id: string; vez: number} | null>(null);
  if (!lista.length) return null;
  const verNoMapa = (r: ParaConferir) => {
    // um pino por endereço, com a conta e o endereço; só olhar, nada é gravado
    const um = new Map<string, Marca>();
    for (const p of r.pontos) um.set(p.chave_lugar ?? p.endereco, {lat: p.lat!, lng: p.lng!, rotulo: r.motorista.slice(0, 1).toUpperCase(),
      texto: `Conta de ${r.motorista} · ${p.endereco}`, cor: COR_PARA_CONFERIR});
    mostrarNoMapa([...um.values()]);
    if (!um.size) return;
    setNoMapa({id: r.id, vez: loja.ui.marcas?.vez ?? -1});
    status(`Mostrando no mapa: planilha ${r.arquivo} na conta de ${r.motorista}.`, 4000);
  };
  const apagar = async (r: ParaConferir) => {
    if (!confirm(`Apagar a rota "${r.arquivo}" da conta de ${r.motorista}?

Ela não tem nenhuma entrega. As portas marcadas e as entregas de outras rotas ficam.`)) return;
    if (await correr('apagar' + r.id, () => Adm.apagarRota(r.id)) === undefined) return;
    status('Rota apagada.', 3000);
    recarregar();
  };
  return <details open data-secao="Rotas para conferir">
    <summary>Rotas para conferir ({lista.length})</summary>
    <div className="info">Abertas hoje sem nenhuma entrega, com planilha de outro dia, de outro motorista ou repetida. Não entram nos números do dia.</div>
    {lista.map(r => <div className="item" key={r.id} data-para-conferir={r.id}>
      <div><b>{tituloDaSuspeita(r.suspeita)}</b>, na conta de {r.motorista}</div>
      <div className="achado">{r.arquivo} · {r.pacotes} pacote(s){r.criado_em ? ` · aberta às ${hora(r.criado_em)}` : ''} · nenhuma entrega</div>
      {explicacaoDaRota(r).map((t, i) => <div className="achado" key={i} data-explicacao>{t}</div>)}
      {noMapa?.id === r.id && loja.ui.marcas?.vez === noMapa.vez &&
        <div className="info" data-mostrando>Mostrando no mapa: planilha {r.arquivo} na conta de {r.motorista}.</div>}
      <div className="linha">
        <button className="btn peq" onClick={() => verNoMapa(r)}>Ver no mapa</button>
        <button className="btn peq" onClick={() => apagar(r)} disabled={!!ocupado}>{fazendo('apagar' + r.id) ? 'Apagando…' : 'Apagar rota'}</button>
      </div>
    </div>)}
  </details>;
}
