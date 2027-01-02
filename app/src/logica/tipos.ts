import type {AvisoAntes} from './avisoDaRota';
import type {FotoDaMemoria} from './memoria';

export type Precisao = 'exato' | 'planilha' | 'lembrado' | 'manual' | 'bom' | 'rua' | 'longe' | 'bairro' | 'aproximada' | 'numero' | 'censo' | 'vizinha' | 'confirmado' | 'estimado' | 'emprestada' | 'ruim' | 'nao' | 'pendente';

export interface Ponto {
  lat: number;
  lng: number;
}

export interface Candidato extends Ponto {
  exibido: string;
  precisao: Precisao;
  rua?: string;
  // O bairro que a resposta conhece. A parada adota ele quando chega sem bairro nenhum: sem CEP
  // e sem bairro, `chaveLugar` devolve null e a marcação do motorista não tem onde ser guardada.
  bairro?: string;
  nomes?: string[];
  fonte: string;
  // o censo marca a porta do prédio lá dentro do terreno; a entrega é na portaria
  predio?: boolean;
}

export interface Parada {
  id: string;
  area: string;
  ml: string | null;
  stop?: string | null;
  adicional?: boolean;
  // veio de uma planilha sem número de parada nenhum (importar.ts, arquivosSemNumero): o "-" dela não é ADS
  semNumero?: boolean;
  // sem número, mas o plano da gaiola traz o pacote (com dois números): não entra no aviso de fora da gaiola
  naGaiola?: boolean;
  texto: string;
  bairro?: string;
  rota?: string;
  pacotes?: string[];
  unidades: number | null;
  comercial: boolean;
  lat: number | null;
  lng: number | null;
  exibido: string;
  precisao: Precisao;
  precisaoAntes?: Precisao;
  fonte?: string;
  candidatos: Candidato[];
  entregue: boolean;
  entregueEm?: number | null;
  adiada?: boolean;
  sugestao?: {lat: number; lng: number; distancia: number | null};
  // S/N sem porta própria: a porta antiga "CEP|sn" do CEP, que só estima (portaEmprestada.ts). Guardada para a memória
  // não aprender este ponto como a porta dele (memoria.ts). `distancia`: até o ponto da planilha, ou da busca.
  // `nome`: veio pelo nome do complemento, de um S/N do mesmo CEP, numa parada com número (portaPeloNome.ts)
  emprestada?: {lat: number; lng: number; distancia: number | null; nome?: string};
  // "cliente xarope": já reclamou de pacote jogado ou deixado com vizinho (018)
  reclamacoes?: Reclamacao[];
  // comentários do lugar (034), de todos os motoristas, sem o nome; e o seu, escrito ou apagado
  // neste aparelho (texto vazio = apagado), que vale até a fila mandar
  comentarios?: Comentario[];
  comentarioMeu?: {texto: string; quando: string};
  // a chave do cliente já sabida (a entrega de outro dia, que veio da nuvem com ela): sem calcular
  // pelo texto, que ali não tem a cidade da rota
  chaveCliente?: string;
  // pino comercial (031): ele marcou / outro motorista marcou. O `comercial` de cima é o do Meli.
  comercialMeu?: boolean;
  comercialOutros?: boolean;
  // como ela estava antes do "Entreguei aqui" levar o pino para a porta
  portaAntes?: PortaAntes;
  // como ela estava antes de este celular mudar a porta pelo Estou aqui, Arrumar o pino, Colar
  // link ou Compartilhar: é o Desfazer do cartão, que vale o dia todo (dono, 25/11). `grupo` junta
  // as entregas que mudaram no mesmo toque, que voltam juntas, como no aviso de 10 s.
  mudanca?: PortaAntes & {grupo: string};
  // O Juntar feito neste celular, para o Desfazer do cartão desfazer o Juntar inteiro (dono, 23/12), e não só a porta de
  // uma delas. `grupo`: as do mesmo toque. `porta`: onde ele pôs todas. `antes`: como esta estava. `memoria`: a porta
  // do endereço antes do Juntar. `guardou`: se o ponto foi para a nuvem como porta do endereço.
  juntada?: {grupo: string; quando: number; porta: Ponto; antes: Parada; memoria: FotoDaMemoria | null; guardou: boolean};
  // "Só esta entrega, hoje" (09/12): o pino foi para outro lugar só nesta rota, e a porta do endereço ficou. Guarda
  // como ela estava, para o Desfazer. Com ela, a entrega não ensina a porta, e mexer de novo continua só hoje.
  soHoje?: {lat: number | null; lng: number | null; exibido: string; precisao: Precisao; fonte?: string};
  // Pendente porque a busca não respondeu (sem rede, fora do ar), não porque não achou: quando a rede volta, o app busca
  // de novo sozinho (dono, 23/12). `tentativas`: quantas vezes já buscou sozinho; passado o limite, fica para o botão.
  semResposta?: {tentativas: number};
  // entregue, a nuvem disse depois que a porta ficou verificada (o pino da entregue não se mexe mais)
  portaVerificada?: boolean;
  // A cidade da linha da planilha. O censo e a busca são da cidade de cada entrega: com a de
  // ontem guardada no app, a Barra dos Coqueiros era procurada no censo de Aracaju (05/10).
  cidade?: string;
  // a planilha deu o mesmo ponto para entregas de vários bairros: não é a porta de ninguém
  pontoGenerico?: boolean;
  // Cada linha da planilha que entrou nesta parada por ter o mesmo endereço. Só existe quando
  // juntou mais de uma: é dela que o "Separar" tira o texto de cada pacote (26/10).
  itens?: ItemDaParada[];
  // separada pelo motorista: a porta dela é guardada com o complemento (`chaveDaParada`)
  separada?: boolean;
  // o pino da planilha, em metros, das portas do próprio CEP no censo, quando passa de 10 km (longeDoCep.ts)
  longeDoCep?: number;
  // A entrada da porta (044): o trecho que um motorista fez da rua até esta porta, quando chegou por outro lado que não
  // o fim da linha do app. A linha vai até o primeiro ponto e segue o trecho (logica/entradaDaPorta.ts).
  entrada?: [number, number][];
}

export interface ItemDaParada {
  tn: string | null;
  texto: string;
  ml: string | null;
  stop: string | null;
  adicional: boolean;
  semNumero?: boolean;
  naGaiola?: boolean;
  // O bairro da linha dela. A parada juntada fica com o da primeira, e a planilha escreve o mesmo bairro de mais de um
  // jeito ("Areia Branca" e "Areia Branca -zona expanção.", 08/12): com o da outra, o complemento separado levava o
  // bairro dela junto, e a porta ia para uma chave que a mesma entrega, chegando sozinha, não procura. Rota gravada
  // antes de 08/12 não tem: vale o da parada.
  bairro?: string;
  // O ponto da linha dela na planilha, quando veio com casas decimais que bastam. Rota gravada antes de 27/12 não tem.
  lat?: number;
  lng?: number;
}

// Na própria parada, que é gravada: o Desfazer da lista pode vir horas depois do "aqui", com o
// app reaberto, e tem de voltar a porta junto com a entrega (05/10).
export interface PortaAntes {
  lat: number | null;
  lng: number | null;
  exibido: string;
  precisao: Precisao;
  precisaoAntes?: Precisao;
  fonte?: string;
  sugestao?: Parada['sugestao'];
  // onde o "aqui" pôs o pino: se ele foi mexido de novo depois, o desfazer não passa por cima
  porta: Ponto;
  memoria: FotoDaMemoria | null;
  // quando a porta foi marcada: o Desfazer do cartão vale só no mesmo dia. Falta nas de antes de 25/11.
  quando?: number;
  // o aviso de rota velha antes do movimento, para o Desfazer devolver (logica/avisoDaRota.ts)
  aviso?: AvisoAntes;
  // o toque mudou o pino e não guardou porta (o pino emprestado, memoria.ts): voltar fica neste celular (21/12)
  soNestaRota?: boolean;
}

export type MotivoReclamacao = 'jogado' | 'vizinho';

export interface Comentario {
  id: number;
  texto: string;
  quando: string;
  minha: boolean;
}

export interface Reclamacao {
  motivo: MotivoReclamacao;
  quando: string;
  // só a sua dá para tirar: o banco não deixa um motorista apagar a marcação do outro
  minha: boolean;
}

export interface Area {
  id: string;
  nome: string;
  cor: string;
  prazo: string;
  // feita circulando no mapa: some quando ele tira os grupos
  circulo?: boolean;
}

export interface Local extends Ponto {
  id: string;
  exibido: string;
  texto?: string;
}

export interface Perna {
  dur: number;
  dist: number;
}

// Os tempos entre as visitas de uma área, do jeito que o serviço de ruas mediu ao montar a rota.
// Ficam guardados para a ordem poder ser refeita no celular, sem rede, quando ele entrega fora da
// ordem. Sem `dur`/`dist`, a rota saiu em linha reta, e a conta é refeita pelos pontos.
export interface TemposDaArea {
  // pts: o ponto de cada entrega da visita na montagem, na ordem de ids, só nas de mais de uma. Uma visita junta entregas
  // de até 300 m (a mesma chave): comparar cada uma com o ponto da visita via pino que andou onde nenhum andou.
  visitas: {ids: string[]; lat: number; lng: number; pts?: [number, number][]}[];
  // com `fim`, a última linha e a última coluna são o ponto final
  dur?: number[][];
  dist?: number[][];
  fim?: Ponto;
}

export interface RotaArea {
  id: string;
  ordem: string[];
  dur: number;
  dist: number;
  linha: [number, number][] | null;
  // a linha refeita depois de uma entrega fora da ordem sai dela: as de antes, em ordem[0..linhaDesde),
  // não estão no traço
  linhaDesde?: number;
  tempos?: TemposDaArea;
}

export interface Rota {
  areas: RotaArea[];
  dur: number;
  dist: number;
  mlDur: number;
  mlDist: number;
  ordemDoApp?: boolean;
  melhorDur?: number;
  melhorDist?: number;
  porRuas: boolean;
  motivoSemRuas?: string;
  quando: number;
  fim?: Perna;
  // posições mudaram depois que ela foi montada: a ordem continua valendo, as estimativas não
  desatualizada?: boolean;
  mudouMuito?: boolean;
  // quantas vezes as duas marcas acima mudaram: o Desfazer de um movimento só as devolve se nada mexeu depois dele
  // (logica/avisoDaRota.ts)
  mexidas?: number;
  // do primeiro pino entregue ao último (logica/kmDaRota.ts): pelas ruas, e pelo caminho gravado quando ele não tem
  // buraco. `chave`: as entregas que ele descreve (chaveDoKm)
  km?: {chave: string; ruas: number; gps: number | null; lugares: number};
}

export interface Regiao {
  nome: string;
  lat: number;
  lng: number;
  raio: number;
}

export interface Estado {
  cidade: string;
  // o dia (em Aracaju) da última leitura de endereços: a rota de ontem se reconhece por ele
  dia?: string;
  regiao?: Regiao | null;
  tamTrecho: number;
  inicio: Local | null;
  fim?: Local | null;
  voltar: boolean;
  ordemDoApp?: boolean;
  areas: Area[];
  areaAtual: string;
  areasManual: boolean;
  paradas: Parada[];
  rota: Rota | null;
  pernas: Record<string, Perna>;
  // os códigos dos pacotes sem número de parada que ele disse que pegou ("Já peguei")
  gaiolaVistos?: string[];
}
