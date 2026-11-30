import {useState} from 'react';
import * as A from '../acoes';
import {linkDoWhatsApp, lugaresDaEntrega, mensagemDaEntrega} from '../logica/lugares';
import {linkMaps, linkWaze} from '../logica/otimizacao';
import type {Ponto} from '../logica/tipos';
import {buscarNosDiasAnteriores, type EntregaAntiga} from '../servicos/historico';
import {nuvem} from '../servicos/nuvem';
import {hhmm} from './comuns';

const diaCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const quando = (t: string) => `${new Date(t).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'})} às ${hhmm(Date.parse(t))}`;

// Ir até o lugar de uma entrega de outro dia, ou levar o ponto para fora do app (dono, 29/11: "às
// vezes quero ir na localização para resolver algum problema e não tenho acesso a nada lá").
export function IrAoLugar({ponto}: {ponto: Ponto}) {
  return <div className="linha" data-ir-ao-lugar>
    <a className="btn peq contorno-azul" href={linkMaps(ponto)} target="_blank" rel="noopener" onClick={() => A.contar('antiga-maps')}>Maps</a>
    <a className="btn peq contorno-azul" href={linkWaze(ponto)} target="_blank" rel="noopener" onClick={() => A.contar('antiga-waze')}>Waze</a>
    <button className="btn peq" data-copiar-local onClick={() => A.copiarLocalizacao(ponto)}>Copiar localização</button>
  </div>;
}

// Os lugares da entrega, cada um com o Maps, o Waze e o copiar, e tudo junto para o WhatsApp (dono,
// 30/11: "compartilhar com o WhatsApp tudo que precisar; localização da Shopee e da nossa verificada, ou
// da entrega que precisa resolver"). Nome e telefone do cliente não vêm na planilha.
export function LugaresDaEntrega({x}: {x: EntregaAntiga}) {
  const lugares = lugaresDaEntrega({verificada: x.verificada, entrega: x.entrega, shopee: x.planilha});
  if (!lugares.length) return null;
  return <div className="lugares" data-lugares>
    {lugares.map(l => <div key={l.tipos.join()} className="lugar" data-lugar={l.tipos[0]}>
      <span className="achado">{l.rotulo}</span>
      <IrAoLugar ponto={l} />
    </div>)}
    <a className="btn peq whatsapp" data-whatsapp href={linkDoWhatsApp(mensagemDaEntrega(x, lugares))} target="_blank" rel="noopener"
      onClick={() => A.contar('antiga-whatsapp')}>Mandar no WhatsApp</a>
  </div>;
}

// As entregas achadas nos dias anteriores: na busca do Conferir e na do Admin.
export function ListaDeAntigas({lista}: {lista: EntregaAntiga[]}) {
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="antigas">
    <div className="area-cab"><span className="txt">Dias anteriores</span><span className="info">{lista.length}</span></div>
    {lista.map((x, i) => <div className="item" key={i} data-antiga>
      <span className="orig">{x.endereco}{x.bairro ? `, ${x.bairro}` : ''}</span>
      {x.codigo && <span className="achado">Pacote {x.codigo}</span>}
      {x.entregueEm
        ? <span className="feita" data-entregue>Entregue em {quando(x.entregueEm)}</span>
        : <span className="achado">Rota de {diaCurto(x.dia)}, não marcada como entregue</span>}
      {admin && x.motorista && <span className="achado" data-motorista>Motorista: {x.motorista}</span>}
      {admin && x.ponto && <span className="achado" data-de-onde>{x.ponto.daEntrega ? 'Ponto: onde a entrega foi marcada' : 'Ponto: a posição da planilha'}</span>}
      {/* dono, 26/11: "ver no mapa e editar, igual numa rota". No mapa do app, com a porta e o
          cliente xarope a um toque */}
      {x.ponto && <button className="btn peq" data-acao="ver-antiga" onClick={() => A.abrirAntiga(x)}>Ver no mapa</button>}
      {/* ir até o lugar e levar o ponto para fora: do Admin (dono, 30/11) */}
      {admin && <LugaresDaEntrega x={x} />}
    </div>)}
  </div>;
}

// A busca de uma entrega no Admin (dono, 29/11: "tentei achar uma entrega específica, olhar no mapa,
// pegar a localização de uma planilha que já foi feita, e não dá; tá muita burocracia"). A mesma do
// Conferir, que já procurava nas rotas de todos para quem administra, mas morava lá.
export function ProcurarEntrega() {
  const [busca, setBusca] = useState('');
  const [estado, setEstado] = useState<'parado' | 'procurando' | {erro: string} | EntregaAntiga[]>('parado');
  const procurar = async (ev?: {preventDefault(): void}) => {
    ev?.preventDefault();
    if (!busca.trim()) return;
    A.contar('busca-admin');
    setEstado('procurando');
    try {
      setEstado(await buscarNosDiasAnteriores(busca, new Set()));
    } catch (err) {
      setEstado({erro: navigator.onLine ? (err as Error).message : 'sem internet'});
    }
  };
  return <div className="procurar-entrega" data-procurar-entrega>
    <form className="linha" onSubmit={procurar}>
      <input type="search" value={busca} onChange={ev => setBusca(ev.target.value)} placeholder="Procurar uma entrega: endereço, código ou bairro" aria-label="Procurar uma entrega" />
      <button className="btn pri" type="submit" disabled={estado === 'procurando'}>Procurar</button>
    </form>
    {estado === 'procurando' && <div className="info">Procurando…</div>}
    {typeof estado === 'object' && !Array.isArray(estado) && <div className="aviso">Não consegui procurar ({estado.erro}).</div>}
    {Array.isArray(estado) && (estado.length
      ? <ListaDeAntigas lista={estado} />
      : <div className="info" data-antigas-vazio>Nenhuma entrega com isso.</div>)}
  </div>;
}
