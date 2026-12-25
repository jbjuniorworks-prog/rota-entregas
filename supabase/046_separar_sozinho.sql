-- Separar sozinho a entrada que é entregue duas vezes no mesmo lugar, longe da porta do número (dono, 23/12: "Conta
-- no servidor, sim. Sem isso, dois celulares podem separar a mesma entrada em momentos diferentes e criar pinos
-- duplicados"). Medido em 23/12, de 26/11 a 23/12: nas entregas em porta verificada com complemento, a passagem ficou
-- a mais de 30 m do pino 449 vezes, em 295 entradas; 18 delas voltaram em outro dia ao mesmo ponto. É o caso de dois
-- clientes num número (Chico Mendes 100, Matapoã 42, Rua C 32), que hoje só o Admin separa.
--
-- - `observacoes.chave_entrada`: o celular manda a chave da entrada (CEP|número|complemento) junto da passagem da
--   entrega que tem complemento e não está separada. A chave continua calculada só no celular (texto.ts) e nas
--   ferramentas (chave-rua.mjs): o banco só compara o texto que recebe.
-- - A regra, no gatilho da passagem: a porta do número está verificada; esta passagem e uma anterior da mesma entrada,
--   de dia diferente, estão a até 30 m uma da outra e as duas a mais de 30 m da porta do número. Então a entrada ganha
--   uma porta separada, no meio das duas, em `portas_separadas`: uma linha por entrada, com as duas passagens que a
--   provaram. Estimada, nunca verificada: a porta do número não muda, e nada que já existe é sobrescrito. A entrada
--   que já tem porta própria não é separada.
-- - Uma vez só por entrada: o índice único das ativas segura dois celulares ao mesmo tempo, e a entrada juntada de
--   volta não se separa de novo sozinha.
-- - `portas_separadas(chaves)`: as separações ativas dos números da rota, para o celular separar a entrega ao ler a
--   planilha. `juntar_separada(entrada)`: o botão "Juntar à porta do número", de qualquer motorista ativo; a linha
--   fica, com quem juntou e quando, e é o que se conta.
--
-- Rodar uma vez em SQL Editor > New query > Run, depois da 045. Pode rodar de novo sem medo. Rode ANTES de publicar o
-- app que manda a coluna: sem ela, o banco recusa a passagem e ela fica presa na fila do celular.

alter table public.observacoes add column if not exists chave_entrada text;
alter table public.observacoes drop constraint if exists observacoes_chave_entrada;
alter table public.observacoes add constraint observacoes_chave_entrada
  check (chave_entrada is null or (length(chave_entrada) between 3 and 200 and starts_with(chave_entrada, chave_lugar || '|')));
grant insert (chave_entrada) on public.observacoes to authenticated;

create table if not exists public.portas_separadas (
  id bigint generated always as identity primary key,
  chave_entrada text not null check (length(chave_entrada) between 3 and 200),
  chave_lugar text not null,
  lat double precision not null,
  lng double precision not null,
  passagens bigint[] not null,
  criado_em timestamptz not null default now(),
  juntada_em timestamptz,
  juntada_por uuid references public.perfis (id)
);
-- uma por entrada, ativa ou juntada: a juntada não volta sozinha
create unique index if not exists portas_separadas_entrada on public.portas_separadas (chave_entrada);
create index if not exists portas_separadas_lugar on public.portas_separadas (chave_lugar) where juntada_em is null;

alter table public.portas_separadas enable row level security;
-- ninguém lê nem escreve direto: só pelo gatilho e pelas duas funções abaixo
revoke all on public.portas_separadas from anon, authenticated;

create or replace function public.separar_sozinho() returns trigger
language plpgsql security definer set search_path = public as $$
declare porta record; outra record;
begin
  if new.chave_entrada is null or new.recusada then
    return new;
  end if;
  -- a entrada que já tem porta (separada no Admin, ou entregue separada) ou que já foi separada uma vez fica como está
  if exists (select 1 from public.portas_separadas s where s.chave_entrada = new.chave_entrada)
     or exists (select 1 from public.posicoes_com(array[new.chave_entrada], null)) then
    return new;
  end if;
  select v.lat, v.lng into porta from public.posicoes_com(array[new.chave_lugar], null) v where v.situacao = 'confirmado';
  if not found or public.perto(porta.lat, porta.lng, new.lat, new.lng) then
    return new;
  end if;
  select o.id, o.lat, o.lng into outra from public.observacoes o
   where o.chave_entrada = new.chave_entrada and o.id <> new.id and o.dia <> new.dia and not o.recusada
     and not public.perto(porta.lat, porta.lng, o.lat, o.lng)
     and public.perto(o.lat, o.lng, new.lat, new.lng)
   order by o.id desc limit 1;
  if not found then
    return new;
  end if;
  insert into public.portas_separadas (chave_entrada, chave_lugar, lat, lng, passagens)
  values (new.chave_entrada, new.chave_lugar, (outra.lat + new.lat) / 2, (outra.lng + new.lng) / 2, array[outra.id, new.id])
  on conflict (chave_entrada) do nothing;
  return new;
end $$;
revoke all on function public.separar_sozinho() from public, anon, authenticated;

drop trigger if exists separar_sozinho on public.observacoes;
create trigger separar_sozinho after insert on public.observacoes for each row execute function public.separar_sozinho();

-- As separações ativas dos números ou das entradas pedidas. Não diz quem entregou: só o ponto e a entrada.
create or replace function public.portas_separadas(chaves text[])
returns table (chave_entrada text, chave_lugar text, lat double precision, lng double precision, criado_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  if cardinality(chaves) > 500 then
    raise exception 'chaves demais';
  end if;
  return query select s.chave_entrada, s.chave_lugar, s.lat, s.lng, s.criado_em from public.portas_separadas s
    where (s.chave_lugar = any (chaves) or s.chave_entrada = any (chaves)) and s.juntada_em is null;
end $$;
revoke all on function public.portas_separadas(text[]) from public, anon;
grant execute on function public.portas_separadas(text[]) to authenticated;

-- "Juntar à porta do número": a separação desta entrada sai para todos. Devolve quantas juntou (0 ou 1); de novo, 0.
create or replace function public.juntar_separada(entrada text)
returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  if entrada is null or length(entrada) not between 3 and 200 then
    raise exception 'entrada inválida';
  end if;
  update public.portas_separadas set juntada_em = now(), juntada_por = auth.uid()
   where chave_entrada = entrada and juntada_em is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.juntar_separada(text) from public, anon;
grant execute on function public.juntar_separada(text) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode. O app sem a 046 não
-- manda a coluna nem chama as funções; com a 046 e sem o gatilho, nada se separa sozinho.
-- drop trigger if exists separar_sozinho on public.observacoes;
-- drop function if exists public.juntar_separada(text);
-- drop function if exists public.portas_separadas(text[]);
-- drop function if exists public.separar_sozinho();
-- drop table if exists public.portas_separadas;
-- alter table public.observacoes drop column if exists chave_entrada;
