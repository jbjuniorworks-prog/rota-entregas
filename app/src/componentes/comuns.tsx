import {useLayoutEffect, useState, type ReactNode} from 'react';
import * as A from '../acoes';
import {comentariosDe, problemaDoComentario, TAMANHO_DO_COMENTARIO} from '../logica/comentarios';
import {fmtKm} from '../logica/otimizacao';
import {avisoXarope, MOTIVOS} from '../logica/reclamacoes';
import {ehComercial, quemMarcou} from '../logica/comerciais';
import {portaDesfazivel} from '../logica/desfazerPorta';
import {COR_PRECISAO, DUVIDA, ROTULO} from '../logica/rotulos';
import type {MotivoReclamacao, Parada} from '../logica/tipos';
import {faltaNaChave} from '../logica/texto';
import type {Motivo, PortasDaRota} from '../logica/verificacao';
import {loja} from '../loja';
import {nuvem} from '../servicos/nuvem';

// Ícones de traço, desenhados aqui: um pacote de ícones pesaria mais que o app inteiro de telas.
const DESENHOS: Record<string, ReactNode> = {
  mais: <><circle cx="5" cy="12" r="1.2" /><circle cx="12" cy="12" r="1.2" /><circle cx="19" cy="12" r="1.2" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  voltar: <path d="M15 6l-6 6 6 6" />,
  mira: <><circle cx="12" cy="12" r="6" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  check: <path d="M5 12l5 5L19 7" />,
  desfazer: <><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-3" /></>,
  pausa: <path d="M9 6v12M15 6v12" />,
  alerta: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  cima: <path d="M6 15l6-6 6 6" />,
  baixo: <path d="M6 9l6 6 6-6" />,
};

export const Icone = ({nome}: {nome: keyof typeof DESENHOS}) =>
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DESENHOS[nome]}</svg>;

// As que precisam de alguém olhar antes de sair: vermelhas, sem busca, ou com sugestão de outro
// motorista. As laranja ("confira na porta") se resolvem entregando, e não entram aqui.
export const paraConferir = () => loja.e.paradas.filter(p => !p.entregue && (DUVIDA.has(p.precisao) || p.precisao === 'pendente' || p.sugestao)).length;

// O número do que espera por ele fica no botão Mais, à vista em toda tela: o de quem administra
// (pedido de 28/09, ver sem ir procurar) e o das entregas para conferir, que era um aviso por cima
// do mapa e ficava no caminho dele (Pedro, 03/10).
export function BotaoMais() {
  const n = loja.ui.esperandoAdmin + paraConferir();
  return <button className="quadrado com-selo" aria-label="Mais" onClick={() => A.abrir({menu: true})}><Icone nome="mais" />
    {n > 0 && <span className="selo" data-selo>{n}</span>}</button>;
}

// O alto das telas que não são o mapa: voltar faz o que o botão do celular faria.
export function Cabecalho({titulo, sub, direita}: {titulo: string; sub?: string; direita?: ReactNode}) {
  return <div className="cabecalho">
    <button className="quadrado" aria-label="Voltar" onClick={A.voltar}><Icone nome="voltar" /></button>
    <div className="titulos"><div className="titulo">{titulo}</div>{sub && <div className="info">{sub}</div>}</div>
    {direita}
  </div>;
}

export const Tag = ({p}: {p: {precisao: Parada['precisao']}}) =>
  <span className="tag" style={{background: COR_PRECISAO[p.precisao]}}>{ROTULO[p.precisao]}</span>;

export function Meta({p}: {p: Parada}) {
  const partes: string[] = [];
  if (p.ml) partes.push(`no app: #${p.ml}`);
  if (p.unidades) partes.push(`${p.unidades} unid.`);
  if (p.comercial) partes.push('horário comercial');
  else if (p.comercialMeu || p.comercialOutros) partes.push('comercial');
  return partes.length ? <span className="achado">{partes.join(' · ')}</span> : null;
}

export function Sugestao({p}: {p: Parada}) {
  if (!p.sugestao) return null;
  const d = p.sugestao.distancia;
  return <div className="aviso">Outro motorista marcou este endereço em outro lugar{d != null ? `, a ${fmtKm(d)} daqui` : ''}.{' '}
    <button className="btn peq pri" onClick={() => A.usarSugestao(p)}>Usar a posição dele</button></div>;
}

export function AvisoXarope({p}: {p: Parada}) {
  const t = avisoXarope(p.reclamacoes);
  return t ? <div className="aviso xarope" data-xarope>{t}</div> : null;
}

// Comentário no pino (034, dono 26/11: "casa da filha", "número da casa ao lado é 500"). O dos
// outros motoristas sai sem o nome; o seu dá para trocar e apagar. Texto sobre o lugar: o app e o
// banco recusam o que parece telefone.
// `escrever`: no cartão da próxima não, para os botões de entregar caberem sem rolar (384×760);
// lá o comentário aparece, e se escreve no cartão do pino ou no Conferir.
export function ComentariosDoLugar({p, escrever = true}: {p: Parada; escrever?: boolean}) {
  const {meu, outros} = comentariosDe(p);
  const aberto = loja.ui.comentando === p.id;
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="comentarios" data-comentarios>
    {outros.map(c => <div key={c.id} className="comentario" data-comentario>
      <span>Comentário: {c.texto}</span>
      {admin && <button className="link" onClick={() => A.apagarComentarioDeOutro(p, c)}>Apagar</button>}
    </div>)}
    {meu && !aberto && <div className="comentario" data-comentario data-meu>
      <span>Seu comentário: {meu.texto}</span>
      {escrever && <button className="link" onClick={() => A.abrirComentario(p)}>Trocar</button>}
      {escrever && <button className="link" onClick={() => A.apagarMeuComentario(p)}>Apagar</button>}
    </div>}
    {escrever && (aberto ? <EditarComentario p={p} inicial={meu?.texto || ''} />
      : !meu && <button className="link" data-comentar onClick={() => A.abrirComentario(p)}>Comentar o lugar</button>)}
  </div>;
}

function EditarComentario({p, inicial}: {p: Parada; inicial: string}) {
  const [texto, setTexto] = useState(inicial);
  const problema = texto.trim() ? problemaDoComentario(texto) : null;
  return <div className="editar-comentario">
    <input aria-label="Comentário do lugar" autoFocus maxLength={TAMANHO_DO_COMENTARIO} value={texto} onChange={ev => setTexto(ev.target.value)}
      placeholder="Ex.: casa da filha, nº ao lado é 500" />
    <div className="info">{problema || `Sobre o lugar, para o próximo motorista. ${texto.trim().length}/${TAMANHO_DO_COMENTARIO}.`}</div>
    <div className="linha">
      <button className="btn peq pri" disabled={!!problema || !texto.trim()} onClick={() => A.salvarComentario(p, texto)}>Salvar</button>
      <button className="btn peq" onClick={() => A.abrirComentario(p)}>Cancelar</button>
    </div>
  </div>;
}

// Pedido de 28/09: a reclamação costuma chegar depois da entrega, então isto aparece também
// para entrega já feita. Só a própria marcação se tira: a do outro motorista o banco não deixa.
export function MarcarXarope({p}: {p: Parada}) {
  const motivos = Object.keys(MOTIVOS) as MotivoReclamacao[];
  return <div className="marcar-xarope" data-marcar-xarope>
    <div className="info">Cliente xarope? O próximo motorista vê no pino.</div>
    <div className="linha">{motivos.map(m => {
      const r = p.reclamacoes?.find(x => x.motivo === m);
      if (r && !r.minha) return <span key={m} className="etiqueta">{MOTIVOS[m].marcar} · já marcado</span>;
      return r
        ? <button key={m} className="btn peq" onClick={() => A.tirarXarope(p, m)}>{MOTIVOS[m].marcar} · tirar</button>
        : <button key={m} className="btn peq" onClick={() => A.marcarXarope(p, m)}>{MOTIVOS[m].marcar}</button>;
    })}</div>
  </div>;
}

// Pino comercial (pedido do Luan, 07/11). No alto de cada endereço do cartão, logo abaixo dele: num
// pino com vários endereços, um é comércio e o outro não. Embaixo, e não ao lado, para o endereço
// continuar com a largura toda. O botão liga e desliga só a marca dele; a de outro motorista fica,
// e o admin tem o "Tirar de todos". `data-marcar`, não `data-acao`: não é ação da entrega, e aparece
// também na entregue, onde marcar ainda serve ao próximo motorista.
export function LinhaComercial({ps}: {ps: Parada[]}) {
  const p = ps.find(ehComercial), meu = ps.some(x => x.comercialMeu);
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="comercial-linha">
    <button className={`pilula ${meu ? 'ligado' : ''}`} aria-pressed={meu} data-marcar="comercial"
      onClick={() => A.alternarComercial(ps)}>Comercial</button>
    {p && <span className="achado" data-comercial={p.comercialMeu ? 'meu' : p.comercialOutros ? 'outros' : 'meli'}>{quemMarcou(p)}</span>}
    {admin && ps.some(x => x.comercialOutros) && <button className="link" data-marcar="comercial-todos" onClick={() => A.tirarComercialDeTodos(ps)}>Tirar de todos</button>}
  </div>;
}

// os formatos que o leitor de planilha reconhece (pareceNomeDePlanilha), por extensão e por tipo
export const PLANILHAS = '.xlsx,.xls,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.oasis.opendocument.spreadsheet,text/csv';

export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});

// "Às vezes o cliente fala depois que é uma localização errada" (dono, 25/11): a porta que este
// celular marcou hoje se desfaz pelo cartão o dia todo, não só nos 10 s do aviso. O botão diz "a
// porta" porque no cartão da entregue já existe o Desfazer da entrega, e são coisas diferentes.
// `data-desfazer-porta`, não `data-acao`: na entregue, `data-acao` são os botões de entregar.
export function DesfazerPorta({ps}: {ps: Parada[]}) {
  const vivas = ps.map(p => portaDesfazivel(p, undefined, loja.e.paradas)).filter(d => d != null);
  if (!vivas.length) return null;
  const quando = hhmm(Math.max(...vivas.map(d => d.quando)));
  // o botão desfaz o Juntar inteiro (desfazerAPorta): a linha diz que é ele, e não a porta de uma delas
  if (vivas.some(d => d.de === 'juntar')) return <div className="desfazer-porta" data-desfazer-porta>
    <span className="info">Entregas juntadas por você às {hhmm(Math.max(...vivas.filter(d => d.de === 'juntar').map(d => d.quando)))}.</span>
    <button className="link" onClick={() => { A.contar('desfazer-juntar'); A.desfazerAPorta(ps); }}>Desfazer a porta</button>
  </div>;
  // o toque no pino emprestado não guardou porta (21/12): dizer "Porta marcada" seria mentir
  if (vivas.every(d => d.soNestaRota)) return <div className="desfazer-porta" data-desfazer-porta>
    <span className="info">Pino posto só nesta rota às {quando}.</span>
    <button className="link" onClick={() => { A.contar('desfazer-pino'); A.desfazerAPorta(ps); }}>Voltar o pino</button>
  </div>;
  return <div className="desfazer-porta" data-desfazer-porta>
    <span className="info">Porta marcada por você às {quando}.</span>
    <button className="link" onClick={() => { A.contar('desfazer-porta'); A.desfazerAPorta(ps); }}>Desfazer a porta</button>
  </div>;
}

// Os endereços entregues sem a porta verificada, agrupados pelo motivo (29/10): no Admin, de
// qualquer rota; no celular, das entregas dele, com os textos falando com ele.
export function PortasExplicadas({r, textos}: {r: PortasDaRota; textos: Record<Motivo, {titulo: string; porque: string}>}) {
  const motivos = [...new Set(r.semVerificar.map(s => s.motivo))];
  return <>
    <div className="info"><b>{r.verificados} de {r.entregues}</b> endereço(s) entregue(s) com a porta verificada{r.porEntregar ? `; ${r.porEntregar} ainda por entregar` : ''}.</div>
    {r.entregues > 0 && !r.semVerificar.length && <div className="info">Todos os entregues estão verificados.</div>}
    {motivos.map(m => {
      const itens = r.semVerificar.filter(s => s.motivo === m);
      return <div className="item" key={m} data-motivo={m}>
        <div><b>{textos[m].titulo} ({itens.length})</b></div>
        <div className="achado">{textos[m].porque}</div>
        {itens.map((s, i) => <div key={i}>{s.endereco}{s.pacotes > 1 ? ` · ${s.pacotes} pacotes` : ''}{s.metros != null ? ` · a ${s.metros} m do pino` : ''}{m === 'sem-chave' ? ` · ${faltaNaChave(s.endereco)}` : ''}</div>)}
      </div>;
    })}
  </>;
}

// O cartão da próxima e as outras telas rolam no mesmo #painel. Rolado até os links de baixo, a parada seguinte abria
// rolada, com o endereço e o Entreguei fora da tela, e o Conferir abria com a busca escondida em cima (celular de
// teste, 21/12). Quando o que o painel mostra muda (`chave`), ele volta ao começo.
export function NoTopo({chave}: {chave: string}) {
  useLayoutEffect(() => { document.getElementById('painel')?.scrollTo(0, 0); }, [chave]);
  return null;
}
