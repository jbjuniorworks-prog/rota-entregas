import {Component, type ReactNode} from 'react';

// Um erro de desenho fica na parte da tela onde nasceu. Sem escudo, o React desmonta o app inteiro e a tela fica
// branca; e, se o erro vem do que está guardado no celular, branca a cada abertura, sem botão nenhum para sair
// (levantamento de 25/12, com uma parada guardada sem o texto).
//
// O socorro é texto fixo: não lê a rota nem a loja, para não repetir o erro que derrubou a parte. "Tentar de novo"
// recarrega o app, que lê tudo de novo do que está guardado.
//
// Quem leva o erro ao registro e ao teste de tela é o onCaughtError da raiz (main.tsx), não o escudo.
type Jeito = 'raiz' | 'parte' | 'janela';

interface Props {
  jeito: Jeito;
  // trocando de valor (outra aba, por exemplo), a parte tenta desenhar de novo
  chave?: string;
  children: ReactNode;
}

export class Escudo extends Component<Props, {caiu: boolean; chave?: string}> {
  state = {caiu: false, chave: this.props.chave};
  static getDerivedStateFromError() { return {caiu: true}; }
  static getDerivedStateFromProps(p: Props, s: {caiu: boolean; chave?: string}) {
    return p.chave !== s.chave ? {caiu: false, chave: p.chave} : null;
  }
  render() {
    if (!this.state.caiu) return this.props.children;
    const {jeito} = this.props;
    const tentar = <button className="btn" onClick={() => location.reload()}>Tentar de novo</button>;
    if (jeito === 'raiz') return <div className="socorro" data-socorro="raiz" role="alert">
      <div>O app deu um erro e não conseguiu mostrar a tela.</div>
      {tentar}
    </div>;
    if (jeito === 'janela') return <div className="fundo-menu" data-socorro="janela">
      <div className="menu socorro-janela" role="alert">
        <div>Esta janela deu um erro.</div>
        {tentar}
      </div>
    </div>;
    return <div className="socorro-parte" data-socorro="parte" role="alert">
      <div>Esta parte da tela deu um erro.</div>
      {tentar}
    </div>;
  }
}
