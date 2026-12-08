-- Apagar com volta pelo Admin (dono, 07/12: "quero poder fazer tudo que você pode fazer por lá"). Quando eu apagava uma
-- marca ou uma passagem errada por script, guardava antes a linha num arquivo, para poder pôr de volta. O Admin só
-- apagava a marca, e sem volta: um toque errado perdia a porta de um motorista.
--
-- `apagar_com_volta` tira as linhas e guarda cada uma, inteira, na `lixeira`. `devolver_da_lixeira` põe de volta com
-- o mesmo id, a mesma data e o mesmo motorista. O gatilho da 022 recalcula `pendente` e `disputa` ao inserir; a
-- função repõe os valores que a linha tinha, para a volta ser a linha de antes e não uma marca nova.
--
-- Só quem administra, e só marcas (correcoes) e passagens do GPS (observacoes). A lixeira não se apaga sozinha: é
-- pequena (uma linha por toque em Apagar) e é o registro do que o Admin tirou.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.lixeira (
  id bigint generated always as identity primary key,
  tabela text not null check (tabela in ('correcoes', 'observacoes')),
  linhas jsonb not null,
  apagado_por uuid not null default auth.uid() references public.perfis (id),
  apagado_em timestamptz not null default now()
);

alter table public.lixeira enable row level security;
revoke all on public.lixeira from anon, authenticated;
grant select on public.lixeira to authenticated;
drop policy if exists lixeira_ver on public.lixeira;
create policy lixeira_ver on public.lixeira for select to authenticated using (public.eh_admin());

create or replace function public.apagar_com_volta(tabela_ text, ids bigint[])
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  lixo bigint;
  apagadas jsonb;
begin
  if not public.eh_admin() then
    raise exception 'só quem administra apaga';
  end if;
  if tabela_ = 'correcoes' then
    with x as (delete from public.correcoes where id = any(ids) returning *) select jsonb_agg(to_jsonb(x)) into apagadas from x;
  elsif tabela_ = 'observacoes' then
    with x as (delete from public.observacoes where id = any(ids) returning *) select jsonb_agg(to_jsonb(x)) into apagadas from x;
  else
    raise exception 'não apago de %', tabela_;
  end if;
  if apagadas is null then
    return null;
  end if;
  insert into public.lixeira (tabela, linhas) values (tabela_, apagadas) returning id into lixo;
  return lixo;
end $$;

create or replace function public.devolver_da_lixeira(lixo bigint)
returns int
language plpgsql security definer set search_path = public as $$
declare
  l public.lixeira;
  n int;
begin
  if not public.eh_admin() then
    raise exception 'só quem administra devolve';
  end if;
  select * into l from public.lixeira where id = lixo;
  if not found then
    return 0;
  end if;
  if l.tabela = 'correcoes' then
    insert into public.correcoes overriding system value
      select * from jsonb_populate_recordset(null::public.correcoes, l.linhas) on conflict do nothing;
    get diagnostics n = row_count;
    update public.correcoes c set pendente = x.pendente, disputa = x.disputa
      from jsonb_populate_recordset(null::public.correcoes, l.linhas) x where c.id = x.id;
  else
    -- a passagem do mesmo motorista no mesmo dia que chegou depois fica: a de volta não entra (observacoes_por_dia)
    insert into public.observacoes overriding system value
      select * from jsonb_populate_recordset(null::public.observacoes, l.linhas) on conflict do nothing;
    get diagnostics n = row_count;
    update public.observacoes o set pendente = x.pendente, recusada = x.recusada, disputa = x.disputa
      from jsonb_populate_recordset(null::public.observacoes, l.linhas) x where o.id = x.id;
  end if;
  delete from public.lixeira where id = lixo;
  return n;
end $$;

revoke all on function public.apagar_com_volta(text, bigint[]) from public, anon;
grant execute on function public.apagar_com_volta(text, bigint[]) to authenticated;
revoke all on function public.devolver_da_lixeira(bigint) from public, anon;
grant execute on function public.devolver_da_lixeira(bigint) to authenticated;


-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode.
-- drop function if exists public.devolver_da_lixeira(bigint);
-- drop function if exists public.apagar_com_volta(text, bigint[]);
-- drop table if exists public.lixeira;
