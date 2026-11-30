import {abrir, carregar, expect, montar, test, ROTA_A} from './apoio';

// Dono, 30/11: "nos endereços que não estão verificados, mandar mensagem no zap deles". O número vem do app
// da Shopee, copiado pelo motorista; Luan: "tem uns números com 55 79 e 55 55 79 que o WhatsApp não
// identifica". O app arruma o formato e abre a conversa com a mensagem pronta. O número não é guardado.
test.use({viewport: {width: 412, height: 915}, permissions: ['clipboard-read', 'clipboard-write']});

test('na entrega sem porta verificada: o número copiado vai para a caixa e o WhatsApp abre corrigido', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.evaluate(() => {
    (window as any).__aberto = [];
    window.open = ((url: string) => { (window as any).__aberto.push(url); return null; }) as typeof window.open;
  });
  // a área de transferência do sistema é uma só para os testes em paralelo (o "Copiar localização" da busca
  // também escreve nela): aqui, uma só desta página
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {readText: async () => '+55 5579999991234', writeText: async () => {}}}));
  let sugerido = '';
  page.once('dialog', d => { sugerido = d.defaultValue(); d.accept(d.defaultValue()); });
  await page.locator('[data-folha="proxima"] [data-acao="pedir-localizacao"]').click();
  await expect.poll(() => page.evaluate(() => (window as any).__aberto.length)).toBe(1);
  expect(sugerido, 'o copiado aparece para conferir').toBe('+55 5579999991234');
  const url: string = await page.evaluate(() => (window as any).__aberto[0]);
  expect(url).toMatch(/^https:\/\/wa\.me\/5579999991234\?text=/);
  expect(decodeURIComponent(url.split('text=')[1])).toMatch(/^Olá! Sou o entregador do seu pacote da Shopee \(.+\)\. Pode me mandar a sua localização por aqui\? Obrigado!$/);
  // nada do número fica guardado no aparelho
  const guardado = await page.evaluate(() => JSON.stringify({...localStorage}));
  expect(guardado).not.toContain('99999');
});

test('número que não dá para reconhecer: avisa e não abre nada', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.evaluate(() => {
    (window as any).__aberto = [];
    window.open = ((url: string) => { (window as any).__aberto.push(url); return null; }) as typeof window.open;
  });
  page.once('dialog', d => d.accept('1234'));
  await page.locator('[data-folha="proxima"] [data-acao="pedir-localizacao"]').click();
  await expect(page.locator('#status')).toContainText('Não reconheci esse número');
  expect(await page.evaluate(() => (window as any).__aberto.length)).toBe(0);
});

test('na porta verificada não há o botão', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    for (const p of s.paradas) p.precisao = 'confirmado';
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
  });
  await page.reload();
  await abrir(page);
  await expect(page.locator('[data-folha="proxima"]')).toBeVisible();
  await expect(page.locator('[data-acao="pedir-localizacao"]')).toHaveCount(0);
});
