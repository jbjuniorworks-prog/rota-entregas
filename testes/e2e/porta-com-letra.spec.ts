import {abrir, expect, test} from './apoio';

// Dono, 01/12: o 85A da avenida é a Alameda das Águas e o 85B a dos Jardins ("é separado mesmo"). A porta guardada
// ignorava a letra, e as Águas usavam a porta dos Jardins. Endereços, CEP e pontos de exemplo.
test.use({viewport: {width: 412, height: 915}});
const JARDINS = {lat: -10.9700, lng: -37.0500};
const AGUAS = {lat: -10.9712, lng: -37.0488};

test('a planilha com 1500 e 1500A: cada uma vai para a porta da sua chave', async ({page, nuvem}) => {
  nuvem.rpc.posicoes = (c: {chaves: string[]}) => [
    {chave_lugar: '49000123|1500', ...JARDINS, situacao: 'confirmado', motoristas: 2, entregas: 3, fonte: 'entrega', minha: false},
    {chave_lugar: '49000123|1500a', ...AGUAS, situacao: 'confirmado', motoristas: 1, entregas: 1, fonte: 'entrega', minha: false},
  ].filter(p => c.chaves.includes(p.chave_lugar));
  const XLSX = (await import('xlsx')).default;
  const cab = ['AT ID', 'Sequence', 'Stop', 'SPX TN', 'Destination Address', 'Bairro', 'City', 'Zipcode/Postal code', 'Latitude', 'Longitude'];
  // a planilha põe as duas no mesmo ponto, como no condomínio
  const linhas = [
    ['AT-TESTE', 1, 1, '', 'Rua Inventada Teste, 1500, Bloco 3 Apto 101', 'Bairro Inventado', 'Aracaju', '49000-123', -10.9650, -37.0450],
    ['AT-TESTE', 2, 2, '', 'Rua Inventada Teste, 1500A, Bloco 7 Apto 204', 'Bairro Inventado', 'Aracaju', '49000-123', -10.9650, -37.0450],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([cab, ...linhas]), 'Planilha');
  await abrir(page);
  await page.locator('#arquivo').setInputFiles({name: 'letra.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await expect(page.locator('#status')).toContainText('parada(s) da planilha', {timeout: 30_000});
  const onde = () => page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!).paradas
    .map((p: any) => [p.texto.match(/1500A?/)![0], p.lat, p.lng]).sort());
  await expect.poll(onde, {timeout: 15_000}).toEqual([['1500', JARDINS.lat, JARDINS.lng], ['1500A', AGUAS.lat, AGUAS.lng]]);
});
