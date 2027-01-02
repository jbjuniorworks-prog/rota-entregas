import {CHAVES, type Guarda} from './guarda';
import {hojeLocal} from './uso';

// O registro dos erros de JavaScript no celular (levantamento de 25/12). Até aqui um erro solto, de botão, de
// timer ou de promessa, não chegava a ninguém, e um erro de desenho apagava a tela sem deixar rastro. O
// registro fica no celular, e a fila o manda à nuvem quando o trabalho do motorista já foi (errosParaEnviar, 047).
//
// Ele roda justamente quando algo deu errado, então não pode piorar nada: não redesenha a tela, não mostra aviso,
// não mexe na rota nem na fila, e nunca deixa escapar o erro de si mesmo.

// Um defeito que se repete em laço não enche o celular: passando disto na mesma sessão, o registro para.
export const ERROS_POR_SESSAO = 50;
// Os tipos de erro guardados; chegando um novo, sai o visto há mais tempo.
export const TIPOS_GUARDADOS = 20;
const TAMANHO_DA_MENSAGEM = 200;
const LINHAS_DA_PILHA = 6;

export interface ErroGuardado {
  // nome, mensagem e a primeira linha da pilha: o mesmo defeito soma vezes na mesma entrada
  assinatura: string;
  nome: string;
  mensagem: string;
  pilha: string[];
  // tela: desenho que um escudo pegou (main.tsx); erro: solto, de botão ou timer; promessa: recusada sem catch
  origem: 'erro' | 'promessa' | 'tela';
  tela: string;
  versao: string;
  dia: string;
  vezes: number;
  primeiro: number;
  ultimo: number;
}

export interface Contexto {tela: string; versao: string}

// A mensagem de um erro pode levar pedaço do dado que o causou: o JSON.parse do Chrome diz
// `Unexpected token 'R', "Rua das Fl"... is not valid JSON`, e o Postgres diz `Key (chave)=(...)`. Sai o que está
// entre aspas ou entre esses parênteses, e todo número de 5 dígitos ou mais (CEP, telefone, coordenada, código de
// pacote). Diminui o risco; não garante que nenhum dado passe.
export function limparTexto(s: string): string {
  // o nome da propriedade em "(reading 'texto')" é do código, não do cliente: sem ele, todo erro desses fica igual
  const propriedades: string[] = [];
  return s
    .replace(/\((reading|setting) '([A-Za-z_$][\w$]{0,39})'\)/g, (_, verbo, nome) => `(${verbo} \u0000${propriedades.push(nome) - 1}\u0000)`)
    .replace(/"[^"]*"?/g, '"…"')
    .replace(/“[^”]*”?/g, '“…”')
    .replace(/‘[^’]*’?/g, '‘…’')
    .replace(/`[^`]*`?/g, '`…`')
    // a aspa simples só quando não está entre letras: "Can't find variable" fica como está
    .replace(/(^|[^\p{L}\p{N}])'[^']*'(?![\p{L}\p{N}])/gu, "$1'…'")
    // até o último parêntese da linha: o valor pode ter parênteses dentro ("Rua A (fundos), 12"); sem nenhum, até o fim
    .replace(/=\((?:.*\)|.*$)/gm, '=(…)')
    .replace(/[^\s@]+@[^\s@]+/g, '…@…')
    .replace(/\d(?:[ .()/-]*\d){4,}/g, '#')
    .replace(/\s+/g, ' ')
    // eslint-disable-next-line no-control-regex -- o \u0000 é a marca posta acima, que nenhuma mensagem traz
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `'${propriedades[+i].replace(/\d{5,}/g, '#')}'`)
    .trim()
    .slice(0, TAMANHO_DA_MENSAGEM);
}

// Da pilha fica só a função, o arquivo e a posição (Chrome: "at f (https://…/index-x.js:1:234)"; Safari e Firefox:
// "f@https://…/index-x.js:1:234"). A primeira linha do Chrome repete a mensagem, com o dado junto, e sai; o
// endereço do arquivo fica só com o nome.
const LINHA_CHROME = /^\s*at\s+(?:(.+?)\s+\()?(?:[^\s()]*\/)?([^/\s?#()]+?)(?:[?#][^\s:()]*)?:(\d+):(\d+)\)?\s*$/;
const LINHA_OUTROS = /^\s*(.*?)@(?:[^\s@]*\/)?([^/\s?#@]+?)(?:[?#][^\s:]*)?:(\d+):(\d+)\s*$/;

export function limparPilha(pilha: unknown): string[] {
  if (typeof pilha !== 'string') return [];
  const linhas: string[] = [];
  for (const linha of pilha.split('\n')) {
    const m = LINHA_CHROME.exec(linha) || LINHA_OUTROS.exec(linha);
    if (!m) continue;
    const funcao = limparTexto(m[1] || '').slice(0, 60);
    linhas.push(`${funcao ? funcao + ' ' : ''}${m[2].slice(0, 60)}:${m[3]}:${m[4]}`);
    if (linhas.length >= LINHAS_DA_PILHA) break;
  }
  return linhas;
}

function descrever(erro: unknown): {nome: string; mensagem: string; pilha: string[]} {
  if (erro && typeof erro === 'object' && 'message' in erro) {
    const e = erro as {name?: unknown; message?: unknown; stack?: unknown};
    return {nome: limparTexto(String(e.name ?? 'Error')).slice(0, 40), mensagem: limparTexto(String(e.message ?? '')), pilha: limparPilha(e.stack)};
  }
  // um throw de texto ou de outro valor: não tem pilha
  return {nome: 'valor', mensagem: limparTexto(String(erro)), pilha: []};
}

export function criarRegistroDeErros(g: Guarda, contexto: () => Contexto, agora: () => number = Date.now) {
  const ler = () => g.ler<ErroGuardado[]>(CHAVES.erros, []);
  let dentro = false;
  let nestaSessao = 0;
  // o erro que o escudo registrou como 'tela' volta pelo reportError como solto: conta uma vez só
  const vistos = new WeakSet<object>();

  // Diz se guardou. Nunca lança: um erro aqui dentro viraria outro erro solto, e esse outro registro.
  function registrar(erro: unknown, origem: ErroGuardado['origem']): boolean {
    // Um erro que nasce enquanto este trata outro (gravar, ler o contexto) não entra: entraria em laço.
    if (dentro || nestaSessao >= ERROS_POR_SESSAO) return false;
    dentro = true;
    try {
      if (erro && typeof erro === 'object') {
        if (vistos.has(erro)) return false;
        vistos.add(erro);
      }
      nestaSessao++;
      const {nome, mensagem, pilha} = descrever(erro);
      let ctx: Contexto = {tela: '?', versao: '?'};
      // sem o contexto o erro ainda conta: ele pode vir justamente da tela quebrada
      try { ctx = contexto(); } catch { /* fica o '?' */ }
      const quando = agora(), dia = hojeLocal(quando);
      const assinatura = `${nome}: ${mensagem.slice(0, 100)} @ ${pilha[0] ?? '?'}`;
      const lista = ler();
      const ja = lista.find(x => x.dia === dia && x.assinatura === assinatura);
      if (ja) { ja.vezes++; ja.ultimo = quando; ja.tela = String(ctx.tela).slice(0, 20); }
      else lista.push({assinatura, nome, mensagem, pilha, origem, tela: String(ctx.tela).slice(0, 20), versao: String(ctx.versao).slice(0, 20), dia, vezes: 1, primeiro: quando, ultimo: quando});
      lista.sort((a, b) => b.ultimo - a.ultimo);
      // sem espaço no celular a gravação falha calada (guarda.ts): a rota tem a vez, não o registro
      return g.gravar(CHAVES.erros, lista.slice(0, TIPOS_GUARDADOS));
    } catch {
      return false;
    } finally {
      dentro = false;
    }
  }

  return {registrar, guardados: ler};
}

// O envio (047). A fila entrega pelo menos uma vez, então cada tipo vai com o acumulado do dia, e o banco fica com o
// maior: reenviado depois de uma falha de rede, não conta em dobro. Um tipo é a entrada do registro; o `primeiro`
// separa a que saiu pelo limite de 20 e voltou no mesmo dia, que recomeça a contar do 1.
const chaveDoEnvio = (x: ErroGuardado) => `${x.dia}|${x.primeiro}|${x.assinatura}`;

/** Os tipos do registro com mais vezes do que já chegaram à nuvem. */
export function errosParaEnviar(g: Guarda): ErroGuardado[] {
  const enviados = g.ler<Record<string, number>>(CHAVES.errosEnviados, {});
  return g.ler<ErroGuardado[]>(CHAVES.erros, []).filter(x => x.vezes > (enviados[chaveDoEnvio(x)] ?? 0));
}

// `foram`: os que o banco aceitou, com as vezes que levaram. Um que somou enquanto o pedido ia continua com mais
// vezes do que chegou, e vai de novo no próximo envio. O que já saiu do registro sai daqui também.
export function marcarErrosEnviados(g: Guarda, foram: ErroGuardado[]) {
  const antes = g.ler<Record<string, number>>(CHAVES.errosEnviados, {}), depois: Record<string, number> = {};
  const levaram = new Map(foram.map(x => [chaveDoEnvio(x), x.vezes]));
  for (const x of g.ler<ErroGuardado[]>(CHAVES.erros, [])) {
    const k = chaveDoEnvio(x), n = Math.max(antes[k] ?? 0, levaram.get(k) ?? 0);
    if (n) depois[k] = n;
  }
  g.gravar(CHAVES.errosEnviados, depois);
}

// O que a fila jogou fora (revisão de 01/01), como um erro do registro: o mesmo tipo, com o mesmo código e a mesma
// mensagem, soma vezes no dia, e o quadro do Admin (047) mostra se já aconteceu. Sem pilha, para a assinatura não
// depender de onde o envio estava. O código do Postgres tem 5 dígitos (42501), que a limpeza e o banco tomam por
// dado de cliente (CEP, telefone): vai com um `_` depois da classe, 42_501.
export function descarteComoErro(d: {tipo: string; codigo: string; mensagem: string}): {name: string; message: string} {
  const codigo = (d.codigo || 'sem-codigo').replace(/^(\d{2})(\d{3})$/, '$1_$2');
  return {name: 'FilaDescartou', message: `${d.tipo} ${codigo}: ${d.mensagem}`};
}

// Os últimos erros no relato do Mais: quem lê o relato vê o que quebrou perto dele. Só a assinatura e a contagem,
// que o contexto do relato tem limite de tamanho no banco (035). O registro já fica do visto por último.
export const ERROS_NO_RELATO = 5;
export function ultimosErros(g: Guarda): {assinatura: string; origem: string; tela: string; versao: string; vezes: number; ultimo: number}[] {
  return g.ler<ErroGuardado[]>(CHAVES.erros, []).slice(0, ERROS_NO_RELATO)
    .map(x => ({assinatura: String(x.assinatura).slice(0, 160), origem: x.origem, tela: x.tela, versao: x.versao, vezes: x.vezes, ultimo: x.ultimo}));
}

// Os ouvintes da janela. Não cancelam o evento: o console e o teste de tela continuam vendo o erro.
export function ouvirErros(alvo: Pick<EventTarget, 'addEventListener'>, registrar: (erro: unknown, origem: ErroGuardado['origem']) => boolean) {
  alvo.addEventListener('error', ev => {
    try {
      const {error, message} = ev as ErrorEvent;
      // erro de script de outro site chega sem o objeto, só com "Script error."
      if (error != null) registrar(error, 'erro');
      else if (message) registrar(message, 'erro');
    } catch { /* o ouvinte não lança */ }
  });
  alvo.addEventListener('unhandledrejection', ev => {
    try { registrar((ev as PromiseRejectionEvent).reason, 'promessa'); } catch { /* idem */ }
  });
}
