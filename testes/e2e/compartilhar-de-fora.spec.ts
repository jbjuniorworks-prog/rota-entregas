import type {Page} from '@playwright/test';
import {abrir, expect, test} from './apoio';

// Auditoria de 28/12: o destino do Compartilhar do Android é um POST em /compartilhar, e o service worker aceitava
// qualquer um. Um site aberto no mesmo navegador mandava um formulário para lá, e o app, ao abrir, punha o texto na
// rota (ou levava o pino de uma entrega, com um link de localização) sem perguntar nada.
// Medido no tablet em 02/01, com o app instalado: o Compartilhar de verdade chega ao service worker com o Origin do
// próprio app. O formulário de outro site chega com o Origin dele, ou "null" quando o site esconde de onde vem.
test.use({serviceWorkers: 'allow', viewport: {width: 412, height: 915}});

// http como o app dos testes: de https para http o navegador já manda Origin "null", e o caso do Origin com o
// endereço do outro site ficava sem teste
const FORA = 'http://site-de-fora.example';
const TEXTO = 'Rua das Acácias, 10, Bairro Norte, CEP 49000-101';
const textos = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-v2') || 'null')?.paradas || []).map((p: {texto: string}) => p.texto));

async function comServiceWorker(page: Page) {
  await abrir(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 30_000}).catch(async () => {
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 30_000});
  });
}

// o formulário que o site de fora manda sozinho ao abrir; `esconde` tira o referrer, e o Origin vira "null"
async function siteDeFora(page: Page, esconde: boolean) {
  const destino = new URL('compartilhar', page.url()).href;
  await page.context().route(`${FORA}/**`, r => r.fulfill({contentType: 'text/html', body: `<!doctype html><meta charset="utf-8">
    ${esconde ? '<meta name="referrer" content="no-referrer">' : ''}
    <form id="f" method="POST" enctype="multipart/form-data" action="${destino}"><input name="text" value="${TEXTO}"></form>
    <script>document.getElementById('f').submit()</script>`}));
  await page.goto(`${FORA}/`);
  await page.waitForURL(u => u.origin !== FORA, {timeout: 15_000});
  // dá ao app o tempo de ler um compartilhamento, se houvesse um guardado
  await page.waitForTimeout(4000);
}

test('o Compartilhar do próprio app continua entrando pelo service worker', async ({page}) => {
  await comServiceWorker(page);
  await page.evaluate(t => {
    const f = Object.assign(document.createElement('form'), {method: 'POST', enctype: 'multipart/form-data', action: './compartilhar'});
    f.append(Object.assign(document.createElement('input'), {name: 'text', value: t}));
    document.body.append(f);
    // depois de o evaluate voltar: o envio navega, e a página do evaluate deixa de existir
    setTimeout(() => f.submit(), 0);
  }, TEXTO);
  // o envio passa pelo service worker e volta com ?compartilhado, que o app tira da barra depois de ler
  await page.waitForURL(/compartilhado/, {timeout: 15_000});
  await page.waitForURL(u => !u.search.includes('compartilhado'), {timeout: 30_000});
  await expect.poll(() => textos(page), {timeout: 30_000}).toContain(TEXTO);
});

test('o formulário de outro site não entra na rota', async ({page}) => {
  await comServiceWorker(page);
  await siteDeFora(page, false);
  expect(await textos(page)).not.toContain(TEXTO);
});

test('o formulário de outro site que esconde de onde vem também não entra', async ({page}) => {
  await comServiceWorker(page);
  await siteDeFora(page, true);
  expect(await textos(page)).not.toContain(TEXTO);
});
