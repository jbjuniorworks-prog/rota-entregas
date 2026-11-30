-- Os desvios da linha do app (dono, 30/11: "temos que ensinar com o que estamos rodando"; "obras nas ruas,
-- ficam inacessíveis, temos que pegar caminhos absurdos"). Cada vez que o motorista larga a linha até a
-- próxima e o app refaz o caminho, o celular manda o trecho da linha que ele evitou (uns 300 m a partir de
-- onde saiu) e o caminho que ele fez no lugar. Muitos desvios no mesmo trecho, de dias e motoristas
-- diferentes: ali tem obra, rua fechada ou coisa pior, e o app aprende a evitar.
--
-- Nada da entrega vai junto: nem endereço, nem cliente, nem a parada. Os dois caminhos são listas de
-- [lat, lng], até 60 pontos cada. A fila do celular entrega pelo menos uma vez: o desvio vem com um id feito
-- no celular, e o repetido não entra de novo. Quem mandou e quando o banco põe sozinho.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.desvios (
  id bigint generated always as identity primary key,
  id_cliente text not null unique check (length(id_cliente) between 8 and 80),
  quando timestamptz not null,
  evitado jsonb not null check (jsonb_typeof(evitado) = 'array' and jsonb_array_length(evitado) between 2 and 60),
  feito jsonb not null check (jsonb_typeof(feito) = 'array' and jsonb_array_length(feito) between 1 and 60),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
create index if not exists desvios_quando on public.desvios (quando desc);

alter table public.desvios enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pelas funções abaixo, que checam quem é.
revoke all on public.desvios from anon, authenticated;

-- Mandar um desvio. O repetido (mesmo id do celular) não entra de novo.
create or replace function public.registrar_desvio(id_cliente_ text, quando_ timestamptz, evitado_ jsonb, feito_ jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  insert into public.desvios (id_cliente, quando, evitado, feito, motorista_id)
  values (id_cliente_, quando_, evitado_, feito_, auth.uid())
  on conflict (id_cliente) do nothing;
end $$;

revoke all on function public.registrar_desvio(text, timestamptz, jsonb, jsonb) from public, anon;
grant execute on function public.registrar_desvio(text, timestamptz, jsonb, jsonb) to authenticated;

-- Os desvios dos últimos dias, para quem administra (e para a medição que decide o próximo passo).
create or replace function public.desvios_recentes(dias int)
returns table (id bigint, quando timestamptz, evitado jsonb, feito jsonb, motorista text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra lê os desvios';
  end if;
  return query
    select d.id, d.quando, d.evitado, d.feito, p.nome
    from public.desvios d join public.perfis p on p.id = d.motorista_id
    where d.quando >= now() - make_interval(days => least(greatest(dias, 1), 90))
    order by d.quando desc;
end $$;

revoke all on function public.desvios_recentes(int) from public, anon;
grant execute on function public.desvios_recentes(int) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga os desvios junto.
-- drop function if exists public.desvios_recentes(int);
-- drop function if exists public.registrar_desvio(text, timestamptz, jsonb, jsonb);
-- drop table if exists public.desvios;
