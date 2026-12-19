// A conferência nas planilhas reais (dono, 02/12: "testa com todas as planilhas que temos"; "testa várias planilhas
// juntas"; e "essas coisas não podem mais acontecer", depois do balão que sumia em #83). Antes de publicar uma
// mudança no mapa ou no cartão, roda o app em cada planilha da pasta e nas do mesmo dia juntas, e conta o que já
// deu errado na rua: pino em leque, pino sem a parada à vista, toque que cai em outro pino, balão por cima de
// balão, cartão que não abre e erro de JavaScript. Compare o antes e o depois da mudança.
//
// As planilhas são dados reais: ficam fora do git, numa pasta do computador.
//   PLANILHAS=C:/caminho/da/pasta npm run test:real
// O resumo sai no fim, e cada rodada em test-results/planilhas-reais.jsonl.
import {appendFileSync, mkdirSync, readdirSync} from 'node:fs';
import type {Page} from '@playwright/test';
import {abrir, montar, test, expect, verNoMapa} from './apoio';
test.use({viewport: {width: 412, height: 915}});
test.setTimeout(900_000);
test.describe.configure({mode: 'parallel'});
const D = (process.env.PLANILHAS || '').split(String.fromCharCode(92)).join('/').replace(/[/]?$/, '/');
const SAIDA = 'test-results/planilhas-reais.jsonl';
const todas = process.env.PLANILHAS ? readdirSync(D).filter(f => /\.xlsx$/i.test(f) && !/romaneio/i.test(f)).sort() : [];
// Os nomes são "AAAA-MM-DD Nome.xlsx", e a segunda rota do mesmo motorista no dia "AAAA-MM-DD Nome - rota 2.xlsx"
// (pasta organizada em 06/12). O nome que vem da Shopee, "DD-MM-AAAA Nome.xlsx", com "(1)" na frente na segunda
// rota, também serve.
const dia = (f: string) => f.replace(/^\(1\)/, '').slice(0, 10);
const segundaRota = (f: string) => f.startsWith('(1)') || / - rota \d+\.xlsx$/i.test(f);
// juntas: a primeira rota de cada motorista no dia. A segunda é outra rota, da tarde, com outras entregas (medido em
// 06/12: nenhuma linha em comum com a da manhã), e não roda junto com a primeira.
const juntos = Object.entries(todas.filter(f => !segundaRota(f)).reduce((m: Record<string, string[]>, f) => ((m[dia(f)] ||= []).push(f), m), {})).filter(([, fs]) => fs.length > 1);
const casos: [string, string[]][] = [...todas.map((f, i) => [`${String(i).padStart(3, '0')} ${dia(f)} ${f.replace(/^\(1\)/, '').split(' ')[1] || ''}${segundaRota(f) ? ' (rota 2)' : ''}`, [f]] as [string, string[]]), ...juntos.map(([d, fs]) => [d + ' JUNTAS(' + fs.length + ')', fs] as [string, string[]])];

async function medir(page: Page, z: number, pts: any[]) {
  const r = {pinos: new Set<string>(), leque: new Set<string>(), semParada: new Set<string>(), errado: new Set<string>(), sobre: new Set<string>()};
  for (const p of pts) {
    await verNoMapa(page, p.lat, p.lng, z).catch(() => {});
    await page.waitForTimeout(80);
    const x = await page.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('rota-entregas-v2')!);
      const por = new Map(e.paradas.map((q: any) => [q.id, q]));
      const mapa = document.querySelector('.mapwrap')!.getBoundingClientRect(), cart = document.querySelector('[data-folha]')?.getBoundingClientRect();
      const baixo = cart ? Math.min(cart.top, mapa.bottom) : mapa.bottom;
      const aVista = (r: DOMRect) => r.top > mapa.top + 70 && r.bottom < baixo - 10 && r.left > 10 && r.right < innerWidth - 10;
      const dono = (el: Element | null) => el?.closest('.leaflet-marker-icon') || null;
      const out: any[] = [], baloes: DOMRect[] = [];
      for (const m of document.querySelectorAll('.leaflet-marker-icon')) {
        const pino = m.querySelector('.pino'); if (!pino) continue;
        const ids = (pino.getAttribute('data-ids') || '').split('+');
        const ps = ids.map(i => por.get(i) as any).filter(Boolean);
        if (!ps.length || ps.every((q: any) => q.entregue || q.adiada)) continue;
        const r = pino.getBoundingClientRect(); if (!aVista(r)) continue;
        const b = m.querySelector('.balao'), rb = b?.getBoundingClientRect();
        if (rb && aVista(rb)) baloes.push(rb);
        const temParada = ps.some((q: any) => !q.entregue && (q.stop || q.adicional || (q.itens || []).some((i: any) => i.stop)));
        const pontos = [[r.left + r.width / 2, r.top + r.height / 2], ...(rb && aVista(rb) ? [[rb.left + rb.width / 2, rb.top + rb.height / 2]] : [])];
        out.push({ids: ids.join('+'), leque: !!m.querySelector('.inclinado'), semParada: temParada && !b,
          errado: pontos.some(([px, py]) => { const d = dono(document.elementFromPoint(px, py)); return !!d && d !== m; })});
      }
      let sobre = 0;
      for (let i = 0; i < baloes.length; i++) for (let j = i + 1; j < baloes.length; j++) {
        const a = baloes[i], c = baloes[j];
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) sobre++;
      }
      return {out, sobre};
    });
    for (const q of x.out) { r.pinos.add(q.ids); if (q.leque) r.leque.add(q.ids); if (q.semParada) r.semParada.add(q.ids); if (q.errado) r.errado.add(q.ids); }
    if (x.sobre) r.sobre.add(p.id);
  }
  return {pinos: r.pinos.size, leque: r.leque.size, semParada: r.semParada.size, errado: r.errado.size, sobre: r.sobre.size};
}

if (!todas.length) test('@real sem a pasta das planilhas (PLANILHAS)', () => test.skip(true, 'Defina PLANILHAS com a pasta das planilhas reais.'));
test.beforeAll(() => { mkdirSync('test-results', {recursive: true}); });

for (const [nome, arqs] of casos) test(`@real ${nome}`, async ({page}) => {
  const erros: string[] = [];
  page.on('pageerror', e => erros.push(e.message));
  const res: any = {nome, arquivos: arqs.length};
  try {
    await abrir(page);
    await page.locator('#arquivo').setInputFiles(arqs.map(a => D + a));
    await expect(page.locator('#status')).toContainText('parada(s) da planilha', {timeout: 120_000});
    await montar(page);
    const e = await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-v2')!));
    res.paradas = e.paradas.length;
    res.semPosicao = e.paradas.filter((p: any) => p.lat == null).length;
    // as áreas que a leitura deu (uma cor por planilha que não se mistura, 19/12) e o tamanho da rota, para comparar
    res.areas = e.areas.length;
    res.dist = Math.round(e.rota?.dist || 0);
    const pts = e.paradas.filter((p: any) => p.lat != null).filter((_: any, i: number) => i % 5 === 0);
    res.z17 = await medir(page, 17, pts);
    res.z19 = await medir(page, 19, pts);
    // o máximo desde 05/12, com o desenho do 19 ampliado
    res.z21 = await medir(page, 21, pts);
    // o cartão dos pinos de várias entregas, no zoom 17
    let cartoes = 0, cartaoRuim = 0;
    for (const p of pts) {
      if (cartoes >= 6) break;
      await verNoMapa(page, p.lat, p.lng, 17).catch(() => {});
      const pino = page.locator('.leaflet-marker-icon .pino').filter({hasText: /\+\d/});
      const n = await pino.count();
      for (let k = 0; k < n && cartoes < 6; k++) {
        const el = pino.nth(k);
        const caixa = await el.boundingBox();
        if (!caixa || caixa.y < 140 || caixa.y > 560 || caixa.x < 20 || caixa.x > 390) continue;
        await el.click({timeout: 3000}).catch(() => {});
        const cartao = page.locator('[data-folha="pino"]');
        const ok = await cartao.isVisible().catch(() => false) && /Neste pino/.test(await cartao.innerText().catch(() => ''))
          && (await cartao.locator('.entrega, .linha-endereco, .sub-entrega').count()) > 0;
        cartoes++; if (!ok) cartaoRuim++;
        if (await cartao.isVisible().catch(() => false)) await cartao.getByRole('button', {name: 'Fechar'}).click().catch(() => {});
        break;
      }
    }
    res.cartoes = cartoes; res.cartaoRuim = cartaoRuim;
  } catch (err) {
    res.falhou = String(err).split('\n')[0].slice(0, 200);
  }
  res.erros = erros.slice(0, 3);
  appendFileSync(SAIDA, JSON.stringify(res) + '\n');
});
