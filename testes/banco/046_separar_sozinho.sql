-- Teste da 046 num Postgres descartável com o banco-inteiro.sql (dono, 23/12: "teste dos 18 casos, um caso de entrega
-- única que não separa e um de duas entregas próximas da porta que também não separa"). Os 18 casos são as entregas
-- reais medidas em 23/12 (de 26/11 a 23/12), só a geometria: onde caíram as duas passagens, em metros a leste e ao
-- norte da porta do número, e quantos dias entre elas. Sem chave, endereço nem coordenada de verdade.
--
-- Rodar: ferramentas/testar-banco.sh testes/banco/046_separar_sozinho.sh (que roda este e a parte de duas conexões)
-- Migração: 046_separar_sozinho.sql
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'dois@teste.invalid', '{"nome": "Motorista Dois"}');
update public.perfis set ativo = true;
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

create temp table casos (n int, ax float8, ay float8, bx float8, by float8, dias int);
insert into casos values
  (1, -17.2, 30.3, -20.1, 30.5, 12),
  (2, -55.7, 7.1, -34.4, 12.2, 3),
  (3, -51.8, -50.4, -31.2, -30.5, 11),
  (4, -935.4, -1356.4, -937.5, -1354.8, 2),
  (5, -4.4, 32.8, -7.1, 33.3, 8),
  (6, -23.9, -54.5, -30.8, -81.5, 3),
  (7, -22.3, -29.9, -20.4, -29.3, 22),
  (8, 28.4, 47.6, 37.7, 48.1, 15),
  (9, 35.9, 38.1, 58.3, 27.9, 10),
  (10, -45.4, 17.9, -45.8, 16.8, 2),
  (11, -39.4, 25.6, -30.9, 16, 9),
  (12, -48.7, 43.7, -35.4, 37.4, 2),
  (13, -4, -44.5, -20.4, -29.3, 2),
  (14, -22.1, -34.8, -32.1, -39.5, 4),
  (15, -49.5, -5.3, -50.5, 0.3, 18),
  (16, 2.5, -38.1, 25.7, -42.7, 14),
  (17, -48.7, 43.7, -35.4, 37.4, 2),
  (18, -22.6, -31.3, -20.4, -29.3, 17);

-- metros para graus, perto de Aracaju; cada caso numa porta própria, a 1 km uma da outra
create temp table base as select n, -10.9 - n * 0.01 as lat, -37.05 as lng from casos;
create function pg_temp.ponto(lat float8, lng float8, leste float8, norte float8) returns float8[]
language sql immutable as $$ select array[lat + norte / 111320, lng + leste / (111320 * cos(radians(lat)))] $$;
create function pg_temp.chave(n int) returns text language sql immutable as $$ select '49000' || lpad(n::text, 3, '0') || '|' || n $$;

-- a porta do número, verificada: a marca de quem administra
insert into public.correcoes (chave_lugar, lat, lng, motorista_id)
  select pg_temp.chave(n), lat, lng, '00000000-0000-0000-0000-0000000000a1' from base;

-- os 18: a primeira entrega uns dias antes, a segunda hoje, de motoristas diferentes
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia)
  select pg_temp.chave(c.n), pg_temp.chave(c.n) || '|entrada teste', (pg_temp.ponto(b.lat, b.lng, c.ax, c.ay))[1], (pg_temp.ponto(b.lat, b.lng, c.ax, c.ay))[2], 5,
         '00000000-0000-0000-0000-0000000000b1', current_date - c.dias
  from casos c join base b using (n) order by c.n;
do $$ begin assert (select count(*) from public.portas_separadas) = 0, 'uma entrega só não separa'; end $$;
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia)
  select pg_temp.chave(c.n), pg_temp.chave(c.n) || '|entrada teste', (pg_temp.ponto(b.lat, b.lng, c.bx, c.by))[1], (pg_temp.ponto(b.lat, b.lng, c.bx, c.by))[2], 5,
         '00000000-0000-0000-0000-0000000000b2', current_date
  from casos c join base b using (n) order by c.n;

do $$
declare n int; fora int; geral int;
begin
  select count(*) into n from public.portas_separadas;
  assert n = 18, format('os 18 casos separam: %s', n);
  -- no meio das duas passagens
  select count(*) into fora from public.portas_separadas s join public.observacoes a on a.id = s.passagens[1] join public.observacoes b on b.id = s.passagens[2]
   where not public.perto(s.lat, s.lng, (a.lat + b.lat) / 2, (a.lng + b.lng) / 2, 1);
  assert fora = 0, format('a porta separada fica no meio das duas: %s fora', fora);
  -- a porta do número não muda: continua a de quem administra, no mesmo ponto
  select count(*) into geral from casos c join base b using (n), public.posicoes_com(array[pg_temp.chave(c.n)], null) v
   where v.situacao = 'confirmado' and public.perto(v.lat, v.lng, b.lat, b.lng, 1);
  assert geral = 18, format('a porta do número fica: %s de 18', geral);
end $$;

-- uma terceira entrega no mesmo ponto não cria outra
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia)
  select pg_temp.chave(1), pg_temp.chave(1) || '|entrada teste', (pg_temp.ponto(lat, lng, -18, 30))[1], (pg_temp.ponto(lat, lng, -18, 30))[2], 5,
         '00000000-0000-0000-0000-0000000000a1', current_date - 1 from base where n = 1;
do $$ begin assert (select count(*) from public.portas_separadas) = 18, 'a terceira não duplica'; end $$;

-- Os que não separam, cada um num número novo (100+).
insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values
  ('49000101|101', -12.01, -37.05, '00000000-0000-0000-0000-0000000000a1'),
  ('49000102|102', -12.02, -37.05, '00000000-0000-0000-0000-0000000000a1'),
  ('49000103|103', -12.03, -37.05, '00000000-0000-0000-0000-0000000000a1'),
  ('49000104|104', -12.04, -37.05, '00000000-0000-0000-0000-0000000000a1'),
  ('49000105|105', -12.05, -37.05, '00000000-0000-0000-0000-0000000000a1');
-- 105: longe, dias diferentes, mesmo ponto, mas a entrada já tem porta própria (separada no Admin, a 60 m)
insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values
  ('49000105|105|entrada teste', (pg_temp.ponto(-12.05, -37.05, 60, 0))[1], (pg_temp.ponto(-12.05, -37.05, 60, 0))[2], '00000000-0000-0000-0000-0000000000a1');
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values
  ('49000105|105', '49000105|105|entrada teste', (pg_temp.ponto(-12.05, -37.05, 50, 0))[1], (pg_temp.ponto(-12.05, -37.05, 50, 0))[2], 5, '00000000-0000-0000-0000-0000000000b1', current_date - 2),
  ('49000105|105', '49000105|105|entrada teste', (pg_temp.ponto(-12.05, -37.05, 52, 0))[1], (pg_temp.ponto(-12.05, -37.05, 52, 0))[2], 5, '00000000-0000-0000-0000-0000000000b2', current_date);
-- 101: duas entregas perto da porta (20 m e 25 m, a 8 m uma da outra), em dias diferentes
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values
  ('49000101|101', '49000101|101|entrada teste', (pg_temp.ponto(-12.01, -37.05, 20, 0))[1], (pg_temp.ponto(-12.01, -37.05, 20, 0))[2], 5, '00000000-0000-0000-0000-0000000000b1', current_date - 3),
  ('49000101|101', '49000101|101|entrada teste', (pg_temp.ponto(-12.01, -37.05, 25, 6))[1], (pg_temp.ponto(-12.01, -37.05, 25, 6))[2], 5, '00000000-0000-0000-0000-0000000000b2', current_date);
-- 102: longe da porta, mas no mesmo dia (dois motoristas)
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values
  ('49000102|102', '49000102|102|entrada teste', (pg_temp.ponto(-12.02, -37.05, 50, 0))[1], (pg_temp.ponto(-12.02, -37.05, 50, 0))[2], 5, '00000000-0000-0000-0000-0000000000b1', current_date),
  ('49000102|102', '49000102|102|entrada teste', (pg_temp.ponto(-12.02, -37.05, 52, 0))[1], (pg_temp.ponto(-12.02, -37.05, 52, 0))[2], 5, '00000000-0000-0000-0000-0000000000b2', current_date);
-- 103: longe da porta, em dias diferentes, mas a 40 m uma da outra
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values
  ('49000103|103', '49000103|103|entrada teste', (pg_temp.ponto(-12.03, -37.05, 50, 0))[1], (pg_temp.ponto(-12.03, -37.05, 50, 0))[2], 5, '00000000-0000-0000-0000-0000000000b1', current_date - 2),
  ('49000103|103', '49000103|103|entrada teste', (pg_temp.ponto(-12.03, -37.05, 90, 0))[1], (pg_temp.ponto(-12.03, -37.05, 90, 0))[2], 5, '00000000-0000-0000-0000-0000000000b2', current_date);
-- 104: longe, dias diferentes, mesmo ponto, mas sem a chave da entrada (o celular de antes, ou entrega sem complemento)
insert into public.observacoes (chave_lugar, lat, lng, precisao_m, motorista_id, dia) values
  ('49000104|104', (pg_temp.ponto(-12.04, -37.05, 50, 0))[1], (pg_temp.ponto(-12.04, -37.05, 50, 0))[2], 5, '00000000-0000-0000-0000-0000000000b1', current_date - 2),
  ('49000104|104', (pg_temp.ponto(-12.04, -37.05, 52, 0))[1], (pg_temp.ponto(-12.04, -37.05, 52, 0))[2], 5, '00000000-0000-0000-0000-0000000000b2', current_date);
do $$
declare x text;
begin
  select string_agg(chave_lugar, ', ') into x from public.portas_separadas where chave_lugar like '491%' or chave_lugar like '490001%';
  assert x is null, format('não separam: %s', x);
end $$;

-- A leitura e o Juntar, como motorista ativo.
set local role authenticated;
-- as duas formas: a imagem local lê request.jwt.claim.sub, o Supabase de hoje lê request.jwt.claims
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b1", "role": "authenticated"}', true),
       set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', true) \gset
do $$
declare n int;
begin
  select count(*) into n from public.portas_separadas(array[pg_temp.chave(1), pg_temp.chave(2) || '|entrada teste', '49000101|101']);
  assert n = 2, format('a leitura devolve as do número ou da entrada pedidos: %s', n);
  assert public.juntar_separada(pg_temp.chave(1) || '|entrada teste') = 1, 'juntar tira a separação';
  assert public.juntar_separada(pg_temp.chave(1) || '|entrada teste') = 0, 'juntar de novo não conta duas vezes';
  select count(*) into n from public.portas_separadas(array[pg_temp.chave(1)]);
  assert n = 0, 'a juntada não volta na leitura';
end $$;
-- a tabela não se lê direto
do $$ begin
  begin perform 1 from public.portas_separadas limit 1; assert false, 'motorista leu a tabela direto';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- a juntada não se separa de novo sozinha, com outra entrega no mesmo ponto
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia)
  select pg_temp.chave(1), pg_temp.chave(1) || '|entrada teste', (pg_temp.ponto(lat, lng, -18, 30))[1], (pg_temp.ponto(lat, lng, -18, 30))[2], 5,
         '00000000-0000-0000-0000-0000000000b1', current_date - 5 from base where n = 1;
do $$ begin
  assert (select count(*) from public.portas_separadas where chave_lugar = pg_temp.chave(1) and juntada_em is null) = 0, 'a juntada fica juntada';
  assert (select juntada_por from public.portas_separadas where chave_lugar = pg_temp.chave(1)) = '00000000-0000-0000-0000-0000000000b1', 'guarda quem juntou';
end $$;

-- a chave da entrada tem de ser deste número
do $$ begin
  begin
    insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id) values
      ('49000101|101', '49000999|9|outra', -12.01, -37.05, 5, '00000000-0000-0000-0000-0000000000b1');
    assert false, 'aceitou a entrada de outro número';
  exception when check_violation then null; end;
end $$;

\echo 'TUDO CERTO: 046'
rollback;
