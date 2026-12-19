import {textoDaLinha} from './planilha';
import {chaveDaParada, chaveLugar, complementoDaParada} from './texto';

// "Separar como outra porta" (dono, 21/11): dois clientes no mesmo número (Chico Mendes 100 e 15,
// Matapoã 42) dividiam a porta, e a entrega certa de um virava disputa com a do outro. O Admin
// grava a marca do motorista como a porta do complemento daquele pacote. A porta geral não muda, e
// ao ler a planilha o celular já procura a do complemento antes (`separarAsConhecidas`).
//
// A chave tem de ser a mesma que o celular monta: o texto do pacote é remontado como a planilha o
// monta (`textoDaLinha`), e a chave sai de `chaveDaParada`, como a de uma parada separada.
// A porta do complemento a menos disto da porta do endereço não separa nada (dono, 23/11: 21 das 38 portas de
// complemento do banco estavam no mesmo ponto da geral). Era 30 m até 19/12, quando o Luan entregou um cliente novo
// do José Faustino 65 na casa a 24 m da porta verificada e o app não ofereceu separar. Medido em 19/12: das 61 portas
// de complemento, 32 ficam a menos de 10 m da do número e nenhuma entre 10 e 20 m; das 295 marcas de propósito de
// motorista sobre a porta de outro, 125 ficam a menos de 15 m (ajuste de pino na mesma casa, sem pergunta).
export const MESMA_PORTA = 15;

export interface PacoteDaMarca {
  endereco: string;
  bairro: string | null;
  cep: string | null;
}

export type OutraPorta =
  | {chave: string; complemento: string}
  | {motivo: 'sem complemento' | 'outro endereço' | 'várias entradas'; complementos: string[]};

// `pacotes`: os do motorista naquele número, na rota da marca. A marca não diz de qual pacote ela
// é: com entradas diferentes ali (ou uma sem complemento), escolher uma seria chute.
export function outraPorta(pacotes: PacoteDaMarca[], chaveGeral: string, cidade: string): OutraPorta {
  const lidos = pacotes.map(p => {
    const bairro = p.bairro || '';
    const texto = textoDaLinha(p.endereco, bairro, (p.cep || '').replace(/\D/g, ''));
    const geral = chaveLugar(texto, bairro, cidade);
    const chave = chaveDaParada({texto, bairro, separada: true}, cidade);
    return {geral, chave: chave === geral ? null : chave, complemento: complementoDaParada(texto, bairro, cidade)};
  });
  const complementos = [...new Set(lidos.map(l => l.complemento).filter(Boolean))];
  if (!lidos.length || lidos.some(l => l.geral !== chaveGeral)) return {motivo: 'outro endereço', complementos};
  const chaves = new Set(lidos.map(l => l.chave));
  if (chaves.size > 1) return {motivo: 'várias entradas', complementos};
  const [chave] = chaves;
  if (!chave) return {motivo: 'sem complemento', complementos};
  return {chave, complemento: lidos[0].complemento};
}
