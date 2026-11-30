import * as A from '../acoes';
import {diaCurto} from '../logica/diaNovo';
import {haversine} from '../logica/geo';
import {useLoja} from '../loja';
import {nuvem} from '../servicos/nuvem';
import {AvisoXarope, Cabecalho, ComentariosDoLugar, MarcarXarope} from './comuns';
import {LugaresDaEntrega} from './EntregasAntigas';

// A entrega de outro dia, no mapa, como um pino da rota (dono, 26/11: "aparecer igual como se
// estivesse em rota: entregou errado, cliente xarope, comentário, pra o entregador lembrar melhor").
// O xarope e o comentário são os mesmos da rota, pela chave do endereço; a porta se arruma onde ele
// está ou tocando no mapa.
export function TopoAntiga() {
  const {ui} = useLoja();
  const x = ui.antiga;
  return <Cabecalho titulo={x ? x.endereco : 'Entrega'} sub={x ? `Rota de ${diaCurto(x.dia)}` : undefined} />;
}

const hora = (t: string) => new Date(t).toLocaleString('pt-BR', {timeZone: 'America/Maceio', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}).replace(',', ' às');

export function CartaoAntiga() {
  const {ui} = useLoja();
  const x = ui.antiga, p = ui.paradaAntiga;
  if (!x || !p) return <div className="folha proxima"><div className="info">Nada aberto. Volte e procure a entrega de novo.</div></div>;
  const distancia = x.entrega && x.planilha ? Math.round(haversine(x.entrega, x.planilha)) : null;
  // Na rua, o de antes; o detalhe é para quem administra (dono, 30/11: "muito poluída; na rua é só o que
  // já estava, aí faz sentido para o Admin")
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="folha proxima" data-folha="antiga">
    {!admin && <div className="info">
      {x.entregueEm ? `Entregue em ${hora(x.entregueEm)}` : 'Não marcada como entregue'}
      {x.codigo ? ` · pacote ${x.codigo}` : ''}
      {' · '}{x.ponto?.daEntrega ? 'no mapa, onde a entrega foi marcada' : 'no mapa, a posição da planilha'}
    </div>}
    {/* marcou errado? o ponto da planilha ao lado, para ver qual é o certo (dono, 30/11) */}
    {!admin && distancia != null && distancia > 15 && <div className="info" data-pontos>✓ onde foi marcada, a {distancia} m da planilha (PL).</div>}
    {/* os dados da entrega (dono, 29/11: "só vi a posição no pino lá") */}
    {admin && <div className="dados-antiga" data-dados-antiga>
      <div className="linha-dados">
        {x.parada && <span className="etiqueta-parada" data-parada>P{x.parada}</span>}
        <span>{x.entregueEm ? `Entregue em ${hora(x.entregueEm)}` : 'Não marcada como entregue'}{x.motorista ? ` · ${x.motorista}` : ''}</span>
      </div>
      <div className="info">{[x.bairro, x.cep ? `CEP ${x.cep}` : '', x.codigo ? `pacote ${x.codigo}` : '', x.sequencia != null ? `${x.sequencia}ª da rota de ${diaCurto(x.dia)}` : ''].filter(Boolean).join(' · ')}</div>
      <div className="info" data-pontos>
        {x.entrega
          ? distancia != null
            ? `No mapa: ✓ onde a entrega foi marcada, a ${distancia} m de onde a planilha punha o pino${distancia > 15 ? ' (PL)' : ''}.`
            : 'No mapa: ✓ onde a entrega foi marcada.'
          : 'No mapa: a posição da planilha (a entrega não tem o ponto de onde foi marcada).'}
        {x.verificada && x.ponto && haversine(x.verificada, x.ponto) > 15 ? ` V: a porta verificada, a ${Math.round(haversine(x.verificada, x.ponto))} m.` : ''}
        {ui.rotaDaAntiga ? ` Em cinza, ${ui.rotaDaAntiga === 1 ? 'a outra entrega' : `as outras ${ui.rotaDaAntiga} entregas`} da rota, com a ordem.` : ''}
      </div>
    </div>}
    {admin && <LugaresDaEntrega x={x} />}
    {!x.chave
      ? <div className="aviso">Esta entrega veio sem CEP e sem bairro: não dá para guardar a porta, o cliente xarope nem o comentário.</div>
      : <>
        <AvisoXarope p={p} />
        <ComentariosDoLugar p={p} />
        <div className="linha">
          <button className="btn pri" data-acao="aqui-antiga" onClick={A.estouNaPortaDaAntiga}>Porta errada? Estou aqui</button>
          <button className="btn" data-acao="porta-antiga" onClick={A.marcarPortaDaAntiga}>Marcar no mapa</button>
        </div>
        <MarcarXarope p={p} />
      </>}
  </div>;
}
