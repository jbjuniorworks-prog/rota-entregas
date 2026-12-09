import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {ESCRITAS, LEITURAS, podePassar} from '../../../ferramentas/celular-leitura.mjs';

const BANCO = 'https://abc.supabase.co';

describe('o corte do celular de teste', () => {
  it('passa a leitura e corta toda gravação no banco', () => {
    expect(podePassar('GET', `${BANCO}/rest/v1/rotas?select=id`)).toBe(true);
    expect(podePassar('POST', `${BANCO}/rest/v1/rpc/posicoes`)).toBe(true);
    expect(podePassar('POST', `${BANCO}/auth/v1/token?grant_type=refresh_token`)).toBe(true);
    // a rota de 08/12 entrou por aqui: registrar_posicoes e o POST nas tabelas
    expect(podePassar('POST', `${BANCO}/rest/v1/rpc/registrar_posicoes`)).toBe(false);
    expect(podePassar('POST', `${BANCO}/rest/v1/rotas`)).toBe(false);
    expect(podePassar('PATCH', `${BANCO}/rest/v1/pacotes?id=eq.1`)).toBe(false);
    expect(podePassar('DELETE', `${BANCO}/rest/v1/correcoes?id=eq.1`)).toBe(false);
    // função que ninguém classificou: cortada
    expect(podePassar('POST', `${BANCO}/rest/v1/rpc/funcao_nova`)).toBe(false);
    // fora do banco não é com ele
    expect(podePassar('POST', 'https://router.project-osrm.org/route/v1')).toBe(true);
  });

  // Uma função nova do app que grava, e que alguém pusesse em LEITURAS sem olhar, passaria. Toda função que o app
  // chama tem de estar numa das duas listas, para a decisão ser de quem a escreveu.
  it('toda função do banco que o app chama está classificada como leitura ou escrita', () => {
    const arquivos = (dir: string): string[] => readdirSync(dir).flatMap(n => {
      const c = join(dir, n);
      return statSync(c).isDirectory() ? arquivos(c) : /\.tsx?$/.test(n) && !n.includes('.test.') ? [c] : [];
    });
    const chamadas = new Set(arquivos('app/src').flatMap(f => [...readFileSync(f, 'utf8').matchAll(/\brpc\('([a-z_]+)'/g)].map(m => m[1])));
    expect(chamadas.size).toBeGreaterThan(20);
    const semLista = [...chamadas].filter(n => !LEITURAS.has(n) && !ESCRITAS.has(n));
    expect(semLista).toEqual([]);
    expect([...LEITURAS].filter(n => ESCRITAS.has(n)), 'nas duas listas').toEqual([]);
  });
});
