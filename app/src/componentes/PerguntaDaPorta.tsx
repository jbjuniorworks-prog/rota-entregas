import * as A from '../acoes';
import {useLoja} from '../loja';
import {nuvem} from '../servicos/nuvem';

const distancia = (m: number) => m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

// "Qual porta você está marcando?" (dono, 05/12, visual levado ao grupo): três respostas, porque o confirm do
// navegador só tem duas. Cada botão diz qual porta muda, para ser lido de capacete.
export function PerguntaDaPorta() {
  const {e, ui} = useLoja();
  const q = ui.qualPorta;
  const p = q && e.paradas.find(x => x.id === q.id);
  if (!q || !p) return null;
  const endereco = p.texto.split(',').slice(0, 2).join(',').trim();
  const admin = nuvem.perfil?.papel === 'admin';
  return <div className="fundo-menu" data-qual-porta onClick={ev => { if (ev.target === ev.currentTarget) A.cancelarQualPorta(); }}>
    <div className="menu qual-porta" role="dialog" aria-label="Qual porta você está marcando?">
      <h2>Qual porta você está marcando?</h2>
      <p>Você está a {distancia(q.metros)} da porta verificada de {endereco}.</p>
      <button className="resposta principal" data-so-esta onClick={A.soEstaPortaAqui}>
        <b>Só "{q.complemento}" fica aqui</b>
        <span>Salva uma porta para "{q.complemento}". A porta dos outros complementos não muda.</span>
      </button>
      <button className="resposta" data-endereco-todo onClick={A.enderecoTodoAqui}>
        <b>O endereço todo é aqui</b>
        <span>{admin ? 'Passa a valer para todos os motoristas.' : 'Vai para o dono conferir. Para os outros motoristas, a porta não muda até ele decidir.'}</span>
      </button>
      <button className="btn contorno" data-cancelar onClick={A.cancelarQualPorta}>Cancelar</button>
    </div>
  </div>;
}
