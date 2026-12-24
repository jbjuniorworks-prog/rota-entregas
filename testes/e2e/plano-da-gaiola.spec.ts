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
const extras = [daRota('BREXTRA1', 20), daRota('BREXTRA2', 24)];
const paradas = (page: import('@playwright/test').Page) => page.evaluate(() =>
  JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas.map((p: any) => ({tn: p.pacotes[0], stop: p.stop, lat: p.lat})));

test('a planilha sem número nenhum, escolhida com o plano da gaiola, mostra as paradas do plano', async ({page}) => {
  await abrir(page);
  await page.locator('#arquivo').setInputFiles([arquivo('rota.xlsx', [ROTA, ...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i)), ...extras]), plano]);
  await expect(aviso(page)).toContainText('8 parada(s) da planilha');
  await expect(aviso(page)).toContainText('6 com o número de parada do plano da gaiola.');
  const ps = await paradas(page);
  // os pacotes do outro motorista no plano não entram, e a posição é a da planilha da rota
  expect(ps.map((p: any) => [p.tn, p.stop])).toEqual([['BRROTA0', '23'], ['BRROTA1', '24'], ['BRROTA2', '25'], ['BRROTA3', '26'], ['BRROTA4', '27'], ['BRROTA5', '28'], ['BREXTRA1', null], ['BREXTRA2', null]]);
  expect(ps[0].lat).toBeCloseTo(-10.947, 5);
  await paraABase(page);
  await expect(page.locator('[data-fora-da-gaiola]').first()).toContainText('2 pacotes não estão na sua gaiola.');
  await verNoMapa(page, -10.947, -37.05123, 19);
  await expect(page.locator('.leaflet-marker-icon .balao', {hasText: /^P23/}).first()).toBeVisible();
});

// Antes, as linhas do plano entravam como paradas: o mesmo pacote duas vezes, uma na posição arredondada.
test('a planilha com algum número, escolhida com o plano, fica como veio, sem as linhas do plano', async ({page}) => {
  await abrir(page);
  const numerada = [ROTA, ...[0, 1, 2, 3, 4, 5].map(i => daRota(`BRROTA${i}`, 10 + i, i + 1)), ...extras];
  await page.locator('#arquivo').setInputFiles([arquivo('rota.xlsx', numerada), plano]);
  await expect(aviso(page)).toContainText('8 parada(s) da planilha');
  await expect(aviso(page)).toContainText('O plano da gaiola ficou de fora: a planilha já tem os números de parada.');
  const ps = await paradas(page);
  expect(ps.map((p: any) => [p.tn, p.stop]))
    .toEqual([['BRROTA0', '1'], ['BRROTA1', '2'], ['BRROTA2', '3'], ['BRROTA3', '4'], ['BRROTA4', '5'], ['BRROTA5', '6'], ['BREXTRA1', null], ['BREXTRA2', null]]);
});
