-- A entrada da porta (dono, 15/12, com o print da Rua Josefina Leite 22: "sempre pela rua K, mas é por cima, aí é uma
-- puta volta"; "ESTAMOS RODANDO COM A GRAVAÇÃO LIGADA pra isso"). O serviço de ruas leva até o ponto de rua mais perto
-- da porta. Quando a casa fica longe de qualquer rua do mapa, esse ponto pode ser uma rua sem passagem: ali, a Rua K,
-- a 88 m da porta. O caminho gravado de 14/12 mostra ele chegando na Rua K, voltando pela Rua N, entrando pela Josefina
-- Leite e fazendo os últimos 100 m fora de qualquer rua do mapa: uns 1,4 km a mais.
--
-- Agora, no Entreguei, o celular olha os últimos minutos que ele rodou. Se ele chegou à porta por outro lado que não
-- o fim da linha do app, manda o trecho do caminho dele até a porta: o primeiro ponto é a entrada (numa rua que ele
-- rodou), o último fica na porta. Na próxima vez, a linha vai até a entrada e segue o trecho até a porta. Nada da
-- entrega vai junto além da chave do lugar: nem cliente, nem pacote. Vale a mais nova de cada lugar.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo. Rode ANTES de publicar o app que manda
-- as entradas: sem a função, o envio é descartado calado e a entrada daquele dia se perde.

create table if not exists public.entradas (
  id bigint generated always as identity primary key,
  id_cliente text not null unique check (length(id_cliente) between 8 and 80),
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  -- [[lat, lng], ...]: da entrada até a porta
  trecho jsonb not null check (jsonb_typeof(trecho) = 'array' and jsonb_array_length(trecho) between 2 and 60),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
create index if not exists entradas_lugar on public.entradas (chave_lugar, criado_em desc);

alter table public.entradas enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pelas funções abaixo, que conferem quem é.
revoke all on public.entradas from anon, authenticated;

-- Mandar uma entrada. A repetida (mesmo id do celular) não entra de novo: a fila entrega pelo menos uma vez.
create or replace function public.registrar_entrada(id_cliente_ text, chave_lugar_ text, trecho_ jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  insert into public.entradas (id_cliente, chave_lugar, trecho, motorista_id)
  values (id_cliente_, chave_lugar_, trecho_, auth.uid())
  on conflict (id_cliente) do nothing;
end $$;

revoke all on function public.registrar_entrada(text, text, jsonb) from public, anon;
grant execute on function public.registrar_entrada(text, text, jsonb) to authenticated;

-- A entrada mais nova de cada lugar, de motorista ativo.
create or replace function public.entradas_dos_lugares(chaves text[])
returns table (chave_lugar text, trecho jsonb, quando timestamptz)
language sql stable security definer set search_path = public as $$
  select distinct on (e.chave_lugar) e.chave_lugar, e.trecho, e.criado_em
  from public.entradas e
  join public.perfis p on p.id = e.motorista_id and p.ativo
  where e.chave_lugar = any (chaves) and public.eh_ativo() and cardinality(chaves) <= 500
  order by e.chave_lugar, e.criado_em desc;
$$;

revoke all on function public.entradas_dos_lugares(text[]) from public, anon;
grant execute on function public.entradas_dos_lugares(text[]) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga as entradas junto.
-- drop function if exists public.entradas_dos_lugares(text[]);
-- drop function if exists public.registrar_entrada(text, text, jsonb);
-- drop table if exists public.entradas;
