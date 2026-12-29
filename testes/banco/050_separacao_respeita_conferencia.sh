# Parte do teste da 050 que um arquivo .sql sozinho não faz (dono, 28/12: "não perca o teste de concorrência da 046").
# Roda pelo ferramentas/testar-banco.sh, que dá a função `psql` e a variável `raiz`.
# Migração: 050_separacao_respeita_conferencia.sql

# 1. As regras da 050, numa transação desfeita no fim.
psql < "$raiz/testes/banco/050_separacao_respeita_conferencia.sql"

# 2. As regras da 046 com o gatilho da 050: os 18 casos reais separam, os outros não, o Juntar funciona. A conta
# nova nasce em conferência, e a 046 não olhava isso: aqui os motoristas dela saem da conferência, como os de hoje.
sed "s/^update public.perfis set ativo = true;/update public.perfis set ativo = true, conferir = false;/" \
  "$raiz/testes/banco/046_separar_sozinho.sql" | psql

# 3. Duas entregas ao mesmo tempo, de dois celulares, cada uma completando o par com a mesma entrega de antes: uma
# separação só. Gravado de verdade, para as duas conexões verem. Os mesmos dados do teste da 046.
psql <<'SQL'
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'dois@teste.invalid', '{"nome": "Motorista Dois"}');
update public.perfis set ativo = true, conferir = false;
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

# 4. A 050 de novo, com dados gravados: a separação fica, o gatilho continua um só, e é o da 050.
psql < "$raiz/supabase/050_separacao_respeita_conferencia.sql" >> "$log" 2>&1
psql <<'SQL'
do $$
declare n int; gatilhos int;
begin
  select count(*) into n from public.portas_separadas;
  assert n = 1, format('a separação gravada fica: %s', n);
  select count(*) into gatilhos from pg_trigger where tgname = 'separar_sozinho' and not tgisinternal;
  assert gatilhos = 1, format('um gatilho só: %s', gatilhos);
  assert position('separa_pelas_passagens' in pg_get_functiondef('public.separar_sozinho()'::regprocedure)) > 0,
    'o gatilho é o da 050';
end $$;
\echo 'TUDO CERTO: 050, a 046 com o gatilho novo, duas ao mesmo tempo e de novo'
SQL
