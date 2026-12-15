import type {BrowserContext, Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// A entrada da porta (dono, 15/12, Rua Josefina Leite 22: "sempre pela rua K, mas é por cima, aí é uma puta volta";
// "ESTAMOS RODANDO COM A GRAVAÇÃO LIGADA pra isso"). O serviço de ruas leva até a rua mais perto da porta, que pode não
// ter passagem. No Entreguei, o caminho que ele fez até a porta vira a entrada dela (044); na próxima vez, a linha vai
// até a entrada e segue o trecho até a porta.
test.use({viewport: {width: 412, height: 915}, permissions: ['geolocation'], geolocation: {latitude: -10.9605, longitude: -37.0455, accuracy: 8}});

type P = {lat: number; lng: number};
const metros = (a: P, b: P) => 111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180));
const andar = (p: P, norte: number, leste = 0): P => ({lat: p.lat + norte / 110540, lng: p.lng + leste / (111320 * Math.cos(p.lat * Math.PI / 180))});
const estado = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));

// O serviço de ruas de mentira. `ruaAoSul`: a linha não chega ao ponto pedido, para 88 m ao sul dele, como a Rua K.
async function servicoDeRuas(context: BrowserContext, ruaAoSul = false) {
  const pedidos = {destinos: [] as P[], tabelas: [] as P[][]};
  await context.route('**://router.project-osrm.org/**', r => {
    const url = new URL(r.request().url());
    const pts: P[] = url.pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });
    if (url.pathname.includes('/table/')) {
      pedidos.tabelas.push(pts);
      const distances = pts.map(a => pts.map(b => metros(a, b)));
      return r.fulfill({json: {code: 'Ok', distances, durations: distances.map(l => l.map(m => m / 10))}});
    }
    if (url.searchParams.get('steps') === 'true') pedidos.destinos.push(pts.at(-1)!);
    const linha = ruaAoSul ? [...pts.slice(0, -1), andar(pts.at(-1)!, -88)] : pts;
    const passo = (p: P, type: string) => ({maneuver: {location: [p.lng, p.lat], type}, name: ''});
    return r.fulfill({json: {code: 'Ok', routes: [{geometry: {coordinates: linha.map(p => [p.lng, p.lat])},
      legs: [{steps: [passo(linha[0], 'depart'), passo(linha.at(-1)!, 'arrive')]}]}]}});
  });
  return pedidos;
}

async function irAte(page: Page, id: string) {
  await page.evaluate(x => (window as any).rotaTeste?.abrirPino?.(x), id);
  await page.locator(`.pino[data-ids~="${id}"], .pino[data-ids^="${id}+"], .pino[data-ids$="+${id}"]`).first().click();
  await page.locator('[data-acao="ir-ate-aqui"]').first().click();
  await expect(page.locator('[data-indo-ate]')).toBeVisible();
}

// Rua das Acácias, 120 da planilha de teste
const PORTA = {lat: -10.9610013, lng: -37.0450013};
const ENTRADA = andar(PORTA, 0, -300);

test('com a entrada guardada, a rota mede até ela e a linha vai até a entrada e segue o trecho até a porta', async ({page, context, nuvem}) => {
  const pedidos = await servicoDeRuas(context);
  // a mesma entrada para qualquer chave: só a parada com o pino no fim do trecho fica com ela
  const trecho = [ENTRADA, andar(PORTA, 0, -150), andar(PORTA, 0, -5)].map(p => [p.lat, p.lng]);
  nuvem.rpc.entradas_dos_lugares = (corpo: any) => corpo.chaves.map((k: string) => ({chave_lugar: k, trecho, quando: '2026-12-14T19:52:21Z'}));
  await abrir(page);
  await carregar(page, ROTA_A);
  const acacias = (e: any) => e.paradas.find((p: any) => p.texto.startsWith('Rua das Acácias, 120'));
  await expect.poll(async () => acacias(await estado(page))?.entrada?.length, 'a premissa: a entrada chegou à parada').toBe(3);
  expect((await estado(page)).paradas.filter((p: any) => p.entrada)).toHaveLength(1);
  await montar(page);
  // a conta da ordem mediu até a entrada, não até a rua mais perto do pino
  const naTabela = pedidos.tabelas.flat();
  expect(naTabela.some(p => metros(p, ENTRADA) < 2)).toBe(true);
  expect(naTabela.some(p => metros(p, PORTA) < 2)).toBe(false);
  // indo até ela: o caminho é pedido até a entrada, e a linha desenhada termina na porta
  const alvo = acacias(await estado(page));
  await irAte(page, alvo.id);
  await expect.poll(() => pedidos.destinos.some(d => metros(d, ENTRADA) < 2), {timeout: 15_000}).toBe(true);
  expect(pedidos.destinos.some(d => metros(d, PORTA) < 2)).toBe(false);
  const linha: [number, number][] = (await page.evaluate(() => (window as any).rotaTeste.linhaDaRota()))[0];
  expect(linha.some(([la, ln]) => metros({lat: la, lng: ln}, ENTRADA) < 2)).toBe(true);
  expect(metros({lat: linha.at(-1)![0], lng: linha.at(-1)![1]}, PORTA)).toBeLessThan(10);
});

test('chegou à porta por outro lado que não o fim da linha: o Entreguei manda o trecho que ele fez', async ({page, context, nuvem}) => {
  await servicoDeRuas(context, true);
  await page.clock.install();
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.waitForFunction(() => !!(window as any).rotaTeste);
  const alvo = (await estado(page)).paradas.find((p: any) => p.texto.startsWith('Rua das Acácias, 120'));
  // longe, ao norte: o caminho é pedido, e a linha do serviço acaba 88 m ao sul da porta
  const de = andar(alvo, 400);
  await context.setGeolocation({latitude: de.lat, longitude: de.lng, accuracy: 8});
  await page.clock.fastForward(1000);
  await irAte(page, alvo.id);
  await expect.poll(async () => (await page.evaluate(() => (window as any).rotaTeste.linhaDaRota())).length, 'a premissa: há linha até ela').toBe(1);
  // ele vem pelo norte, de 10 em 10 s, até a porta: não passa pelo fim da linha
  for (const norte of [340, 280, 230, 190, 150, 110, 80, 50, 20, 5]) {
    const p = andar(alvo, norte);
    await context.setGeolocation({latitude: p.lat, longitude: p.lng, accuracy: 8});
    await page.clock.fastForward(10_000);
  }
  const entradas = () => nuvem.pedidos.filter(p => p.caminho === 'rpc/registrar_entrada').map(p => p.corpo as any);
  expect(entradas(), 'nada antes do Entreguei').toEqual([]);
  await page.locator('[data-folha="proxima"] [data-acao="entregue"]').first().click();
  await expect.poll(() => entradas().length, {timeout: 15_000}).toBe(1);
  const x = entradas()[0];
  expect(Object.keys(x).sort()).toEqual(['chave_lugar_', 'id_cliente_', 'trecho_']);
  expect(x.chave_lugar_).toBeTruthy();
  // o trecho começa onde ele entrou na chegada (o ponto a 190 m; o de 230 já passa dos 200) e termina na porta
  expect(metros({lat: x.trecho_[0][0], lng: x.trecho_[0][1]}, andar(alvo, 190))).toBeLessThan(3);
  expect(metros({lat: x.trecho_.at(-1)[0], lng: x.trecho_.at(-1)[1]}, alvo)).toBeLessThan(10);
});
