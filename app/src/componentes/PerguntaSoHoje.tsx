import * as A from '../acoes';
import {useLoja} from '../loja';
import {nuvem} from '../servicos/nuvem';

const distancia = (m: number) => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

// O pino levado a 300 m ou mais da porta verificada (dono, 09/12: a cliente mandou a localização do trabalho dela).
// A resposta que não mexe no que os outros veem vem primeiro e em verde: na dúvida, a porta fica.
export function PerguntaSoHoje() {
  const {e, ui} = useLoja();
  const q = ui.soHoje;
  const p = q && e.paradas.find(x => x.id === q.id);
  if (!q || !p) return null;
  const endereco = p.texto.split(',').slice(0, 2).join(',').trim();
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="fundo-menu" data-so-hoje onClick={ev => { if (ev.target === ev.currentTarget) A.cancelarSoHoje(); }}>
    <div className="menu qual-porta" role="dialog" aria-label="Esta entrega vai para outro lugar?">
      <h2>Esta entrega vai para outro lugar?</h2>
      <p>O ponto novo fica a {distancia(q.metros)} da porta verificada de {endereco}.</p>
      <button className="resposta principal" data-so-hoje-sim onClick={A.soHojeAqui}>
        <b>Só esta entrega, hoje</b>
        <span>A porta do endereço continua a mesma. Amanhã o pino volta para ela.</span>
      </button>
      <button className="resposta" data-mudar-porta onClick={A.mudarAPortaDoEndereco}>
        <b>A porta do endereço mudou</b>
        <span>{admin ? 'Passa a valer para todos os motoristas.' : 'Vai para o dono conferir. Para os outros motoristas, a porta não muda até ele decidir.'}</span>
      </button>
      <button className="btn contorno" data-cancelar onClick={A.cancelarSoHoje}>Cancelar</button>
    </div>
  </div>;
}
