-- Teste da 048 num Postgres descartável com o banco-inteiro.sql: o registro da lixeira só sai quando todas as linhas
-- voltam; quando volta parte, fica só o que não voltou; e a linha que não entra não muda a outra que ocupa o lugar dela.
--
-- Rodar: ferramentas/testar-banco.sh testes/banco/048_devolver_honesto.sql
-- Migração: 048_devolver_honesto.sql
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}');
update public.perfis set ativo = true;
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

create function pg_temp.como(conta uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', conta, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', conta::text, true);
$$;
create temp table ids (nome text primary key, id bigint);
grant all on ids to authenticated;

-- Duas passagens do motorista no mesmo dia, em dois lugares, e uma marca. A primeira passagem e a marca em disputa,
-- como a conferência deixa: a volta tem de repor isso, e não o que o gatilho da 022 calcula ao inserir.
with x as (insert into public.observacoes (chave_lugar, lat, lng, precisao_m, motorista_id, dia) values
  ('49000201|201', -12.1000, -37.05, 5, '00000000-0000-0000-0000-0000000000b1', current_date),
  ('49000201|305', -12.1010, -37.05, 5, '00000000-0000-0000-0000-0000000000b1', current_date)
  returning id, chave_lugar)
insert into ids select 'passagem ' || split_part(chave_lugar, '|', 2), id from x;
with x as (insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values
  ('49000201|410', -12.1020, -37.05, '00000000-0000-0000-0000-0000000000b1') returning id)
insert into ids select 'marca 410', id from x;
update public.observacoes set pendente = true, disputa = true, recusada = false where id = (select id from ids where nome = 'passagem 201');
update public.observacoes set pendente = false, disputa = false, recusada = true where id = (select id from ids where nome = 'passagem 305');
update public.correcoes set pendente = true, disputa = true where id = (select id from ids where nome = 'marca 410');

set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'lixo passagens', public.apagar_com_volta('observacoes',
  array[(select id from ids where nome = 'passagem 201'), (select id from ids where nome = 'passagem 305')]);
insert into ids select 'lixo marca', public.apagar_com_volta('correcoes', array[(select id from ids where nome = 'marca 410')]);

-- 1. Quem não administra não devolve
select pg_temp.como('00000000-0000-0000-0000-0000000000b1');
do $$
begin
  perform public.devolver_da_lixeira((select id from ids where nome = 'lixo passagens'));
  raise exception 'FALHOU 1: o motorista devolveu da lixeira';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- 2. A passagem do mesmo motorista no mesmo lugar e dia que chegou depois da exclusão: a apagada não entra
reset role;
insert into public.observacoes (chave_lugar, lat, lng, precisao_m, motorista_id, dia) values
  ('49000201|201', -12.1003, -37.05, 8, '00000000-0000-0000-0000-0000000000b1', current_date);
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'voltou na 1a', public.devolver_da_lixeira((select id from ids where nome = 'lixo passagens'));

reset role;
do $$
declare n int; linhas jsonb; o public.observacoes;
begin
  n := (select id from ids where nome = 'voltou na 1a');
  if n <> 1 then raise exception 'FALHOU 2: voltaram % de 2, esperava 1', n; end if;
  select l.linhas into linhas from public.lixeira l where l.id = (select id from ids where nome = 'lixo passagens');
  if linhas is null then raise exception 'FALHOU 3: o registro saiu da lixeira com uma passagem que não voltou'; end if;
  if jsonb_array_length(linhas) <> 1 or (linhas -> 0 ->> 'id')::bigint <> (select id from ids where nome = 'passagem 201') then
    raise exception 'FALHOU 4: a lixeira devia ficar só com a passagem que não voltou, ficou com %', linhas;
  end if;
  select * into o from public.observacoes where id = (select id from ids where nome = 'passagem 305');
  if not found then raise exception 'FALHOU 5: a passagem sem concorrente não voltou com o mesmo id'; end if;
  if o.pendente or o.disputa or not o.recusada then
    raise exception 'FALHOU 6: a passagem voltou com pendente %, disputa %, recusada %, e não como era', o.pendente, o.disputa, o.recusada;
  end if;
  if (select count(*) from public.observacoes where chave_lugar = '49000201|201') <> 1
     or (select precisao_m from public.observacoes where chave_lugar = '49000201|201') <> 8 then
    raise exception 'FALHOU 7: a passagem que chegou depois não ficou como estava';
  end if;
end $$;

-- 3. Devolver de novo, com a concorrente ainda lá: nada volta, e o registro fica igual
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'voltou na 2a', public.devolver_da_lixeira((select id from ids where nome = 'lixo passagens'));
reset role;
do $$
begin
  if (select id from ids where nome = 'voltou na 2a') <> 0 then raise exception 'FALHOU 8: a segunda tentativa contou uma volta'; end if;
  if (select jsonb_array_length(linhas) from public.lixeira where id = (select id from ids where nome = 'lixo passagens')) is distinct from 1 then
    raise exception 'FALHOU 9: a segunda tentativa mexeu no registro da lixeira';
  end if;
end $$;

-- 4. Sem a concorrente, a que faltava volta, com o id e a disputa de antes, e o registro sai
delete from public.observacoes where chave_lugar = '49000201|201';
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'voltou na 3a', public.devolver_da_lixeira((select id from ids where nome = 'lixo passagens'));
reset role;
do $$
declare o public.observacoes;
begin
  if (select id from ids where nome = 'voltou na 3a') <> 1 then raise exception 'FALHOU 10: a passagem que faltava não voltou'; end if;
  if exists (select 1 from public.lixeira where id = (select id from ids where nome = 'lixo passagens')) then
    raise exception 'FALHOU 11: tudo voltou e o registro ficou na lixeira';
  end if;
  select * into o from public.observacoes where id = (select id from ids where nome = 'passagem 201');
  if not found or not o.pendente or not o.disputa then raise exception 'FALHOU 12: a passagem voltou sem a disputa que tinha'; end if;
end $$;

-- 5. O id da marca apagada já é de outra marca (o banco restaurado, que renumera): nada volta, a outra marca fica como
-- está, e o registro fica na lixeira
insert into public.correcoes (id, chave_lugar, lat, lng, motorista_id, pendente, disputa) overriding system value values
  ((select id from ids where nome = 'marca 410'), '49000201|999', -12.2, -37.1, '00000000-0000-0000-0000-0000000000b1', false, false);
-- o gatilho da 022 recalcula ao inserir: o valor da outra marca vem depois, como nas linhas de cima
update public.correcoes set pendente = false, disputa = false where id = (select id from ids where nome = 'marca 410');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'marca voltou', public.devolver_da_lixeira((select id from ids where nome = 'lixo marca'));
reset role;
do $$
declare c public.correcoes;
begin
  if (select id from ids where nome = 'marca voltou') <> 0 then raise exception 'FALHOU 13: contou como devolvida uma marca que não entrou'; end if;
  select * into c from public.correcoes where id = (select id from ids where nome = 'marca 410');
  if c.chave_lugar <> '49000201|999' or c.pendente or c.disputa then
    raise exception 'FALHOU 14: a outra marca com o mesmo id ficou com pendente %, disputa % da apagada', c.pendente, c.disputa;
  end if;
  if not exists (select 1 from public.lixeira where id = (select id from ids where nome = 'lixo marca')) then
    raise exception 'FALHOU 15: a marca não voltou e o registro saiu da lixeira';
  end if;
end $$;

-- 6. Sem o conflito, a marca volta como era, e o registro sai
delete from public.correcoes where id = (select id from ids where nome = 'marca 410');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'marca voltou 2', public.devolver_da_lixeira((select id from ids where nome = 'lixo marca'));
reset role;
do $$
declare c public.correcoes;
begin
  select * into c from public.correcoes where id = (select id from ids where nome = 'marca 410');
  if (select id from ids where nome = 'marca voltou 2') <> 1 or c.chave_lugar <> '49000201|410' then
    raise exception 'FALHOU 16: a marca não voltou com o mesmo id';
  end if;
  if not c.pendente or not c.disputa then raise exception 'FALHOU 17: a marca voltou sem a disputa que tinha'; end if;
  if exists (select 1 from public.lixeira where id = (select id from ids where nome = 'lixo marca')) then
    raise exception 'FALHOU 18: a marca voltou e o registro ficou na lixeira';
  end if;
end $$;

-- 7. O mesmo com uma passagem: o id dela já é de outra passagem, de outro lugar e dia. Nada volta, e a outra não
-- ganha o `recusada` da apagada
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'lixo 305', public.apagar_com_volta('observacoes', array[(select id from ids where nome = 'passagem 305')]);
reset role;
insert into public.observacoes (id, chave_lugar, lat, lng, precisao_m, motorista_id, dia) overriding system value values
  ((select id from ids where nome = 'passagem 305'), '49000201|777', -12.3, -37.2, 5, '00000000-0000-0000-0000-0000000000b1', current_date - 1);
update public.observacoes set pendente = false, disputa = false, recusada = false where id = (select id from ids where nome = 'passagem 305');
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
insert into ids select 'passagem voltou', public.devolver_da_lixeira((select id from ids where nome = 'lixo 305'));
reset role;
do $$
declare o public.observacoes;
begin
  if (select id from ids where nome = 'passagem voltou') <> 0 then raise exception 'FALHOU 19: contou como devolvida uma passagem que não entrou'; end if;
  select * into o from public.observacoes where id = (select id from ids where nome = 'passagem 305');
  if o.chave_lugar <> '49000201|777' or o.pendente or o.disputa or o.recusada then
    raise exception 'FALHOU 20: a outra passagem com o mesmo id ficou com recusada % da apagada', o.recusada;
  end if;
  if not exists (select 1 from public.lixeira where id = (select id from ids where nome = 'lixo 305')) then
    raise exception 'FALHOU 21: a passagem não voltou e o registro saiu da lixeira';
  end if;
end $$;

\echo 'OK: 048, o Devolver só tira da lixeira o que voltou'
rollback;
