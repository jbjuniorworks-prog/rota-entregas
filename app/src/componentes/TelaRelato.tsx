import {useState} from 'react';
import * as A from '../acoes';
import {problemaDoRelato, TAMANHO_DO_RELATO} from '../logica/relatos';
import {Cabecalho} from './comuns';

// Mandar dúvida ou problema (dono, 30/11: "pensar em uma forma de os entregadores mandarem dúvidas ou bugs").
export function TelaRelato() {
  const [texto, setTexto] = useState('');
  const problema = texto.trim() ? problemaDoRelato(texto) : null;
  return <>
    <Cabecalho titulo="Mandar dúvida ou problema" sub="O dono vê no Admin." />
    <div className="corpo">
      <textarea className="relato" data-relato rows={6} maxLength={TAMANHO_DO_RELATO + 50} value={texto} onChange={ev => setTexto(ev.target.value)}
        placeholder="O que aconteceu, onde (rua, parada) e o que você esperava. Ou a sua dúvida." aria-label="O relato" />
      {problema && <div className="aviso" data-problema>{problema}</div>}
      <button className="btn pri grande-btn" data-mandar disabled={!texto.trim() || !!problema} onClick={() => A.mandarRelato(texto)}>Mandar</button>
      <div className="info">Vai junto, sem você precisar escrever: a versão do app, a tela, o GPS (só a margem de erro, não onde você está) e como está a rota. Não escreva telefone nem nome de cliente.</div>
      <div className="info">Se der, mande também um print pelo WhatsApp para o dono.</div>
    </div>
  </>;
}
