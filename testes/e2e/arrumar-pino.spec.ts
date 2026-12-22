import {abrir, aviso, carregar, clicarMapa, garantirMapa, montar, test, expect, verNoMapa, ROTA_A} from './apoio';

// Luan, 09/12, num condomínio com os pinos perto uns dos outros: arrumando um pino, o dedo caía em cima de outro,
// que abria o cartão dele, e o lugar não era marcado ("ficava apertando os outros pinos"). Arrumando, os outros
// pinos ficam translúcidos e o toque passa por eles até o mapa.
const PINO = '[data-folha="pino"]';

const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) => {
  const r = (x: number) => x * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const posicaoDe = (page, id: string) => page.evaluate(i => {
  const p = JSON.parse(localStorage.getItem('rota-entregas-v2') || '{}').paradas.find((x: any) => x.id === i);
  return {lat: p.lat as number, lng: p.lng as number};
}, id);

async function armar(page) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await garantirMapa(page);
  await page.locator('.pino.alvo').click();
  await page.locator(`${PINO} [data-acao=arrumar]`).first().click();
  await expect(aviso(page)).toContainText('Toque no mapa, no local da entrega');
  const alvo = (await page.locator('.em-pe.arrumando .pino').getAttribute('data-ids'))!.split('+')[0];
  const outro = (await page.locator('.em-pe:not(.arrumando) .pino').first().getAttribute('data-ids'))!.split('+')[0];
  return {alvo, outro};
}

test.describe('arrumando um pino', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('o toque em cima de outro pino marca o lugar, e não abre o cartão dele', async ({page}) => {
    const {alvo, outro} = await armar(page);
    const antes = await posicaoDe(page, alvo);
    const ali = await posicaoDe(page, outro);
    await verNoMapa(page, ali.lat, ali.lng, 18);
    // a pergunta de pôr no mesmo ponto da vizinha: fica onde o dedo tocou
    page.on('dialog', d => d.dismiss());
    const caixa = (await page.locator(`.pino[data-ids^="${outro}"]`).boundingBox())!;
    // o dedo no meio do pino do outro, não na ponta: é onde ele cai na rua
    await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await expect.poll(async () => metros(await posicaoDe(page, alvo), ali), {timeout: 10_000}).toBeLessThan(15);
    expect(metros(antes, ali)).toBeGreaterThan(15);
    await expect(aviso(page)).not.toContainText('Toque no mapa');
  });

  test('os outros pinos ficam translúcidos, o arrumado não, e cancelando tudo volta', async ({page}) => {
    await armar(page);
    const opacidade = (sel: string) => page.locator(sel).first().evaluate(el => getComputedStyle(el).opacity);
    await expect.poll(() => opacidade('.em-pe:not(.arrumando)')).toBe('0.35');
    expect(await opacidade('.em-pe.arrumando')).toBe('1');
    await page.locator('[data-armado]').getByRole('button', {name: 'Cancelar'}).click();
    await expect(page.locator('.em-pe.arrumando')).toHaveCount(0);
    await expect.poll(() => opacidade('.leaflet-marker-icon .em-pe')).toBe('1');
  });
});

// Arrumando pelo cartão do pino, o cartão "Neste pino" ficava aberto: no celular de teste (22/12) sobravam ~190 px de mapa
// para o toque, e o pino que se arruma podia estar fora deles. Marcando, o cartão sai e o mapa vai até o pino; marcado, o
// cartão volta, com o pino no lugar novo à vista acima dele.
async function cartaoAberto(page) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await garantirMapa(page);
  await page.locator('.pino.alvo').click();
  await expect(page.locator(`${PINO} [data-acao=arrumar]`).first()).toBeVisible();
  return (await page.locator(`${PINO} [data-acao=arrumar]`).first().getAttribute('data-ids'))!;
}
async function arrumar(page) {
  await page.locator(`${PINO} [data-acao=arrumar]`).first().click();
  await expect(aviso(page)).toContainText('Toque no mapa, no local da entrega');
}
// o elemento está à vista, por cima do que houver no lugar dele
const aVista = (page, sel: string) => page.locator(sel).first().evaluate(el => {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
});
// marcando, os pinos deixam o toque passar até o mapa, e o elementFromPoint não os vê: confere pela posição, entre o aviso
// de cima e o pé do mapa
const noMapaAVista = (page, sel: string) => page.locator(sel).first().evaluate(el => {
  const r = el.getBoundingClientRect(), m = document.querySelector('#map')!.getBoundingClientRect();
  const topo = document.querySelector('.sob-o-topo')!.getBoundingClientRect().bottom;
  return r.top >= topo && r.bottom <= Math.min(m.bottom, innerHeight) && r.left >= m.left && r.right <= m.right;
});
const zoomAtual = page => page.evaluate(() => (window as any).rotaTeste.zoomAtual());

test.describe('marcando o lugar pelo cartão do pino', () => {
  test.use({viewport: {width: 412, height: 915}});

  test('o cartão sai e o mapa fica com a tela', async ({page}) => {
    await cartaoAberto(page);
    await arrumar(page);
    await expect(page.locator('#painel')).toBeHidden();
  });

  test('o mapa vai até o pino que se arruma, mesmo com ele fora da tela', async ({page}) => {
    const id = await cartaoAberto(page);
    const p = await posicaoDe(page, id);
    await verNoMapa(page, p.lat + 0.02, p.lng, 18);
    await arrumar(page);
    await expect.poll(() => noMapaAVista(page, `.em-pe.arrumando .pino[data-ids^="${id}"]`)).toBe(true);
  });

  test('ir até o pino não muda o zoom que ele escolheu', async ({page}) => {
    await cartaoAberto(page);
    await page.evaluate(() => (window as any).rotaTeste.zoom(19));
    await expect.poll(() => zoomAtual(page)).toBe(19);
    await arrumar(page);
    await page.waitForTimeout(600);
    expect(await zoomAtual(page)).toBe(19);
  });

  test('marcado, o cartão do pino volta', async ({page}) => {
    const id = await cartaoAberto(page);
    const p = await posicaoDe(page, id);
    await arrumar(page);
    page.on('dialog', d => d.dismiss());
    await clicarMapa(page, p.lat + 0.0003, p.lng);
    await expect(aviso(page)).not.toContainText('Toque no mapa');
    await expect(page.locator(`${PINO} [data-acao=arrumar]`).first()).toBeVisible();
  });

  test('marcado embaixo, onde o cartão volta, o pino no lugar novo fica à vista acima dele', async ({page}) => {
    const id = await cartaoAberto(page);
    await arrumar(page);
    page.on('dialog', d => d.dismiss());
    const antes = await posicaoDe(page, id);
    // ele olha o mapa antes de escolher: passa o 1,5 s em que o Mapa ainda põe à vista o pino do cartão que acabou de abrir
    // (CONFERIR_O_PINO_MS), e que fazia o teste passar mesmo sem o conserto
    await page.waitForTimeout(2000);
    // o dedo no pé da tela, onde o cartão vai voltar
    await page.mouse.click(206, 800);
    await expect.poll(async () => metros(await posicaoDe(page, id), antes)).toBeGreaterThan(5);
    await expect(page.locator(`${PINO} [data-acao=arrumar]`).first()).toBeVisible();
    await expect.poll(() => aVista(page, `.pino[data-ids^="${id}"]`)).toBe(true);
  });
});

test.describe('marcando o lugar com o celular deitado', () => {
  test.use({viewport: {width: 1280, height: 900}});

  // o cartão fica numa coluna ao lado do mapa e não o cobre: sem ele, sobraria a coluna vazia
  test('o cartão do pino continua ao lado do mapa', async ({page}) => {
    await cartaoAberto(page);
    await arrumar(page);
    await expect(page.locator(`${PINO} [data-acao=arrumar]`).first()).toBeVisible();
  });
});
