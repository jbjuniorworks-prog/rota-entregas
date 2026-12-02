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

// Luan, 01/12: no 85 da avenida, o 85A é outro condomínio (Alameda das Águas, 16 de 19 pacotes) e o 85B o dos
// Jardins. Juntos num pino de longe, o cartão dizia "85" nos dois endereços. Cada um diz a sua letra.
test('no cartão, o endereço com letra diz a letra', async ({page}) => {
  await abrir(page);
  await carregar(page, ROTA_A);
  await montar(page);
  // duas de cada: com mais de uma, o cartão mostra o endereço comum, montado
  const textos = [
    'Rua Quirino, 1500B, Bloco 3 Ap 101, Bairro Norte, CEP 49040-700',
    'Rua Quirino, 1500B, Bloco 4 Ap 102, Bairro Norte, CEP 49040-700',
    'Rua Quirino, 1500A, Bloco 7 Ap 204, Bairro Norte, CEP 49040-700',
    'Rua Quirino, 1500A, Bloco 8 Ap 201, Bairro Norte, CEP 49040-700',
  ];
  const ids: string[] = await page.evaluate(([la, ln, ts]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    s.paradas.slice(0, 4).forEach((p: any, k: number) => { p.lat = la + (k >> 1) * 0.00003; p.lng = ln; p.texto = ts[k]; });
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return s.paradas.slice(0, 4).map((p: any) => p.id);
  }, [AQUI[0], AQUI[1], textos] as const);
  await page.reload();
  await abrir(page);
  // de longe, as duas no mesmo pino (endereços diferentes)
  await verNoMapa(page, ...AQUI, 17);
  await page.locator(`.pino[data-ids*="${ids[0]}"][data-ids*="${ids[2]}"]`).click();
  const cartao = page.locator('[data-folha="pino"]');
  // com 4 entregas, a lista: uma linha por endereço (02/12)
  await expect(cartao.locator('.linha-endereco b')).toHaveText(['Rua Quirino, 1500B', 'Rua Quirino, 1500A']);
});
