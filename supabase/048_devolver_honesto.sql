-- O Devolver da lixeira (039) que não perde o que não voltou (levantamento de 26/12, dono: "o registro da lixeira só
-- sai se todas as linhas voltarem").
--
-- A 039 apagava o registro da lixeira depois de tentar pôr as linhas de volta, tivessem elas entrado ou não. Uma
-- passagem não entra quando o mesmo motorista já tem outra no mesmo lugar e dia (observacoes_por_dia), e uma marca não
-- entra quando o id dela já é de outra linha (num banco restaurado, que renumera). Nos dois casos a linha sumia de
-- vez, e o Admin dizia "Devolvida" no Desfazer de 15 s. Pior: o passo que repõe `pendente` e `disputa` casava pelo id,
-- e no banco restaurado escrevia os valores da linha apagada por cima da outra linha que tinha aquele id.
--
-- Agora o registro só sai quando todas voltam. Quando volta parte, ele fica só com as que não voltaram, para o
-- Devolver de novo não contar duas vezes a que já entrou. `pendente`, `disputa` e `recusada` só são repostos nas
-- linhas que esta chamada inseriu. A função devolve, como antes, quantas voltaram; quantas ficaram o Admin lê no
-- próprio registro.
--
-- Medido em 26/12, só leitura: os 6 registros da lixeira de produção são marcas, e os 6 voltariam inteiros. O defeito
-- ainda não tinha perdido nada.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create or replace function public.devolver_da_lixeira(lixo bigint)
returns int
language plpgsql security definer set search_path = public as $$
declare
  l public.lixeira;
  voltaram bigint[];
begin
  if not public.eh_admin() then
    raise exception 'só quem administra devolve';
  end if;
  -- trava o registro: dois toques em Devolver ao mesmo tempo não tentam a mesma volta duas vezes
  select * into l from public.lixeira where id = lixo for update;
  if not found then
    return 0;
  end if;
  if l.tabela = 'correcoes' then
    with x as (
      insert into public.correcoes overriding system value
        select * from jsonb_populate_recordset(null::public.correcoes, l.linhas) on conflict do nothing
        returning id)
    select coalesce(array_agg(id), '{}') into voltaram from x;
    update public.correcoes c set pendente = x.pendente, disputa = x.disputa
      from jsonb_populate_recordset(null::public.correcoes, l.linhas) x where c.id = x.id and c.id = any(voltaram);
  else
    -- a passagem do mesmo motorista no mesmo dia que chegou depois fica: a de volta não entra (observacoes_por_dia)
    with x as (
      insert into public.observacoes overriding system value
        select * from jsonb_populate_recordset(null::public.observacoes, l.linhas) on conflict do nothing
        returning id)
    select coalesce(array_agg(id), '{}') into voltaram from x;
    update public.observacoes o set pendente = x.pendente, recusada = x.recusada, disputa = x.disputa
      from jsonb_populate_recordset(null::public.observacoes, l.linhas) x where o.id = x.id and o.id = any(voltaram);
  end if;
  if cardinality(voltaram) = jsonb_array_length(l.linhas) then
    delete from public.lixeira where id = lixo;
  elsif cardinality(voltaram) > 0 then
    update public.lixeira set linhas = (
      select jsonb_agg(e) from jsonb_array_elements(l.linhas) e where not (e ->> 'id')::bigint = any(voltaram))
    where id = lixo;
  end if;
  return cardinality(voltaram);
end $$;

revoke all on function public.devolver_da_lixeira(bigint) from public, anon;
grant execute on function public.devolver_da_lixeira(bigint) to authenticated;

-- Para desfazer: rodar de novo a função da 039 (supabase/039_apagar_com_volta.sql, só o bloco do devolver_da_lixeira).
