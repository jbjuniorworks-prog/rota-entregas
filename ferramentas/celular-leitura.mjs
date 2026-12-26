// O celular de teste fala com o banco de produção, e mexer nele por script não pode gravar nada (08/12: uma rota
// "Teste Celular" de 49 pacotes entrou na produção). O corte de então era da página (page.route): a fila de OUTRA
// aba do mesmo app, que divide o localStorage, mandou a rota por fora dele. Aqui o corte é do contexto, que vale
// para todas as abas abertas e as que abrirem, e o script recusa rodar com mais de uma aba do app.
//
//   import {soLeitura} from './celular-leitura.mjs';
//   const {pagina, cortados, fechar} = await soLeitura();
//   ... comandar a página ...
//   await fechar();   // tira o corte e desliga o Playwright; a aba continua aberta

// As funções do banco que só leem (ou, a do link, só abrem o link curto do mapa). Toda outra função é cortada: as
// que o app chama estão em ESCRITAS, e uma função nova, sem estar numa das duas, também é cortada (o teste
// `celular-leitura.test.ts` avisa que ela tem de ser classificada).
export const LEITURAS = new Set(['posicoes', 'portas_sem_numero', 'portas_separadas', 'comentarios_dos_lugares', 'entradas_dos_lugares', 'comerciais_dos_lugares', 'lugares_conhecidos',
  'reclamacoes_dos_lugares', 'ancoras_de_cep', 'cobertura', 'contagem_das_rotas', 'marcas_em_conferencia',
  'relatos_recentes', 'erros_recentes', 'abrir_link_do_mapa']);
export const ESCRITAS = new Set(['registrar_posicoes', 'contar_uso', 'juntar_separada', 'comentar', 'registrar_desvio', 'registrar_so_hoje', 'registrar_entrada', 'registrar_caminho',
  'relatar', 'registrar_erros', 'nova_senha', 'nomear_ruas', 'mudar_papel', 'marcar_relato', 'devolver_da_lixeira', 'desfazer_separacao',
  'decidir_marcas', 'criar_ruas_das_entregas', 'criar_motorista', 'apagar_comentario', 'apagar_com_volta']);

const BANCO = /\.supabase\.co$/;

// Passa ou é cortado. Fora do banco tudo passa (mapa, rotas de rua); no banco passam a entrada na conta, a leitura de
// tabela e as funções de LEITURAS.
export function podePassar(metodo, url) {
  const u = new URL(url);
  if (!BANCO.test(u.hostname)) return true;
  if (u.pathname.startsWith('/auth/')) return true;
  if (u.pathname.startsWith('/rest/v1/rpc/')) return LEITURAS.has(u.pathname.slice('/rest/v1/rpc/'.length));
  return metodo === 'GET' || metodo === 'HEAD';
}

const ehDoApp = url => /localhost:(4173|5173)|rota-entregas/.test(url);

export async function soLeitura({cdp = 'http://127.0.0.1:9222'} = {}) {
  const {chromium} = await import('playwright');
  const b = await chromium.connectOverCDP(cdp);
  const [contexto] = b.contexts();
  const doApp = contexto.pages().filter(p => ehDoApp(p.url()));
  if (doApp.length !== 1) {
    await b.close();
    throw new Error(`${doApp.length} abas do app no Chrome do celular (${doApp.map(p => p.url()).join(', ') || 'nenhuma'}): ` +
      'deixe uma só (npm run celular reaproveita a mesma) e rode de novo.');
  }
  const cortados = [];
  const cortar = r => {
    const req = r.request();
    if (podePassar(req.method(), req.url())) return r.continue();
    cortados.push(`${req.method()} ${new URL(req.url()).pathname}`);
    return r.abort();
  };
  await contexto.route(/supabase\.co/, cortar);
  return {
    pagina: doApp[0], contexto, cortados,
    fechar: async () => { await contexto.unroute(/supabase\.co/, cortar); await b.close(); },
  };
}
