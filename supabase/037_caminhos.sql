-- O caminho gravado vai para a nuvem (dono, 05/12: "gravando a rota ... parece que não serve de nada, não mapeamos
-- melhor, várias ruas que entramos não ganham desenho no mapa"). O Teste do caminho (24/11) guardava tudo só no
-- celular. Agora, com a chave "gravando" ligada e com uma rota aberta, o celular manda os pontos em blocos de até
-- uma hora. Cruzando os caminhos de dias e motoristas diferentes com as ruas do OpenStreetMap, aparecem as ruas
-- onde eles rodam e que o mapa não tem. A ferramenta que faz esse cruzamento ainda vai ser escrita.
--
-- Nada da entrega vai junto: nem endereço, nem cliente, nem parada. Cada ponto é [lat, lng, instante em ms,
-- precisão em m], um a cada 10 s andando ou a cada minuto parado. A fila do celular entrega pelo menos uma vez: o
-- bloco vem com um id feito no celular, e o repetido não entra de novo. Quem mandou o banco põe sozinho.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.caminhos (
  id bigint generated always as identity primary key,
  id_cliente text not null check (length(id_cliente) between 8 and 80),
  inicio timestamptz not null,
  fim timestamptz not null,
  pontos jsonb not null check (jsonb_typeof(pontos) = 'array' and jsonb_array_length(pontos) between 1 and 400),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now(),
  unique (motorista_id, id_cliente)
);
create index if not exists caminhos_inicio on public.caminhos (inicio desc);

alter table public.caminhos enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pela função abaixo, que confere quem é.
revoke all on public.caminhos from anon, authenticated;

-- Mandar um bloco do caminho. O repetido (mesmo id do celular, mesma conta) não entra de novo.
create or replace function public.registrar_caminho(id_cliente_ text, pontos_ jsonb)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  if jsonb_typeof(pontos_) <> 'array' or jsonb_array_length(pontos_) = 0 then
    raise exception 'caminho vazio';
  end if;
  insert into public.caminhos (id_cliente, inicio, fim, pontos, motorista_id)
  values (id_cliente_,
          to_timestamp((pontos_ -> 0 ->> 2)::double precision / 1000),
          to_timestamp((pontos_ -> -1 ->> 2)::double precision / 1000),
          pontos_, auth.uid())
  on conflict (motorista_id, id_cliente) do nothing;
end $$;

revoke all on function public.registrar_caminho(text, jsonb) from public, anon;
grant execute on function public.registrar_caminho(text, jsonb) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga os caminhos junto.
-- drop function if exists public.registrar_caminho(text, jsonb);
-- drop table if exists public.caminhos;
