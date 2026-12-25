import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test} from './apoio';

// Os escudos e o registro de erros (levantamento de 25/12). A tela se testa no tamanho do celular, com a rota de
// 80 paradas.
test.use({viewport: {width: 412, height: 915}});

const ERROS = 'rota-entregas-erros';
const guardados = (page: Page) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || '[]') as {mensagem: string; origem: string; vezes: number}[], ERROS);
// Com a parada sem texto, o mapa também lança, numa promessa que nenhum escudo pega, um erro com a mesma mensagem:
// o de desenho se reconhece pela origem.
const DE_DESENHO = ["Cannot read properties of undefined (reading 'replace')", 'tela'];

// O caso que derrubava a tela: uma parada guardada sem o texto, como um defeito ou uma versão antiga poderia gravar.
// Antes dos escudos, o app abria branco, e branco de novo a cada abertura.
async function guardarParadaSemTexto(page: Page) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    delete s.paradas[3].texto;
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  });
  await page.reload();
}

// Espera a tela parar de mudar e conta o que muda nela dali em diante.
async function contarMudancas(page: Page) {
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const w = window as unknown as {mudancas: number};
    w.mudancas = 0;
    new MutationObserver(l => { w.mudancas += l.length; }).observe(document.getElementById('raiz')!, {subtree: true, childList: true, attributes: true, characterData: true});
  });
  return () => page.evaluate(() => (window as unknown as {mudancas: number}).mudancas);
}

test('uma parada guardada sem o texto mostra o socorro, não a tela branca', async ({page, erros}) => {
  await guardarParadaSemTexto(page);
  await expect(page.locator('[data-socorro]').first()).toBeVisible();
  await expect(page.getByRole('button', {name: 'Tentar de novo'}).first()).toBeVisible();
  // o erro de desenho é o esperado deste teste
  expect(erros.some(e => /reading 'replace'/.test(e))).toBe(true);
  erros.length = 0;
});

test('o erro de desenho que o escudo pegou entra no registro do celular', async ({page, erros}) => {
  await guardarParadaSemTexto(page);
  await expect(page.locator('[data-socorro]').first()).toBeVisible();
  await expect.poll(async () => (await guardados(page)).map(x => [x.mensagem, x.origem])).toContainEqual(DE_DESENHO);
  erros.length = 0;
});

// A rede de segurança do CI: o teste de tela falha com qualquer erro de JavaScript (apoio.ts). Com o escudo, o erro
// de desenho deixaria de chegar lá, e um defeito novo passaria verde. Este teste tem de falhar: se um dia passar,
// o Playwright o acusa, porque o escudo voltou a calar o erro.
test.fail('um erro de desenho pego pelo escudo ainda derruba o teste de tela', async ({page}) => {
  await guardarParadaSemTexto(page);
  await expect(page.locator('[data-socorro]').first()).toBeVisible();
});

test('erro solto entra no registro limpo do dado, sem redesenhar a tela', async ({page, erros}) => {
  await abrir(page);
  const mudancas = await contarMudancas(page);
  await page.evaluate(() => { setTimeout(() => { throw new Error('Unexpected "Rua das Flores 12" no CEP 49000-000'); }); });
  await expect.poll(async () => (await guardados(page)).map(x => x.mensagem)).toEqual(['Unexpected "…" no CEP #']);
  expect(await mudancas()).toBe(0);
  erros.length = 0;
});

test('o que o celular grava não leva e-mail, valor do Postgres nem telefone', async ({page, erros}) => {
  await abrir(page);
  await page.evaluate(() => {
    setTimeout(() => { throw new Error('avisar fulano.teste@example.com ou (79) 99988-7766: Key (endereco)=(Rua das Flores (fundos), 12) já existe'); });
  });
  await expect.poll(async () => (await guardados(page)).map(x => x.mensagem)).toEqual(['avisar …@… ou (#: Key (endereco)=(…) já existe']);
  // o texto inteiro gravado, com a assinatura e a pilha, não só a mensagem
  const cru = await page.evaluate(k => localStorage.getItem(k)!, ERROS);
  for (const pedaco of ['fulano', 'example.com', '99988-7766', 'Flores', 'fundos']) expect(cru, pedaco).not.toContain(pedaco);
  erros.length = 0;
});

test('promessa recusada entra no registro', async ({page, erros}) => {
  await abrir(page);
  await page.evaluate(() => { void Promise.reject(new Error('recusada sem catch')); });
  await expect.poll(async () => (await guardados(page)).map(x => [x.mensagem, x.origem])).toEqual([['recusada sem catch', 'promessa']]);
  erros.length = 0;
});

// Disparado por uma promessa recusada: dentro do tratamento de um evento de erro, o próprio navegador não dispara
// outro, e a trava nem chegaria a ser posta à prova.
test('um erro dentro do tratamento não vira outro registro nem redesenha a tela', async ({page, erros}) => {
  await abrir(page);
  const mudancas = await contarMudancas(page);
  await page.evaluate(k => {
    const w = window as unknown as {gravacoes: number};
    w.gravacoes = 0;
    const gravar = Storage.prototype.setItem;
    // a gravação do registro gera um erro enquanto trata o primeiro, e depois falha
    Storage.prototype.setItem = function (chave: string, valor: string) {
      if (chave !== k) return gravar.call(this, chave, valor);
      w.gravacoes++;
      reportError(new Error('nasceu dentro do tratamento'));
      throw new Error('cheio');
    };
    void Promise.reject(new Error('primeiro'));
  }, ERROS);
  await expect.poll(() => erros.length).toBeGreaterThanOrEqual(2);
  await page.waitForTimeout(500);
  // sem a trava, o de dentro gravaria de novo, e o de dentro dele, até o limite da sessão
  expect(await page.evaluate(() => (window as unknown as {gravacoes: number}).gravacoes)).toBe(1);
  expect(await mudancas()).toBe(0);
  await expect(page.locator('#app')).toBeVisible();
  erros.length = 0;
});

test('100 erros em laço: o registro para em 50 e não grava mais nada no celular', async ({page, erros}) => {
  await abrir(page);
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const w = window as unknown as {gravadas: string[]};
    w.gravadas = [];
    const gravar = Storage.prototype.setItem;
    Storage.prototype.setItem = function (chave: string, valor: string) { w.gravadas.push(chave); return gravar.call(this, chave, valor); };
    for (let i = 0; i < 100; i++) setTimeout(() => { throw new Error('em laço'); });
  });
  await expect.poll(() => erros.length).toBe(100);
  const gravadas = await page.evaluate(() => (window as unknown as {gravadas: string[]}).gravadas);
  // nem a rota nem a fila: só o registro, e só até o limite
  expect(gravadas).toEqual(Array(50).fill(ERROS));
  expect((await guardados(page)).map(x => x.vezes)).toEqual([50]);
  erros.length = 0;
});
