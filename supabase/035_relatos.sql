-- Relatos dos motoristas: dúvidas e problemas mandados pelo app (dono, 30/11: "pensar em uma forma de os
-- entregadores mandarem dúvidas ou bugs"). Aparecem no Admin, e quem cuida do app lê daqui.
--
-- O texto é do motorista, até 1000 letras; o banco recusa o que parece telefone (8 dígitos ou mais
-- seguidos, com espaço, ponto, traço ou parênteses no meio), como no comentário (034): o relato fala do
-- app, não do cliente. O contexto é o que o app junta sozinho (versão, tela, GPS sem a posição, rota) e
-- não tem endereço nem coordenada.
--
-- A fila do celular entrega pelo menos uma vez: o relato vem com um id feito no celular, e o repetido
-- não entra de novo. Quem mandou e quando o banco põe sozinho.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.relatos (
  id bigint generated always as identity primary key,
  id_cliente text not null unique check (length(id_cliente) between 8 and 80),
  texto text not null check (char_length(texto) between 1 and 1000 and texto !~ '([0-9][ .()-]*){8,}'),
  contexto jsonb not null default '{}'::jsonb check (pg_column_size(contexto) <= 4000),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now(),
  resolvido boolean not null default false
);

alter table public.relatos enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pelas funções abaixo, que checam quem é.
revoke all on public.relatos from anon, authenticated;

-- Mandar um relato. O repetido (mesmo id do celular) não entra de novo.
create or replace function public.relatar(id_cliente_ text, texto_ text, contexto_ jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  insert into public.relatos (id_cliente, texto, contexto, motorista_id)
  values (id_cliente_, trim(texto_), coalesce(contexto_, '{}'::jsonb), auth.uid())
  on conflict (id_cliente) do nothing;
end $$;

revoke all on function public.relatar(text, text, jsonb) from public, anon;
grant execute on function public.relatar(text, text, jsonb) to authenticated;

-- Os relatos dos últimos dias, para quem administra, com o nome de quem mandou.
create or replace function public.relatos_recentes(dias int)
returns table (id bigint, texto text, contexto jsonb, quando timestamptz, motorista text, resolvido boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra lê os relatos';
  end if;
  return query
    select r.id, r.texto, r.contexto, r.criado_em, p.nome, r.resolvido
    from public.relatos r join public.perfis p on p.id = r.motorista_id
    where r.criado_em >= now() - make_interval(days => least(greatest(dias, 1), 90))
    order by r.resolvido, r.criado_em desc;
end $$;

revoke all on function public.relatos_recentes(int) from public, anon;
grant execute on function public.relatos_recentes(int) to authenticated;

-- Marcar como resolvido (ou voltar), para quem administra.
create or replace function public.marcar_relato(id_ bigint, resolvido_ boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra marca os relatos';
  end if;
  update public.relatos set resolvido = resolvido_ where id = id_;
end $$;

revoke all on function public.marcar_relato(bigint, boolean) from public, anon;
grant execute on function public.marcar_relato(bigint, boolean) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga os relatos junto.
-- drop function if exists public.marcar_relato(bigint, boolean);
-- drop function if exists public.relatos_recentes(int);
-- drop function if exists public.relatar(text, text, jsonb);
-- drop table if exists public.relatos;
