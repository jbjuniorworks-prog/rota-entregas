import {abrir, aviso, carregar, garantirMapa, montar, test, expect, verNoMapa, ROTA_A} from './apoio';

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
