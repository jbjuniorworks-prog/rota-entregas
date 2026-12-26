-- Teste da 049 num Postgres descartável com o banco-inteiro.sql: a linha restaurada fica com o id de antes, a próxima
-- inserção não repete número, só a chave de serviço restaura e só nas tabelas da lista, e o gatilho da 046 não separa
-- na restauração o que a produção nunca separou.
--
-- Rodar: ferramentas/testar-banco.sh testes/banco/049_restaurar_com_ids.sql
-- Migração: 049_restaurar_com_ids.sql
\set ON_ERROR_STOP on
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@teste.invalid', '{"nome": "Admin Teste"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'um@teste.invalid', '{"nome": "Motorista Um"}');
update public.perfis set ativo = true;
update public.perfis set papel = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
-- a porta confirmada do 201 (marca de quem administra), como no teste da 046
insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values ('49000201|201', -12.10, -37.05, '00000000-0000-0000-0000-0000000000a1');

create function pg_temp.como(papel text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000a1', 'role', papel)::text, true),
         set_config('request.jwt.claim.role', papel, true);
$$;
create temp table resposta (nome text primary key, n int);
grant all on resposta to authenticated, service_role;

-- 1. Quem entra pelo app não restaura: nem a conta logada, nem a chave de serviço sem o papel dela
set local role authenticated;
select pg_temp.como('authenticated');
do $$
begin
  perform public.restaurar_linhas('correcoes', '[{"id": 900, "chave_lugar": "49000201|900", "lat": -12.2, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1"}]');
  raise exception 'FALHOU 1: a conta logada restaurou';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  -- recusada pela permissão (o revoke), não só pela checagem de papel de dentro
  if sqlstate <> '42501' then raise exception 'FALHOU 1b: a conta logada chegou a rodar a função (%: %)', sqlstate, sqlerrm; end if;
end $$;
reset role;
set local role service_role;
select pg_temp.como('authenticated');
do $$
begin
  perform public.restaurar_linhas('correcoes', '[{"id": 900, "chave_lugar": "49000201|900", "lat": -12.2, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1"}]');
  raise exception 'FALHOU 2: restaurou sem o papel da chave de serviço';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
end $$;

-- 2. Fora da lista não restaura: uma rota que entraria se a função aceitasse a tabela
select pg_temp.como('service_role');
do $$
begin
  perform public.restaurar_linhas('rotas', '[{"id": "00000000-0000-0000-0000-00000000f001", "motorista_id": "00000000-0000-0000-0000-0000000000b1", "dia": "2026-12-20", "arquivo": "x.xlsx"}]');
  raise exception 'FALHOU 3: restaurou numa tabela fora da lista';
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  if sqlerrm not like 'não restauro%' then raise exception 'FALHOU 3b: a tabela fora da lista deu outro erro (%)', sqlerrm; end if;
end $$;

-- 3. As marcas voltam com o id de antes; uma linha sem a coluna nova fica com o padrão dela
insert into resposta select 'marcas', public.restaurar_linhas('correcoes', '[
  {"id": 900, "chave_lugar": "49000201|900", "lat": -12.2, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1", "pendente": true, "disputa": true, "criado_em": "2026-12-01T10:00:00Z"},
  {"id": 905, "chave_lugar": "49000201|905", "lat": -12.21, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1"}]');
-- de novo, o mesmo backup: nada entra duas vezes, e não dá erro
insert into resposta select 'marcas de novo', public.restaurar_linhas('correcoes', '[
  {"id": 900, "chave_lugar": "49000201|900", "lat": -12.2, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1"}]');

-- 4. Duas passagens da entrada do 201 em dias diferentes, longe da porta e perto uma da outra: na produção, a 046
-- separaria. Restauradas, não separam: o que a produção fez com elas vem na tabela portas_separadas do backup.
insert into resposta select 'passagens', public.restaurar_linhas('observacoes', '[
  {"id": 700, "chave_lugar": "49000201|201", "chave_entrada": "49000201|201|entrada teste", "lat": -12.1005, "lng": -37.05, "precisao_m": 5, "motorista_id": "00000000-0000-0000-0000-0000000000b1", "dia": "2026-12-20"},
  {"id": 701, "chave_lugar": "49000201|201", "chave_entrada": "49000201|201|entrada teste", "lat": -12.10052, "lng": -37.05, "precisao_m": 5, "motorista_id": "00000000-0000-0000-0000-0000000000b1", "dia": "2026-12-23"}]');
reset role;

do $$
declare c public.correcoes; proxima bigint;
begin
  if (select n from resposta where nome = 'marcas') <> 2 then raise exception 'FALHOU 4: entraram % das 2 marcas', (select n from resposta where nome = 'marcas'); end if;
  if (select n from resposta where nome = 'marcas de novo') <> 0 then raise exception 'FALHOU 5: a mesma marca entrou duas vezes'; end if;
  select * into c from public.correcoes where id = 900;
  if not found or c.chave_lugar <> '49000201|900' then raise exception 'FALHOU 6: a marca não voltou com o id 900'; end if;
  if not c.pendente or not c.disputa or c.criado_em <> '2026-12-01T10:00:00Z' then
    raise exception 'FALHOU 7: a marca voltou com pendente %, disputa %, criado_em %, e não como era', c.pendente, c.disputa, c.criado_em;
  end if;
  if (select pendente from public.correcoes where id = 905) is distinct from false then
    raise exception 'FALHOU 8: a linha sem a coluna pendente não ficou com o padrão';
  end if;
  -- a próxima marca, gravada como o app grava, não pega um número já usado
  insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values ('49000201|910', -12.22, -37.1, '00000000-0000-0000-0000-0000000000b1')
    returning id into proxima;
  if proxima <= 905 then raise exception 'FALHOU 9: a marca nova pegou o id %, que não passa do maior restaurado (905)', proxima; end if;
  if (select array_agg(id order by id) from public.observacoes where chave_lugar = '49000201|201') is distinct from array[700, 701]::bigint[] then
    raise exception 'FALHOU 10: as passagens não voltaram com os ids 700 e 701';
  end if;
  if exists (select 1 from public.portas_separadas where chave_entrada = '49000201|201|entrada teste') then
    raise exception 'FALHOU 11: a restauração separou a entrada, que a produção não tinha separado';
  end if;
  if exists (select 1 from pg_trigger where tgrelid = 'public.observacoes'::regclass and not tgisinternal and tgenabled <> 'O') then
    raise exception 'FALHOU 12: os gatilhos das passagens ficaram desligados depois da restauração';
  end if;
end $$;

-- 5. A marca apagada da lixeira tem um id maior que o de todas as marcas vivas (a última apagada): a marca nova não pode
-- pegar o número dela, senão o Devolver não tem onde pôr a linha
set local role service_role;
select pg_temp.como('service_role');
select public.restaurar_linhas('lixeira', '[{"id": 30, "tabela": "correcoes", "apagado_por": "00000000-0000-0000-0000-0000000000a1", "apagado_em": "2026-12-24T10:00:00Z",
  "linhas": [{"id": 950, "chave_lugar": "49000201|950", "lat": -12.3, "lng": -37.1, "motorista_id": "00000000-0000-0000-0000-0000000000b1", "criado_em": "2026-12-23T10:00:00Z"}]}]');
reset role;
do $$
declare proxima bigint;
begin
  insert into public.correcoes (chave_lugar, lat, lng, motorista_id) values ('49000201|911', -12.23, -37.1, '00000000-0000-0000-0000-0000000000b1')
    returning id into proxima;
  if proxima <= 950 then raise exception 'FALHOU 13: a marca nova pegou o id %, e a marca 950 da lixeira não teria onde voltar', proxima; end if;
end $$;

-- 6. A numeração não volta: o destino que já tinha dado números altos (a linha foi apagada depois) continua dali
insert into public.comentarios (chave_lugar, texto, motorista_id) values ('49000201|201', 'apagado depois', '00000000-0000-0000-0000-0000000000b1');
select setval(pg_get_serial_sequence('public.comentarios', 'id'), 5000);
delete from public.comentarios;
set local role service_role;
select pg_temp.como('service_role');
select public.restaurar_linhas('comentarios', '[{"id": 10, "chave_lugar": "49000201|202", "texto": "do backup", "motorista_id": "00000000-0000-0000-0000-0000000000b1"}]');
reset role;
do $$
declare proxima bigint;
begin
  insert into public.comentarios (chave_lugar, texto, motorista_id) values ('49000201|203', 'novo', '00000000-0000-0000-0000-0000000000b1')
    returning id into proxima;
  if proxima <= 5000 then raise exception 'FALHOU 14: a numeração voltou para trás: o comentário novo pegou o id %, já dado antes', proxima; end if;
end $$;

\echo 'OK: 049, a restauração mantém os ids'
rollback;
