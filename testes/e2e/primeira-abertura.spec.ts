import {test, expect} from './apoio';

// Tablet, 31/12: aberto uma vez só, com sinal, e reaberto sem sinal, o app ficou em tela branca. O arquivo principal
// carrega antes de o service worker assumir a página, então não passava por ele e não ficava guardado; só a próxima
// abertura com sinal o guardava.
test.use({serviceWorkers: 'allow'});

test('aberto uma vez com sinal, o app reabre sem sinal', async ({page, context}) => {
  await page.goto('./');
  await expect(page.locator('#app')).toBeVisible();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 30_000});
  const principal = await page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type=module]')!.src);
  await expect.poll(() => page.evaluate(async u => !!(await caches.match(u)), principal),
    {timeout: 10_000, message: 'o arquivo principal tinha de estar guardado'}).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
});
