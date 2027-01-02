import type {Page} from '@playwright/test';
import {abrir, carregar, expect, montar, test, verNoMapa} from './apoio';

// Luan, 01/12: "nessa rota vai ter uns quarenta pacotes num pino só, tem que botar uma barra de rolagem para a
// gente ver qual quer dar baixa e qual não"; "caiu quinze para a parada 1 mais trinta para a parada 2". Visto
// na página de 01/12 e aprovado: a lista aberta e, no alto, a barra com as paradas da Shopee.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;
const CARTAO = '[data-folha="pino"]';

// 45 entregas no mesmo condomínio: 15 da P1 e 30 da P2. Blocos de exemplo.
async function condominio(page: Page) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 45).forEach((p: any, k: number) => {
      p.lat = la; p.lng = ln; p.stop = k < 15 ? '1' : '2'; p.adicional = false; p.unidades = 1;
      p.texto = `Rua das Flores, 100, Bloco ${1 + (k % 9)} Ap ${101 + k}, Bairro Norte, CEP 49000-100`;
    });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  }, AQUI);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 17);
  await page.locator('.pino').filter({hasText: /\+44/}).click();
  await expect(page.locator(CARTAO)).toContainText('Neste pino: 45 entregas');
}
const entregues = (page: Page, stop: string) => page.evaluate(s =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.filter((p: any) => p.stop === s && p.entregue).length, stop);

test('a barra das paradas: na P2, só as 30 dela, e o Entreguei dela não mexe na P1', async ({page}) => {
  await condominio(page);
  const abas = page.locator(`${CARTAO} [data-abas] [role=tab]`);
  await expect(abas).toHaveText(['Todas45', 'P115', 'P230']);
  await page.locator('[data-aba="P2"]').click();
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toHaveCount(30);
  // dar baixa em muitas pergunta antes, como o Entreguei de sempre
  let pergunta = '';
  page.once('dialog', d => { pergunta = d.message(); void d.accept(); });
  await page.locator('[data-acao="entregue-parada"]').click();
  await expect.poll(() => entregues(page, '2')).toBe(30);
  expect(pergunta).toContain('30 entrega(s)');
  expect(await entregues(page, '1')).toBe(0);
  await expect(page.locator('[data-aba="P2"]')).toHaveText('P20');
  await expect(page.locator('[data-aba="todas"]')).toHaveText('Todas15');
});

test('o ✓ de uma linha dá baixa só nela, e tocar de novo desfaz', async ({page}) => {
  await condominio(page);
  await page.locator('[data-aba="P1"]').click();
  // a última da lista, lá embaixo: a lista rola até ela
  const ultima = page.locator(`${CARTAO} .sub-entrega`).last();
  await ultima.locator('[data-acao="entregue-uma"]').click();
  await expect.poll(() => entregues(page, '1')).toBe(1);
  await expect(page.locator('[data-aba="P1"]')).toHaveText('P114');
  await ultima.locator('[data-acao="desfazer-uma"]').click();
  await expect.poll(() => entregues(page, '1')).toBe(0);
});

const altura = (page: Page) => page.locator('#painel').evaluate(el => el.getBoundingClientRect().height);

test('em Todas a lista vem aberta, com a parada em cada linha', async ({page}) => {
  await condominio(page);
  await expect(page.locator(`${CARTAO} details.do-endereco`)).toHaveAttribute('open', '');
  await expect(page.locator(`${CARTAO} .sub-entrega`)).toHaveCount(45);
  await expect(page.locator(`${CARTAO} .sub-entrega .etiqueta-parada`).first()).toHaveText('P1');
  await expect(page.locator(`${CARTAO} .sub-entrega .etiqueta-parada`).last()).toHaveText('P2');
  // e o Entreguei aqui de sempre, para todas
  await expect(page.locator(`${CARTAO} [data-acao="aqui"], ${CARTAO} [data-acao="entregue"]`).first()).toContainText('as 45');
});

// Dono, 02/12: os pinos que se cobrem viraram um só ("melhor a lista; o melhor caminho visual e clicável"). Com
// endereços diferentes, uma linha por endereço; tocar abre o cartão dele, e o voltar traz a lista. Exemplo.
async function tresEnderecos(page: Page, comAProxima: boolean) {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  const ids: string[] = await page.evaluate(([la, ln, prox]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const ordem: string[] = s.rota.areas.flatMap((a: any) => a.ordem);
    // com a próxima: a primeira da rota entra no pino; sem: três do fim
    const escolhidas = (prox ? ordem.slice(0, 3) : ordem.slice(-3)).map(id => s.paradas.find((p: any) => p.id === id));
    ['Rua das Flores, 100, Casa', 'Rua das Flores, 100A, Bloco 2', 'Rua das Palmeiras, 7, Fundos'].forEach((t, k) => {
      Object.assign(escolhidas[k], {lat: la + k * 0.00001, lng: ln, texto: `${t}, Bairro Norte, CEP 49000-100`, stop: String(k + 1)});
    });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return escolhidas.map((p: any) => p.id);
  }, [AQUI[0], AQUI[1], comAProxima] as const);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 19);
  await page.locator('.pino' + ids.map(id => `[data-ids*="${id}"]`).join('')).click();
  await expect(page.locator(CARTAO)).toContainText('Neste pino: 3 entregas');
  return ids;
}

test('três endereços num pino: uma linha cada, e tocar no endereço abre o cartão dele', async ({page}) => {
  await tresEnderecos(page, false);
  const linhas = page.locator(`${CARTAO} .linha-endereco`);
  await expect(linhas).toHaveCount(3);
  await linhas.filter({hasText: 'Palmeiras'}).locator('[data-acao="abrir-endereco"]').click();
  await expect(page.locator(CARTAO)).toContainText('Rua das Palmeiras, 7');
  await expect(page.locator(CARTAO)).not.toContainText('Rua das Flores');
  await expect(page.locator(`${CARTAO} [data-acao=arrumar]`)).toHaveCount(1);
  // o voltar traz a lista
  await page.locator(CARTAO).getByRole('button', {name: 'Fechar'}).click();
  await expect(page.locator(`${CARTAO} .linha-endereco`)).toHaveCount(3);
});

// Luan, 19/12: "quando eu apertava na parada dois não aparecia o botão de o Waze ou maps". Num pino de vários
// endereços que não é o da próxima, o Waze está no cartão de cada endereço, e a lista não dizia isso.
test('a lista diz que o Waze está no endereço, e o cartão dele tem o Waze', async ({page}) => {
  await tresEnderecos(page, false);
  const cartao = page.locator(CARTAO);
  await expect(cartao).toContainText('3 endereços · toque no endereço para o Waze e o Entreguei aqui');
  await cartao.locator('.linha-endereco').filter({hasText: 'Palmeiras'}).locator('[data-acao="abrir-endereco"]').click();
  await expect(cartao.locator('[data-acao="waze"]')).toBeVisible();
});

test('a próxima, quando está no pino, vem aberta no alto da lista, com o Entreguei aqui à mão', async ({page}) => {
  await tresEnderecos(page, true);
  const cartao = page.locator(CARTAO);
  await expect(cartao.locator('.achado').first()).toHaveText('A próxima');
  await expect(cartao.locator('.entrega')).toHaveCount(1);
  await expect(cartao.locator('.entrega [data-acao=aqui], .entrega [data-acao=entregue]').first()).toBeVisible();
  await expect(cartao.locator('.linha-endereco')).toHaveCount(2);
});

// Pedro, 27/12: "manda eu clicar em outra parada que tem muitos pacotes, ela cobre o mapa quase todo; eu só quero
// olhar o número do endereço". O cartão abre baixo, como o de um pino comum, com o mapa à vista; a alça sobe a lista
// (o pedido do Luan de 01/12, para dar baixa em quarenta), e escolher uma parada na barra também.
test.describe('o pino de muitas entregas abre baixo, e a lista sobe pela alça', () => {
  test('abre baixo: o cartão fica com metade da tela, e o pino tocado à vista acima dele', async ({page}) => {
    await condominio(page);
    expect(await altura(page)).toBeLessThan(915 * 0.55);
    const cartao = (await page.locator('#painel').boundingBox())!;
    await expect.poll(async () => {
      const pino = await page.locator('.pino').filter({hasText: /\+44/}).boundingBox();
      return !!pino && pino.y + pino.height <= cartao.y && pino.y >= 0;
    }).toBe(true);
  });

  test('tocar na alça sobe a lista, e tocar de novo baixa', async ({page}) => {
    await condominio(page);
    await page.locator(`${CARTAO} [data-puxar-lista]`).click();
    await expect.poll(() => altura(page)).toBeGreaterThan(915 * 0.7);
    await expect(page.locator(`${CARTAO} [data-puxar-lista]`)).toContainText('Baixar a lista');
    await page.locator(`${CARTAO} [data-puxar-lista]`).click();
    await expect.poll(() => altura(page)).toBeLessThan(915 * 0.55);
  });

  test('arrastar a alça para cima sobe a lista, e para baixo baixa', async ({page}) => {
    await condominio(page);
    const arrastar = async (dy: number) => {
      const a = (await page.locator(`${CARTAO} [data-puxar-lista]`).boundingBox())!;
      const x = a.x + a.width / 2, y = a.y + a.height / 2;
      await page.mouse.move(x, y); await page.mouse.down();
      await page.mouse.move(x, y + dy / 2); await page.mouse.move(x, y + dy); await page.mouse.up();
    };
    await arrastar(-120);
    await expect.poll(() => altura(page)).toBeGreaterThan(915 * 0.7);
    await arrastar(120);
    await expect.poll(() => altura(page)).toBeLessThan(915 * 0.55);
  });

  test('escolher uma parada na barra sobe a lista', async ({page}) => {
    await condominio(page);
    await page.locator('[data-aba="P2"]').click();
    await expect.poll(() => altura(page)).toBeGreaterThan(915 * 0.7);
  });

  test('fechado e aberto de novo, o pino abre baixo', async ({page}) => {
    await condominio(page);
    await page.locator(`${CARTAO} [data-puxar-lista]`).click();
    await expect.poll(() => altura(page)).toBeGreaterThan(915 * 0.7);
    await page.locator(CARTAO).getByRole('button', {name: 'Fechar'}).click();
    await page.locator('.pino').filter({hasText: /\+44/}).click();
    await expect(page.locator(CARTAO)).toContainText('Neste pino: 45 entregas');
    await expect.poll(() => altura(page)).toBeLessThan(915 * 0.55);
  });
});

// Celular de teste, 27/12: com a lista puxada, a tira de mapa ficou com 68 px, e o aviso "Instale o app", que flutua no
// alto do mapa (#status), cobriu a alça, o único jeito de baixar a lista sem fechar o cartão. Lá o 80vh dava 692 px numa
// tela de 809: o vh do Chrome do Android conta a tela sem a barra de endereço. A lista alta deixa a tira de mapa do Ver
// a lista (14vh), e o resto é dela. Aqui o vh é a tela, e o mesmo aperto vem de um topo 90 px mais alto.
test.describe('a lista alta com o aviso de instalar no alto', () => {
  test.use({viewport: {width: 432, height: 809}});

  async function altaComAviso(page: Page) {
    await condominio(page);
    await page.addStyleTag({content: '#app.tela-rota>.cima{padding-bottom:90px}'});
    // e um aviso mais alto que a tira: no CI (Linux) a letra mais larga quebrava o texto em mais linhas que aqui, e o
    // aviso passava da tira e cobria a alça do mesmo jeito (#207). Letra grande de propósito, igual em toda máquina
    await page.addStyleTag({content: '#status{font-size:19px !important}'});
    await page.evaluate(() => {
      const ev: any = new Event('beforeinstallprompt', {cancelable: true});
      ev.prompt = () => Promise.resolve(); ev.userChoice = Promise.resolve({outcome: 'dismissed'});
      window.dispatchEvent(ev);
    });
    await expect(page.getByRole('button', {name: 'Instalar'}), 'a premissa: o aviso aparece').toBeVisible();
    await page.locator(`${CARTAO} [data-puxar-lista]`).click();
    await expect(page.locator(`${CARTAO} [data-puxar-lista]`)).toContainText('Baixar a lista');
  }

  test('sobra uma tira de mapa', async ({page}) => {
    await altaComAviso(page);
    await expect.poll(async () => (await page.locator('.mapwrap').boundingBox())!.height).toBeGreaterThanOrEqual(100);
  });

  test('a alça fica à vista, e o toque nela chega nela', async ({page}) => {
    await altaComAviso(page);
    await expect.poll(() => page.locator(`${CARTAO} [data-puxar-lista]`).evaluate(a => {
      const r = a.getBoundingClientRect(), no = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!no && a.contains(no);
    })).toBe(true);
  });

  test('a lista continua alta, com mais da metade da tela', async ({page}) => {
    await altaComAviso(page);
    await expect.poll(() => altura(page)).toBeGreaterThan(809 * 0.55);
  });
});
