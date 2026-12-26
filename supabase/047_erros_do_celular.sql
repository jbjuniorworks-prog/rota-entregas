-- Os erros de JavaScript dos celulares (levantamento de 25/12, passo 3). O registro no celular (#191) guarda cada
-- tipo de erro do dia, limpo de dado de cliente (app/src/logica/erros.ts); a fila manda os que mudaram (passo 2), e o
-- dono vê no Admin, em "Erros do app", qual defeito aparece, em quantos motoristas e em que versão.
--
-- - Uma linha por tipo de erro de um celular num dia: (motorista, dia, primeiro, assinatura). `primeiro` é o instante
--   em que o celular viu esse tipo pela primeira vez no dia; separa o tipo que saiu do registro do celular (limite de
--   20) e voltou, que recomeça a contar do 1.
-- - A fila do celular entrega pelo menos uma vez: ele manda o acumulado, e o banco fica com o maior. Reenviado depois
--   de uma falha de rede, não conta em dobro (a mesma regra da contar_uso, 016).
-- - O celular já tira o dado de cliente; o banco recusa, item por item, a mensagem com 5 dígitos ou mais seguidos
--   (CEP, telefone, coordenada), como o relato recusa telefone (035). O item recusado ou malformado é pulado, sem
--   recusar os outros do mesmo pedido. A pilha não passa por essa regra: a posição no arquivo tem 5 dígitos.
-- - No máximo 300 linhas por motorista por dia: um celular com defeito em laço não enche a tabela.
-- - Ninguém lê nem escreve a tabela direto: só pelas funções, que checam quem é.
--
-- Rodar uma vez em SQL Editor > New query > Run, depois da 046. Pode rodar de novo sem medo. Até ela rodar, o celular
-- guarda os erros e tenta de novo a cada 10 minutos, sem aviso ao motorista.

create table if not exists public.erros_do_celular (
  id bigint generated always as identity primary key,
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  dia date not null,
  primeiro bigint not null,
  ultimo bigint not null,
  assinatura text not null check (char_length(assinatura) between 1 and 400),
  nome text not null check (char_length(nome) <= 40),
  mensagem text not null check (char_length(mensagem) <= 200 and mensagem !~ '([0-9][ .()/-]*){5,}'),
  pilha jsonb not null default '[]'::jsonb check (jsonb_typeof(pilha) = 'array' and pg_column_size(pilha) <= 2000),
  origem text not null check (origem in ('erro', 'promessa', 'tela')),
  tela text not null check (char_length(tela) <= 20),
  versao text not null check (char_length(versao) <= 20),
  vezes int not null check (vezes >= 1),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (motorista_id, dia, primeiro, assinatura)
);

alter table public.erros_do_celular enable row level security;
revoke all on public.erros_do_celular from anon, authenticated;

-- Os tipos de erro que mudaram num celular. Devolve quantos entraram ou subiram; o celular não usa a resposta.
create or replace function public.registrar_erros(erros_ jsonb)
returns int
language plpgsql security definer set search_path = public as $$
declare
  x record;
  feitos int := 0;
  hoje_dele int;
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  if jsonb_typeof(erros_) <> 'array' then
    raise exception 'a lista de erros não é uma lista';
  end if;
  for x in
    select e.value as v from jsonb_array_elements(erros_) with ordinality as e(value, n) where e.n <= 50
  loop
    begin
      -- o dia vem do celular, que pode estar com a hora errada ou ter ficado dias sem sinal
      if (x.v->>'dia')::date not between current_date - 30 and current_date + 1 then continue; end if;
      select count(*) into hoje_dele from public.erros_do_celular
       where motorista_id = auth.uid() and dia = (x.v->>'dia')::date;
      insert into public.erros_do_celular as t (motorista_id, dia, primeiro, ultimo, assinatura, nome, mensagem, pilha, origem, tela, versao, vezes)
      select auth.uid(), (x.v->>'dia')::date, (x.v->>'primeiro')::bigint, (x.v->>'ultimo')::bigint, x.v->>'assinatura',
             coalesce(x.v->>'nome', ''), coalesce(x.v->>'mensagem', ''), coalesce(x.v->'pilha', '[]'::jsonb), x.v->>'origem',
             coalesce(x.v->>'tela', ''), coalesce(x.v->>'versao', ''), (x.v->>'vezes')::int
       -- passado o limite do dia, só sobe o que já existe
       where hoje_dele < 300
          or exists (select 1 from public.erros_do_celular e where e.motorista_id = auth.uid() and e.dia = (x.v->>'dia')::date
                       and e.primeiro = (x.v->>'primeiro')::bigint and e.assinatura = x.v->>'assinatura')
      on conflict (motorista_id, dia, primeiro, assinatura) do update set
        vezes = greatest(t.vezes, excluded.vezes),
        -- a tela e a versão de quando ele foi visto por último
        tela = case when excluded.ultimo > t.ultimo then excluded.tela else t.tela end,
        versao = case when excluded.ultimo > t.ultimo then excluded.versao else t.versao end,
        ultimo = greatest(t.ultimo, excluded.ultimo),
        atualizado_em = now();
      if found then feitos := feitos + 1; end if;
    exception when others then
      -- o item malformado ou recusado pelas regras da tabela é pulado; os outros do pedido entram
      null;
    end;
  end loop;
  return feitos;
end $$;

revoke all on function public.registrar_erros(jsonb) from public, anon;
grant execute on function public.registrar_erros(jsonb) to authenticated;

-- Para quem administra: um tipo de erro por linha, nos últimos dias, do que aparece em mais celulares e mais vezes.
-- `motoristas`: os nomes, sem repetir; `versoes` e `telas`: onde ele apareceu.
create or replace function public.erros_recentes(dias int)
returns table (assinatura text, nome text, mensagem text, origem text, pilha jsonb, vezes bigint, motoristas text[],
               versoes text[], telas text[], dias_com_erro bigint, primeiro timestamptz, ultimo timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra lê os erros';
  end if;
  return query
    select e.assinatura, min(e.nome), min(e.mensagem), min(e.origem),
           (array_agg(e.pilha order by e.ultimo desc))[1],
           sum(e.vezes)::bigint,
           array_agg(distinct p.nome order by p.nome),
           array_agg(distinct e.versao order by e.versao),
           array_agg(distinct e.tela order by e.tela),
           count(distinct e.dia),
           to_timestamp(min(e.primeiro) / 1000.0), to_timestamp(max(e.ultimo) / 1000.0)
      from public.erros_do_celular e join public.perfis p on p.id = e.motorista_id
     where e.dia >= current_date - least(greatest(dias, 1), 90)
     group by e.assinatura
     order by count(distinct e.motorista_id) desc, sum(e.vezes) desc, max(e.ultimo) desc
     limit 200;
end $$;

revoke all on function public.erros_recentes(int) from public, anon;
grant execute on function public.erros_recentes(int) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga os erros junto.
-- drop function if exists public.erros_recentes(int);
-- drop function if exists public.registrar_erros(jsonb);
-- drop table if exists public.erros_do_celular;
