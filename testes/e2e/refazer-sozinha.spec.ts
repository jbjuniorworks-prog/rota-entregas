import type {BrowserContext, Page} from '@playwright/test';
import {aba, abrir, aviso, carregar, clicarMapa, garantirMapa, lista, montar, test, expect, ROTA_A} from './apoio';

// Dono, 15/11: "quando mudamos pinos, ela reage?". Com rede, a rota se refaz sozinha quando o pino
// de uma parada por entregar anda mais de 100 m; sem rede, fica o aviso de sempre até a rede voltar.
const PINO = '[data-folha="pino"]';
const REFEITA = 'Um pino mudou de lugar, e a rota foi refeita.';
// a espera de quando ele para de mexer nos pinos (QUIETO, 10 s), com folga
const PASSA_A_ESPERA = 13_000;

interface P {id: string; lat: number; lng: number}
interface E {paradas: P[]; rota: {desatualizada?: boolean; areas: {ordem: string[]}[]}}
const estado = (page: Page): Promise<E> => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
const ordemDe = (e: E) => e.rota.areas.flatMap(a => a.ordem);
const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));

// O serviço de ruas de mentira: linha reta a 10 m/s. O setOffline não barra o que o teste responde,
// então "sem rede" é ele recusar o pedido. Conta os pedidos de tempos (um por montagem e área).
async function ruasDeMentira(context: BrowserContext) {
  const rede = {fora: false, recusados: 0, tabelas: 0};
  await context.route('**://router.project-osrm.org/**', r => {
    if (rede.fora) { rede.recusados++; return r.abort('internetdisconnected'); }
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      rede.tabelas++;
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: pts.map(p => [p.lng, p.lat])}}]}});
  });
  return rede;
}

async function comRotaMontada(page: Page, context: BrowserContext) {
  // levar outra junto para "virar uma parada só" não é o caso aqui
  page.on('dialog', d => d.message().includes('uma parada só') ? d.dismiss() : d.accept());
  const rede = await ruasDeMentira(context);
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await garantirMapa(page);
  return rede;
}

// Leva pelo Arrumar o pino uma parada da rota para perto da última: a ordem montada fica errada.
async function levarParaOFim(page: Page, k: number) {
  const antes = await estado(page);
  const ordem = ordemDe(antes);
  const ela = antes.paradas.find(p => p.id === ordem[k])!;
  const ultima = antes.paradas.find(p => p.id === ordem[ordem.length - 1])!;
  const destino = {lat: ultima.lat + 0.0004 * (k + 1), lng: ultima.lng};
  expect(metros(ela, destino), 'o caso pede um pino que anda mais de 100 m').toBeGreaterThan(100);
  await lista(page);
  await page.locator(`[data-item="${ela.id}"] .txt`).click();
  await page.locator(`${PINO} [data-acao=arrumar][data-ids="${ela.id}"]`).click();
  await clicarMapa(page, destino.lat, destino.lng);
  await expect.poll(async () => (await estado(page)).paradas.find(p => p.id === ela.id)!.lat).toBeCloseTo(destino.lat, 5);
  return {ordem, ela: ela.id, ultima: ultima.id};
}

test.describe('a rota se refaz sozinha quando o pino de uma que falta anda demais', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('com rede, refaz uma vez só, sem ele tocar em nada; desfeita, não refaz de novo sozinha', async ({page, context}) => {
    const rede = await comRotaMontada(page, context);
    const tabelasAntes = rede.tabelas;
    const {ordem, ela, ultima} = await levarParaOFim(page, 0);
    // Um segundo pino, ainda dentro da espera: arrumando vários, refaz uma vez só. Os 6 s dão para
    // uma rota refeita sem espera nenhuma terminar no meio (com 10 paradas, uns 3 s), e então
    // seriam dois pedidos.
    await page.waitForTimeout(6_000);
    await levarParaOFim(page, 1);

    await expect(aviso(page)).toContainText(REFEITA, {timeout: 30_000});
    expect(rede.tabelas - tabelasAntes, 'pedidos ao serviço de ruas').toBe(1);
    const nova = ordemDe(await estado(page));
    expect(Math.abs(nova.indexOf(ela) - nova.indexOf(ultima)), 'a que foi para o fim ficou longe da vizinha nova').toBeLessThanOrEqual(2);
    expect((await estado(page)).rota.desatualizada, 'a rota refeita ainda se diz desatualizada').toBeFalsy();

    await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
    await expect(aviso(page)).toContainText('A rota de antes voltou.');
    expect(ordemDe(await estado(page))).toEqual(ordem);
    // outra mudança de posição depois do Desfazer não traz de volta a que ele recusou
    await levarParaOFim(page, 2);
    await page.waitForTimeout(PASSA_A_ESPERA);
    expect(ordemDe(await estado(page))).toEqual(ordem);
  });

  test('sem rede, nem pede ao serviço; quando a rede volta, refaz', async ({page, context}) => {
    const rede = await comRotaMontada(page, context);
    rede.fora = true;
    await context.setOffline(true);
    const {ordem} = await levarParaOFim(page, 0);

    await page.waitForTimeout(PASSA_A_ESPERA);
    expect(ordemDe(await estado(page))).toEqual(ordem);
    expect(rede.recusados, 'pedidos ao serviço de ruas sem rede').toBe(0);

    rede.fora = false;
    await context.setOffline(false);
    await expect(aviso(page)).toContainText(REFEITA, {timeout: 30_000});
    expect(ordemDe(await estado(page))).not.toEqual(ordem);
  });

  test('com sinal fraco (o celular diz que tem rede, o serviço não responde), fica a rota de antes', async ({page, context}) => {
    const rede = await comRotaMontada(page, context);
    rede.fora = true;
    const {ordem} = await levarParaOFim(page, 0);

    await expect.poll(() => rede.recusados, {timeout: 30_000}).toBeGreaterThan(0);
    // a tentativa termina (tempos aproximados e a conta da ordem) antes de conferir
    await page.waitForTimeout(PASSA_A_ESPERA);
    expect(ordemDe(await estado(page))).toEqual(ordem);
    await expect(aviso(page)).not.toContainText(REFEITA);
  });
});

// Celular de teste, 21/12: com o GPS pulando, a rota refeita sozinha chegou logo depois de uma entrega e tomou o lugar do
// aviso dela. O Desfazer à vista passou a ser o da rota: quem tocasse para desfazer a entrega desfazia a rota.
test.describe('a rota refeita sozinha não toma o lugar do aviso de uma entrega', () => {
  test.use({viewport: {width: 412, height: 915}});

  // Arruma um pino, e 7 s depois (a rota se refaz aos 10 s) entrega a próxima pela lista. Guarda cada texto do aviso
  // com a hora em que apareceu.
  async function entregaNaEspera(page: Page, context: BrowserContext) {
    await comRotaMontada(page, context);
    await page.evaluate(() => {
      const w = window as any;
      w.__avisos = [] as {t: number; texto: string}[];
      const s = document.querySelector('#status')!;
      new MutationObserver(() => {
        const texto = s.classList.contains('on') ? (s.textContent || '') : '';
        if (w.__avisos.at(-1)?.texto !== texto) w.__avisos.push({t: performance.now(), texto});
      }).observe(s, {subtree: true, childList: true, characterData: true, attributes: true});
    });
    await levarParaOFim(page, 3);
    const t0 = Date.now();
    // fecha o cartão do pino arrumado; a primeira da lista é a próxima da ordem, e entregá-la não muda a ordem
    await page.locator(`${PINO}`).getByRole('button', {name: 'Fechar'}).click();
    const proxima = page.locator('[data-folha="lista"] button[aria-label="Entregue"], [data-folha="proxima"] [data-acao="entregue"]').first();
    await expect(proxima).toBeVisible();
    await page.waitForTimeout(Math.max(0, 7_000 - (Date.now() - t0)));
    await proxima.click();
    await expect(aviso(page)).toContainText('Entregue');
  }
  // quanto tempo o aviso da entrega ficou, até outro texto tomar o lugar
  const duracaoDaEntrega = (page: Page) => page.evaluate(() => {
    const a = (window as any).__avisos as {t: number; texto: string}[];
    const i = a.findIndex(x => x.texto.startsWith('Entregue'));
    return i < 0 || i + 1 >= a.length ? null : {ms: a[i + 1].t - a[i].t, depois: a[i + 1].texto};
  });

  test('o aviso da entrega fica o tempo dele inteiro', async ({page, context}) => {
    await entregaNaEspera(page, context);
    await expect.poll(() => duracaoDaEntrega(page), {timeout: 20_000}).not.toBeNull();
    const d = (await duracaoDaEntrega(page))!;
    expect(d.depois, 'o que veio depois do aviso da entrega').not.toContain(REFEITA);
    expect(d.ms, 'o aviso da entrega durou').toBeGreaterThan(5_500);
  });

  test('passado o aviso da entrega, a rota se refaz', async ({page, context}) => {
    await entregaNaEspera(page, context);
    await expect(aviso(page)).toContainText(REFEITA, {timeout: 30_000});
  });
});

// Celular de teste, 22/12: o Editar pelo Conferir levava ao mapa, com o cartão do pino, sem dizer nada, e ele perdia o
// lugar na lista. Agora fica no Conferir, e o aviso tem "Ver no mapa". A rota refeita sozinha (o link a mais de 100 m)
// aparece ali mesmo, com o Desfazer dela.
test.describe('o Editar pelo Conferir', () => {
  test.use({viewport: {width: 412, height: 915}});

  async function editarNoConferir(page: Page, context: BrowserContext, resposta: (destino: {lat: number; lng: number}) => string) {
    await ruasDeMentira(context);
    let texto = '';
    page.on('dialog', d => d.type() === 'prompt' ? d.accept(texto) : d.message().includes('uma parada só') ? d.dismiss() : d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    await garantirMapa(page);
    const antes = await estado(page);
    const ordem = ordemDe(antes);
    const ela = antes.paradas.find(p => p.id === ordem[0])!;
    const ultima = antes.paradas.find(p => p.id === ordem[ordem.length - 1])!;
    const destino = {lat: ultima.lat + 0.0004, lng: ultima.lng};
    expect(metros(ela, destino), 'o caso pede um pino que anda mais de 100 m').toBeGreaterThan(100);
    texto = resposta(destino);
    await aba(page, '2. Conferir');
    const todos = page.getByRole('button', {name: 'Ver todos'});
    if (await todos.isVisible()) await todos.click();
    await page.locator(`[data-item="${ela.id}"]`).getByRole('button', {name: 'Editar'}).click();
    return {ordem, ela: ela.id, destino};
  }
  const comLink = (d: {lat: number; lng: number}) => `https://maps.google.com/?q=${d.lat.toFixed(6)},${d.lng.toFixed(6)}`;

  test('o link colado no Editar deixa ele no Conferir', async ({page, context}) => {
    const {ela, destino} = await editarNoConferir(page, context, comLink);
    await expect.poll(async () => (await estado(page)).paradas.find(p => p.id === ela)!.lat).toBeCloseTo(destino.lat, 5);
    await expect(aviso(page)).toContainText('Local colado do mapa');
    await expect(page.locator('#app')).toHaveClass(/tela-conferir/);
  });

  test('o "Ver no mapa" do aviso do Editar abre o pino dela', async ({page, context}) => {
    const {ela} = await editarNoConferir(page, context, comLink);
    await aviso(page).getByRole('button', {name: 'Ver no mapa'}).click();
    await expect(page.locator(`${PINO} [data-acao=arrumar][data-ids="${ela}"]`)).toBeVisible();
  });

  test('a rota refeita sozinha depois do Editar aparece no Conferir, e o Desfazer dela volta a ordem', async ({page, context}) => {
    const {ordem} = await editarNoConferir(page, context, comLink);
    await expect(aviso(page)).toContainText(REFEITA, {timeout: 30_000});
    await expect(page.locator('#app')).toHaveClass(/tela-conferir/);
    await aviso(page).getByRole('button', {name: 'Desfazer'}).click();
    await expect(aviso(page)).toContainText('A rota de antes voltou.');
    expect(ordemDe(await estado(page))).toEqual(ordem);
  });

  test('o endereço novo no Editar deixa ele no Conferir', async ({page, context}) => {
    await page.route('**://nominatim.openstreetmap.org/**', r => r.fulfill({status: 200, contentType: 'application/json', headers: {'access-control-allow-origin': '*'}, body: '[]'}));
    await editarNoConferir(page, context, () => 'Rua Inventada Que Não Existe, 5');
    await expect(aviso(page)).toContainText('Não achei');
    await expect(page.locator('#app')).toHaveClass(/tela-conferir/);
  });
});
