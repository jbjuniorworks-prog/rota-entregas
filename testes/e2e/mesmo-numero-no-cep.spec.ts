import {abrir, carregar, expect, montar, test, verNoMapa} from './apoio';

// Luan, 19/12, no pino da P2: "quando eu apertava na parada dois não aparecia o botão de o Waze ou maps". Uma das
// entregas do condomínio vinha com o nome dele no campo da rua, e o cartão contava "2 endereços": num pino que não é
// o da próxima, ele mostra só a lista, e o Waze fica um toque adiante. Mesmo CEP e número, a 19 m: um endereço só.
test.use({viewport: {width: 412, height: 915}});
const PONTO = [-10.9800, -37.0600] as const;

test('o condomínio escrito de dois jeitos é um endereço, e o pino mostra o Waze', async ({page}) => {
  await abrir(page);
  await carregar(page, 'testes/planilhas/rota-d.xlsx');
  await montar(page);
  // seis do condomínio escritas do jeito de sempre e uma com o nome dele no campo da rua, como na P2 do Luan
  const [a, b] = await page.evaluate(([la, ln]) => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
    const ordem: string[] = s.rota.areas.flatMap((x: any) => x.ordem);
    const ps = [10, 12, 14, 16, 18, 20, 22].map(k => s.paradas.find((p: any) => p.id === ordem[k]));
    ps.slice(0, 6).forEach((p: any, k: number) => Object.assign(p, {lat: la, lng: ln, texto: `Rua Antônio Valdione de Sá, 55, Bloco acácias ${201 + k}, CEP 49095-803`}));
    Object.assign(ps[6], {lat: la + 19 / 111320, lng: ln, texto: 'Rua Antônio Valdione de Sá Condomínio vivendas do bosque, 55, CEP 49095-803'});
    localStorage.setItem('rota-entregas-v2', JSON.stringify(s));
    return [ps[0].id as string, ps[6].id as string];
  }, PONTO);
  await page.reload();
  await abrir(page);
  await verNoMapa(page, ...PONTO, 18);
  const pino = page.locator(`.pino[data-ids*="${a}"]`);
  await expect(pino).toHaveAttribute('data-ids', new RegExp(b));
  await pino.click();
  const cartao = page.locator('[data-folha="pino"]');
  await expect(cartao).toContainText('Neste pino: 7 entregas');
  await expect(cartao).not.toContainText('2 endereços');
  await expect(cartao.locator('[data-acao="waze"]')).toBeVisible();
});
