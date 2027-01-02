import {abrir, aviso, carregar, expect, montar, test, ROTA_A} from './apoio';

// Celular de teste, 21/12: o Entreguei aqui com o GPS sem responder avisou "Não consegui o GPS: Timeout expired", o
// texto do navegador em inglês.
test.use({viewport: {width: 412, height: 915}});

test('o GPS que demora avisa em português na entrega', async ({page}) => {
  await page.addInitScript(() => {
    const erro = {code: 3, message: 'Timeout expired', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3};
    Object.defineProperty(navigator, 'geolocation', {configurable: true, value: {
      getCurrentPosition: (_ok: unknown, falha: (e: unknown) => void) => setTimeout(() => falha(erro), 50),
      watchPosition: () => 1,
      clearWatch: () => {},
    }});
  });
  page.on('dialog', d => d.accept());
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  await page.locator('.proxima [data-acao="aqui"]').click();
  await expect(aviso(page)).toContainText('Não consegui o GPS: o sinal demorou demais');
  await expect(aviso(page)).not.toContainText('Timeout expired');
});
