-- Teste da 047 num Postgres descartável com o banco-inteiro.sql: o maior número de vezes fica (a fila reenvia), o item
-- ruim é pulado sem levar os outros, a mensagem com número longo não entra, a conta desativada é recusada, o limite
-- do dia segura um celular em laço, e só quem administra lê.
--
-- Rodar: ferramentas/testar-banco.sh testes/banco/047_erros_do_celular.sql
-- Migração: 047_erros_do_celular.sql
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'dois@teste.invalid', '{"nome": "Motorista Dois"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'parado@teste.invalid', '{"nome": "Motorista Parado"}');
update public.perfis set ativo = true;
update public.perfis set ativo = false where id = '00000000-0000-0000-0000-0000000000c1';
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

-- entrar como uma conta: as duas formas, a imagem local lê request.jwt.claim.sub, o Supabase de hoje lê request.jwt.claims
create function pg_temp.como(conta uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', conta, 'role', 'authenticated')::text, true),
         set_config('request.jwt.claim.sub', conta::text, true);
$$;
-- um erro como o celular manda (logica/erros.ts)
create function pg_temp.erro(mensagem text, vezes int, ultimo bigint, primeiro bigint default 1000, tela text default 'rota', dia date default current_date)
returns jsonb language sql as $$
  select jsonb_build_object('assinatura', 'Error: ' || mensagem || ' @ index-x.js:1:23456', 'nome', 'Error', 'mensagem', mensagem,
    'pilha', '["f index-x.js:1:23456"]'::jsonb, 'origem', 'erro', 'tela', tela, 'versao', 'v1', 'dia', dia,
    'vezes', vezes, 'primeiro', primeiro, 'ultimo', ultimo);
$$;

set local role authenticated;

-- 1. O acumulado: o reenvio do mesmo, ou de um mais velho, não conta em dobro nem desce
select pg_temp.como('00000000-0000-0000-0000-0000000000b1');
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 1, 2000)));
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 1, 2000)));
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 3, 4000, tela => 'admin')));
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 2, 3000, tela => 'mapa')));
-- o mesmo tipo que saiu do registro do celular e voltou no mesmo dia: outra linha, contando do 1
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 1, 9000, primeiro => 8000)));

-- 2. O item ruim é pulado, e os outros do mesmo pedido entram
select public.registrar_erros(jsonb_build_array(
  pg_temp.erro('CEP 49000-000', 1, 2000),
  pg_temp.erro('sem vezes', 0, 2000),
  pg_temp.erro('dia longe', 1, 2000, dia => current_date - 40),
  '{"assinatura": "x"}'::jsonb,
  '"não é objeto"'::jsonb,
  pg_temp.erro('b', 1, 2000)));

-- 3. Outro motorista, o mesmo erro
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 5, 5000)));

reset role;
do $$
declare v int; t text;
begin
  select vezes, tela into v, t from public.erros_do_celular
   where motorista_id = '00000000-0000-0000-0000-0000000000b1' and mensagem = 'a' and primeiro = 1000;
  assert v = 3, format('fica o maior número de vezes: %s', v);
  assert t = 'admin', format('fica a tela de quando foi visto por último: %s', t);
  assert (select count(*) from public.erros_do_celular where motorista_id = '00000000-0000-0000-0000-0000000000b1' and mensagem = 'a') = 2,
    'o tipo que voltou ao registro do celular é outra linha';
  assert (select count(*) from public.erros_do_celular where mensagem = 'b') = 1, 'o bom do pedido com itens ruins entra';
  assert not exists (select 1 from public.erros_do_celular where mensagem in ('CEP 49000-000', 'sem vezes', 'dia longe')),
    'o número longo, as vezes zeradas e o dia fora da janela não entram';
  assert (select count(*) from public.erros_do_celular) = 4, format('quatro linhas: %s', (select count(*) from public.erros_do_celular));
end $$;

-- 4. A conta desativada é recusada
set local role authenticated;
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
do $$
begin
  perform public.registrar_erros(jsonb_build_array(pg_temp.erro('c', 1, 2000)));
  raise exception 'a conta desativada mandou';
exception when others then
  assert sqlerrm = 'conta desativada', sqlerrm;
end $$;

-- 5. Ninguém lê a tabela direto, e só quem administra lê pela função
select pg_temp.como('00000000-0000-0000-0000-0000000000b1');
do $$
begin
  perform 1 from public.erros_do_celular;
  raise exception 'o motorista leu a tabela';
exception when insufficient_privilege then null;
end $$;
do $$
begin
  perform public.erros_recentes(7);
  raise exception 'o motorista leu os erros';
exception when others then
  assert sqlerrm = 'apenas quem administra lê os erros', sqlerrm;
end $$;

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
do $$
declare r record;
begin
  select * into r from public.erros_recentes(7) limit 1;
  assert r.mensagem = 'a', format('primeiro o que aparece em mais motoristas: %s', r.mensagem);
  assert r.vezes = 9, format('as vezes somam os celulares e as voltas (3 + 1 + 5): %s', r.vezes);
  assert r.motoristas = array['Motorista Dois', 'Motorista Um'], format('os nomes, sem repetir: %s', r.motoristas);
  assert r.telas = array['admin', 'rota'], format('as telas: %s', r.telas);
  assert (select count(*) from public.erros_recentes(7)) = 2, 'um tipo por linha';
end $$;

-- 6. O limite do dia: passadas 300 linhas, só sobe o que já existe
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(1, 50) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(51, 100) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(101, 150) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(151, 200) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(201, 250) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(251, 300) n));
select public.registrar_erros((select jsonb_agg(pg_temp.erro('laço ' || n, 1, 2000)) from generate_series(301, 310) n));
-- 60 itens num pedido: só os 50 primeiros são lidos
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');
select public.registrar_erros((select jsonb_agg(pg_temp.erro('grande ' || n, 1, 2000)) from generate_series(1, 60) n));
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select public.registrar_erros(jsonb_build_array(pg_temp.erro('a', 7, 6000)));
reset role;
do $$
declare n int;
begin
  select count(*) into n from public.erros_do_celular where motorista_id = '00000000-0000-0000-0000-0000000000b2';
  assert n = 300, format('300 linhas no dia, e não mais: %s', n);
  assert (select vezes from public.erros_do_celular where motorista_id = '00000000-0000-0000-0000-0000000000b2' and mensagem = 'a') = 7,
    'passado o limite, o que já existe ainda sobe';
  assert (select count(*) from public.erros_do_celular where mensagem like 'grande %') = 50, 'só os 50 primeiros do pedido';
end $$;

rollback;
\echo 'TUDO CERTO: 047'
