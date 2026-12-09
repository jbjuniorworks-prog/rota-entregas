-- "Só esta entrega, hoje" (dono, 09/12: "uma cliente me mandou a localização do trabalho dela, como faríamos pra ter
-- um endereço alternativo?"). Levar o pino para longe da porta verificada gravava ali a porta do endereço, e o próximo
-- pacote da casa ia para o trabalho. Agora, a 300 m ou mais dela, o celular pergunta se é só esta entrega, hoje, ou se
-- a porta mudou. O "só hoje" não grava porta: ele vem para cá, para medir nas próximas semanas quantas vezes por semana
-- acontece e se a mesma casa ou o mesmo apartamento pede de novo. Se pedir, aí entra a tabela de lugares alternativos.
--
-- Vai a chave do endereço (CEP|número|complemento, a mesma das portas), a da unidade (CEP|número|bloco|unidade, de
-- logica/texto.ts; vazia quando o endereço não diz de quem é) e a distância até a porta. Nada do cliente, nem o ponto
-- novo. A fila do celular entrega pelo menos uma vez: o id feito no celular não entra de novo. Quem mandou o banco põe.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo. Antes de rodar, o celular descarta o
-- envio calado: a pergunta e o "só hoje" funcionam igual, só a contagem se perde.

create table if not exists public.so_hoje (
  id bigint generated always as identity primary key,
  id_cliente text not null unique check (length(id_cliente) between 8 and 80),
  chave_lugar text not null check (length(chave_lugar) between 1 and 300),
  chave_unidade text check (length(chave_unidade) <= 120),
  metros int not null check (metros between 0 and 1000000),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
create index if not exists so_hoje_criado on public.so_hoje (criado_em desc);

alter table public.so_hoje enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pela função abaixo, que confere quem é.
revoke all on public.so_hoje from anon, authenticated;

create or replace function public.registrar_so_hoje(id_cliente_ text, chave_lugar_ text, chave_unidade_ text, metros_ int)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  insert into public.so_hoje (id_cliente, chave_lugar, chave_unidade, metros, motorista_id)
  values (id_cliente_, chave_lugar_, nullif(chave_unidade_, ''), metros_, auth.uid())
  on conflict (id_cliente) do nothing;
end $$;

revoke all on function public.registrar_so_hoje(text, text, text, int) from public, anon;
grant execute on function public.registrar_so_hoje(text, text, text, int) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode. Apaga a contagem.
-- drop function if exists public.registrar_so_hoje(text, text, text, int);
-- drop table if exists public.so_hoje;
