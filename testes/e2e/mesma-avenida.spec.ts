import {abrir, carregar, expect, montar, test, verNoMapa, ROTA_A} from './apoio';

// Luan, 01/12: a mesma avenida vem com três nomes (Quirino, Etelvino Alves de Lima, Presidente João Goulart),
// cada um com o seu CEP. No mesmo condomínio, um pino para cada nome, abertos em leque no zoom máximo (o
// "arco-íris" da foto do dono). Números e blocos de exemplo.
test.use({viewport: {width: 412, height: 915}});
const AQUI = [-10.9640, -37.0430] as const;

test('o mesmo número com os três nomes da avenida é um pino só, e o cartão diz um endereço', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  const textos = [
    'Avenida Etelvino Alves de Lima, 1500, Bloco 3 Ap 101, Bairro Norte, CEP 49040-696',
    'Rua Quirino, 1500, Bloco 7 Ap 204, Bairro Norte, CEP 49040-700',
    'Av Pres João Goulart, 1500, Bloco 9 Ap 302, Bairro Norte, CEP 49040-690',
  ];
  const ids: string[] = await page.evaluate(([la, ln, ts]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    // as três a poucos metros uma da outra, como as portas de cada nome no condomínio
    s.paradas.slice(0, 3).forEach((p: any, k: number) => { p.lat = la + k * 0.00004; p.lng = ln + k * 0.00005; p.texto = ts[k]; });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return s.paradas.slice(0, 3).map((p: any) => p.id);
  }, [AQUI[0], AQUI[1], textos] as const);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...AQUI, 19);
  // no zoom máximo, um pino com as três, sem leque
  const pino = page.locator(`.pino[data-ids*="${ids[0]}"][data-ids*="${ids[1]}"][data-ids*="${ids[2]}"]`);
  await expect(pino).toHaveCount(1);
  await pino.click();
  const cartao = page.locator('[data-folha="pino"]');
  await expect(cartao).toContainText('Neste pino: 3 entregas');
  await expect(cartao.locator('.entrega')).toHaveCount(1);
});
