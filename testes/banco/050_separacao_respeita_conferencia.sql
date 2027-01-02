-- Teste da 050 num Postgres descartável com o banco-inteiro.sql (dono, 28/12: "cada caso sabotado tem que falhar,
-- especialmente o de motorista desativado"). Cada caso num número próprio, e cada um grava o seu resultado: no fim, a
-- lista dos que falharam. Assim um caso quebrado não esconde os outros.
--
-- Rodar: ferramentas/testar-banco.sh testes/banco/050_separacao_respeita_conferencia.sh (que roda este, as duas
-- gravações ao mesmo tempo e a 050 de novo)
-- Migração: 050_separacao_respeita_conferencia.sql
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'dois@teste.invalid', '{"nome": "Motorista Dois"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'novo@teste.invalid', '{"nome": "Motorista em conferência"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'sai@teste.invalid', '{"nome": "Motorista que sai"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'volta@teste.invalid', '{"nome": "Motorista que volta à conferência"}');
-- a conta nova nasce em conferência (criar_perfil): os motoristas comuns saem dela, como o Admin faz
update public.perfis set ativo = true, conferir = false;
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
update public.perfis set conferir = true where id = '00000000-0000-0000-0000-0000000000c1';

create temp table resultado (caso text primary key, ok boolean not null, detalhe text);
grant all on resultado to authenticated;

create function pg_temp.chave(n int) returns text language sql immutable as $$ select '49100' || lpad(n::text, 3, '0') || '|' || n $$;
create function pg_temp.entrada(n int) returns text language sql immutable as $$ select pg_temp.chave(n) || '|fundos' $$;
create function pg_temp.lat(n int) returns float8 language sql immutable as $$ select -10.9 - n * 0.01 $$;
-- uma passagem a ~50 m a leste da porta do número (mais um pouco para não cair no mesmo ponto)
create function pg_temp.passar(n int, motorista text, dias int, leste float8 default 50) returns bigint language sql as $$
  insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia)
  values (pg_temp.chave(n), pg_temp.entrada(n), pg_temp.lat(n), -37.05 + leste / (111320 * cos(radians(pg_temp.lat(n)))), 5,
          ('00000000-0000-0000-0000-0000000000' || motorista)::uuid, current_date - dias)
  returning id $$;
create function pg_temp.criada(n int) returns int language sql as $$
  select count(*)::int from public.portas_separadas where chave_entrada = pg_temp.entrada(n) $$;
-- o que o celular lê, como motorista ativo comum (o Um)
create function pg_temp.vista(n int) returns int language sql as $$
  select count(*)::int from public.portas_separadas(array[pg_temp.chave(n)]) $$;
create function pg_temp.anotar(caso text, ok boolean, detalhe text) returns void language sql as $$
  insert into resultado values (caso, coalesce(ok, false), detalhe) $$;
create function pg_temp.como(quem text) returns void language sql as $$
  select set_config('request.jwt.claims', format('{"sub": "00000000-0000-0000-0000-0000000000%s", "role": "authenticated"}', quem), true),
         set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000' || quem, true) $$;

-- a porta do número, verificada (marca de quem administra), nos números 1 a 20
insert into public.correcoes (chave_lugar, lat, lng, motorista_id)
  select pg_temp.chave(n), pg_temp.lat(n), -37.05, '00000000-0000-0000-0000-0000000000a1' from generate_series(1, 20) n;

-- 1. controle: dois motoristas comuns, dias diferentes, mesmo ponto longe da porta: separa (a regra da 046 fica)
select pg_temp.passar(1, 'b1', 3) as x \gset
select pg_temp.passar(1, 'b2', 0, 52) as x \gset
select pg_temp.anotar('1 comum separa', pg_temp.criada(1) = 1, format('criadas %s', pg_temp.criada(1)));

-- 2. a nova passagem é de quem está em conferência: não separa
select pg_temp.passar(2, 'b1', 3) as x \gset
select pg_temp.passar(2, 'c1', 0, 52) as x \gset
select pg_temp.anotar('2 nova em conferência não separa', pg_temp.criada(2) = 0, format('criadas %s', pg_temp.criada(2)));

-- 3. a anterior é de quem está em conferência: não separa
select pg_temp.passar(3, 'c1', 3) as x \gset
select pg_temp.passar(3, 'b1', 0, 52) as x \gset
select pg_temp.anotar('3 anterior em conferência não separa', pg_temp.criada(3) = 0, format('criadas %s', pg_temp.criada(3)));

-- 4. as duas de quem está em conferência (o caso do motorista novo, sozinho): não separa
select pg_temp.passar(4, 'c1', 3) as x \gset
select pg_temp.passar(4, 'c1', 0, 52) as x \gset
select pg_temp.anotar('4 só em conferência não separa', pg_temp.criada(4) = 0, format('criadas %s', pg_temp.criada(4)));

-- 5. a anterior é de um motorista desativado: não separa
update public.perfis set ativo = false where id = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.passar(5, 'd1', 3) as x \gset
select pg_temp.passar(5, 'b1', 0, 52) as x \gset
select pg_temp.anotar('5 anterior desativado não separa', pg_temp.criada(5) = 0, format('criadas %s', pg_temp.criada(5)));
update public.perfis set ativo = true where id = '00000000-0000-0000-0000-0000000000d1';

-- 6 a 12 nascem separados por dois motoristas comuns; depois cada um perde uma das passagens de um jeito
select pg_temp.passar(6, 'd1', 3) as d6 \gset
select pg_temp.passar(6, 'b2', 0, 52) as b6 \gset
select pg_temp.passar(7, 'e1', 3) as e7 \gset
select pg_temp.passar(7, 'b2', 0, 52) as b7 \gset
select pg_temp.passar(8, 'b1', 3) as r8 \gset
select pg_temp.passar(8, 'b2', 0, 52) as b8 \gset
select pg_temp.passar(9, 'b1', 3) as a9 \gset
select pg_temp.passar(9, 'b2', 0, 52) as b9 \gset
select pg_temp.passar(10, 'b1', 3) as a10 \gset
select pg_temp.passar(10, 'b2', 0, 52) as b10 \gset
select pg_temp.passar(11, 'b1', 3) as a11 \gset
select pg_temp.passar(11, 'b2', 0, 52) as b11 \gset
select pg_temp.anotar('6-11 nascem separados', (select count(*) from public.portas_separadas where chave_lugar like '49100%' and
  split_part(chave_lugar, '|', 2)::int between 6 and 11) = 6, 'as seis do controle');

set local role authenticated;
select pg_temp.como('b1');
select pg_temp.anotar('6-11 o celular lê', (select sum(pg_temp.vista(n)) from generate_series(6, 11) n) = 6, 'leitura antes');
reset role;

-- 6. o motorista de uma das passagens é desativado: some para todos; reativado, volta
update public.perfis set ativo = false where id = '00000000-0000-0000-0000-0000000000d1';
set local role authenticated;
select pg_temp.como('b1');
select pg_temp.anotar('6 desativado some', pg_temp.vista(6) = 0, format('vista %s', pg_temp.vista(6)));
reset role;
update public.perfis set ativo = true where id = '00000000-0000-0000-0000-0000000000d1';
set local role authenticated;
select pg_temp.como('b1');
select pg_temp.anotar('6 reativado volta', pg_temp.vista(6) = 1, format('vista %s', pg_temp.vista(6)));
reset role;

-- 7. o autor entra em conferência depois: some para todos, ele incluído
update public.perfis set conferir = true where id = '00000000-0000-0000-0000-0000000000e1';
set local role authenticated;
select pg_temp.como('b1');
select pg_temp.anotar('7 autor em conferência some para os outros', pg_temp.vista(7) = 0, format('vista %s', pg_temp.vista(7)));
select pg_temp.como('e1');
select pg_temp.anotar('7 autor em conferência some para ele', pg_temp.vista(7) = 0, format('vista %s', pg_temp.vista(7)));
reset role;

-- 8. o Admin recusa a passagem na conferência (decidir_marcas, não aprovar): some
update public.observacoes set pendente = true where id = :r8;
set local role authenticated;
select pg_temp.como('a1');
select public.decidir_marcas('00000000-0000-0000-0000-0000000000b1', array[pg_temp.chave(8)], false) as recusadas \gset
select pg_temp.como('b1');
select pg_temp.anotar('8 recusada some', pg_temp.vista(8) = 0, format('vista %s, recusadas %s', pg_temp.vista(8), :recusadas));
reset role;

-- 9. o Admin apaga uma passagem: some; Devolver da lixeira traz de volta
set local role authenticated;
select pg_temp.como('a1');
select public.apagar_com_volta('observacoes', array[:a9]::bigint[]) as lixo9 \gset
select pg_temp.como('b1');
select pg_temp.anotar('9 apagada some', pg_temp.vista(9) = 0, format('vista %s', pg_temp.vista(9)));
select pg_temp.como('a1');
select public.devolver_da_lixeira(:lixo9) as voltou9 \gset
select pg_temp.como('b1');
select pg_temp.anotar('9 devolvida volta', pg_temp.vista(9) = 1 and :voltou9 = 1, format('vista %s, voltou %s', pg_temp.vista(9), :voltou9));
reset role;

-- 10. as duas apagadas, cada uma num toque: volta só quando as duas voltam
set local role authenticated;
select pg_temp.como('a1');
select public.apagar_com_volta('observacoes', array[:a10]::bigint[]) as lixo10a \gset
select public.apagar_com_volta('observacoes', array[:b10]::bigint[]) as lixo10b \gset
select public.devolver_da_lixeira(:lixo10a) \gset
select pg_temp.como('b1');
select pg_temp.anotar('10 uma devolvida não volta', pg_temp.vista(10) = 0, format('vista %s', pg_temp.vista(10)));
select pg_temp.como('a1');
select public.devolver_da_lixeira(:lixo10b) \gset
select pg_temp.como('b1');
select pg_temp.anotar('10 as duas devolvidas volta', pg_temp.vista(10) = 1, format('vista %s', pg_temp.vista(10)));
reset role;

-- 11. "Desfazer separação" do Admin junta a separação automática, com quem juntou
set local role authenticated;
select pg_temp.como('a1');
select public.desfazer_separacao(pg_temp.chave(11), pg_temp.entrada(11)) as d11 \gset
select pg_temp.como('b1');
select pg_temp.anotar('11 desfazer junta', pg_temp.vista(11) = 0 and (:'d11'::json ->> 'automaticas')::int = 1,
  format('vista %s, resposta %s', pg_temp.vista(11), :'d11'));
reset role;
select pg_temp.anotar('11 desfazer guarda quem juntou',
  (select juntada_por from public.portas_separadas where chave_entrada = pg_temp.entrada(11)) = '00000000-0000-0000-0000-0000000000a1',
  'juntada_por');

-- 12. "Desfazer separação" numa entrada sem separação automática (só a marca do Admin): faz o de antes, junta 0
insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values
  (pg_temp.entrada(12), pg_temp.lat(12), -37.0495, '00000000-0000-0000-0000-0000000000a1');
set local role authenticated;
select pg_temp.como('a1');
select public.desfazer_separacao(pg_temp.chave(12), pg_temp.entrada(12)) as d12 \gset
reset role;
select pg_temp.anotar('12 desfazer sem automática', (:'d12'::json ->> 'automaticas')::int = 0 and (:'d12'::json ->> 'marcas')::int = 1,
  format('resposta %s', :'d12'));

-- 13. "Desfazer separação" numa entrada sem nada: não quebra, tudo 0
set local role authenticated;
select pg_temp.como('a1');
select public.desfazer_separacao(pg_temp.chave(13), pg_temp.entrada(13)) as d13 \gset
reset role;
select pg_temp.anotar('13 desfazer sem nada', (:'d13'::json ->> 'marcas')::int = 0 and (:'d13'::json ->> 'passagens')::int = 0
  and (:'d13'::json ->> 'automaticas')::int = 0,
  format('resposta %s', :'d13'));

-- 14. a passagem em disputa de motorista comum continua contando (é o caso da regra): as do caso 1 nasceram assim
select pg_temp.anotar('14 disputa comum conta', (select bool_and(pendente and disputa) from public.observacoes where chave_lugar = pg_temp.chave(1)),
  'as duas do caso 1 em disputa');

-- 15. só quem administra desfaz
set local role authenticated;
select pg_temp.como('b1');
do $$ begin
  begin
    perform public.desfazer_separacao(pg_temp.chave(1), pg_temp.entrada(1));
    perform pg_temp.anotar('15 motorista não desfaz', false, 'desfez');
  exception when raise_exception then
    perform pg_temp.anotar('15 motorista não desfaz', true, 'recusado');
  end;
end $$;
reset role;

do $$
declare falhas text;
begin
  select string_agg(caso || ' (' || detalhe || ')', '; ' order by caso) into falhas from resultado where not ok;
  assert falhas is null, 'falharam: ' || falhas;
  assert (select count(*) from resultado) = 22, format('casos rodados: %s', (select count(*) from resultado));
end $$;

\echo 'TUDO CERTO: 050'
rollback;
