import {CHAVES, type Guarda} from './guarda';
import type {ItemPlanilha} from './planilha';
import type {PosicaoCompartilhada} from './compartilhadas';
import type {ComercialDaNuvem, DesejoComercial} from './comerciais';
import type {ReclamacaoDaNuvem} from './reclamacoes';
import type {ComentarioDaNuvem} from './comentarios';
import type {EntradaDaNuvem} from './entradaDaPorta';
import type {EventoBusca} from './telemetria';
import {errosParaEnviar, marcarErrosEnviados, type ErroGuardado} from './erros';
import {chaveLugar} from './texto';
import type {MotivoReclamacao} from './tipos';
import type {LinhaDeUso} from './uso';
import type {MarcaDoDia} from './verificacao';

export interface PacoteNuvem {
  spx_tn: string | null;
  sequencia: number | null;
  parada: number | null;
  endereco: string;
  bairro: string | null;
  cidade: string | null;
  cep: string | null;
  lat: number | null;
  lng: number | null;
  chave_lugar: string | null;
  // O ponto que a planilha (a Shopee) deu, guardado à parte (dono, 07/12): `lat` e `lng` passam a ser o pino que o
  // app decidiu (registrar_posicoes, 011), e a revisão no Admin compara a porta com este.
  linha: {lat: number; lng: number} | null;
}

export type Operacao =
  | {tipo: 'rota'; chave: string; at_id: string | null; arquivo: string; pacotes: PacoteNuvem[]}
  | {tipo: 'entregue'; rota: string; tns: string[]; quando: string | null}
  // `daEntrega`: a porta vista no Entreguei. Para o banco (042), a de quem administra vale como a de um motorista.
  // `longe`: e a 150 m ou mais do pino que ele seguia. Para o banco (043), não confirma a porta sozinha.
  | {tipo: 'correcao'; chave: string; lat: number; lng: number; daEntrega?: true; longe?: true}
  | {tipo: 'desfazerCorrecao'; chave: string; lat: number; lng: number}
  // `chaveEntrada`: a chave do complemento da entrega que não está separada; o banco separa sozinho a entrada
  // entregue duas vezes no mesmo lugar, longe da porta do número (046)
  | {tipo: 'observacao'; chave: string; lat: number; lng: number; precisao: number; endereco: string; rua: string; ruaChave: string; noPino?: boolean; chaveEntrada?: string}
  // "Juntar à porta do número": a separação sozinha desta entrada sai para todos (046). Reenviado, o banco não conta de novo.
  | {tipo: 'juntarSeparada'; entrada: string}
  | {tipo: 'lugar'; nomeChave: string; nome: string; cidade: string; lat: number; lng: number; endereco: string}
  | {tipo: 'registro'; rota: string; semRuas: string | null; itens: ItemRegistro[]}
  | {tipo: 'uso'; dia: string; linhas: LinhaDeUso[]}
  | {tipo: 'reclamacao'; chave: string; motivo: MotivoReclamacao}
  | {tipo: 'tirarReclamacao'; chave: string; motivo: MotivoReclamacao}
  // o texto inteiro, nunca a mudança: reenviado, dá no mesmo; vazio apaga (034)
  | {tipo: 'comentario'; chave: string; texto: string}
  // o id feito no celular: reenviado, o banco não põe de novo (035)
  | {tipo: 'relato'; id: string; texto: string; contexto: Record<string, unknown>}
  // o trecho da linha que ele largou e o caminho que fez no lugar (036, logica/desviosDaLinha.ts)
  | {tipo: 'desvio'; id: string; quando: number; evitado: [number, number][]; feito: [number, number][]}
  // o "Só esta entrega, hoje" (041, acoes/posicoes.ts): medição nossa, como o contador de botões
  | {tipo: 'soHoje'; id: string; chave: string; unidade: string | null; metros: number}
  // a entrada da porta: o trecho que ele fez da rua até ela (044, logica/entradaDaPorta.ts); o id feito no celular
  | {tipo: 'entrada'; id: string; chave: string; trecho: [number, number][]};

export interface ItemRegistro {
  tn: string;
  lat: number | null;
  lng: number | null;
  fonte: string;
  precisao: string;
}

export interface LugarConhecido {
  nome_chave: string;
  nome: string;
  lat: number;
  lng: number;
  situacao: 'confirmado' | 'sugestao';
  vistas: number;
}

// `ausente`: o servidor não tem a tabela ou a função (migração ainda não rodada). Não é recusa: o
// envio espera a migração em vez de ser jogado fora.
// `codigo`: o do servidor (42501, PGRST204), para o registro do que a fila jogou fora.
export class ErroNuvem extends Error {
  constructor(mensagem: string, readonly deRede: boolean, readonly ausente = false, readonly codigo = '') { super(mensagem); }
}

// O que a fila jogou fora e por quê. `codigo` é o do servidor, ou `sem-rota` para a entrega cuja rota não chegou.
export interface Descarte {tipo: Operacao['tipo']; codigo: string; mensagem: string}

export interface ClienteNuvem {
  // A conta da sessão em que o cliente nasceu, e se ela ainda é a da sessão e a dona do aparelho.
  // O envio do comercial confere antes de cada pedido e depois de cada espera (revisão de 07/11).
  conta: string;
  vale(): boolean;
  rotaExistente(atId: string): Promise<string | null>;
  criarRota(id: string, atId: string | null, arquivo: string): Promise<void>;
  inserirPacotes(rotaId: string, pacotes: PacoteNuvem[]): Promise<void>;
  marcarEntregue(rotaId: string, tns: string[], quando: string | null): Promise<void>;
  inserirCorrecao(chave: string, lat: number, lng: number, daEntrega?: boolean, longe?: boolean): Promise<void>;
  apagarCorrecao(chave: string, lat: number, lng: number): Promise<void>;
  inserirObservacao(o: {chave: string; lat: number; lng: number; precisao: number; endereco: string; rua: string; ruaChave: string; noPino?: boolean; chaveEntrada?: string}): Promise<void>;
  juntarSeparada(entrada: string): Promise<void>;
  inserirLugar(l: {nomeChave: string; nome: string; cidade: string; lat: number; lng: number; endereco: string}): Promise<void>;
  registrar(rotaId: string, semRuas: string | null, itens: ItemRegistro[]): Promise<void>;
  contarUso(dia: string, linhas: LinhaDeUso[]): Promise<void>;
  lugaresConhecidos(palavras: string[], cidade: string): Promise<LugarConhecido[]>;
  posicoes(chaves: string[]): Promise<PosicaoCompartilhada[]>;
  // as portas dos S/N com complemento destes CEPs (045), para o número com o mesmo nome (portaPeloNome.ts)
  portasSemNumero(ceps: string[]): Promise<PosicaoCompartilhada[]>;
  inserirReclamacao(chave: string, motivo: MotivoReclamacao): Promise<void>;
  tirarReclamacao(chave: string, motivo: MotivoReclamacao): Promise<void>;
  reclamacoes(chaves: string[]): Promise<ReclamacaoDaNuvem[]>;
  comentar(chave: string, texto: string): Promise<void>;
  comentarios(chaves: string[]): Promise<ComentarioDaNuvem[]>;
  relatar(id: string, texto: string, contexto: Record<string, unknown>): Promise<void>;
  registrarDesvio(id: string, quando: number, evitado: [number, number][], feito: [number, number][]): Promise<void>;
  registrarSoHoje(id: string, chave: string, unidade: string | null, metros: number): Promise<void>;
  registrarEntrada(id: string, chave: string, trecho: [number, number][]): Promise<void>;
  entradas(chaves: string[]): Promise<EntradaDaNuvem[]>;
  // um bloco do caminho gravado (037): [lat, lng, instante em ms, precisão em m]
  registrarCaminho(id: string, pontos: [number, number, number, number][]): Promise<void>;
  marcarComercial(chave: string): Promise<void>;
  // `todas`: o admin tirando a marca de todos; senão, só a de quem manda
  tirarComercial(chave: string, todas: boolean): Promise<void>;
  comerciais(chaves: string[]): Promise<ComercialDaNuvem[]>;
  registrarBusca(e: EventoBusca): Promise<void>;
  // os tipos de erro de JavaScript do celular, cada um com o acumulado do dia (047, logica/erros.ts)
  registrarErros(erros: ErroGuardado[]): Promise<void>;
  abrirLinkDoMapa(link: string): Promise<string | null>;
  minhasMarcas(desde: string): Promise<{passagens: MarcaDoDia[]; correcoes: MarcaDoDia[]}>;
}

export const FILA_MAX = 3000;

// A telemetria da busca de lista (026) é medição nossa, não trabalho do motorista. Na fila dele ela
// disputaria a vez com entrega, desfazer e passagem, e o corte das 3.000 podia levar uma entrega no
// lugar dela. Fica numa fila própria, pequena, que só anda com a dele vazia; cheia, sai a mais antiga.
export const BUSCAS_MAX = 30;
export const ERROS_ESPERAM_A_MIGRACAO = 10 * 60_000;

export function operacoesDaPlanilha(itens: ItemPlanilha[], rotaDe: (it: ItemPlanilha) => string, cidade: string): Operacao[] {
  const porRota = new Map<string, Extract<Operacao, {tipo: 'rota'}>>();
  const inteiro = (v: unknown) => /^\d{1,6}$/.test(String(v ?? '').trim()) ? +String(v).trim() : null;
  for (const it of itens) {
    const k = rotaDe(it);
    if (!porRota.has(k)) porRota.set(k, {tipo: 'rota', chave: k, at_id: it.at, arquivo: it.arquivo, pacotes: []});
    porRota.get(k)!.pacotes.push({
      spx_tn: it.tn, sequencia: inteiro(it.ml), parada: inteiro(it.parada), endereco: it.endereco || it.texto,
      bairro: it.bairro || null, cidade: it.cidade || null, cep: it.cep, lat: it.lat, lng: it.lng,
      chave_lugar: chaveLugar(it.texto, it.bairro, cidade),
      linha: it.lat != null && it.lng != null ? {lat: it.lat, lng: it.lng} : null,
    });
  }
  return [...porRota.values()];
}

// O que uma entrega manda sobre a porta (passagem e lugar) espera o prazo de desfazer antes de
// entrar na fila: desfeita a entrega, a porta errada não chega a ninguém (revisão de 05/10). Fica
// numa chave à parte, gravada, porque o Android fecha o app quando ele vai ao Waze; e à parte
// para o envio continuar contando que o item em envio é o primeiro da fila, e para o "N para
// enviar" não acusar como travado o que só está esperando.
export interface Segurada {id: string; ate: number; ops: Operacao[]}

export function criarFila(g: Guarda, novoUuid: () => string = () => crypto.randomUUID()) {
  const ler = () => g.ler<Operacao[]>(CHAVES.fila, []);
  const lerSeguradas = () => g.ler<Segurada[]>(CHAVES.seguradas, []);
  const lerBuscas = () => g.ler<EventoBusca[]>(CHAVES.buscas, []);
  const lerComerciais = () => g.ler<Record<string, DesejoComercial>>(CHAVES.comerciais, {});
  let enviando = false;
  let erro = '';
  // Revisão de 01/01: o descarte era calado, e não dava para saber se já tinha acontecido na equipe sem procurar nos
  // dados. Cada um passa por aqui antes de sair da fila (main.tsx: vai ao registro de erros do aparelho, 047).
  let aoDescartar: (d: Descarte) => void = () => {};
  const descartar = (op: Operacao, codigo: string, mensagem: string): 'descartar' => {
    try { aoDescartar({tipo: op.tipo, codigo, mensagem}); } catch { /* registrar nunca segura o envio */ }
    return 'descartar';
  };

  async function enviarUma(c: ClienteNuvem, op: Operacao): Promise<'ok' | 'rede' | 'descartar'> {
    try {
      if (op.tipo === 'rota') {
        const mapa = g.ler<Record<string, string>>(CHAVES.rotasNuvem, {});
        let id = mapa[op.chave] || (op.at_id ? await c.rotaExistente(op.at_id) : null);
        if (!id) { id = novoUuid(); await c.criarRota(id, op.at_id, op.arquivo); }
        mapa[op.chave] = id;
        g.gravar(CHAVES.rotasNuvem, mapa);
        for (let i = 0; i < op.pacotes.length; i += 200) await c.inserirPacotes(id, op.pacotes.slice(i, i + 200));
      } else if (op.tipo === 'entregue') {
        const id = g.ler<Record<string, string>>(CHAVES.rotasNuvem, {})[op.rota];
        if (!id) return descartar(op, 'sem-rota', 'a rota desta entrega não chegou à nuvem');
        await c.marcarEntregue(id, op.tns, op.quando);
      } else if (op.tipo === 'correcao') {
        await c.inserirCorrecao(op.chave, op.lat, op.lng, !!op.daEntrega, !!op.longe);
      } else if (op.tipo === 'observacao') {
        await c.inserirObservacao(op);
      } else if (op.tipo === 'juntarSeparada') {
        await c.juntarSeparada(op.entrada);
      } else if (op.tipo === 'lugar') {
        await c.inserirLugar(op);
      } else if (op.tipo === 'registro') {
        const id = g.ler<Record<string, string>>(CHAVES.rotasNuvem, {})[op.rota];
        if (!id) return descartar(op, 'sem-rota', 'a rota deste registro não chegou à nuvem');
        await c.registrar(id, op.semRuas, op.itens);
      } else if (op.tipo === 'uso') {
        await c.contarUso(op.dia, op.linhas);
      } else if (op.tipo === 'reclamacao') {
        await c.inserirReclamacao(op.chave, op.motivo);
      } else if (op.tipo === 'tirarReclamacao') {
        await c.tirarReclamacao(op.chave, op.motivo);
      } else if (op.tipo === 'comentario') {
        await c.comentar(op.chave, op.texto);
      } else if (op.tipo === 'relato') {
        await c.relatar(op.id, op.texto, op.contexto);
      } else if (op.tipo === 'desvio') {
        await c.registrarDesvio(op.id, op.quando, op.evitado, op.feito);
      } else if (op.tipo === 'soHoje') {
        await c.registrarSoHoje(op.id, op.chave, op.unidade, op.metros);
      } else if (op.tipo === 'entrada') {
        await c.registrarEntrada(op.id, op.chave, op.trecho);
      } else {
        await c.apagarCorrecao(op.chave, op.lat, op.lng);
      }
      return 'ok';
    } catch (e) {
      if (e instanceof ErroNuvem && !e.deRede) {
        // o soHoje também: é medição nossa, e antes de a 041 rodar a função não existe. A entrada, antes da 044.
        const calado = op.tipo === 'observacao' || op.tipo === 'lugar' || op.tipo === 'registro' || op.tipo === 'uso' || op.tipo === 'soHoje' || op.tipo === 'entrada';
        if (!calado) erro = 'o servidor recusou um envio (' + e.message + ')';
        return descartar(op, e.codigo, e.message);
      }
      return 'rede';
    }
  }

  // Pino comercial (031), à parte da fila do motorista: sem a tabela no servidor, a marca espera a
  // migração sem segurar entrega e passagem atrás dela, e sem ser jogada fora como recusa. Cada
  // endereço guarda só o último desejo; ele pode mudar enquanto o envio vai, e aí fica para a próxima.
  // A conta pode trocar no meio da volta: o pedido que já saiu termina, mas a resposta dele não mexe
  // no que está guardado, que a esta altura é o dia da outra conta; e o próximo não sai.
  async function enviarComerciais(c: ClienteNuvem): Promise<'ok' | 'rede' | 'parar'> {
    for (const [chave, desejo] of Object.entries(lerComerciais())) {
      if (!c.vale()) return 'parar';
      try {
        if (desejo === 'marcar') await c.marcarComercial(chave);
        else await c.tirarComercial(chave, desejo === 'tirarTodas');
      } catch (e) {
        if (!c.vale()) return 'parar';
        if (!(e instanceof ErroNuvem) || e.deRede) return 'rede';
        if (e.ausente) continue;
        erro = 'o servidor recusou um envio (' + e.message + ')';
      }
      if (!c.vale()) return 'parar';
      const agora = lerComerciais();
      if (agora[chave] === desejo) {
        delete agora[chave];
        g.gravar(CHAVES.comerciais, agora);
        if (!Object.keys(agora).length) g.gravar(CHAVES.comerciaisDesde, 0);
      }
    }
    return 'ok';
  }

  // Recusada (motorista desativado, outra conta no aparelho, a 026 sem rodar) sai calada, como o
  // contador de botões: não é trabalho dele, e repetir não muda a resposta.
  async function enviarBusca(c: ClienteNuvem, e: EventoBusca): Promise<'ok' | 'rede'> {
    try {
      await c.registrarBusca(e);
      return 'ok';
    } catch (err) {
      return err instanceof ErroNuvem && !err.deRede ? 'ok' : 'rede';
    }
  }

  // Os erros de JavaScript do celular (047): medição nossa, como a busca, então nunca contam no "N para enviar".
  // Os que mudaram vão num pedido só. Sem a 047 no banco, esperam guardados e só tentam de novo passados 10 min,
  // para não fazer um pedido recusado por minuto; outra recusa (conta desativada) os deixa sair calados.
  let errosEsperamAte = 0;
  async function enviarErros(c: ClienteNuvem): Promise<'ok' | 'rede' | 'parar'> {
    if (Date.now() < errosEsperamAte) return 'ok';
    const lista = errosParaEnviar(g);
    if (!lista.length) return 'ok';
    try {
      await c.registrarErros(lista);
    } catch (e) {
      if (!c.vale()) return 'parar';
      if (!(e instanceof ErroNuvem) || e.deRede) return 'rede';
      if (e.ausente) { errosEsperamAte = Date.now() + ERROS_ESPERAM_A_MIGRACAO; return 'ok'; }
    }
    // A conta pode ter trocado enquanto o pedido ia: o registro guardado agora é o da outra.
    if (!c.vale()) return 'parar';
    marcarErrosEnviados(g, lista);
    return 'ok';
  }

  return {
    // o contador de botões não é trabalho do motorista: não entra no "⏳ N para enviar"
    pendentes: () => ler().filter(op => op.tipo !== 'uso').length + Object.keys(lerComerciais()).length,
    // as portas esperando o prazo de desfazer: também saem só com ele, quando vencem
    aguardando: () => lerSeguradas().reduce((n, s) => n + s.ops.length, 0),
    // o que espera há mais tempo: a fila ou os comerciais, que vão à parte
    desde: () => {
      const ts = [g.ler<number>(CHAVES.filaDesde, 0), g.ler<number>(CHAVES.comerciaisDesde, 0)].filter(t => t > 0);
      return ts.length ? Math.min(...ts) : 0;
    },
    erro: () => erro,
    aoDescartar(f: (d: Descarte) => void) { aoDescartar = f; },
    enfileirar(...ops: Operacao[]) {
      if (!ler().length) g.gravar(CHAVES.filaDesde, Date.now());
      g.gravar(CHAVES.fila, [...ler(), ...ops].slice(-FILA_MAX));
    },
    // O retrato do dia substitui o anterior em vez de empilhar: senão cada toque num botão
    // deixaria mais uma operação na fila, e um dia de rota entupiria ela à toa.
    contarUso(dia: string, linhas: LinhaDeUso[]) {
      const f = ler();
      if (!f.length) g.gravar(CHAVES.filaDesde, Date.now());
      const manter = f.filter((op, i) => op.tipo !== 'uso' || op.dia !== dia || (i === 0 && enviando));
      g.gravar(CHAVES.fila, [...manter, {tipo: 'uso', dia, linhas}].slice(-FILA_MAX));
    },
    desfazerCorrecao(chave: string, lat: number, lng: number): 'retirada' | 'apagar' {
      const f = ler();
      const i = f.map(op => op.tipo === 'correcao' && op.chave === chave).lastIndexOf(true);
      if (i >= 0 && !(i === 0 && enviando)) {
        f.splice(i, 1);
        g.gravar(CHAVES.fila, f);
        return 'retirada';
      }
      g.gravar(CHAVES.fila, [...f, {tipo: 'desfazerCorrecao', chave, lat, lng}].slice(-FILA_MAX));
      return 'apagar';
    },
    // `id` é a parada: o desfazer da lista acha a dela, mesmo com outro aviso já na tela
    segurar(id: string, ops: Operacao[], ate: number) {
      if (ops.length) g.gravar(CHAVES.seguradas, [...lerSeguradas(), {id, ate, ops}]);
    },
    soltar(id: string): number {
      const s = lerSeguradas(), fica = s.filter(x => x.id !== id);
      if (fica.length !== s.length) g.gravar(CHAVES.seguradas, fica);
      return s.length - fica.length;
    },
    // As vencidas entram na fila; devolve quando vence a próxima, ou null se não sobrou nenhuma.
    liberar(agora: number): number | null {
      const s = lerSeguradas();
      const vencidas = s.filter(x => x.ate <= agora), resto = s.filter(x => x.ate > agora);
      if (vencidas.length) {
        const f = ler();
        if (!f.length) g.gravar(CHAVES.filaDesde, agora);
        g.gravar(CHAVES.fila, [...f, ...vencidas.flatMap(x => x.ops)].slice(-FILA_MAX));
        g.gravar(CHAVES.seguradas, resto);
      }
      return resto.length ? Math.min(...resto.map(x => x.ate)) : null;
    },
    querComercial(chave: string, desejo: DesejoComercial) {
      if (!Object.keys(lerComerciais()).length) g.gravar(CHAVES.comerciaisDesde, Date.now());
      g.gravar(CHAVES.comerciais, {...lerComerciais(), [chave]: desejo});
    },
    comerciais: lerComerciais,
    // O id é do registro desde que ele nasce, e vai igual em todo reenvio: o banco ignora o repetido.
    guardarBusca(e: EventoBusca) {
      g.gravar(CHAVES.buscas, [...lerBuscas().filter(x => x.id !== e.id), e].slice(-BUSCAS_MAX));
    },
    buscas: () => lerBuscas().length,
    async enviar(c: ClienteNuvem | null): Promise<void> {
      if (!c || enviando) return;
      enviando = true;
      let comerciaisFeitos = false, errosFeitos = false;
      try {
        for (;;) {
          if (ler().length) {
            const op = ler()[0];
            const r = await enviarUma(c, op);
            if (r === 'rede') break;
            const f = ler();
            // Sai a que foi enviada. Com a fila cheia, o corte das 3.000 pode tê-la levado enquanto
            // ia, e aí a primeira já é a seguinte, que não foi (revisão de 24/11).
            if (JSON.stringify(f[0]) === JSON.stringify(op)) f.shift();
            g.gravar(CHAVES.fila, f);
            if (!f.length) g.gravar(CHAVES.filaDesde, 0);
            continue;
          }
          // Uma volta por envio: a que espera a migração continua lá, e a volta seguinte não acaba.
          if (!comerciaisFeitos) {
            comerciaisFeitos = true;
            if (await enviarComerciais(c) !== 'ok') break;
            continue;
          }
          // Só com a fila do motorista vazia, e uma de cada vez: o que ele fizer enquanto uma vai
          // passa na frente da próxima.
          const b = lerBuscas()[0];
          if (b) {
            if (await enviarBusca(c, b) === 'rede') break;
            g.gravar(CHAVES.buscas, lerBuscas().filter(x => x.id !== b.id));
            continue;
          }
          // Por último, e uma vez por envio: o que ele fizer enquanto vai também passa na frente.
          if (errosFeitos) break;
          errosFeitos = true;
          if (await enviarErros(c) !== 'ok') break;
        }
      } finally {
        enviando = false;
      }
    },
  };
}

export type Fila = ReturnType<typeof criarFila>;
