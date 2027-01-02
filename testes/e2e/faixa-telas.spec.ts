import type {Page} from '@playwright/test';
import {aba, abrir, carregar, expect, montar, test, verNoMapa, ROTA_A} from './apoio';

// A varredura de 30/11 (pedido do dono: "o mapa está responsivo a todas as situações?"): a faixa da curva em
// telas menores e com o celular deitado. Achou três defeitos; cada um ficou com o seu teste.
const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));

async function gpsFalso(context: any) {
  await context.addInitScript(() => {
    const vigias = new Map<number, (p: any) => void>(); let ultima: any = null, n = 0;
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      watchPosition(cb: (p: any) => void) { const id = ++n; vigias.set(id, cb); if (ultima) setTimeout(() => cb(ultima)); return id; },
      clearWatch(id: number) { vigias.delete(id); }, getCurrentPosition(cb: (p: any) => void) { if (ultima) setTimeout(() => cb(ultima)); },
    }});
    (window as any).__gps = (lat: number, lng: number, heading: number | null, speed: number | null, acc = 8) => {
      ultima = {coords: {latitude: lat, longitude: lng, accuracy: acc, heading, speed, altitude: null, altitudeAccuracy: null}, timestamp: Date.now()};
      vigias.forEach(cb => cb(ultima));
    };
  });
  await context.route('**://router.project-osrm.org/**', (r: any) => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map((s: string) => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map((a: any) => pts.map((b: any) => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map((l: number[]) => l.map(m => m / 10))}});
    }
    const [a, b] = pts, curva = {lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2};
    const passo = (p: any, type: string, modifier?: string, name = '') => ({maneuver: {location: [p.lng, p.lat], type, modifier}, name});
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: [a, curva, ...pts.slice(1)].map((p: any) => [p.lng, p.lat])},
      legs: [{steps: [passo(a, 'depart'), passo(curva, 'turn', 'left', 'Rua Professor Carlos Augusto dos Santos'), passo(b, 'arrive')]}]}]}});
  });
}
const gps = (page: Page, lat: number, lng: number, h: number | null, s: number | null, acc = 8) =>
  page.evaluate(([a, b, c, d, e]) => (window as any).__gps(a, b, c, d, e), [lat, lng, h, s, acc] as const);


async function andando(page: Page, context: any) {
  await gpsFalso(context);
  await abrir(page);
  await carregar(page, ROTA_A);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const p0 = e.paradas[0];
  await gps(page, p0.lat - 0.0004, p0.lng, null, null);
  await montar(page);
  await page.waitForTimeout(3500);
  await gps(page, p0.lat - 0.0001, p0.lng + 0.0003, 70, 9);
  await expect(page.locator('[data-faixa]')).toBeVisible();
}
// o elemento está à vista, por cima do que houver no lugar dele
const aVista = (page: Page, sel: string) => page.locator(sel).first().evaluate(el => {
  const r = el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});

test.describe('em tela pequena', () => {
  test.use({viewport: {width: 360, height: 640}, permissions: ['geolocation']});

  test('com o nome da rua em duas linhas, o + do mapa fica abaixo da faixa, à vista', async ({page, context}) => {
    await andando(page, context);
    await expect(page.locator('[data-faixa] [data-frase]')).toHaveText('Rua Professor Carlos Augusto dos Santos');
    // sem a mensagem do topo aberta: com ela, a faixa desce junto e o + também
    if (await page.locator('[data-fechar-aviso]').isVisible()) await page.locator('[data-fechar-aviso]').click();
    await expect(page.locator('#status')).not.toHaveClass(/\bon\b/);
    // pela posição: a faixa não recebe toque, e o elementFromPoint passa por ela como se não estivesse lá
    const fimDaFaixa = async () => (await page.locator('[data-faixa]').boundingBox())!.y + (await page.locator('[data-faixa]').boundingBox())!.height;
    await expect.poll(async () => (await page.locator('.leaflet-control-zoom-in').boundingBox())!.y - await fimDaFaixa(), 'o + começa abaixo da faixa').toBeGreaterThanOrEqual(0);
  });

  test('a manobra seguinte sendo a chegada, diz "Depois, chegada", não um ponto', async ({page, context}) => {
    await andando(page, context);
    await expect(page.locator('[data-faixa] [data-depois]')).toHaveText('Depois, chegada');
  });
});

test.describe('com o celular deitado', () => {
  test.use({viewport: {width: 915, height: 412}, permissions: ['geolocation']});

  test('a faixa fica em cima do mapa, e não cobre o Entreguei do cartão', async ({page, context}) => {
    await andando(page, context);
    const f = (await page.locator('[data-faixa]').boundingBox())!, mapa = (await page.locator('.mapwrap').boundingBox())!;
    expect(f.x, 'a faixa começa no mapa').toBeGreaterThanOrEqual(mapa.x);
    expect(await aVista(page, '[data-folha="proxima"] .grande-btn')).toBe(true);
  });
});

// Celular de teste, 21/12: com a lista aberta o mapa fica com 14% da tela, e a faixa, que fica por cima de tudo, descia
// sobre o começo da lista: cobria o aviso amarelo do "Refazer a rota". Abrir o mapa até o fim da faixa faria a lista
// pular a cada mensagem e a cada faixa que aparece ou some, bem na hora do toque no check.
test.describe('com a lista aberta', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});

  test('a faixa não fica por cima da lista', async ({page, context}) => {
    await andando(page, context);
    await page.locator('[data-lista]').click();
    await expect(page.locator('[data-folha="lista"]')).toBeVisible();
    await expect(page.locator('[data-faixa]')).toHaveCount(0);
  });

  test('de volta ao mapa, a faixa volta', async ({page, context}) => {
    await andando(page, context);
    await page.locator('[data-lista]').click();
    await expect(page.locator('[data-folha="lista"]')).toBeVisible();
    await page.getByRole('button', {name: 'Voltar ao mapa'}).click();
    await expect(page.locator('[data-faixa]')).toBeVisible();
  });
});

// Marcando o lugar de uma entrega no mapa ("Arrumar o pino", "Marcar no mapa"), o aviso de "toque no mapa" já ocupa o
// alto da tela, e a faixa vinha logo abaixo: no celular de teste, com o cartão do pino aberto, sobrava do mapa uma tira
// de uns 80 px para o toque (22/12). Parado, marcando um ponto, a curva da vez não serve.
test.describe('marcando um lugar no mapa', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});

  test('a faixa sai de cima do mapa', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await expect(page.locator('[data-faixa]')).toHaveCount(0);
  });

  // Sem a faixa, o + e o − voltavam para o alto do mapa, atrás do aviso de "toque no mapa" (celular de teste, 22/12, depois
  // do #160): aproximar para marcar a casa certa ficava só no pinçar.
  test('o + e o − do mapa ficam à vista, abaixo do aviso', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await expect.poll(() => aVista(page, '.leaflet-control-zoom')).toBe(true);
  });

  test('cancelada a marcação, a faixa volta no mapa', async ({page, context}) => {
    await andando(page, context);
    await aba(page, '2. Conferir');
    await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
    await expect(page.locator('#status')).toContainText('Toque no mapa');
    await page.locator('#status').getByRole('button', {name: 'Cancelar'}).click();
    await aba(page, '3. Rota');
    await expect(page.locator('[data-faixa]')).toBeVisible();
  });
});

// Deitado, a faixa fica por cima do alto da coluna do mapa, e um pino pode estar embaixo dela (revisão de 22/12). Ela não
// recebe toque (estilo.css, .faixa): o dedo em cima dela chega ao pino de baixo e abre o cartão dele. Em pé, o mapa
// começa abaixo da faixa (o describe seguinte).
test.describe('um pino embaixo da faixa, com o celular deitado', () => {
  test.use({viewport: {width: 1280, height: 900}, permissions: ['geolocation']});

  test('o toque na faixa, em cima de um pino fechado, abre o cartão daquele pino', async ({page, context}) => {
    await andando(page, context);
    // um pino de uma parada só, que não é o da próxima (aquele já tem a faixa e o cartão de baixo)
    const id = await page.locator('.pino[data-ids]:not(.alvo)').evaluateAll(els =>
      els.map(e => e.getAttribute('data-ids')!).find(ids => !ids.includes('+')));
    expect(id, 'a premissa: um pino de uma parada só').toBeTruthy();
    const p = await page.evaluate(i => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.find((x: any) => x.id === i), id);
    await verNoMapa(page, p.lat, p.lng, 18);
    const pino = page.locator(`.pino[data-ids="${p.id}"]`);
    await expect(pino, 'a premissa: o pino dela sozinho').toHaveCount(1);
    // leva o mapa até o meio do pino ficar no meio da faixa, como arrastar com o dedo
    const faixa = (await page.locator('[data-faixa]').boundingBox())!;
    const caixa = (await pino.boundingBox())!;
    const k = await page.evaluate(([a, b]) => {
      const t = (window as any).rotaTeste, o = t.pixel(a, b), n = t.pixel(a + 0.001, b), l = t.pixel(a, b + 0.001);
      return {y: (n.y - o.y) / 0.001, x: (l.x - o.x) / 0.001};
    }, [p.lat, p.lng]);
    const dy = faixa.y + faixa.height / 2 - (caixa.y + caixa.height / 2), dx = faixa.x + faixa.width / 2 - (caixa.x + caixa.width / 2);
    await verNoMapa(page, p.lat - dy / k.y, p.lng - dx / k.x, 18);
    const agora = (await pino.boundingBox())!, f = (await page.locator('[data-faixa]').boundingBox())!;
    const x = agora.x + agora.width / 2, y = agora.y + agora.height / 2;
    expect(x > f.x && x < f.x + f.width && y > f.y && y < f.y + f.height, 'a premissa: o meio do pino embaixo da faixa').toBe(true);
    await expect(page.locator('[data-folha="pino"]'), 'a premissa: nenhum cartão de pino aberto').toHaveCount(0);
    // o toque de verdade, no ponto: o navegador decide quem recebe
    await page.mouse.click(x, y);
    await expect(page.locator('[data-folha="pino"] [data-acao=arrumar]')).toHaveAttribute('data-ids', p.id);
  });
});

// Em pé, a faixa por cima do mapa escondia os pinos da vista à frente, que entram na tela por cima (revisão de 22/12,
// celular de teste: o P2 inteiro embaixo dela). Ela fica encostada embaixo do topo, o mapa começa abaixo dela, e a mira
// fica dentro dela, à direita (dono: "com a mira dentro da faixa").
test.describe('com o celular em pé, a faixa encostada no topo', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation']});
  const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
  async function comMensagem(page: Page) {
    await page.locator('[data-folha="proxima"]').getByRole('button', {name: 'Entreguei aqui'}).click();
    await expect(page.locator('#status.on')).toContainText('Entregue');
  }

  test('o mapa começa abaixo da faixa', async ({page, context}) => {
    await andando(page, context);
    const f = await caixa(page, '[data-faixa]'), mapa = await caixa(page, '.mapwrap');
    expect(mapa.y, 'o alto do mapa não fica embaixo da faixa').toBeGreaterThanOrEqual(f.y + f.height - 1);
  });

  test('a mira fica dentro da faixa, à vista', async ({page, context}) => {
    await andando(page, context);
    const f = await caixa(page, '[data-faixa]'), m = await caixa(page, '#btnEu');
    const x = m.x + m.width / 2, y = m.y + m.height / 2;
    expect(x > f.x && x < f.x + f.width && y > f.y && y < f.y + f.height, 'o meio da mira dentro da faixa').toBe(true);
    expect(await aVista(page, '#btnEu')).toBe(true);
  });

  test('tocar na mira dentro da faixa desliga o seguir', async ({page, context}) => {
    await andando(page, context);
    await expect(page.locator('#btnEu'), 'a premissa: seguindo').toHaveAttribute('aria-pressed', 'true');
    const m = await caixa(page, '#btnEu');
    // o toque de verdade, no ponto: o navegador decide quem recebe
    await page.mouse.click(m.x + m.width / 2, m.y + m.height / 2);
    await expect(page.locator('#btnEu')).toHaveAttribute('aria-pressed', 'false');
  });

  // a mensagem fica por cima do mapa, embaixo da faixa: o + e o − descem até o fim dela
  test('com a mensagem de cima, o + e o − do mapa ficam à vista', async ({page, context}) => {
    await andando(page, context);
    await comMensagem(page);
    // com a mensagem ainda na tela: ela some sozinha em segundos, e aí o + e o − apareceriam de qualquer jeito
    await expect.poll(async () => await page.locator('#status.on').count() > 0 && await aVista(page, '.leaflet-control-zoom')).toBe(true);
  });

  // 26/12: este teste falhava de vez em quando, e não pela mensagem. O "N para enviar (agora)" de cada entrega quebrava a
  // linha de cima, e o mapa descia 16 px até a fila subir. Agora o contador espera 1 minuto: sem sinal, a entrega não
  // mexe no topo, e o aviso de que nada sobe vem com 1 minuto de espera.
  test('sem sinal, a entrega não faz o topo crescer, e o "a enviar" vem com 1 minuto', async ({page, context}) => {
    await page.clock.install();
    await andando(page, context);
    await context.setOffline(true);
    const topo = page.locator('[data-topo]');
    const antes = (await caixa(page, '[data-topo]')).height, mapa = (await caixa(page, '.mapwrap')).y;
    await page.locator('[data-folha="proxima"]').getByRole('button', {name: 'Entreguei aqui'}).click();
    await expect(page.locator('#status.on')).toContainText('Entregue');
    await expect(topo).toContainText('1 de 10 entregas');
    await expect(topo.locator('[data-para-enviar]')).toHaveCount(0);
    expect((await caixa(page, '[data-topo]')).height, 'o topo continua com a mesma altura').toBe(antes);
    expect((await caixa(page, '.mapwrap')).y, 'o mapa não desce').toBe(mapa);
    await page.clock.fastForward(61_000);
    await expect(topo.locator('[data-para-enviar]')).toHaveText(/^\d+ a enviar há 1 min$/);
  });

  // no fluxo da página, a mensagem empurraria o mapa a cada entrega, e de volta quando some
  test('a mensagem de cima não empurra o mapa', async ({page, context}) => {
    await andando(page, context);
    const antes = (await caixa(page, '.mapwrap')).y;
    await comMensagem(page);
    expect((await caixa(page, '.mapwrap')).y).toBe(antes);
  });
});

// Celular de teste, 22/12, depois do #167: com a faixa encostada no topo, a lista de um pino com muitas entregas (até 80%
// da tela) tomava o resto, o mapa ficava com 0 px e a página rolava, cortando o topo. Antes, a faixa ficava por cima de
// uma tira de mapa de uns 130 px.
test.describe('a lista de um pino com a faixa encostada no topo', () => {
  // o tamanho do celular de teste (moto g54), onde foi visto: a 412×915 sobra altura e a página não chegava a rolar
  test.use({viewport: {width: 432, height: 809}, permissions: ['geolocation']});

  // cinco entregas no mesmo ponto, longe da próxima: o pino delas abre a lista (LISTA_A_PARTIR)
  async function listaAberta(page: Page, context: any) {
    await gpsFalso(context);
    await abrir(page);
    await carregar(page, ROTA_A);
    const ali = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
      const q = s.paradas[5];
      s.paradas.slice(5, 10).forEach((p: any, k: number) => { p.lat = q.lat; p.lng = q.lng; p.texto = `Rua das Flores, 100, Ap ${101 + k}, Bairro Norte, CEP 49000-100`; });
      localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
      return {lat: q.lat as number, lng: q.lng as number, p0: s.paradas[0]};
    });
    await page.reload();
    await abrir(page);
    await gps(page, ali.p0.lat - 0.0004, ali.p0.lng, null, null);
    await montar(page);
    await page.waitForTimeout(3500);
    await gps(page, ali.p0.lat - 0.0001, ali.p0.lng + 0.0003, 70, 9);
    await expect(page.locator('[data-faixa]')).toBeVisible();
    await verNoMapa(page, ali.lat, ali.lng, 17);
    await page.locator('.pino').filter({hasText: /\+4/}).click();
    await expect(page.locator('[data-lista-do-pino]')).toContainText('Neste pino: 5 entregas');
    await expect(page.locator('[data-faixa]'), 'a premissa: a faixa continua').toBeVisible();
    // a lista puxada para cima (desde 27/12 ela abre baixa): é a alta que apertava o mapa
    await page.locator('[data-lista-do-pino] [data-puxar-lista]').click();
    await expect(page.locator('[data-lista-do-pino] [data-puxar-lista]')).toContainText('Baixar a lista');
  }

  test('sobra uma tira de mapa entre a faixa e a lista', async ({page, context}) => {
    await listaAberta(page, context);
    await expect.poll(async () => (await page.locator('.mapwrap').boundingBox())!.height).toBeGreaterThanOrEqual(100);
  });

  test('a página não rola, e o topo fica inteiro', async ({page, context}) => {
    await listaAberta(page, context);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  });
});
