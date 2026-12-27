import {test, expect, abrir, carregar, menu, montar, lista, linhaDe, paraABase, ROTA_B} from './apoio';
import type {BrowserContext, Page} from '@playwright/test';

// Luan e João, 27/12: "uma estimativa de quantos km rodaram na rota toda, do primeiro pino ao último". O cartão do fim
// liga os pinos entregues pelas ruas, na ordem das entregas (logica/kmDaRota.ts).

type Pt = {lat: number; lng: number};
const pontosDoPedido = (url: string): Pt[] =>
  new URL(url).pathname.split('/').pop()!.split(';').map(s => { const [lng, lat] = s.split(',').map(Number); return {lat, lng}; });

// O serviço de rotas responde só a conta do km (overview=false); o resto cai, e a rota sai pela conta aproximada.
async function servicoDoKm(context: BrowserContext, metros: number, pedidos: Pt[][] = []) {
  await context.route('**://router.project-osrm.org/**', r => {
    const url = r.request().url();
    if (!url.includes('/route/') || !url.includes('overview=false')) return r.abort();
    pedidos.push(pontosDoPedido(url));
    return r.fulfill({json: {code: 'Ok', routes: [{distance: metros, duration: metros / 8}]}});
  });
  return pedidos;
}

async function entregarAteOFim(page: Page) {
  for (let i = 0; i < 12 && !(await page.locator('[data-folha="fim"]').count()); i++) {
    await page.locator('.proxima [data-acao="entregue"]').first().click();
    await page.waitForTimeout(250);
  }
  await expect(page.locator('[data-folha="fim"]')).toBeVisible();
}

// As horas das entregas reescritas no estado salvo, na ordem dada, um minuto uma da outra a partir de `t0`.
async function horasDasEntregas(page: Page, ordem: string[], t0: number) {
  await page.evaluate(([ordem, t0]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    (ordem as string[]).forEach((inicio, i) => {
      for (const p of s.paradas) if (p.entregue && p.texto.startsWith(inicio)) p.entregueEm = (t0 as number) + i * 60_000;
    });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  }, [ordem, t0] as const);
}

const NOMES = ['Rua Oeste, 1, Bairro', 'Rua Oeste, 150', 'Rua Centro Oeste, 2', 'Rua Centro, 3', 'Rua Centro Leste, 4', 'Rua Leste, 5'];

test('no fim da rota, o cartão mostra o km do primeiro ao último pino', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  await servicoDoKm(context, 23_400);
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await paraABase(page);
  await entregarAteOFim(page);
  await expect(page.locator('[data-folha="fim"]')).toContainText('Rota finalizada');
  await expect(page.locator('[data-km]')).toHaveText(/^Cerca de 23,4 km do primeiro ao último pino, pelas ruas, na ordem das entregas\.$/);
});

test('o km segue a ordem em que as entregas foram feitas, e não a da lista', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  const pedidos = await servicoDoKm(context, 5_000);
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await paraABase(page);
  await entregarAteOFim(page);
  await expect(page.locator('[data-km]')).toContainText('Cerca de 5,0 km');
  // a última da lista entregue primeiro, e assim por diante
  await horasDasEntregas(page, [...NOMES].reverse(), Date.now() - 3_600_000);
  pedidos.length = 0;
  await page.reload();
  await abrir(page);
  await expect.poll(() => pedidos.length).toBeGreaterThan(0);
  const s: {paradas: {texto: string; lng: number}[]} = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
  const leste = s.paradas.find(p => p.texto.startsWith('Rua Leste, 5'));
  const oeste = s.paradas.find(p => p.texto.startsWith('Rua Oeste, 1, Bairro'));
  const pts = pedidos.at(-1)!;
  expect(pts[0].lng).toBeCloseTo(leste!.lng, 5);
  expect(pts.at(-1)!.lng).toBeCloseTo(oeste!.lng, 5);
});

test('com o caminho gravado inteiro, mostra também o km do GPS', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  await servicoDoKm(context, 9_000);
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await paraABase(page);
  await entregarAteOFim(page);
  await expect(page.locator('[data-km]')).toContainText('Cerca de 9,0 km');
  await expect(page.locator('[data-km]')).not.toContainText('caminho gravado');
  // seis entregas, uma por minuto: cinco minutos de caminho, um ponto a cada 10 s andando 100 m (6 km/h... de moto, 36 km/h)
  const t0 = Date.now() - 3_600_000;
  await horasDasEntregas(page, NOMES, t0);
  await page.evaluate(async t0 => {
    const conta = JSON.parse(localStorage.getItem('rota-entregas-auth')!).user.id;
    const db: IDBDatabase = await new Promise((ok, falha) => {
      const r = indexedDB.open(`rota-entregas-caminho@${conta}`, 1);
      r.onupgradeneeded = () => { for (const l of ['pontos', 'marcas', 'bateria']) r.result.createObjectStore(l, {autoIncrement: true}); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => falha(r.error);
    });
    const tx = db.transaction('pontos', 'readwrite');
    for (let i = 0; i <= 30; i++) tx.objectStore('pontos').add({t: t0 + i * 10_000, lat: -10.93, lng: -37.1 + i * 0.000915, prec: 10});
    await new Promise(ok => { tx.oncomplete = ok; });
    db.close();
  }, t0);
  await page.reload();
  await abrir(page);
  await expect(page.locator('[data-km]')).toHaveText(/Cerca de 9,0 km .* Pelo caminho gravado: 3,0 km\.$/);
});

test('o fim com uma deixada para depois também mostra o km', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  await servicoDoKm(context, 4_200);
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await lista(page);
  await linhaDe(page, 'Rua Leste, 5', 'Deixar para depois').getByRole('button', {name: 'Deixar para depois'}).click();
  await paraABase(page);
  await entregarAteOFim(page);
  await expect(page.locator('[data-folha="fim"]')).toContainText('Sequência concluída');
  await expect(page.locator('[data-km]')).toContainText('Cerca de 4,2 km');
});

test('sem rede no fim, diz que o km sai quando a rede voltar, e sai sozinho quando ela volta', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  await servicoDoKm(context, 7_700);
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await paraABase(page);
  await context.setOffline(true);
  await entregarAteOFim(page);
  await expect(page.locator('[data-km]')).toHaveText('O km do primeiro ao último pino sai quando a rede voltar.');
  await context.setOffline(false);
  await expect(page.locator('[data-km]')).toContainText('Cerca de 7,7 km');
});

test('com o serviço de rotas fora, diz que não conseguiu, e o Tentar de novo calcula', async ({page, context}) => {
  page.on('dialog', d => d.accept());
  let fora = true;
  await context.route('**://router.project-osrm.org/**', r => {
    const url = r.request().url();
    if (fora || !url.includes('overview=false')) return r.abort();
    return r.fulfill({json: {code: 'Ok', routes: [{distance: 3_300, duration: 400}]}});
  });
  await abrir(page);
  await carregar(page, ROTA_B);
  await montar(page);
  await paraABase(page);
  await entregarAteOFim(page);
  await expect(page.locator('[data-km]')).toContainText('Não consegui calcular o km');
  fora = false;
  await page.locator('[data-km]').getByRole('button', {name: 'Tentar de novo'}).click();
  await expect(page.locator('[data-km]')).toContainText('Cerca de 3,3 km');
});

// O mesmo número no painel do dia do Admin, por motorista, só no toque: o painel se refaz a cada 30 s. Motorista e ruas
// inventados.
test.describe('km no painel do dia', () => {
  test.use({papel: 'admin'});
  const hoje = new Date().toLocaleDateString('sv-SE', {timeZone: 'America/Maceio'});
  const antes = (min: number) => new Date(Date.now() - min * 60000).toISOString();
  const LUAN = {id: 'm1', nome: 'Luan', papel: 'motorista', ativo: true};
  const rota = {id: 'r-luan', dia: hoje, arquivo: 'luan.xlsx', criado_em: antes(120), motorista_id: LUAN.id, perfis: {nome: LUAN.nome, papel: 'motorista'}};
  const pacote = (i: number, entregue: number | null) => ({rota_id: 'r-luan', chave_lugar: `49000100|${i}`, endereco: `Rua Inventada, ${i}`,
    entregue_em: entregue == null ? null : antes(entregue), spx_tn: null, sequencia: i, bairro: 'Bairro Teste', lat: -10.95, lng: -37.07 + i * 0.01});

  test('o km sai no toque, pelos pinos entregues na ordem das entregas', async ({page, context, nuvem}) => {
    const pedidos = await servicoDoKm(context, 12_300);
    // entregues na ordem 3, 1, 2; a 4 ainda não
    nuvem.tabelas = {perfis: [LUAN], rotas: [rota], pacotes: [pacote(1, 50), pacote(2, 40), pacote(3, 60), pacote(4, null)]};
    await abrir(page);
    await menu(page, /^Admin/);
    const km = page.locator('[data-km-painel="r-luan"]');
    await expect(km).toContainText('Ver o km');
    expect(pedidos).toHaveLength(0);
    await page.locator('[data-km-calcular="r-luan"]').click();
    await expect(km).toContainText('Cerca de 12,3 km do 1º ao último pino');
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].map(p => p.lng.toFixed(2))).toEqual(['-37.04', '-37.06', '-37.05']);
  });
});
