# Parte do teste da 046 que um arquivo .sql sozinho não faz (dono, 23/12: "o evento de separação é único mesmo com
# duas execuções simultâneas"). Roda pelo ferramentas/testar-banco.sh, que dá a função `psql` e a variável `raiz`.
# Migração: 046_separar_sozinho.sql

# 1. As regras, numa transação desfeita no fim.
psql < "$raiz/testes/banco/046_separar_sozinho.sql"

# 2. Duas entregas ao mesmo tempo, de dois celulares, cada uma completando o par com a mesma entrega de antes: as duas
# transações abertas juntas, e uma só separação. Desta vez gravado de verdade, para as duas conexões verem.
psql <<'SQL'
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'dois@teste.invalid', '{"nome": "Motorista Dois"}');
update public.perfis set ativo = true;
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values ('49000201|201', -12.10, -37.05, '00000000-0000-0000-0000-0000000000a1');
insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values
  ('49000201|201', '49000201|201|entrada teste', -12.1005, -37.05, 5, '00000000-0000-0000-0000-0000000000a1', current_date - 3);
SQL
# a primeira segura a transação aberta por 3 s depois de inserir; a segunda insere no meio desse tempo
psql -c "begin; insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values ('49000201|201', '49000201|201|entrada teste', -12.10052, -37.05, 5, '00000000-0000-0000-0000-0000000000b1', current_date); select pg_sleep(3); commit;" > /dev/null &
um=$!
sleep 1
psql -c "begin; insert into public.observacoes (chave_lugar, chave_entrada, lat, lng, precisao_m, motorista_id, dia) values ('49000201|201', '49000201|201|entrada teste', -12.10048, -37.05, 5, '00000000-0000-0000-0000-0000000000b2', current_date); commit;" > /dev/null &
dois=$!
wait $um
wait $dois
psql <<'SQL'
do $$
declare n int; passagens int;
begin
  select count(*) into passagens from public.observacoes where chave_entrada = '49000201|201|entrada teste';
  assert passagens = 3, format('as três passagens entraram: %s', passagens);
  select count(*) into n from public.portas_separadas where chave_entrada = '49000201|201|entrada teste';
  assert n = 1, format('duas ao mesmo tempo, uma separação só: %s', n);
end $$;
SQL

# 3. A 046 de novo, com dados gravados: nada se perde nem duplica, e o gatilho continua um só.
psql < "$raiz/supabase/046_separar_sozinho.sql" >> "$log" 2>&1
psql <<'SQL'
do $$
declare n int; gatilhos int; passagens int;
begin
  select count(*) into n from public.portas_separadas;
  assert n = 1, format('a separação gravada fica: %s', n);
  select count(*) into passagens from public.observacoes where chave_entrada is not null;
  assert passagens = 3, format('a chave da entrada das passagens fica: %s', passagens);
  select count(*) into gatilhos from pg_trigger where tgname = 'separar_sozinho' and not tgisinternal;
  assert gatilhos = 1, format('um gatilho só: %s', gatilhos);
end $$;
\echo 'TUDO CERTO: 046, duas ao mesmo tempo e de novo'
SQL
