-- Restaurar o backup com os ids de antes (levantamento de 26/12, aprovado pelo dono depois da 048 validada).
--
-- As tabelas com id numérico usam `generated always`: o banco recusa o id que vem de fora, e o `npm run restaurar`
-- mandava as linhas sem ele. No banco restaurado tudo era renumerado, e o que guarda o id de outra linha deixava de
-- achar a sua: a lixeira (a linha apagada inteira, com o id) e as portas separadas (os ids das passagens). O Devolver
-- de um banco restaurado não devolvia nada (a 048 faz pelo menos ele não perder o registro).
--
-- `restaurar_linhas` insere com o id original, numa lista fechada de tabelas, e acerta a numeração depois, para a
-- próxima marca não repetir um número já usado. Só a chave de serviço a chama: quem entra pelo app não pode escrever
-- id escolhido nem desligar gatilho.
--
-- Restaurar é copiar, não repetir os eventos: os gatilhos de inserção da tabela ficam desligados só durante a
-- inserção, na mesma transação (o `alter table` trava a tabela até o fim, e ninguém de fora a vê sem gatilho). Sem
-- isso, o gatilho da 046 separaria entradas que a produção nunca separou, porque na restauração as portas
-- confirmadas já estão todas lá antes das passagens.
--
-- As colunas são as que a linha do backup traz, e que a tabela ainda tem: um backup de antes de uma coluna nova deixa
-- o padrão dela, como o POST de antes fazia.
--
-- Rodar uma vez em SQL Editor > New query > Run, no banco que vai receber o backup (o banco-inteiro.sql já a traz).
-- Pode rodar de novo sem medo.

create or replace function public.restaurar_linhas(tabela_ text, linhas jsonb)
returns int
language plpgsql security definer set search_path = public as $$
declare
  chaves text[];
  colunas text;
  k int;
  n int := 0;
  alvo text;
  sequencia text;
  maior bigint;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'só a chave de serviço restaura';
  end if;
  if tabela_ is null or tabela_ not in ('correcoes', 'observacoes', 'ruas', 'lugares', 'reclamacoes', 'comerciais',
      'comentarios', 'relatos', 'desvios', 'caminhos', 'lixeira', 'so_hoje', 'entradas', 'portas_separadas',
      'erros_do_celular') then
    raise exception 'não restauro %', tabela_;
  end if;
  if jsonb_typeof(linhas) is distinct from 'array' or jsonb_array_length(linhas) = 0 then
    return 0;
  end if;
  execute format('alter table public.%I disable trigger user', tabela_);
  -- um insert por conjunto de colunas: a coluna que a linha não traz fica com o padrão, e não com nulo
  for chaves in select distinct array(select jsonb_object_keys(e) order by 1) from jsonb_array_elements(linhas) e loop
    if not ('id' = any(chaves)) then
      raise exception 'a linha de % não traz o id', tabela_;
    end if;
    select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position) into colunas
      from information_schema.columns c
     where c.table_schema = 'public' and c.table_name = tabela_ and c.is_generated = 'NEVER' and c.column_name = any(chaves);
    execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_recordset(null::public.%I,
                      (select jsonb_agg(e) from jsonb_array_elements($1) e where array(select jsonb_object_keys(e) order by 1) = $2))
                    on conflict do nothing', tabela_, colunas, colunas, tabela_) using linhas, chaves;
    get diagnostics k = row_count;
    n := n + k;
  end loop;
  execute format('alter table public.%I enable trigger user', tabela_);
  -- A numeração vai até o maior id em uso, e nunca para trás: um número que a sequência já deu pode ser de uma linha
  -- apagada. As marcas e passagens da lixeira contam como em uso: a última marca apagada costuma ter o maior id, e a
  -- marca nova que pegasse o número dela faria o Devolver não ter onde pôr a linha. A lixeira chega depois das marcas
  -- e passagens, e por isso acerta as duas também.
  foreach alvo in array case when tabela_ = 'lixeira' then array['lixeira', 'correcoes', 'observacoes'] else array[tabela_] end loop
    sequencia := pg_get_serial_sequence('public.' || alvo, 'id');
    execute format('select max(id) from public.%I', alvo) into maior;
    if alvo in ('correcoes', 'observacoes') then
      select greatest(maior, max((x ->> 'id')::bigint)) into maior
        from public.lixeira l cross join jsonb_array_elements(l.linhas) x where l.tabela = alvo;
    end if;
    select greatest(maior, s.last_value) into maior from pg_sequences s
     where format('%I.%I', s.schemaname, s.sequencename) = sequencia;
    if maior is not null then
      perform setval(sequencia, maior);
    end if;
  end loop;
  return n;
end $$;

revoke all on function public.restaurar_linhas(text, jsonb) from public, anon, authenticated;
grant execute on function public.restaurar_linhas(text, jsonb) to service_role;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode.
-- drop function if exists public.restaurar_linhas(text, jsonb);
