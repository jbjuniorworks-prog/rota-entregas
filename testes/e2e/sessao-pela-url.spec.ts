import {base64url, EU, expect, test} from './apoio';

// Auditoria de 28/12: a biblioteca do Supabase, no padrão, aceita uma sessão que chega no fragmento da URL
// (#access_token=...). Um link com o token de outra conta trocava a conta do aparelho sem senha nenhuma: o dia do
// motorista ia para o lado, e o que ele fizesse depois ia para a conta de quem mandou o link. O app só entra por senha.

const B = '00000000-0000-4000-8000-0000000000b2';
const CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'};

const tokenDe = (sub: string) => [base64url({alg: 'HS256', typ: 'JWT'}),
  base64url({sub, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400}), 'assinatura'].join('.');
const subDoToken = (t: string) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString()).sub as string;

test('um link com a sessão de outra conta no fragmento não troca a conta do aparelho', async ({page, nuvem}) => {
  nuvem.tabelas.perfis = [{id: B, nome: 'Outro Motorista', papel: 'motorista', ativo: true}];
  // o servidor de verdade confirma o token de B como de B: é o que a biblioteca pergunta antes de gravar a sessão
  await page.route('**/auth/v1/user**', r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: CORS});
    const sub = subDoToken((r.request().headers()['authorization'] || '').replace(/^Bearer /, ''));
    const user = {id: sub, email: sub === B ? 'outro@exemplo.com' : 'teste@exemplo.com', aud: 'authenticated', role: 'authenticated',
      app_metadata: {provider: 'email'}, user_metadata: {nome: sub === B ? 'Outro Motorista' : EU.nome}, created_at: new Date().toISOString()};
    return r.fulfill({status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(user)});
  });
  const expira = Math.floor(Date.now() / 1000) + 86400;
  await page.goto(`./#access_token=${tokenDe(B)}&refresh_token=renovar-b&expires_in=86400&expires_at=${expira}&token_type=bearer`);
  await expect(page.locator('#app')).toBeVisible();
  // o app já abriu a nuvem (iniciarNuvem espera a leitura da sessão) e carregou o perfil de quem está dentro
  await expect.poll(() => nuvem.pedidos.some(p => p.caminho === 'perfis')).toBe(true);
  const dono = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('rota-entregas-auth') || 'null');
    return s?.user?.id ?? null;
  });
  expect(dono).toBe(EU.id);
});
