import {readdirSync, readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {COM_ID, ESSENCIA, FORA_DO_BACKUP, TABELAS} from '../../../ferramentas/banco.mjs';

// As tabelas que as migrações deixam no banco: criadas e não apagadas por uma migração seguinte, na ordem dos números.
// Os comentários saem antes: o bloco "Para voltar como era" de cada migração traz o `drop table` comentado.
const PASTA = new URL('../../../supabase/', import.meta.url);
const MIGRACAO = /^0\d\d_[a-z0-9_]+\.sql$/;
function tabelasDasMigracoes(): string[] {
  const vivas = new Set<string>();
  const nome = (n: string) => n.toLowerCase().replace(/^public\./, '');
  for (const f of readdirSync(PASTA).filter(f => MIGRACAO.test(f) && f !== '000_rodar_tudo.sql').sort()) {
    const sql = readFileSync(new URL(f, PASTA), 'utf8').replace(/--[^\n]*/g, '');
    const comandos = /\b(create\s+table(?:\s+if\s+not\s+exists)?|drop\s+table(?:\s+if\s+exists)?)\s+((?:\w+\.)?\w+)/gi;
    for (const [, comando, tabela] of sql.matchAll(comandos)) {
      if (tabela.includes('.') && !tabela.toLowerCase().startsWith('public.')) continue;
      if (/^create/i.test(comando)) vivas.add(nome(tabela));
      else vivas.delete(nome(tabela));
    }
  }
  return [...vivas].sort();
}

// O backup que diz "todas" e não leva uma tabela só se descobre no dia de restaurar. Aconteceu duas vezes: de 21/09 a
// 21/10 ficaram de fora os lugares e mais três, e até 25/12 as nove tabelas criadas da 031 à 046.
describe('o backup leva as tabelas do banco', () => {
  it('as migrações são lidas: as tabelas mais novas aparecem', () => {
    expect(tabelasDasMigracoes()).toEqual(expect.arrayContaining(['perfis', 'lixeira', 'portas_separadas']));
  });

  it('toda tabela das migrações está no backup ou tem a exclusão explicada', () => {
    expect([...TABELAS, ...Object.keys(FORA_DO_BACKUP)].sort()).toEqual(tabelasDasMigracoes());
  });

  it('cada exclusão diz por que fica de fora', () => {
    const semMotivo = Object.entries(FORA_DO_BACKUP).filter(([, motivo]) => String(motivo).trim().length < 20).map(([t]) => t);
    expect(semMotivo).toEqual([]);
  });

  // A restauração confere o conteúdo de cada tabela pela essência dela; sem essência, a tabela não é conferida.
  it('toda tabela do backup tem como ser conferida na restauração', () => {
    expect(Object.keys(ESSENCIA).sort()).toEqual([...TABELAS].sort());
  });
});

// A restauração mantém o id só das tabelas que a restaurar_linhas (049) aceita. Uma tabela nova com id gerado pelo banco
// que ficar fora das duas listas volta renumerada, e o que aponta para ela (como a lixeira) deixa de achar a linha.
function migracoes(): {nome: string; sql: string}[] {
  return readdirSync(PASTA).filter(f => MIGRACAO.test(f) && f !== '000_rodar_tudo.sql').sort()
    .map(f => ({nome: f, sql: readFileSync(new URL(f, PASTA), 'utf8').replace(/--[^\n]*/g, '')}));
}
function tabelasComIdGerado(): string[] {
  const com = new Set<string>();
  for (const {sql} of migracoes()) {
    for (const [, tabela] of sql.matchAll(/create\s+table(?:\s+if\s+not\s+exists)?\s+(?:public\.)?(\w+)\s*\(\s*id\s+bigint\s+generated\s+always\s+as\s+identity/gi)) {
      com.add(tabela.toLowerCase());
    }
  }
  return [...com].sort();
}
function listaDaRestaurarLinhas(): string[] {
  const ultima = migracoes().filter(m => /function\s+public\.restaurar_linhas/.test(m.sql)).pop();
  const lista = ultima?.sql.match(/tabela_\s+not\s+in\s*\(([^)]*)\)/);
  return lista ? [...lista[1].matchAll(/'(\w+)'/g)].map(m => m[1]).sort() : [];
}

describe('a restauração mantém o id das tabelas que o banco numera', () => {
  it('as migrações são lidas: as tabelas com id gerado aparecem', () => {
    expect(tabelasComIdGerado()).toEqual(expect.arrayContaining(['correcoes', 'lixeira', 'portas_separadas', 'erros_do_celular']));
  });

  it('a lista do restaurar.mjs é a das tabelas com id gerado', () => {
    expect([...COM_ID].sort()).toEqual(tabelasComIdGerado());
  });

  it('a restaurar_linhas aceita as mesmas tabelas', () => {
    expect(listaDaRestaurarLinhas()).toEqual([...COM_ID].sort());
  });
});
