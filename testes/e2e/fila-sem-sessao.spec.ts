import type {Page} from '@playwright/test';
import {abrir, aba, carregar, clicarMapa, expect, test, EU, ROTA_A} from './apoio';

// Revisão de 01/01, eixo do dado. Quando o token vence e a renovação falha, a biblioteca do Supabase fica sem
// sessão e manda o pedido com a chave pública (supabase-js, _getAccessToken). O banco recusa (42501), e a fila, que
// só contava como falta de rede o erro sem código, jogava fora o que ia: entrega, correção, passagem. São dois casos
// de "sem sessão", e nenhum pode perder o trabalho guardado:
// - a renovação falhou por falta de rede: o envio espera, e sai quando a rede deixar renovar;
// - a sessão acabou de verdade (o servidor recusou a renovação): o app pede para entrar, e o envio sai depois.

const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};

const fila = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('rota-entregas-fila') || '[]') as {tipo: string}[]).map(o => o.tipo));

// O papel do token que veio no pedido: o da chave pública é `anon`, o do motorista é `authenticated`.
function papel(autorizacao: string | undefined): string | null {
  try { return JSON.parse(Buffer.from((autorizacao || '').split('.')[1], 'base64url').toString()).role || null; } catch { return null; }
}

// O token guardado passa a ter vencido há um minuto. A biblioteca lê a sessão do localStorage a cada pedido.
async function vencerOToken(page: Page) {
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-auth')!);
    const exp = Math.floor(Date.now() / 1000) - 60;
    const [cabeca, carga, assinatura] = s.access_token.split('.');
    const c = JSON.parse(atob(carga.replace(/-/g, '+').replace(/_/g, '/')));
    c.exp = exp;
    s.access_token = [cabeca, btoa(JSON.stringify(c)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), assinatura].join('.');
    s.expires_at = exp;
    s.expires_in = -60;
    localStorage.setItem('rota-entregas-auth', JSON.stringify(s));
  });
}

// `renovar`: como o servidor responde à renovação do token. `publica`: os pedidos de dados que chegaram com a chave
// pública, que o servidor de verdade recusa com 42501 (401 para quem não entrou, como o PostgREST).
function montar(page: Page) {
  const estado = {semRede: true, renovar: 'ok' as 'ok' | 'rede' | 'encerrada', tentativas: 0, publica: [] as string[], doMotorista: [] as string[]};
  return {
    estado,
    async ligar() {
      await page.route('**/auth/v1/token**', r => {
        if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: CORS});
        if (!r.request().url().includes('grant_type=refresh_token') || estado.renovar === 'ok') return r.fallback();
        estado.tentativas++;
        if (estado.renovar === 'rede') return r.abort('internetdisconnected');
        return r.fulfill({status: 400, contentType: 'application/json', headers: CORS,
          body: JSON.stringify({code: 'refresh_token_not_found', error: 'invalid_grant', error_description: 'Invalid Refresh Token: Refresh Token Not Found'})});
      });
      await page.route('**/rest/v1/**', r => {
        const metodo = r.request().method();
        if (metodo === 'OPTIONS') return r.fallback();
        const caminho = new URL(r.request().url()).pathname.replace(/^\/rest\/v1\//, '');
        if (papel(r.request().headers()['authorization']) === 'anon') {
          estado.publica.push(`${metodo} ${caminho}`);
          return r.fulfill({status: 401, contentType: 'application/json', headers: CORS, body: JSON.stringify({code: '42501', message: `permission denied for table ${caminho}`})});
        }
        if (estado.semRede && metodo !== 'GET') return r.abort();
        if (metodo !== 'GET') estado.doMotorista.push(caminho);
        return r.fallback();
      });
    },
  };
}

// Sem sinal, a rota da planilha e uma correção de pino ficam na fila do aparelho.
async function trabalhoGuardado(page: Page) {
  await abrir(page);
  await carregar(page, ROTA_A);
  await aba(page, '2. Conferir');
  await page.locator('[data-item]').first().getByRole('button', {name: 'Marcar no mapa'}).click();
  await clicarMapa(page, -10.9605, -37.0455);
  await expect.poll(() => fila(page)).toEqual(expect.arrayContaining(['rota', 'correcao']));
}

test('token vencido e a renovação sem rede: nada sai com a chave pública, a fila espera e sai quando renova', async ({page}) => {
  // o relógio da página anda pelo teste: a biblioteca insiste na renovação por uns 25 s, e depois de falhar espera
  // 60 s para tentar de novo o mesmo token (auth-js, REFRESH_FAILURE_COOLDOWN_MS)
  await page.clock.install();
  const n = montar(page);
  await n.ligar();
  await trabalhoGuardado(page);

  await vencerOToken(page);
  n.estado.renovar = 'rede';
  n.estado.semRede = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  // as 8 tentativas da renovação; o pedido de dados viria logo depois de ela desistir
  await expect.poll(async () => { await page.clock.fastForward(2000); return n.estado.tentativas; }, {timeout: 60_000}).toBeGreaterThanOrEqual(8);
  for (let i = 0; i < 3; i++) { await page.clock.fastForward(2000); await page.waitForTimeout(1000); }
  expect(n.estado.publica, 'nenhum pedido de dados com a chave pública').toEqual([]);
  expect(await fila(page)).toEqual(expect.arrayContaining(['rota', 'correcao']));

  // a rede deixa renovar: passada a espera da biblioteca, o envio de minuto em minuto leva o que esperava, na sessão
  // do motorista
  n.estado.renovar = 'ok';
  await page.clock.fastForward('01:05');
  await expect.poll(() => fila(page), {timeout: 30_000}).toEqual([]);
  expect(n.estado.doMotorista).toEqual(expect.arrayContaining(['rotas', 'correcoes']));
  expect(n.estado.publica).toEqual([]);
});

test('sessão encerrada de verdade: o app pede para entrar, nada se perde, e a fila sai depois de entrar', async ({page}) => {
  const n = montar(page);
  await n.ligar();
  await trabalhoGuardado(page);

  await vencerOToken(page);
  n.estado.renovar = 'encerrada';
  n.estado.semRede = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByText('Entre com a conta que o responsável criou para você.')).toBeVisible();
  await page.waitForTimeout(3000);
  expect(n.estado.publica, 'nenhum pedido de dados com a chave pública').toEqual([]);
  expect(await fila(page)).toEqual(expect.arrayContaining(['rota', 'correcao']));
  // o que esperava continua no aparelho, e a tela diz que sai quando ele entrar
  await expect(page.getByText(/Há \d+ envio\(s\) guardados neste celular\. Eles saem quando a conta deles entrar\./)).toBeVisible();

  n.estado.renovar = 'ok';
  await page.getByLabel('E-mail').fill('teste@exemplo.com');
  await page.getByLabel('Senha', {exact: true}).fill('senha');
  await page.getByRole('button', {name: 'Entrar'}).click();
  await expect(page.locator('#app')).toBeVisible();
  await expect.poll(() => fila(page), {timeout: 30_000}).toEqual([]);
  expect(n.estado.doMotorista).toEqual(expect.arrayContaining(['rotas', 'correcoes']));
  expect(n.estado.publica).toEqual([]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('rota-entregas-auth')!).user.id)).toBe(EU.id);
});
