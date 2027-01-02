import * as XLSX from 'xlsx';
import {abrir, aviso, expect, paraABase, test, verNoMapa} from './apoio';

// A planilha do Luan de 15/12 veio com "-" em toda parada, e os números estavam no plano da gaiola
// ("ROTA J-32"), que o dono mandou junto. Escolhidas as duas juntas, os números vêm do plano, pelo
// código do pacote. Endereços e códigos inventados.
test.use({viewport: {width: 412, height: 915}});

const ROTA = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
const PLANO = ['Planned AT', 'Corridor Cage', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Neighborhood', 'City', 'Latitude', 'Longitude'];
const arquivo = (name: string, linhas: unknown[][]) => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), 'Sheet1');
  return {name, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})};
};
const daRota = (tn: string, numero: number, stop: number | '-' = '-') =>
  ['AT-TESTE', stop, stop, tn, `Rua Inventada, ${numero}`, 'Bairro Alfa', 'Aracaju', '49000-000', -10.95 + numero * 3e-4, -37.05123];
const noPlano = (tn: string, seq: number, stop: number) =>
  ['AT-TESTE', 'J-99', seq, stop, tn, `Rua do Plano, ${seq}`, 'Bairro Alfa', 'Aracaju', -11, -37];
const plano = arquivo('ROTA J-99.xlsx', [PLANO,
  ...[1, 2, 3].map(i => noPlano(`BROUTRO${i}`, i, i)),
  ...[0, 1, 2, 3, 4, 5].map(i => noPlano(`BRROTA${i}`, 30 + i, 23 + i)),
]);
// dois pacotes que o plano não traz
const foraDoPlano = [daRota('BRFORA1', 20), daRota('BRFORA2', 24)];
interface Gravada {pacotes: string[]; stop: string | null; lat: number; semNumero?: boolean; adicional?: boolean}
const paradas = (page: import('@playwright/test').Page) => page.evaluate(() =>
  (JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas as Gravada[]).map(p => ({tn: p.pacotes[0], stop: p.stop, lat: p.lat, semNumero: !!p.semNumero, adicional: !!p.adicional})));

test('o plano casa parte dos pacotes: os casados levam o número, os outros ficam sem número, e o resumo conta os dois', async ({page}) => {
  await abrir(page);
  await page.locator('#arquivo').setInputFiles([arquivo('rota.xlsx', [ROTA, ...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), ...foraDoPlano]), plano]);
  await expect(aviso(page)).toContainText('8 parada(s) da planilha');
  await expect(aviso(page)).toContainText('6 com o número de parada do plano da gaiola. 2 não estão no plano: ficam sem número.');
  const ps = await paradas(page);
  // os pacotes do outro motorista no plano não entram, e a posição é a da planilha da rota
  expect(ps.map(p => [p.tn, p.stop, p.semNumero, p.adicional])).toEqual([
    ['BRROTA0', '23', false, false], ['BRROTA1', '24', false, false], ['BRROTA2', '25', false, false],
    ['BRROTA3', '26', false, false], ['BRROTA4', '27', false, false], ['BRROTA5', '28', false, false],
    ['BRFORA1', null, true, false], ['BRFORA2', null, true, false],
  ]);
  expect(ps[0].lat).toBeCloseTo(-10.947, 5);
  await paraABase(page);
  // os dois que o plano não traz não estão na gaiola: o plano é a gaiola
  await expect(page.locator('[data-fora-da-gaiola]').first()).toContainText('2 pacotes não estão na sua gaiola.');
  await verNoMapa(page, -10.947, -37.05123, 19);
  await expect(page.locator('.leaflet-marker-icon .balao', {hasText: /^P23/}).first()).toBeVisible();
  await expect(page.locator('.leaflet-marker-icon .balao', {hasText: /ADS/})).toHaveCount(0);
});

// Antes, as linhas do plano entravam como paradas: o mesmo pacote duas vezes, uma na posição arredondada.
test('a planilha com algum número, escolhida com o plano, fica como veio, sem as linhas do plano', async ({page}) => {
  await abrir(page);
  const numerada = [ROTA, ...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i, i + 1)), ...foraDoPlano];
  await page.locator('#arquivo').setInputFiles([arquivo('rota.xlsx', numerada), plano]);
  await expect(aviso(page)).toContainText('8 parada(s) da planilha');
  await expect(aviso(page)).toContainText('O plano da gaiola ficou de fora: a planilha já tem os números de parada.');
  const ps = await paradas(page);
  expect(ps.map(p => [p.tn, p.stop, p.adicional]))
    .toEqual([['BRROTA0', '1', false], ['BRROTA1', '2', false], ['BRROTA2', '3', false], ['BRROTA3', '4', false], ['BRROTA4', '5', false], ['BRROTA5', '6', false], ['BRFORA1', null, true], ['BRFORA2', null, true]]);
});
