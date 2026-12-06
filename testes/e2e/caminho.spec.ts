import type {BrowserContext, Page} from '@playwright/test';
import {abrir, carregar, garantirMapa, menu, montar, paraABase, test, expect, ROTA_A} from './apoio';

// O teste do caminho (dono, 24/11): gravar, com a Rota aberta, o caminho que o GPS do app já lê, e
// a bateria, para ver se gasta e quanto o caminho cobre. Só no celular.
const INICIO = {latitude: -10.93127, longitude: -37.03119, accuracy: 9};
const andar = (metros: number) => ({latitude: INICIO.latitude + metros / 111320, longitude: INICIO.longitude, accuracy: 9});

test.describe('o teste do caminho', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: INICIO});

  // espera a leitura chegar ao app (o mesmo do teste do som perto do pino)
  const chegou = (page: Page, g: {latitude: number}) =>
    expect.poll(() => page.evaluate(() => (window as any).rotaTeste?.eu()?.lat), {timeout: 10_000}).toBeCloseTo(g.latitude, 6);

  async function rotaAberta(page: Page) {
    await page.clock.install();
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    await garantirMapa(page);
  }

  // Desde 06/12 (#102) o caminho com rota aberta vai para a nuvem; o título da tela continuou dizendo "Nada vai para a
  // nuvem", e uma tela que mente sobre o que manda é pior que nenhuma.
  test('o título da tela diz o que vai para a nuvem', async ({page}) => {
    await abrir(page);
    await menu(page, 'Ajustes deste celular');
    await page.getByRole('button', {name: 'Teste do caminho'}).click();
    const titulo = page.locator('.cabecalho');
    await expect(titulo).toContainText('Teste do caminho');
    await expect(titulo).not.toContainText('Nada vai para a nuvem');
    await expect(titulo).toContainText('Com rota aberta, o caminho vai para a nuvem');
  });

  async function ligar(page: Page) {
    await menu(page, 'Ajustes deste celular');
    await page.getByRole('button', {name: 'Teste do caminho'}).click();
    await page.locator('[data-gravar]').click();
    await expect(page.locator('[data-gravando]')).toBeVisible();
    await garantirMapa(page);
  }

  // 4 passos de 40 m, 15 s um do outro: com o primeiro ponto, 5 pontos
  async function andarUmPouco(page: Page, context: BrowserContext) {
    await chegou(page, INICIO);
    for (let i = 1; i <= 4; i++) {
      await page.clock.fastForward(15_000);
      await context.setGeolocation(andar(40 * i));
      await chegou(page, andar(40 * i));
    }
  }

  async function verOTeste(page: Page) {
    await menu(page, /^Ajustes deste celular/);
    await page.getByRole('button', {name: /^Teste do caminho/}).click();
    await expect(page.locator('[data-caminho]')).toBeVisible();
  }

  test('desligado, andar com a Rota aberta não grava nada', async ({page, context}) => {
    await rotaAberta(page);
    await andarUmPouco(page, context);
    await verOTeste(page);
    await expect(page.locator('[data-hoje-vazio]')).toHaveText('Nada gravado hoje.');
  });

  test('gravando, o caminho da Rota aparece no teste', async ({page, context}) => {
    await rotaAberta(page);
    await ligar(page);
    await andarUmPouco(page, context);
    await verOTeste(page);
    await expect(page.locator('[data-hoje]')).toContainText(/^5 pontos, das \d\d:\d\d às \d\d:\d\d\. O caminho cobriu 100% desse tempo\./);
  });

  test('gravando, o Mais diz que está gravando', async ({page}) => {
    await rotaAberta(page);
    await ligar(page);
    await paraABase(page);
    await page.getByRole('button', {name: 'Mais', exact: true}).click();
    await expect(page.locator('.menu').getByRole('button', {name: 'Ajustes deste celular (gravando o caminho)'})).toBeVisible();
  });

  // Dono, 05/12: "gravando a rota ... parece que não serve de nada". Com a rota aberta, o caminho vai para a nuvem
  // (037), e só pela função dela: nenhum outro pedido leva os pontos.
  const caminhosNaNuvem = (nuvem: any) => nuvem.pedidos.filter((p: any) => p.caminho === 'rpc/registrar_caminho').map((p: any) => p.corpo);

  test('com a rota aberta, o caminho vai para a nuvem, e só pelo registrar_caminho', async ({page, context, nuvem}) => {
    await rotaAberta(page);
    await ligar(page);
    const saiu: string[] = [];
    // O serviço de ruas recebe o ponto de agora quando ele sai da linha até a próxima (acoes/desvio.ts),
    // gravando ou não, como já recebia a saída da rota.
    page.on('request', r => { if (!r.url().includes('router.project-osrm.org') && !r.url().includes('rpc/registrar_caminho')) saiu.push(r.url() + ' ' + (r.postData() || '')); });
    await andarUmPouco(page, context);
    // menos de 30 pontos: vão no envio de 5 em 5 minutos
    await page.clock.fastForward(5 * 60_000);
    await expect.poll(() => caminhosNaNuvem(nuvem).length).toBeGreaterThan(0);
    const pontos = caminhosNaNuvem(nuvem).flatMap((c: any) => c.pontos_);
    expect(pontos).toHaveLength(5);
    expect(pontos[4][0]).toBeCloseTo(andar(160).latitude, 5);
    for (let i = 1; i <= 4; i++) {
      const lat = andar(40 * i).latitude.toFixed(5);
      expect(saiu.filter(s => s.includes(lat)), `o passo ${i} (${lat}) saiu por outro pedido`).toEqual([]);
    }
    // recebido, sai do celular: o próximo envio não manda de novo
    const antes = caminhosNaNuvem(nuvem).length;
    await page.clock.fastForward(5 * 60_000);
    await page.waitForTimeout(500);
    expect(caminhosNaNuvem(nuvem)).toHaveLength(antes);
  });

  test('sem rota aberta, gravando, nada do caminho vai para a nuvem', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await rotaAberta(page);
    await ligar(page);
    await menu(page, 'Resetar a rota');
    await expect(page.locator('#arquivo')).toBeAttached();
    await andarUmPouco(page, context);
    await page.clock.fastForward(10 * 60_000);
    await page.waitForTimeout(500);
    // o ponto de quando ligou ainda era com a rota aberta; os passos depois do reset, nenhum
    const lats = caminhosNaNuvem(nuvem).flatMap((c: any) => c.pontos_).map((p: number[]) => p[0].toFixed(5));
    for (let i = 1; i <= 4; i++) expect(lats, `o passo ${i} sem rota foi para a nuvem`).not.toContain(andar(40 * i).latitude.toFixed(5));
  });

  test('sem a 037 no banco, os pontos esperam no celular e vão quando ela chega', async ({page, context, nuvem}) => {
    let existe = false;
    await page.route('**/rest/v1/rpc/registrar_caminho', r => existe ? r.fallback()
      : r.fulfill({status: 404, contentType: 'application/json', body: JSON.stringify({code: 'PGRST202', message: 'Could not find the function'})}));
    await rotaAberta(page);
    await ligar(page);
    await andarUmPouco(page, context);
    await page.clock.fastForward(5 * 60_000);
    await page.waitForTimeout(500);
    expect(caminhosNaNuvem(nuvem)).toEqual([]);
    await verOTeste(page);
    await expect(page.locator('[data-gravando]')).toContainText('5 pontos esperando a internet');
    existe = true;
    await page.clock.fastForward(5 * 60_000);
    await expect.poll(() => caminhosNaNuvem(nuvem).flatMap((c: any) => c.pontos_).length).toBe(5);
  });

  test('o app escondido no meio vira buraco do app escondido, e o navegador sem GPS ali é dito', async ({page, context}) => {
    await rotaAberta(page);
    await ligar(page);
    await chegou(page, INICIO);
    const visivel = (v: 'hidden' | 'visible') => page.evaluate(x => {
      Object.defineProperty(document, 'visibilityState', {value: x, configurable: true});
      document.dispatchEvent(new Event('visibilitychange'));
    }, v);
    await visivel('hidden');
    await page.clock.fastForward(5 * 60_000);
    await visivel('visible');
    await context.setGeolocation(andar(300));
    await chegou(page, andar(300));
    await verOTeste(page);
    await expect(page.locator('[data-buraco="escondido"]')).toHaveText('Com o app escondido (Waze, tela apagada): 1 vez, 5 min.');
    await expect(page.locator('[data-veredito]')).toHaveText('Com o app escondido (5 min), o navegador não mandou o GPS: nenhum ponto.');
  });

  test('com a bateria caindo, o teste mostra quanto gastou por hora gravando', async ({page, context}) => {
    // cada leitura, 1% a menos: a cada 5 minutos, 12% por hora
    await context.addInitScript(() => {
      let n = 0;
      Object.defineProperty(navigator, 'getBattery', {configurable: true,
        value: () => Promise.resolve({level: 0.9 - 0.01 * n++, charging: false, addEventListener() {}})});
    });
    await rotaAberta(page);
    await ligar(page);
    for (let i = 0; i < 7; i++) await page.clock.runFor(5 * 60_000);
    await verOTeste(page);
    await expect(page.locator('[data-gasto="gravando"]')).toHaveText('Gravando: 12% por hora, em 35 min de app aberto.');
    await expect(page.locator('[data-gasto="sem-gravar"]')).toHaveText('Sem gravar: nada ainda.');
  });

  test('sem a bateria no navegador, o teste diz que o celular não informa', async ({page, context}) => {
    await context.addInitScript(() => { delete (Navigator.prototype as any).getBattery; });
    await rotaAberta(page);
    await ligar(page);
    await verOTeste(page);
    await expect(page.locator('[data-sem-bateria]')).toHaveText('Este celular não informa a bateria ao app (o iPhone não informa).');
  });

  test('Apagar o teste apaga o caminho e para de gravar', async ({page, context}) => {
    page.on('dialog', d => d.accept());
    await rotaAberta(page);
    await ligar(page);
    await andarUmPouco(page, context);
    await verOTeste(page);
    await expect(page.locator('[data-hoje]')).toContainText('5 pontos');
    await page.locator('[data-apagar]').click();
    await expect(page.locator('[data-hoje-vazio]')).toHaveText('Nada gravado hoje.');
    await expect(page.locator('[data-gravar]')).toHaveText('Gravar meu caminho');
    // e não volta a gravar sozinho
    await garantirMapa(page);
    await page.clock.fastForward(60_000);
    await context.setGeolocation(andar(500));
    await chegou(page, andar(500));
    await verOTeste(page);
    await expect(page.locator('[data-hoje-vazio]')).toHaveText('Nada gravado hoje.');
  });
});
