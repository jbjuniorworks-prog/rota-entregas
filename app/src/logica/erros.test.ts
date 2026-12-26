import {criarRegistroDeErros, ERROS_NO_RELATO, ERROS_POR_SESSAO, errosParaEnviar, limparPilha, marcarErrosEnviados, ultimosErros, limparTexto, ouvirErros, TIPOS_GUARDADOS, type ErroGuardado} from './erros';
import {CHAVES, guardaEm, type Guarda} from './guarda';

function memoria(): Storage {
  const m = new Map<string, string>();
  return {getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); }} as Storage;
}
const ctx = () => ({tela: 'rota', versao: 'v1'});
const guardados = (g: Guarda) => g.ler<ErroGuardado[]>(CHAVES.erros, []);

describe('limpeza do que o erro diz', () => {
  it('tira o pedaço de dado que o JSON.parse do Chrome põe entre aspas', () => {
    let mensagem = '';
    try { JSON.parse('Rua das Flores 12, Atalaia'); } catch (e) { mensagem = (e as Error).message; }
    expect(mensagem).toContain('Rua das Fl');
    const limpa = limparTexto(mensagem);
    expect(limpa).not.toMatch(/Rua|Fl|'R'/);
    expect(limpa).toBe(`Unexpected token '…', "…"... is not valid JSON`);
  });

  it('troca número de 5 dígitos ou mais (CEP, telefone, coordenada) por #', () => {
    expect(limparTexto('cep 49000-000, fone (79) 99988-1234, ponto -10.91234,-37.0512, casa 12'))
      .toBe('cep #, fone (#, ponto -#,-#, casa 12');
  });

  it('deixa o apóstrofo entre letras e tira o que está entre aspas simples', () => {
    expect(limparTexto("Can't read 'Rua A' of undefined, it's gone")).toBe("Can't read '…' of undefined, it's gone");
  });

  it('deixa o nome da propriedade que o código leu, e tira o que não é nome', () => {
    expect(limparTexto("Cannot read properties of undefined (reading 'replace')")).toBe("Cannot read properties of undefined (reading 'replace')");
    expect(limparTexto("Cannot read properties of undefined (reading 'Rua A 12')")).toBe("Cannot read properties of undefined (reading '…')");
  });

  it('tira o valor que o Postgres mostra na chave repetida', () => {
    expect(limparTexto('duplicate key value violates unique constraint "x" Key (chave_lugar)=(rua das flores|12) already exists'))
      .toBe('duplicate key value violates unique constraint "…" Key (chave_lugar)=(…) already exists');
  });

  it('tira o valor do Postgres mesmo com parênteses dentro dele', () => {
    expect(limparTexto('Key (endereco)=(Rua das Flores (fundos), 1234) already exists'))
      .toBe('Key (endereco)=(…) already exists');
  });

  it('tira o e-mail', () => {
    expect(limparTexto('falhou para fulano.teste@example.com, tente de novo')).toBe('falhou para …@… tente de novo');
  });

  it('tira o telefone com +55 e o sem separador', () => {
    expect(limparTexto('ligar +55 79 3211-1234 ou 79999881234')).toBe('ligar +# ou #');
  });

  it('da pilha fica função, arquivo e posição, sem a primeira linha que repete a mensagem', () => {
    const pilha = [
      'SyntaxError: Unexpected token \'R\', "Rua das Fl"... is not valid JSON',
      '    at JSON.parse (<anonymous>)',
      '    at lerTudo (https://exemplo.github.io/rota-entregas/assets/index-AbC123.js?v=2:1:23456)',
      '    at https://exemplo.github.io/rota-entregas/assets/Mapa-XyZ.js:3:99',
      'f@https://exemplo.github.io/rota-entregas/assets/index-AbC123.js:1:500',
    ].join('\n');
    expect(limparPilha(pilha)).toEqual(['lerTudo index-AbC123.js:1:23456', 'Mapa-XyZ.js:3:99', 'f index-AbC123.js:1:500']);
  });
});

describe('o registro', () => {
  it('o mesmo erro duas vezes soma na mesma entrada', () => {
    const g = guardaEm(memoria());
    const r = criarRegistroDeErros(g, ctx, () => 1000);
    // cada vez um erro novo, nascido no mesmo lugar, como o defeito que se repete
    const fazer = () => new TypeError('x is undefined');
    r.registrar(fazer(), 'erro');
    r.registrar(fazer(), 'erro');
    expect(guardados(g).map(x => x.vezes)).toEqual([2]);
  });

  it('o erro que o escudo registrou não conta de novo quando volta como solto', () => {
    const g = guardaEm(memoria());
    const r = criarRegistroDeErros(g, ctx);
    const erro = new TypeError('x is undefined');
    expect(r.registrar(erro, 'tela')).toBe(true);
    expect(r.registrar(erro, 'erro')).toBe(false);
    expect(guardados(g).map(x => [x.origem, x.vezes])).toEqual([['tela', 1]]);
  });

  it(`para de gravar passando de ${ERROS_POR_SESSAO} erros na sessão`, () => {
    const g = guardaEm(memoria());
    const gravar = vi.spyOn(g, 'gravar');
    const r = criarRegistroDeErros(g, ctx);
    const guardou = Array.from({length: ERROS_POR_SESSAO + 30}, () => r.registrar(new Error('em laço'), 'erro'));
    expect(guardou.filter(Boolean).length).toBe(ERROS_POR_SESSAO);
    expect(gravar).toHaveBeenCalledTimes(ERROS_POR_SESSAO);
  });

  it(`guarda só os ${TIPOS_GUARDADOS} tipos vistos por último`, () => {
    const g = guardaEm(memoria());
    let t = 0;
    const r = criarRegistroDeErros(g, ctx, () => ++t);
    for (let i = 0; i < TIPOS_GUARDADOS + 5; i++) r.registrar(new Error('tipo ' + String.fromCharCode(97 + i)), 'erro');
    const lista = guardados(g);
    expect(lista.length).toBe(TIPOS_GUARDADOS);
    expect(lista.some(x => x.mensagem === 'tipo a')).toBe(false);
  });

  it('um erro que nasce dentro do tratamento não vira outro registro, e o tratamento não lança', () => {
    const g = guardaEm(memoria());
    let r: ReturnType<typeof criarRegistroDeErros>;
    let gravacoes = 0;
    const quebrada: Guarda = {
      ler: g.ler,
      // a gravação gera um erro enquanto trata o primeiro (como um reportError lá dentro faria), e depois lança
      gravar: () => { gravacoes++; r.registrar(new Error('nasceu dentro'), 'erro'); throw new Error('falhou ao gravar'); },
    };
    r = criarRegistroDeErros(quebrada, ctx);
    expect(() => r.registrar(new Error('primeiro'), 'erro')).not.toThrow();
    // sem a trava, o de dentro gravaria de novo, e o de dentro dele, até o limite da sessão
    expect(gravacoes).toBe(1);
  });

  it('depois de uma falha no tratamento, o erro seguinte ainda é registrado', () => {
    const g = guardaEm(memoria());
    let falhar = true;
    const as: Guarda = {ler: g.ler, gravar: (k, v) => { if (falhar) { falhar = false; throw new Error('cheio'); } return g.gravar(k, v); }};
    const r = criarRegistroDeErros(as, ctx);
    expect(r.registrar(new Error('primeiro'), 'erro')).toBe(false);
    expect(r.registrar(new Error('segundo'), 'erro')).toBe(true);
    expect(guardados(g).map(x => x.mensagem)).toEqual(['segundo']);
  });

  it('sem o contexto da tela, o erro ainda conta', () => {
    const g = guardaEm(memoria());
    const r = criarRegistroDeErros(g, () => { throw new Error('a loja quebrou'); });
    r.registrar(new Error('o de verdade'), 'erro');
    expect(guardados(g).map(x => [x.mensagem, x.tela])).toEqual([['o de verdade', '?']]);
  });
});

describe('os ouvintes da janela', () => {
  it('registram o erro solto e a promessa recusada sem cancelar o evento', () => {
    const alvo = new EventTarget();
    const vistos: [string, string][] = [];
    ouvirErros(alvo, (e, origem) => { vistos.push([(e as Error).message, origem]); return true; });
    const erro = new Event('error', {cancelable: true}) as Event & {error?: unknown};
    erro.error = new Error('solto');
    const promessa = new Event('unhandledrejection', {cancelable: true}) as Event & {reason?: unknown};
    promessa.reason = new Error('recusada');
    alvo.dispatchEvent(erro);
    alvo.dispatchEvent(promessa);
    expect(vistos).toEqual([['solto', 'erro'], ['recusada', 'promessa']]);
    expect([erro.defaultPrevented, promessa.defaultPrevented]).toEqual([false, false]);
  });
});

describe('o que vai para a nuvem', () => {
  const novo = () => { const g = guardaEm(memoria()); let t = 1000; return {g, r: criarRegistroDeErros(g, ctx, () => t++)}; };
  const erro = (m: string) => { const e = new Error(m); e.stack = ''; return e; };

  it('vai o que nunca foi, e o que já foi não vai de novo', () => {
    const {g, r} = novo();
    r.registrar(erro('a'), 'erro');
    expect(errosParaEnviar(g).map(x => x.mensagem)).toEqual(['a']);
    marcarErrosEnviados(g, errosParaEnviar(g));
    expect(errosParaEnviar(g)).toEqual([]);
  });

  it('o que somou depois volta, com as vezes todas', () => {
    const {g, r} = novo();
    r.registrar(erro('a'), 'erro');
    marcarErrosEnviados(g, errosParaEnviar(g));
    r.registrar(erro('a'), 'erro');
    expect(errosParaEnviar(g).map(x => x.vezes)).toEqual([2]);
  });

  it('marcar o que levou 1 vez não apaga o 3 que já tinha chegado', () => {
    const {g, r} = novo();
    for (let i = 0; i < 3; i++) r.registrar(erro('a'), 'erro');
    const tres = errosParaEnviar(g);
    marcarErrosEnviados(g, tres);
    marcarErrosEnviados(g, tres.map(x => ({...x, vezes: 1})));
    expect(errosParaEnviar(g)).toEqual([]);
  });

  it('o tipo que saiu do registro pelo limite sai também da conta do que foi enviado', () => {
    const {g, r} = novo();
    r.registrar(erro('velho'), 'erro');
    marcarErrosEnviados(g, errosParaEnviar(g));
    for (let i = 0; i < TIPOS_GUARDADOS; i++) r.registrar(erro('e' + i), 'erro');
    marcarErrosEnviados(g, errosParaEnviar(g));
    const enviados = Object.keys(g.ler<Record<string, number>>(CHAVES.errosEnviados, {}));
    expect(enviados).toHaveLength(TIPOS_GUARDADOS);
    expect(enviados.some(k => k.includes('velho'))).toBe(false);
  });

  it('o tipo que saiu pelo limite e voltou no mesmo dia vai de novo, contando do 1', () => {
    const {g, r} = novo();
    r.registrar(erro('a'), 'erro');
    marcarErrosEnviados(g, errosParaEnviar(g));
    for (let i = 0; i < TIPOS_GUARDADOS; i++) r.registrar(erro('e' + i), 'erro');
    marcarErrosEnviados(g, errosParaEnviar(g));
    r.registrar(erro('a'), 'erro');
    expect(errosParaEnviar(g).map(x => [x.mensagem, x.vezes])).toEqual([['a', 1]]);
  });

  it(`o relato leva os ${ERROS_NO_RELATO} últimos, do mais novo, só com a assinatura e a contagem`, () => {
    const {g, r} = novo();
    for (let i = 0; i < 8; i++) r.registrar(erro('e' + i), 'erro');
    const u = ultimosErros(g);
    expect(u.map(x => x.assinatura)).toEqual(['e7', 'e6', 'e5', 'e4', 'e3'].map(m => `Error: ${m} @ ?`));
    expect(Object.keys(u[0]).sort()).toEqual(['assinatura', 'origem', 'tela', 'ultimo', 'versao', 'vezes']);
  });
});
