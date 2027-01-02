import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// Dono, 30/11: "dentro do aplicativo mesmo, ter um 'ir até esse pino'". Nos 7 dias antes, 1.062 entregas
// pelo cartão do pino e 10 pelo da próxima: quem escolhe o pino são eles. A navegação vai até o escolhido,
// e a ordem da rota fica como estava.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 8}});

const metros = (a: {lat: number; lng: number}, b: {lat: number; lng: number}) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));

test('"Ir até aqui" num pino que não é o próximo: a linha vai até ele; entregue, volta para a ordem', async ({page, context}) => {
  // o serviço de ruas de mentira: o caminho pedido vai em linha reta, e o último ponto dele é o destino
  const destinos: {lat: number; lng: number}[] = [];
  await context.route('**://router.project-osrm.org/**', r => {
    const url = new URL(r.request().url());
    const pts = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    if (url.searchParams.get('steps') === 'true') destinos.push(pts.at(-1)!);
    const passo = (p: {lat: number; lng: number}, type: string) => ({maneuver: {location: [p.lng, p.lat], type}, name: ''});
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: pts.map(p => [p.lng, p.lat])},
      legs: [{steps: [passo(pts[0], 'depart'), passo(pts.at(-1)!, 'arrive')]}]}]}});
  });
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((x: any) => x.ordem);
  const escolhida = e.paradas.find((p: any) => p.id === ordem[4]);
  // o cartão do pino da quinta da rota, e o "Ir até aqui"
  await page.evaluate(id => (window as any).rotaTeste?.abrirPino?.(id), escolhida.id);
  const pino = page.locator(`.pino[data-ids~="${escolhida.id}"], .pino[data-ids^="${escolhida.id}+"], .pino[data-ids$="+${escolhida.id}"]`).first();
  await pino.click();
  await page.locator('[data-acao="ir-ate-aqui"]').first().click();
  await expect(page.locator('[data-indo-ate]')).toBeVisible();
  // o caminho com as curvas é pedido até ela, e o pino dela é o destacado
  await expect.poll(() => destinos.some(d => metros(d, escolhida) < 5), {timeout: 15_000}).toBe(true);
  await expect(page.locator('.pino.alvo')).toHaveAttribute('data-ids', new RegExp(escolhida.id));
  // o cartão de baixo é o dela: o "Entreguei" ali entrega a escolhida, não a próxima da rota
  await expect(page.locator('[data-folha="proxima"] [data-rotulo-proxima]')).toContainText('Indo até');
  await expect(page.locator('[data-folha="proxima"] .endereco')).toHaveText(escolhida.texto);
  // a ordem da rota não mudou
  const depois = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).rota.areas.flatMap((x: any) => x.ordem));
  expect(depois).toEqual(ordem);
  // voltar para a ordem: o destacado é de novo a próxima da rota
  await page.locator('[data-acao="voltar-para-ordem"]').click();
  await expect(page.locator('[data-indo-ate]')).toHaveCount(0);
  await expect(page.locator('.pino.alvo')).toHaveAttribute('data-ids', new RegExp(ordem[0]));
  await expect(page.locator('[data-folha="proxima"] [data-rotulo-proxima]')).toContainText('Próxima');
});

test('entregue a escolhida pelo cartão, a navegação volta sozinha para a ordem da rota', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((x: any) => x.ordem);
  const escolhida = e.paradas.find((p: any) => p.id === ordem[4]);
  await page.locator(`.pino[data-ids*="${escolhida.id}"]`).first().click();
  await page.locator('[data-acao="ir-ate-aqui"]').first().click();
  await expect(page.locator('[data-folha="proxima"] .endereco')).toHaveText(escolhida.texto);
  await page.locator('[data-folha="proxima"] [data-acao="entregue"]').first().click();
  await expect.poll(async () => (await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!))).paradas.find((p: any) => p.id === escolhida.id).entregue).toBe(true);
  await expect(page.locator('[data-indo-ate]')).toHaveCount(0);
  await expect(page.locator('[data-folha="proxima"] [data-rotulo-proxima]')).toContainText('Próxima');
});

// Celular de teste, 21/12: a faixa "Indo até P3, fora da ordem da rota" tinha 80 px em cima do cartão, que não cresce.
// O Waze e o Depois desciam para o corte da tela (893-939 em 915), e o Entreguei para baixo dele.
test('indo até um pino, o Waze e o Depois continuam inteiros na tela', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const ordem: string[] = e.rota.areas.flatMap((x: any) => x.ordem);
  const escolhida = e.paradas.find((p: any) => p.id === ordem[4]);
  await page.locator(`.pino[data-ids*="${escolhida.id}"]`).first().click();
  await page.locator('[data-acao="ir-ate-aqui"]').first().click();
  const folha = page.locator('[data-folha="proxima"]');
  await expect(folha.locator('[data-rotulo-proxima]')).toContainText('Indo até');
  for (const nome of ['Waze', 'Depois']) {
    const b = await folha.locator('a, button').filter({hasText: new RegExp(`^${nome}$`)}).first().boundingBox();
    expect(b!.y + b!.height, nome).toBeLessThanOrEqual(915);
  }
});

