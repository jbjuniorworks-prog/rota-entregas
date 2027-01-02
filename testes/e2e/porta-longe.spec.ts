import type {Page} from '@playwright/test';
import {abrir, aviso, carregar, clicarMapa, expect, menu, montar, test, ROTA_A} from './apoio';

// Pedro, 26/10: pôs em dia, na base, a rota da manhã, e o "Entreguei aqui" gravou a 18 km a porta
// da mercearia e a de um condomínio da Chico Mendes, confirmadas para todos. Mais de 3 km do pino,
// o GPS não é a porta: a entrega vale, e porta, passagem e verificação ficam como estavam.
type Gravada = {id: string; texto: string; lat: number; lng: number; entregue: boolean; precisao: string};
const estado = (page: Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!) as {paradas: Gravada[]; rota: {areas: {ordem: string[]}[]}});
const lembradas = (page: Page) => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('rota-entregas-posicoes') || '{}')).length);
const enviados = (nuvem: {pedidos: {caminho: string; metodo: string}[]}, tabela: string) => nuvem.pedidos.filter(p => p.caminho === tabela && p.metodo === 'POST');
// a próxima da rota, a do cartão
async function proxima(page: Page): Promise<Gravada> {
  const e = await estado(page);
  const id = e.rota.areas.flatMap(a => a.ordem).find(i => !e.paradas.find(p => p.id === i)!.entregue)!;
  return e.paradas.find(p => p.id === id)!;
}
const aNorte = (p: {lat: number; lng: number}, metros: number) => ({latitude: p.lat + metros / 111320, longitude: p.lng, accuracy: 4});

test.describe('"Entreguei aqui" longe do pino', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 4}});

  test('a mais de 3 km: entrega, e a porta fica como estava, também ao reabrir e ao ler a planilha de novo', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await page.clock.install();
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 5000));
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect(aviso(page)).toContainText(/a \d+,\d km do pino, longe demais para ser a porta/);
    // e oferece o conserto, num toque, para quem está na porta (João, 30/11)
    await expect(aviso(page)).toContainText('Se você está na porta desta entrega, toque em "Pôr o pino aqui".');
    await expect(page.locator('.resumo')).toContainText('1 de 10 entregas');
    // nem depois do prazo de desfazer: nada de porta nem passagem na nuvem, nada lembrado no aparelho
    await page.clock.fastForward('11:00');
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect(enviados(nuvem, 'observacoes')).toEqual([]);
    expect(await lembradas(page)).toBe(0);
    const comoEstava = async () => expect((await estado(page)).paradas.find(p => p.id === alvo.id))
      .toMatchObject({entregue: true, lat: alvo.lat, lng: alvo.lng, precisao: alvo.precisao});
    await comoEstava();
    await page.reload();
    await comoEstava();
    // outro dia, a mesma planilha: a parada chega no ponto de antes, sem nada do toque de longe
    await menu(page, 'Resetar a rota');
    await carregar(page, ROTA_A);
    expect((await estado(page)).paradas.find(p => p.texto === alvo.texto)).toMatchObject({lat: alvo.lat, lng: alvo.lng, entregue: false});
  });

  test('a menos de 3 km (a correção de 1,4 km da mercearia): a porta é marcada como sempre', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 1400));
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect(aviso(page)).toContainText('com a porta marcada aqui');
    await expect.poll(() => enviados(nuvem, 'correcoes').length).toBe(1);
  });

  // O "Pino errado? Estou aqui" também leva o pino para o GPS: da base, levaria para a base.
  test('o Estou aqui a mais de 3 km não mexe no pino e diz como arrumar', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 5000));
    await page.waitForTimeout(5500);
    await page.getByRole('button', {name: 'Pino errado? Estou aqui'}).click();
    await expect(aviso(page)).toContainText(/a \d+,\d km do pino, longe demais para ser a porta\. O pino ficou onde estava\. Se você está na porta/);
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect(await lembradas(page)).toBe(0);
    expect((await estado(page)).paradas.find(p => p.id === alvo.id)).toMatchObject({entregue: false, lat: alvo.lat, lng: alvo.lng, precisao: alvo.precisao});
  });

  // Na porta verificada também: o "Pôr o pino aqui" pergunta antes, como toda mudança de porta verificada.
  test('o "Porta errada? Estou aqui" a mais de 3 km não mexe na porta verificada sozinho', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await page.evaluate(id => {
      const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
      s.paradas.find((x: any) => x.id === id).precisao = 'confirmado';
      localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    }, alvo.id);
    await page.reload();
    await abrir(page);
    await context.setGeolocation(aNorte(alvo, 5000));
    await page.waitForTimeout(5500);
    await page.getByRole('button', {name: 'Porta errada? Estou aqui'}).click();
    await expect(aviso(page)).toContainText('O pino ficou onde estava. Se você está na porta desta entrega, toque em "Pôr o pino aqui".');
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect((await estado(page)).paradas.find(p => p.id === alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng, precisao: 'confirmado'});
  });

  test('o Entreguei com o GPS a mais de 3 km entrega e não manda passagem', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    await page.clock.install();
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await context.setGeolocation(aNorte(alvo, 5000));
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="entregue"]').first().click();
    await expect(page.locator('.resumo')).toContainText('1 de 10 entregas');
    await page.clock.fastForward('11:00');
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'observacoes')).toEqual([]);
  });
});

// Sem GPS nenhum (permissão negada): a entrega vale, e não há posição para virar porta.
test.describe('"Entreguei aqui" sem GPS', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: []});

  test('entrega, e não grava porta nem passagem', async ({page, nuvem}) => {
    page.on('dialog', d => d.accept());
    await page.clock.install();
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect(aviso(page)).toContainText('Não consegui o GPS');
    await expect(page.locator('.resumo')).toContainText('1 de 10 entregas');
    await page.clock.fastForward('11:00');
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect(enviados(nuvem, 'observacoes')).toEqual([]);
    expect((await estado(page)).paradas.find(p => p.id === alvo.id)).toMatchObject({entregue: true, lat: alvo.lat, lng: alvo.lng, precisao: alvo.precisao});
  });
});

// João, 30/11 (vídeo): na porta, o pino da planilha a 6,5 km. O "Entreguei aqui" entregou e deixou o pino lá,
// e ele levou 20 s arrastando o mapa. Agora o aviso tem o botão, e o "Arrumar o pino" tem o "Onde estou".
test.describe('na porta, com o pino longe: pôr o pino onde ele está', () => {
  test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 4}});
  const perto = (a: {lat: number; lng: number}, b: {latitude: number; longitude: number}) =>
    Math.hypot(a.lat - b.latitude, a.lng - b.longitude) * 111320 < 2;

  test('"Entreguei aqui" a 6,5 km: o "Pôr o pino aqui" do aviso leva o pino para o GPS', async ({page, context}) => {
    const perguntas: string[] = [];
    page.on('dialog', d => { perguntas.push(d.message()); d.accept(); });
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    const gps = aNorte(alvo, 6500);
    await context.setGeolocation(gps);
    await page.waitForTimeout(5500);
    await page.locator('.proxima [data-acao="aqui"]').click();
    await expect(aviso(page)).toContainText('O pino ficou onde estava.');
    await page.locator('#status [data-extra]').filter({hasText: 'Pôr o pino aqui'}).click();
    expect(perguntas.at(-1), 'pergunta com a distância').toMatch(/O pino está a 6,5 km daqui/);
    await expect.poll(async () => perto((await estado(page)).paradas.find(p => p.id === alvo.id)!, gps)).toBe(true);
  });

  // 21/12, no celular de teste: um toque que mirava o alto do mapa caiu no "Onde estou" e gravou a porta no GPS, a 7 km
  // do endereço. Desde então o "Onde estou" só mostra o ponto; quem grava é o "Pôr aqui", com o ponto na tela.
  async function ondeEstou(page: Page, context: import('@playwright/test').BrowserContext) {
    await abrir(page);
    await carregar(page, ROTA_A);
    await montar(page);
    const alvo = await proxima(page);
    const gps = aNorte(alvo, 6500);
    await context.setGeolocation(gps);
    await page.waitForTimeout(5500);
    await page.locator('.pino.alvo').click();
    await page.getByRole('button', {name: 'Arrumar o pino'}).first().click();
    await page.locator('[data-armado] [data-acao="onde-estou"]').click();
    await expect(page.locator('[data-armado] [data-acao="por-onde-estou"]')).toBeVisible();
    return {alvo, gps};
  }

  test('"Onde estou" sozinho não grava: o pino fica, nada vai para a nuvem, e a faixa mostra a distância', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    const {alvo} = await ondeEstou(page, context);
    await expect(page.locator('[data-armado]')).toContainText('a 6,5 km do pino');
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect((await estado(page)).paradas.find(p => p.id === alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng});
  });

  test('"Onde estou" e depois "Pôr aqui": o pino vai para o GPS', async ({page, context}) => {
    page.on('dialog', d => d.accept());
    const {alvo, gps} = await ondeEstou(page, context);
    await page.locator('[data-armado] [data-acao="por-onde-estou"]').click();
    await expect(aviso(page)).toContainText('Local definido');
    await expect(page.locator('[data-armado]'), 'o modo de tocar no mapa acabou').toHaveCount(0);
    await expect.poll(async () => perto((await estado(page)).paradas.find(p => p.id === alvo.id)!, gps)).toBe(true);
  });

  test('"Onde estou" e depois "Cancelar": nada muda e nada vai para a nuvem', async ({page, context, nuvem}) => {
    page.on('dialog', d => d.accept());
    const {alvo} = await ondeEstou(page, context);
    await page.locator('[data-armado]').getByRole('button', {name: 'Cancelar'}).click();
    await expect(page.locator('[data-armado]')).toHaveCount(0);
    await page.waitForTimeout(1500);
    expect(enviados(nuvem, 'correcoes')).toEqual([]);
    expect((await estado(page)).paradas.find(p => p.id === alvo.id)).toMatchObject({lat: alvo.lat, lng: alvo.lng});
  });

  test('"Onde estou" e depois um toque no mapa: vale o ponto tocado, não o GPS', async ({page, context}) => {
    page.on('dialog', d => d.accept());
    const {alvo} = await ondeEstou(page, context);
    const ali = {lat: alvo.lat + 0.0003, lng: alvo.lng + 0.0003};
    await clicarMapa(page, ali.lat, ali.lng);
    await expect.poll(async () => {
      const q = (await estado(page)).paradas.find(p => p.id === alvo.id)!;
      return Math.hypot(q.lat - ali.lat, q.lng - ali.lng) * 111320 < 2;
    }).toBe(true);
  });
});
