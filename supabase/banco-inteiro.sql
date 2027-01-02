-- Banco inteiro do app, na ordem. Serve para montar um projeto novo (por exemplo o de teste de restauração).
-- Cole tudo no SQL Editor do projeto e rode uma vez.

-- ===== 001_inicial.sql =====
-- Rota de Entregas: estrutura inicial.
-- Rodar uma vez em SQL Editor > New query > Run.

create extension if not exists pgcrypto;

create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  papel text not null default 'motorista' check (papel in ('motorista', 'admin')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil();

insert into public.perfis (id, nome)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

create or replace function public.eh_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel = 'admin');
$$;

create table if not exists public.rotas (
  id uuid primary key default gen_random_uuid(),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  at_id text,
  dia date not null default (now() at time zone 'America/Maceio')::date,
  arquivo text,
  criado_em timestamptz not null default now()
);
create unique index if not exists rotas_motorista_at on public.rotas (motorista_id, at_id) where at_id is not null;
create index if not exists rotas_dia on public.rotas (dia desc);

create table if not exists public.pacotes (
  id uuid primary key default gen_random_uuid(),
  rota_id uuid not null references public.rotas (id) on delete cascade,
  spx_tn text,
  sequencia int,
  parada int,
  endereco text not null,
  bairro text,
  cidade text,
  cep text,
  lat double precision,
  lng double precision,
  chave_lugar text,
  linha jsonb,
  entregue_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (rota_id, spx_tn)
);
create index if not exists pacotes_rota on public.pacotes (rota_id);
create index if not exists pacotes_chave on public.pacotes (chave_lugar);

create table if not exists public.correcoes (
  id bigint generated always as identity primary key,
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
create index if not exists correcoes_chave on public.correcoes (chave_lugar, motorista_id, criado_em desc);

alter table public.perfis enable row level security;
alter table public.rotas enable row level security;
alter table public.pacotes enable row level security;
alter table public.correcoes enable row level security;

revoke all on public.perfis, public.rotas, public.pacotes, public.correcoes from anon, authenticated;
grant select on public.perfis to authenticated;
grant update (nome, papel, ativo) on public.perfis to authenticated;
grant select, insert on public.rotas to authenticated;
grant delete on public.rotas to authenticated;
grant select, insert on public.pacotes to authenticated;
grant update (entregue_em) on public.pacotes to authenticated;
grant select, insert on public.correcoes to authenticated;

drop policy if exists perfis_ver on public.perfis;
create policy perfis_ver on public.perfis for select to authenticated
  using (id = auth.uid() or public.eh_admin());
drop policy if exists perfis_admin_edita on public.perfis;
create policy perfis_admin_edita on public.perfis for update to authenticated
  using (public.eh_admin()) with check (public.eh_admin());

drop policy if exists rotas_ver on public.rotas;
create policy rotas_ver on public.rotas for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists rotas_criar on public.rotas;
create policy rotas_criar on public.rotas for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());
drop policy if exists rotas_admin_apaga on public.rotas;
create policy rotas_admin_apaga on public.rotas for delete to authenticated
  using (public.eh_admin());

drop policy if exists pacotes_ver on public.pacotes;
create policy pacotes_ver on public.pacotes for select to authenticated
  using (public.eh_admin() or (public.eh_ativo() and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid())));
drop policy if exists pacotes_criar on public.pacotes;
create policy pacotes_criar on public.pacotes for insert to authenticated
  with check (public.eh_ativo() and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid()));
drop policy if exists pacotes_marcar on public.pacotes;
create policy pacotes_marcar on public.pacotes for update to authenticated
  using (public.eh_ativo() and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid()))
  with check (public.eh_ativo() and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid()));

drop policy if exists correcoes_ver on public.correcoes;
create policy correcoes_ver on public.correcoes for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists correcoes_criar on public.correcoes;
create policy correcoes_criar on public.correcoes for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());

create or replace function public.posicoes(chaves text[])
returns table (chave_lugar text, lat double precision, lng double precision, situacao text, motoristas int, minha boolean)
language sql stable security definer set search_path = public as $$
  with ult as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em, p.papel = 'admin' as admin
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  apoio as (
    select a.*, (
      select count(*) from ult b
      where b.chave_lugar = a.chave_lugar
        and 111320 * sqrt(power(a.lat - b.lat, 2) + power((a.lng - b.lng) * cos(radians(a.lat)), 2)) <= 30
    ) as n
    from ult a
  ),
  melhor as (
    select distinct on (apoio.chave_lugar) apoio.* from apoio
    order by apoio.chave_lugar, apoio.admin desc, apoio.n desc, apoio.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.admin or m.n >= 2 then 'confirmado' else 'sugestao' end,
         m.n::int, m.motorista_id = auth.uid()
  from melhor m
  where public.eh_ativo() and cardinality(chaves) <= 500;
$$;

revoke all on function public.posicoes(text[]) from public, anon;
grant execute on function public.posicoes(text[]) to authenticated;
revoke all on function public.eh_ativo(), public.eh_admin(), public.criar_perfil() from public, anon;
grant execute on function public.eh_ativo(), public.eh_admin() to authenticated;

-- ===== 002_desfazer_correcao.sql =====
-- Deixa o motorista apagar uma correção de pino que ele mesmo fez nas últimas 24 horas,
-- para o "Desfazer" do app valer também na nuvem.
-- Rodar uma vez em SQL Editor > New query > Run.

grant delete on public.correcoes to authenticated;

drop policy if exists correcoes_desfazer on public.correcoes;
create policy correcoes_desfazer on public.correcoes for delete to authenticated
  using (motorista_id = auth.uid() and public.eh_ativo() and criado_em > now() - interval '1 day');

-- ===== 003_admin.sql =====
-- Deixa o administrador apagar a marcação de pino errada de qualquer motorista (tela Admin do app).
-- Rodar uma vez em SQL Editor > New query > Run.

grant delete on public.correcoes to authenticated;

drop policy if exists correcoes_admin_apaga on public.correcoes;
create policy correcoes_admin_apaga on public.correcoes for delete to authenticated
  using (public.eh_admin());

-- ===== 004_observacoes.sql =====
-- Guarda a posição do celular na hora em que o motorista marca a entrega como feita,
-- e passa a usar essas passagens, junto com as correções de pino, para confirmar o lugar.
-- Rodar uma vez em SQL Editor > New query > Run.

create table if not exists public.observacoes (
  id bigint generated always as identity primary key,
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  precisao_m real not null check (precisao_m >= 0 and precisao_m <= 100),
  endereco text check (endereco is null or length(endereco) <= 300),
  rua text check (rua is null or length(rua) <= 200),
  rua_chave text check (rua_chave is null or length(rua_chave) <= 200),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  dia date not null default (now() at time zone 'America/Maceio')::date,
  criado_em timestamptz not null default now()
);
create index if not exists observacoes_chave on public.observacoes (chave_lugar, criado_em desc);
create index if not exists observacoes_dia on public.observacoes (dia desc);
create index if not exists observacoes_rua on public.observacoes (rua_chave) where rua_chave is not null;
create unique index if not exists observacoes_por_dia on public.observacoes (chave_lugar, motorista_id, dia);

alter table public.observacoes enable row level security;
revoke all on public.observacoes from anon, authenticated;
grant select, insert on public.observacoes to authenticated;

drop policy if exists observacoes_ver on public.observacoes;
create policy observacoes_ver on public.observacoes for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists observacoes_criar on public.observacoes;
create policy observacoes_criar on public.observacoes for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());

create or replace function public.perto(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision, metros int default 30)
returns boolean language sql immutable parallel safe as $$
  select 111320 * sqrt(power(lat1 - lat2, 2) + power((lng1 - lng2) * cos(radians(lat1)), 2)) <= metros;
$$;

drop function if exists public.posicoes(text[]);

create function public.posicoes(chaves text[])
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, minha boolean)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em, p.papel = 'admin' as admin
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, true as de_correcao from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false from passagem
  ),
  contada as (
    select a.*,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np
    from marca a
  ),
  melhor as (
    select distinct on (contada.chave_lugar) contada.*
    from contada
    order by contada.chave_lugar, contada.admin desc, (contada.nc * 2 + contada.np) desc, contada.de_correcao desc, contada.criado_em desc
  ),
  julgada as (
    select m.*, case
      when m.admin or m.nc >= 2 or (m.nc >= 1 and m.np >= 1) or m.np >= 2 then 'confirmado'
      when m.de_correcao then 'sugestao'
      else 'pouco' end as situacao
    from melhor m
  )
  select j.chave_lugar, j.lat, j.lng, j.situacao, j.nc, j.np,
         case when j.admin then 'admin' when j.nc > 0 then 'correcao' else 'entrega' end,
         j.motorista_id = auth.uid()
  from julgada j
  where j.situacao <> 'pouco' and public.eh_ativo() and cardinality(chaves) <= 500;
$$;

revoke all on function public.posicoes(text[]), public.perto(double precision, double precision, double precision, double precision, int) from public, anon;
grant execute on function public.posicoes(text[]), public.perto(double precision, double precision, double precision, double precision, int) to authenticated;

-- ===== 005_ruas.sql =====
-- Nossa cópia das ruas das cidades onde os motoristas trabalham, vinda do OpenStreetMap
-- (dados livres) e melhorada pelas entregas. Cada linha é um trecho de rua.
-- Rodar uma vez em SQL Editor > New query > Run. Depois, no computador: npm run ruas -- Aracaju

create table if not exists public.ruas (
  id bigint generated always as identity primary key,
  osm_id bigint unique,
  nome text,
  nome_chave text,
  cidade text not null,
  lat double precision not null,
  lng double precision not null,
  linha jsonb not null,
  fonte text not null default 'osm' check (fonte in ('osm', 'motorista')),
  atualizado_em timestamptz not null default now()
);
create index if not exists ruas_chave on public.ruas (nome_chave, cidade);
create index if not exists ruas_sem_nome on public.ruas (cidade) where nome_chave is null;

alter table public.ruas enable row level security;
revoke all on public.ruas from anon, authenticated;
grant select on public.ruas to authenticated;

drop policy if exists ruas_ver on public.ruas;
create policy ruas_ver on public.ruas for select to authenticated using (public.eh_ativo());

-- ===== 006_nomes.sql =====
-- Usa as passagens (posição de cada entrega marcada na porta) para dar nome aos trechos
-- de rua que o mapa livre trouxe sem nome, e mede o quanto a nossa base já cobre.
-- Rodar uma vez em SQL Editor > New query > Run. Depois é pelo botão na aba Admin.

create or replace function public.nomear_ruas(metros int default 40)
returns table (trechos int, ruas int)
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode nomear ruas';
  end if;
  return query
  with candidata as (
    select r.id, o.rua, o.rua_chave, count(*) as vezes
    from public.ruas r
    join public.observacoes o
      on o.rua_chave is not null and o.rua_chave <> ''
     and exists (
       select 1 from jsonb_array_elements(r.linha) v
       where public.perto((v->>0)::double precision, (v->>1)::double precision, o.lat, o.lng, metros)
     )
    where r.nome_chave is null
    group by r.id, o.rua, o.rua_chave
  ),
  melhor as (
    select distinct on (candidata.id) candidata.id, candidata.rua, candidata.rua_chave
    from candidata
    order by candidata.id, candidata.vezes desc, candidata.rua_chave
  ),
  feito as (
    update public.ruas r
       set nome = m.rua, nome_chave = m.rua_chave, fonte = 'motorista', atualizado_em = now()
      from melhor m
     where r.id = m.id
    returning r.nome_chave
  )
  select count(*)::int, count(distinct feito.nome_chave)::int from feito;
end $$;

create or replace function public.cobertura()
returns table (ruas_com_nome int, trechos_sem_nome int, trechos_nossos int,
               passagens int, lugares int, lugares_confirmados int)
language sql stable security definer set search_path = public as $$
  select
    (select count(distinct nome_chave)::int from public.ruas where nome_chave is not null),
    (select count(*)::int from public.ruas where nome_chave is null),
    (select count(*)::int from public.ruas where fonte = 'motorista'),
    (select count(*)::int from public.observacoes),
    (select count(distinct chave_lugar)::int from public.observacoes),
    (select count(*)::int from (
       select o.chave_lugar from public.observacoes o
       group by o.chave_lugar having count(distinct (o.motorista_id, o.dia)) >= 2) x)
  where public.eh_admin();
$$;

revoke all on function public.nomear_ruas(int), public.cobertura() from public, anon;
grant execute on function public.nomear_ruas(int), public.cobertura() to authenticated;

-- ===== 007_tipo_rua.sql =====
-- Guarda o tipo da via (rua, travessa, avenida…) e o nome alternativo de cada trecho,
-- para não confundir "Travessa Um" com "Rua Um" e para achar rua que mudou de nome.
-- Rodar uma vez em SQL Editor > New query > Run. Depois: npm run ruas -- Aracaju (de novo).

alter table public.ruas add column if not exists tipo text;
alter table public.ruas add column if not exists nome_chave2 text;
create index if not exists ruas_chave2 on public.ruas (nome_chave2) where nome_chave2 is not null;

-- ===== 008_bairro_rua.sql =====
-- Guarda o bairro de cada trecho de rua, para não confundir a "Rua B" de um bairro
-- com a "Rua B" de outro. Rodar uma vez em SQL Editor. Depois: npm run ruas -- Aracaju
alter table public.ruas add column if not exists bairro text;
create index if not exists ruas_bairro on public.ruas (bairro) where bairro is not null;

-- ===== 009_conjunto_rua.sql =====
-- Guarda também o conjunto/loteamento/condomínio de cada trecho: é ele que diferencia
-- a "Rua B" de um conjunto da "Rua B" do conjunto ao lado.
-- Rodar uma vez em SQL Editor. Depois: npm run ruas -- Aracaju
alter table public.ruas add column if not exists conjunto text;
create index if not exists ruas_conjunto on public.ruas (conjunto) where conjunto is not null;

-- ===== 010_lugares.sql =====
-- Aprende o LUGAR com nome (condomínio, residencial, edifício) a partir do que o motorista faz:
-- quando ele arruma um pino ou entrega numa porta cujo complemento tem nome de condomínio,
-- guardamos o nome junto do ponto. Assim um endereço NOVO do mesmo condomínio já nasce no lugar certo,
-- mesmo com outro número ou outra rua.
-- Rodar uma vez em SQL Editor > New query > Run.

create table if not exists public.lugares (
  id bigint generated always as identity primary key,
  nome_chave text not null check (length(nome_chave) between 4 and 120),
  nome text not null check (length(nome) between 2 and 160),
  cidade text not null default '' check (length(cidade) <= 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  endereco text check (endereco is null or length(endereco) <= 300),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  dia date not null default (now() at time zone 'America/Maceio')::date,
  criado_em timestamptz not null default now()
);
create index if not exists lugares_nome on public.lugares (cidade, nome_chave);
create unique index if not exists lugares_por_dia on public.lugares (nome_chave, cidade, motorista_id, dia);

alter table public.lugares enable row level security;
revoke all on public.lugares from anon, authenticated;
grant select, insert on public.lugares to authenticated;

drop policy if exists lugares_ver on public.lugares;
create policy lugares_ver on public.lugares for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists lugares_criar on public.lugares;
create policy lugares_criar on public.lugares for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());

drop function if exists public.lugares_conhecidos(text[], text);

-- Devolve os lugares cujo nome bate com alguma das palavras pedidas, com a mesma régua das posições:
-- vale para todos quando um admin marcou, ou quando duas vistas de motoristas/dias diferentes concordam.
create function public.lugares_conhecidos(palavras text[], cidade_ text)
returns table (nome_chave text, nome text, lat double precision, lng double precision, situacao text, vistas int)
language sql stable security definer set search_path = public as $$
  with achados as (
    select l.*, p.papel = 'admin' as admin
    from public.lugares l
    join public.perfis p on p.id = l.motorista_id and p.ativo
    where l.cidade = cidade_
      and exists (select 1 from unnest(palavras) w where length(w) >= 5 and l.nome_chave like '%' || w || '%')
  ),
  contada as (
    select a.*,
      (select count(distinct b.motorista_id || '|' || b.dia) from achados b
        where b.nome_chave = a.nome_chave and public.perto(a.lat, a.lng, b.lat, b.lng, 120))::int as vistas,
      (select bool_or(b.admin) from achados b
        where b.nome_chave = a.nome_chave and public.perto(a.lat, a.lng, b.lat, b.lng, 120)) as tem_admin
    from achados a
  ),
  melhor as (
    select distinct on (contada.nome_chave) contada.*
    from contada
    order by contada.nome_chave, contada.tem_admin desc, contada.vistas desc, contada.criado_em desc
  )
  select m.nome_chave, m.nome, m.lat, m.lng,
         case when m.tem_admin or m.vistas >= 2 then 'confirmado' else 'sugestao' end,
         m.vistas
  from melhor m
  where public.eh_ativo() and cardinality(palavras) <= 50;
$$;

revoke all on function public.lugares_conhecidos(text[], text) from public, anon;
grant execute on function public.lugares_conhecidos(text[], text) to authenticated;

-- ===== 011_registro.sql =====
-- Registro do que o app decidiu: de onde saiu cada posição e se a rota teve as ruas.
-- Sem isso não dá para dizer se o app acertou — só para achar que acertou.
-- Rodar uma vez em SQL Editor > New query > Run.

alter table public.pacotes add column if not exists fonte text;
alter table public.pacotes add column if not exists precisao text;
alter table public.rotas add column if not exists sem_ruas text;

-- Atualiza a posição e a origem de vários pacotes de uma rota numa ida só.
-- A RLS de pacotes já manda em quem pode mexer; aqui é só a forma de escrever em lote.
drop function if exists public.registrar_posicoes(uuid, jsonb);

create function public.registrar_posicoes(rota uuid, itens jsonb)
returns int
language plpgsql security invoker set search_path = public as $$
declare mexidos int;
begin
  if jsonb_typeof(itens) <> 'array' or jsonb_array_length(itens) > 500 then
    return 0;
  end if;
  update public.pacotes p
     set lat = x.lat, lng = x.lng, fonte = left(x.fonte, 40), precisao = left(x.precisao, 20)
    from jsonb_to_recordset(itens)
      as x(tn text, lat double precision, lng double precision, fonte text, precisao text)
   where p.rota_id = rota and p.spx_tn = x.tn;
  get diagnostics mexidos = row_count;
  return mexidos;
end;
$$;

revoke all on function public.registrar_posicoes(uuid, jsonb) from public, anon;
grant execute on function public.registrar_posicoes(uuid, jsonb) to authenticated;

-- Resumo de um dia: de onde vieram as posições e o quanto elas erraram, medindo contra
-- onde o motorista realmente estava quando marcou entregue.
drop function if exists public.resumo_do_dia(date);

create function public.resumo_do_dia(dia_ date)
returns table (motorista text, rota_id uuid, sem_ruas text, fonte text,
               pacotes int, com_erro int, erro_mediano int, erro_pior int)
language sql stable security definer set search_path = public as $$
  with meus as (
    select r.id, r.dia, r.sem_ruas, pf.nome
    from public.rotas r
    join public.perfis pf on pf.id = r.motorista_id
    where r.dia = dia_ and (public.eh_admin() or r.motorista_id = auth.uid())
  ),
  medido as (
    select m.nome, m.id as rota_id, m.sem_ruas, coalesce(p.fonte, '(não registrado)') as fonte,
           p.spx_tn,
           (select min(111320 * sqrt(power(o.lat - p.lat, 2)
                        + power((o.lng - p.lng) * cos(radians(o.lat)), 2)))
              from public.observacoes o
             where o.chave_lugar = p.chave_lugar and o.dia = m.dia) as erro
    from meus m
    join public.pacotes p on p.rota_id = m.id
    where p.lat is not null
  )
  select nome, rota_id, sem_ruas, fonte,
         count(*)::int, count(erro)::int,
         percentile_disc(0.5) within group (order by erro) filter (where erro is not null)::int,
         max(erro)::int
  from medido
  group by nome, rota_id, sem_ruas, fonte
  order by nome, rota_id, count(*) desc;
$$;

revoke all on function public.resumo_do_dia(date) from public, anon;
grant execute on function public.resumo_do_dia(date) to authenticated;

-- ===== 012_ancoras_cep.sql =====
-- Aprende ONDE FICA CADA CEP com o que os motoristas já fazem: cada pino arrumado e cada
-- entrega marcada na porta é guardada com a chave "CEP|número". Juntando as do mesmo CEP,
-- sai um ponto para o CEP inteiro — e um CEP é uma quadra, não um bairro.
-- Medido nas marcações reais: 80 m de espalhamento na mediana, contra 600 m do centro do bairro.
-- Serve para o endereço NOVO de uma rua que nenhum mapa tem: o CEP já basta para chegar perto.
-- Rodar uma vez em SQL Editor > New query > Run.

drop function if exists public.ancoras_de_cep(text[]);

create function public.ancoras_de_cep(ceps text[])
returns table (cep text, lat double precision, lng double precision, raio int, marcas int)
language sql stable security definer set search_path = public as $$
  with marca as (
    select split_part(c.chave_lugar, '|', 1) as cep, c.lat, c.lng
      from public.correcoes c
      join public.perfis p on p.id = c.motorista_id and p.ativo
     where split_part(c.chave_lugar, '|', 1) = any (ceps)
    union all
    select split_part(o.chave_lugar, '|', 1), o.lat, o.lng
      from public.observacoes o
      join public.perfis p on p.id = o.motorista_id and p.ativo
     where split_part(o.chave_lugar, '|', 1) = any (ceps)
  ),
  centro as (
    select m.cep,
           percentile_cont(0.5) within group (order by m.lat) as lat,
           percentile_cont(0.5) within group (order by m.lng) as lng,
           count(*)::int as marcas
      from marca m
     group by m.cep
  ),
  -- o raio é o espalhamento das próprias marcações: CEP de rua curta fica apertado,
  -- CEP de avenida comprida pede mais folga. Com uma marcação só, fica o mínimo.
  espalhada as (
    select c.cep, c.lat, c.lng, c.marcas,
           coalesce(percentile_disc(0.9) within group (
             order by 111320 * sqrt(power(m.lat - c.lat, 2) + power((m.lng - c.lng) * cos(radians(c.lat)), 2))
           ), 0) as raio
      from centro c
      join marca m on m.cep = c.cep
     group by c.cep, c.lat, c.lng, c.marcas
  )
  select e.cep, e.lat, e.lng, greatest(60, least(1500, e.raio))::int, e.marcas
    from espalhada e
   where public.eh_ativo() and cardinality(ceps) <= 500;
$$;

revoke all on function public.ancoras_de_cep(text[]) from public, anon;
grant execute on function public.ancoras_de_cep(text[]) to authenticated;

-- ===== 013_ruas_das_entregas.sql =====
-- Cria a rua que NENHUM mapa tem, a partir das entregas já feitas nela.
-- `nomear_ruas` dá nome a um trecho que o OpenStreetMap trouxe sem nome; esta aqui resolve o caso
-- pior, o da rua que não existe em lugar nenhum — nem no censo, nem no mapa livre, nem nos Correios.
-- Em Jabotiana isso é a regra, não a exceção: "Rua Estanislau dos Santos" e "Rua Wilson Carvalho"
-- não estão em fonte alguma, e mesmo assim o entregador já esteve nas duas.
-- Cada passagem guarda a rua junto do ponto; juntando as da mesma rua sai o trecho.
-- Só vale quando duas portas diferentes chegam ao mesmo nome de rua, e sobram dois pontos
-- distintos para desenhar o trecho.
-- Rodar uma vez em SQL Editor > New query > Run. Depois é pelo botão na aba Admin.

-- 'entregas' = trecho que nasceu das passagens. Diferente de 'motorista', que é o trecho do
-- OpenStreetMap que só ganhou o nome com elas — aquele se repete por rua, este é um por rua.
alter table public.ruas drop constraint if exists ruas_fonte_check;
alter table public.ruas add constraint ruas_fonte_check check (fonte in ('osm', 'motorista', 'entregas'));
create unique index if not exists ruas_das_entregas on public.ruas (nome_chave, cidade) where fonte = 'entregas';

drop function if exists public.criar_ruas_das_entregas(int, text[]);

create function public.criar_ruas_das_entregas(vao_maximo int default 2000, apenas text[] default null)
returns table (gravadas int, pontos int)
language plpgsql security definer set search_path = public as $$
declare n_gravadas int; n_pontos int;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode criar ruas';
  end if;

  create temp table alvo on commit drop as
  with ponto as (
    select o.rua_chave, o.rua, o.chave_lugar,
           round(o.lat::numeric, 5)::double precision as lat,
           round(o.lng::numeric, 5)::double precision as lng
      from public.observacoes o
      join public.perfis p on p.id = o.motorista_id and p.ativo
     where o.rua_chave is not null and o.rua_chave <> ''
       and (apenas is null or o.rua_chave = any (apenas))
  ),
  -- Duas PORTAS diferentes têm de chegar ao mesmo nome de rua. Não é rigor à toa: nome mal lido
  -- vem colado num complemento e aparece uma vez só ("Rua Antônio Andrade- Casa", "Avenida
  -- Francisco Porto Apt 1104"). Nas passagens de hoje, os nomes tortos têm uma porta cada e os
  -- bons têm duas ou mais, então esta linha sozinha separa uns dos outros.
  firme as (
    select p.rua_chave from ponto p
     group by p.rua_chave
    having count(distinct p.chave_lugar) >= 2
  ),
  medida as (
    select p.rua_chave,
           mode() within group (order by p.rua) as nome,
           avg(p.lat) as lat, avg(p.lng) as lng,
           count(*)::int as vezes,
           max(p.lat) - min(p.lat) as vao_lat,
           (max(p.lng) - min(p.lng)) * cos(radians(avg(p.lat))) as vao_lng
      from ponto p
      join firme f on f.rua_chave = p.rua_chave
     group by p.rua_chave
  ),
  -- rua comprida demais é sinal de chave errada juntando coisas diferentes
  cabe as (
    select m.* from medida m
     where 111320 * sqrt(power(m.vao_lat, 2) + power(m.vao_lng, 2)) <= vao_maximo
  ),
  -- cidade, bairro e conjunto saem do trecho vizinho mais próximo: é o que o app usa para
  -- desempatar rua de mesmo nome, e assim a rua nova já nasce sabendo onde está
  situada as (
    select c.*, v.cidade, v.bairro, v.conjunto
      from cabe c
      cross join lateral (
        select r.cidade, r.bairro, r.conjunto
          from public.ruas r
         order by power(r.lat - c.lat, 2) + power(r.lng - c.lng, 2)
         limit 1
      ) v
  )
  -- não mexe onde o mapa já tem a rua; só onde não tem
  select s.rua_chave, s.nome, s.lat, s.lng, s.vezes, s.cidade, s.bairro, s.conjunto, (
    select jsonb_agg(jsonb_build_array(q.lat, q.lng) order by
             case when s.vao_lat >= s.vao_lng then q.lat else q.lng end)
      from (select distinct p.lat, p.lng from ponto p where p.rua_chave = s.rua_chave) q
  ) as linha
    from situada s
   where not exists (
     select 1 from public.ruas r
      where r.nome_chave = s.rua_chave and r.cidade = s.cidade and r.fonte <> 'entregas'
   );

  with gravado as (
    insert into public.ruas (nome, nome_chave, tipo, bairro, conjunto, cidade, lat, lng, linha, fonte, atualizado_em)
    select a.nome, a.rua_chave, null::text, a.bairro, a.conjunto, a.cidade, a.lat, a.lng, a.linha, 'entregas', now()
      from alvo a
     where a.linha is not null and jsonb_array_length(a.linha) >= 2
    on conflict (nome_chave, cidade) where fonte = 'entregas'
    do update set nome = excluded.nome, lat = excluded.lat, lng = excluded.lng,
                  linha = excluded.linha, bairro = excluded.bairro, conjunto = excluded.conjunto,
                  atualizado_em = now()
    returning 1 as uma
  )
  select count(*)::int into n_gravadas from gravado;

  select coalesce(sum(a.vezes), 0)::int into n_pontos
    from alvo a where a.linha is not null and jsonb_array_length(a.linha) >= 2;
  return query select coalesce(n_gravadas, 0), coalesce(n_pontos, 0);
end $$;

revoke all on function public.criar_ruas_das_entregas(int, text[]) from public, anon;
grant execute on function public.criar_ruas_das_entregas(int, text[]) to authenticated;

-- ===== 014_ruas_da_prefeitura.sql =====
-- Deixa entrar na base de ruas o cadastro de logradouros da prefeitura, sem atropelar o que
-- veio do OpenStreetMap nem o que foi aprendido com as entregas.
-- O OSM identifica cada trecho pelo osm_id; a prefeitura usa um UUID próprio. Guardar esse
-- identificador é o que faz reimportar atualizar, em vez de duplicar a cidade inteira.
-- Rodar uma vez em SQL Editor > New query > Run. Depois, no computador: npm run prefeitura

alter table public.ruas drop constraint if exists ruas_fonte_check;
alter table public.ruas add constraint ruas_fonte_check check (fonte in ('osm', 'motorista', 'entregas', 'prefeitura'));

alter table public.ruas add column if not exists fonte_id text;
create unique index if not exists ruas_fonte_id on public.ruas (fonte, fonte_id) where fonte_id is not null;

-- ===== 015_registrar_posicoes.sql =====
-- Faz o registro da origem das posições realmente gravar.
-- `registrar_posicoes` é security invoker de propósito: quem manda em qual linha pode ser
-- tocada é a política `pacotes_marcar`, que já exige que a rota seja do próprio motorista.
-- Só que o motorista tinha permissão de escrita em `entregue_em` e em mais nada, então o
-- update batia em falta de permissão, a fila tratava como recusa do servidor e descartava
-- calado. Resultado: `fonte` e `precisao` nulos em todo pacote desde que isso subiu — e sem
-- eles o `resumo_do_dia` não tem como dizer se o app acertou, que era o motivo de existir.
-- Rodar uma vez em SQL Editor > New query > Run.

grant update (lat, lng, fonte, precisao) on public.pacotes to authenticated;

-- ===== 016_uso_dos_botoes.sql =====
-- Conta qual botão do cartão é usado e qual vem depois de qual.
-- O cartão de cada parada tem cinco botões na mesma fileira, e até agora quais ficam na frente
-- foi decidido no chute. Uma semana de rota responde melhor do que qualquer opinião: se "Ver" é
-- quase sempre seguido de "Editar", os dois são na prática um fluxo só e podem virar um botão.
-- Não guarda endereço, pacote, horário nem posição — só o nome do botão e quantas vezes.
-- Rodar uma vez em SQL Editor > New query > Run.

create table if not exists public.uso_dos_botoes (
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  dia date not null,
  botao text not null check (length(botao) between 1 and 40),
  -- '' = o total do botão; qualquer outra coisa = o botão que foi tocado logo antes dele
  antes text not null default '' check (length(antes) <= 40),
  vezes int not null check (vezes >= 0 and vezes <= 100000),
  atualizado_em timestamptz not null default now(),
  primary key (motorista_id, dia, botao, antes)
);

alter table public.uso_dos_botoes enable row level security;
revoke all on public.uso_dos_botoes from anon, authenticated;
grant select, insert, update on public.uso_dos_botoes to authenticated;

drop policy if exists uso_ver on public.uso_dos_botoes;
create policy uso_ver on public.uso_dos_botoes for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());

drop policy if exists uso_gravar on public.uso_dos_botoes;
create policy uso_gravar on public.uso_dos_botoes for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());

drop policy if exists uso_atualizar on public.uso_dos_botoes;
create policy uso_atualizar on public.uso_dos_botoes for update to authenticated
  using (motorista_id = auth.uid() and public.eh_ativo())
  with check (motorista_id = auth.uid() and public.eh_ativo());

-- O celular manda o ACUMULADO do dia, não o que acabou de acontecer. A fila offline entrega pelo
-- menos uma vez, então somar aqui contaria duas vezes tudo que foi reenviado depois de uma falha
-- de rede. Ficando com o maior dos dois, reenviar o mesmo retrato não estraga nada, e um retrato
-- que chega atrasado não desfaz um mais novo.
create or replace function public.contar_uso(dia_ date, linhas jsonb)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if jsonb_typeof(linhas) <> 'array' or jsonb_array_length(linhas) > 200 then
    raise exception 'lista de uso fora do tamanho';
  end if;
  -- o dia vem do celular, que pode estar com a hora errada ou ter ficado dias sem sinal
  if dia_ < current_date - 30 or dia_ > current_date + 1 then
    raise exception 'dia fora da janela';
  end if;
  insert into public.uso_dos_botoes (motorista_id, dia, botao, antes, vezes)
  select auth.uid(), dia_, x.botao, coalesce(x.antes, ''), x.vezes
    from jsonb_to_recordset(linhas) as x(botao text, antes text, vezes int)
   where x.botao is not null and x.botao <> '' and x.vezes is not null and x.vezes >= 0
  on conflict (motorista_id, dia, botao, antes)
  do update set vezes = greatest(excluded.vezes, public.uso_dos_botoes.vezes), atualizado_em = now();
end;
$$;

grant execute on function public.contar_uso(date, jsonb) to authenticated;

-- ===== 017_endereco_verificado.sql =====
-- Endereço verificado, como o do Mercado Livre: uma entrega feita no pino já vale para os outros.
-- Até aqui uma entrega sozinha (passagem) não confirmava nada: eram precisas duas, em dias ou
-- motoristas diferentes, para um GPS pego de dentro do carro não travar a porta errada para todo
-- mundo. Os motoristas pediram em 28/09: quem entregou tem certeza de que dá para entregar ali.
-- A trava passa a ser outra: a passagem só verifica sozinha quando o GPS da entrega caiu a até
-- 30 m do pino que o motorista estava seguindo (`no_pino`, medido no celular). Longe do pino, ou
-- o pino estava errado ou ele marcou de outro lugar, e aí continua valendo a regra antiga.
--
-- Junto, um desempate que estava errado: o melhor ponto era escolhido por pontos (correção vale
-- 2, passagem 1), e um lugar confirmado por duas entregas (2 pontos) perdia para uma correção
-- solta de um motorista só (2 pontos, e correção ganha no empate). O confirmado sumia atrás de
-- uma sugestão. Agora o que está confirmado vem antes de qualquer contagem.
--
-- RODE ANTES de subir o app que manda `no_pino`: a fila do celular descarta calada a passagem
-- que o banco recusa, e um campo que o banco ainda não tem é recusa.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter table public.observacoes add column if not exists no_pino boolean not null default false;

create or replace function public.posicoes(chaves text[])
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, minha boolean)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em, p.papel = 'admin' as admin
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em, o.no_pino
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, true as de_correcao, false as no_pino from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false, no_pino from passagem
  ),
  contada as (
    select a.*,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and b.no_pino and public.perto(a.lat, a.lng, b.lat, b.lng))::int as npp
    from marca a
  ),
  julgada as (
    select c.*, (c.admin or c.nc >= 2 or (c.nc >= 1 and c.np >= 1) or c.np >= 2 or c.npp >= 1) as confirma
    from contada c
  ),
  melhor as (
    select distinct on (julgada.chave_lugar) julgada.*
    from julgada
    order by julgada.chave_lugar, julgada.admin desc, julgada.confirma desc, (julgada.nc * 2 + julgada.np) desc,
             julgada.de_correcao desc, julgada.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.confirma then 'confirmado' when m.de_correcao then 'sugestao' else 'pouco' end,
         m.nc, m.np,
         case when m.admin then 'admin' when m.nc > 0 then 'correcao' else 'entrega' end,
         m.motorista_id = auth.uid()
  from melhor m
  where (m.confirma or m.de_correcao) and public.eh_ativo() and cardinality(chaves) <= 500;
$$;

revoke all on function public.posicoes(text[]) from public, anon;
grant execute on function public.posicoes(text[]) to authenticated;

-- ===== 018_reclamacoes.sql =====
-- "Cliente xarope": reclamou de pacote jogado ou de pacote deixado com vizinho. Os motoristas
-- pediram em 28/09 para o próximo que for lá já saber, e para poder marcar DEPOIS da entrega,
-- que é quando a reclamação costuma chegar. Fica por endereço (chave_lugar) e com motivo fechado:
-- texto livre sobre cliente é o tipo de coisa que não se guarda.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.reclamacoes (
  id bigint generated always as identity primary key,
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  motivo text not null check (motivo in ('jogado', 'vizinho')),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
-- a fila do celular entrega pelo menos uma vez: a mesma marcação reenviada não vira duas
create unique index if not exists reclamacoes_uma on public.reclamacoes (chave_lugar, motivo, motorista_id);

alter table public.reclamacoes enable row level security;
revoke all on public.reclamacoes from anon, authenticated;
grant select, insert, delete on public.reclamacoes to authenticated;

drop policy if exists reclamacoes_ver on public.reclamacoes;
create policy reclamacoes_ver on public.reclamacoes for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists reclamacoes_criar on public.reclamacoes;
create policy reclamacoes_criar on public.reclamacoes for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());
-- marcou errado: tira a sua. Quem administra tira qualquer uma.
drop policy if exists reclamacoes_tirar on public.reclamacoes;
create policy reclamacoes_tirar on public.reclamacoes for delete to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());

-- O que cada motorista recebe ao carregar a rota: o motivo e a última vez que alguém marcou,
-- de qualquer motorista ativo. Sem o nome de quem marcou.
create or replace function public.reclamacoes_dos_lugares(chaves text[])
returns table (chave_lugar text, motivo text, quando timestamptz, minha boolean)
language sql stable security definer set search_path = public as $$
  select r.chave_lugar, r.motivo, max(r.criado_em), bool_or(r.motorista_id = auth.uid())
  from public.reclamacoes r
  join public.perfis p on p.id = r.motorista_id and p.ativo
  where r.chave_lugar = any (chaves) and public.eh_ativo() and cardinality(chaves) <= 500
  group by r.chave_lugar, r.motivo;
$$;

revoke all on function public.reclamacoes_dos_lugares(text[]) from public, anon;
grant execute on function public.reclamacoes_dos_lugares(text[]) to authenticated;

-- ===== 019_criar_motorista.sql =====
-- Criar a conta de um motorista pela aba Admin, colando o e-mail (pedido de 03/10). Até aqui era
-- `npm run motoristas -- criar`, no computador, porque criar conta pelo Supabase pede a chave de
-- serviço, e ela dentro de um app público entregaria o banco inteiro a qualquer um. Aqui a conta
-- nasce no próprio banco, numa função que só quem administra chama, e a senha gerada volta uma vez
-- só, para ele mandar ao motorista. O perfil sai do gatilho de sempre (ao_criar_usuario).
-- Escreve em auth.users e auth.identities como o cadastro do Supabase escreve. Os campos de token
-- vão como '' e não nulos: nulo ali faz o login do Supabase falhar com "Database error".
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create extension if not exists pgcrypto;

drop function if exists public.criar_motorista(text, text);

create function public.criar_motorista(email_ text, nome_ text default null)
returns table (id uuid, nome text, senha text)
language plpgsql security definer set search_path = public, extensions as $$
declare
  e text := lower(trim(coalesce(email_, '')));
  n text := left(nullif(trim(coalesce(nome_, '')), ''), 60);
  uid uuid := gen_random_uuid();
  -- sem 0/O, 1/l/I: a senha é lida no WhatsApp e digitada no celular
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  s text;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode criar contas';
  end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'e-mail inválido: %', coalesce(email_, '');
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = e) then
    raise exception 'já existe conta com %', e;
  end if;
  n := coalesce(n, split_part(e, '@', 1));
  -- 14 caracteres, com maiúscula, minúscula e número, como o `npm run motoristas -- criar`
  loop
    select string_agg(substr(letras, 1 + ((get_byte(r.b, 2 * i) * 256 + get_byte(r.b, 2 * i + 1)) % length(letras)), 1), '')
      into s
      from (select gen_random_bytes(28) as b) r, generate_series(0, 13) i;
    exit when s ~ '[0-9]' and s ~ '[A-Z]' and s ~ '[a-z]';
  end loop;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e,
          crypt(s, gen_salt('bf')), now(),
          '{"provider": "email", "providers": ["email"]}'::jsonb, jsonb_build_object('nome', n), now(), now(),
          '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true), 'email', now(), now(), now());

  return query select uid, n, s;
end $$;

revoke all on function public.criar_motorista(text, text) from public, anon;
grant execute on function public.criar_motorista(text, text) to authenticated;

-- ===== 020_contagem_das_rotas.sql =====
-- Contar os pacotes de cada rota no próprio banco, para a aba Admin abrir rápido (11/10).
-- Para mostrar "Luan · 40/52 entregues" nas 62 rotas de 14 dias, o app baixava os 6.239 pacotes,
-- em 8 idas uma depois da outra, só para contar: 2,7 s dos ~6 s que o Admin levava para abrir.
-- Volta uma linha por rota pedida, com zero quando ela não tem pacote: o app confere que veio uma
-- para cada, e enquanto esta função não existir ele continua contando do jeito antigo.
-- Lê com as permissões de quem chama: quem administra vê todas; o motorista, só as dele.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create or replace function public.contagem_das_rotas(ids uuid[])
returns table (rota_id uuid, pacotes int, entregues int)
language sql stable security invoker set search_path = public as $$
  select i.id, count(p.id)::int, count(p.entregue_em)::int
    from unnest(ids) as i(id)
    left join public.pacotes p on p.rota_id = i.id
   group by i.id;
$$;

revoke all on function public.contagem_das_rotas(uuid[]) from public, anon;
grant execute on function public.contagem_das_rotas(uuid[]) to authenticated;

-- ===== 021_conta_nasce_desativada.sql =====
-- Conta criada por fora da aba Admin nasce desativada (12/10).
-- O perfil nascia ativo para toda conta nova, e quem segurava isso era uma opção do painel do
-- Supabase, "Allow new users to sign up", desligada neste projeto. Ligada, qualquer um com a chave
-- pública do app (está no código, e o repositório é público) criava a própria conta e virava
-- motorista ativo: lia as posições confirmadas das entregas e mandava correção de pino. Projeto
-- novo do Supabase vem com ela ligada, e montar projeto novo é o caminho do banco-inteiro.sql.
-- Agora a conta só nasce ativa quando quem a cria é um admin ativo, pela aba Admin: o
-- criar_motorista roda com a sessão dele. Pelo cadastro do Supabase, pelo painel ou pelo
-- `npm run motoristas -- criar` não há sessão de admin, e ela nasce desativada; a ferramenta ativa
-- logo depois, e a criada no painel se ativa no Admin.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter table public.perfis alter column ativo set default false;

create or replace function public.criar_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, ativo)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)), public.eh_admin())
  on conflict (id) do nothing;
  return new;
end $$;

revoke all on function public.criar_perfil() from public, anon;

-- ===== 022_conferencia.sql =====
-- Motorista novo em conferência (15/10). No dia em que entraram dois motoristas novos, um marcou
-- duas portas no lugar errado, e uma já apareceu verificada para todo mundo: o "Entreguei aqui"
-- grava a marcação e a passagem no mesmo ponto, e a `posicoes` aceita esse par de um motorista só,
-- perto do pino ou longe dele. Foi o mesmo caminho das 33 portas erradas de 04/10. O dono pediu
-- para conferir o que o novo marca, e junto tudo o que ele entrega no período: se entregou, é lá
-- que vale.
--
-- - perfis.conferir: ligado, o que o motorista grava (marcação, passagem da entrega, lugar com
--   nome) nasce pendente. Pendente não vale para ninguém, nem para ele em outro celular: no dele,
--   a memória do aparelho continua lembrando. Conta nova nasce em conferência, e o admin encerra
--   na aba Admin.
-- - Encerrar não solta o que ficou pendente. O que ele gravou no período só vale aprovado.
-- - Aprovar faz valer como a de qualquer motorista, não como a do admin. Recusar apaga a marcação
--   e o lugar com nome; a passagem fica guardada, recusada, porque é o registro da entrega.
-- - Quem já tinha conta continua como estava. As contas criadas em 15/10 entram em conferência,
--   com o que já gravaram.
--
-- Medido nas primeiras semanas de quem entrou depois da 017: mudariam a porta para os outros 44
-- endereços da Leudy e 34 do Jefferson, 6 e 18 deles só por entrega no pino.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter table public.correcoes add column if not exists pendente boolean not null default false;
alter table public.observacoes add column if not exists pendente boolean not null default false;
alter table public.observacoes add column if not exists recusada boolean not null default false;
alter table public.lugares add column if not exists pendente boolean not null default false;

-- Só na primeira vez: rodar de novo não pode pôr em conferência quem o admin já liberou.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'perfis' and column_name = 'conferir') then
    alter table public.perfis add column conferir boolean not null default false;
    update public.perfis set conferir = true
     where papel = 'motorista' and criado_em >= timestamptz '2026-10-15 00:00:00-03';
    update public.correcoes c set pendente = true from public.perfis p where p.id = c.motorista_id and p.conferir;
    update public.observacoes o set pendente = true from public.perfis p where p.id = o.motorista_id and p.conferir;
    update public.lugares l set pendente = true from public.perfis p where p.id = l.motorista_id and p.conferir;
  end if;
end $$;

alter table public.perfis alter column conferir set default true;
-- a política perfis_admin_edita já deixa só o admin mudar
grant update (conferir) on public.perfis to authenticated;

-- Quem decide é o banco, pelo perfil: o que o celular manda nesse campo não conta. A chave de
-- serviço (`npm run restaurar`) grava o que o backup tinha, aprovado ou não.
create or replace function public.nasce_pendente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  new.pendente := coalesce((select p.conferir and p.papel <> 'admin' from public.perfis p where p.id = new.motorista_id), false);
  return new;
end $$;

revoke all on function public.nasce_pendente() from public, anon, authenticated;

drop trigger if exists correcoes_pendente on public.correcoes;
create trigger correcoes_pendente before insert on public.correcoes
  for each row execute function public.nasce_pendente();
drop trigger if exists observacoes_pendente on public.observacoes;
create trigger observacoes_pendente before insert on public.observacoes
  for each row execute function public.nasce_pendente();
drop trigger if exists lugares_pendente on public.lugares;
create trigger lugares_pendente before insert on public.lugares
  for each row execute function public.nasce_pendente();

-- A `posicoes` da 017, com um motorista cujo pendente entra na conta: é assim que o Admin vê o que
-- mudaria se aprovasse. Sem ninguém (nulo), é a porta que vale hoje.
drop function if exists public.posicoes_com(text[], uuid);

create function public.posicoes_com(chaves text[], incluir uuid)
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, motorista_id uuid)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em, p.papel = 'admin' as admin
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves) and (not c.pendente or c.motorista_id = incluir)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em, o.no_pino
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves) and not o.recusada and (not o.pendente or o.motorista_id = incluir)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, true as de_correcao, false as no_pino from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false, no_pino from passagem
  ),
  contada as (
    select a.*,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and b.no_pino and public.perto(a.lat, a.lng, b.lat, b.lng))::int as npp
    from marca a
  ),
  julgada as (
    select c.*, (c.admin or c.nc >= 2 or (c.nc >= 1 and c.np >= 1) or c.np >= 2 or c.npp >= 1) as confirma
    from contada c
  ),
  melhor as (
    select distinct on (julgada.chave_lugar) julgada.*
    from julgada
    order by julgada.chave_lugar, julgada.admin desc, julgada.confirma desc, (julgada.nc * 2 + julgada.np) desc,
             julgada.de_correcao desc, julgada.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.confirma then 'confirmado' when m.de_correcao then 'sugestao' else 'pouco' end,
         m.nc, m.np,
         case when m.admin then 'admin' when m.nc > 0 then 'correcao' else 'entrega' end,
         m.motorista_id
  from melhor m
  where m.confirma or m.de_correcao;
$$;

revoke all on function public.posicoes_com(text[], uuid) from public, anon, authenticated;

create or replace function public.posicoes(chaves text[])
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, minha boolean)
language sql stable security definer set search_path = public as $$
  select p.chave_lugar, p.lat, p.lng, p.situacao, p.motoristas, p.entregas, p.fonte, p.motorista_id = auth.uid()
  from public.posicoes_com(chaves, null) p
  where public.eh_ativo() and cardinality(chaves) <= 500;
$$;

revoke all on function public.posicoes(text[]) from public, anon;
grant execute on function public.posicoes(text[]) to authenticated;

-- A da 010, sem os lugares pendentes.
create or replace function public.lugares_conhecidos(palavras text[], cidade_ text)
returns table (nome_chave text, nome text, lat double precision, lng double precision, situacao text, vistas int)
language sql stable security definer set search_path = public as $$
  with achados as (
    select l.*, p.papel = 'admin' as admin
    from public.lugares l
    join public.perfis p on p.id = l.motorista_id and p.ativo
    where l.cidade = cidade_ and not l.pendente
      and exists (select 1 from unnest(palavras) w where length(w) >= 5 and l.nome_chave like '%' || w || '%')
  ),
  contada as (
    select a.*,
      (select count(distinct b.motorista_id || '|' || b.dia) from achados b
        where b.nome_chave = a.nome_chave and public.perto(a.lat, a.lng, b.lat, b.lng, 120))::int as vistas,
      (select bool_or(b.admin) from achados b
        where b.nome_chave = a.nome_chave and public.perto(a.lat, a.lng, b.lat, b.lng, 120)) as tem_admin
    from achados a
  ),
  melhor as (
    select distinct on (contada.nome_chave) contada.*
    from contada
    order by contada.nome_chave, contada.tem_admin desc, contada.vistas desc, contada.criado_em desc
  )
  select m.nome_chave, m.nome, m.lat, m.lng,
         case when m.tem_admin or m.vistas >= 2 then 'confirmado' else 'sugestao' end,
         m.vistas
  from melhor m
  where public.eh_ativo() and cardinality(palavras) <= 50;
$$;

revoke all on function public.lugares_conhecidos(text[], text) from public, anon;
grant execute on function public.lugares_conhecidos(text[], text) to authenticated;

-- As outras três que aprendem com as passagens também deixam o pendente de fora. Marcada de casa,
-- a entrega punha o centro do CEP, o nome do trecho do mapa e a rua desenhada no lugar errado.
-- Iguais à 012, à 006 e à 013 fora isso.
create or replace function public.ancoras_de_cep(ceps text[])
returns table (cep text, lat double precision, lng double precision, raio int, marcas int)
language sql stable security definer set search_path = public as $$
  with marca as (
    select split_part(c.chave_lugar, '|', 1) as cep, c.lat, c.lng
      from public.correcoes c
      join public.perfis p on p.id = c.motorista_id and p.ativo
     where split_part(c.chave_lugar, '|', 1) = any (ceps) and not c.pendente
    union all
    select split_part(o.chave_lugar, '|', 1), o.lat, o.lng
      from public.observacoes o
      join public.perfis p on p.id = o.motorista_id and p.ativo
     where split_part(o.chave_lugar, '|', 1) = any (ceps) and not o.pendente and not o.recusada
  ),
  centro as (
    select m.cep,
           percentile_cont(0.5) within group (order by m.lat) as lat,
           percentile_cont(0.5) within group (order by m.lng) as lng,
           count(*)::int as marcas
      from marca m
     group by m.cep
  ),
  espalhada as (
    select c.cep, c.lat, c.lng, c.marcas,
           coalesce(percentile_disc(0.9) within group (
             order by 111320 * sqrt(power(m.lat - c.lat, 2) + power((m.lng - c.lng) * cos(radians(c.lat)), 2))
           ), 0) as raio
      from centro c
      join marca m on m.cep = c.cep
     group by c.cep, c.lat, c.lng, c.marcas
  )
  select e.cep, e.lat, e.lng, greatest(60, least(1500, e.raio))::int, e.marcas
    from espalhada e
   where public.eh_ativo() and cardinality(ceps) <= 500;
$$;

revoke all on function public.ancoras_de_cep(text[]) from public, anon;
grant execute on function public.ancoras_de_cep(text[]) to authenticated;

create or replace function public.nomear_ruas(metros int default 40)
returns table (trechos int, ruas int)
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode nomear ruas';
  end if;
  return query
  with candidata as (
    select r.id, o.rua, o.rua_chave, count(*) as vezes
    from public.ruas r
    join public.observacoes o
      on o.rua_chave is not null and o.rua_chave <> '' and not o.pendente and not o.recusada
     and exists (
       select 1 from jsonb_array_elements(r.linha) v
       where public.perto((v->>0)::double precision, (v->>1)::double precision, o.lat, o.lng, metros)
     )
    where r.nome_chave is null
    group by r.id, o.rua, o.rua_chave
  ),
  melhor as (
    select distinct on (candidata.id) candidata.id, candidata.rua, candidata.rua_chave
    from candidata
    order by candidata.id, candidata.vezes desc, candidata.rua_chave
  ),
  feito as (
    update public.ruas r
       set nome = m.rua, nome_chave = m.rua_chave, fonte = 'motorista', atualizado_em = now()
      from melhor m
     where r.id = m.id
    returning r.nome_chave
  )
  select count(*)::int, count(distinct feito.nome_chave)::int from feito;
end $$;

revoke all on function public.nomear_ruas(int) from public, anon;
grant execute on function public.nomear_ruas(int) to authenticated;

create or replace function public.criar_ruas_das_entregas(vao_maximo int default 2000, apenas text[] default null)
returns table (gravadas int, pontos int)
language plpgsql security definer set search_path = public as $$
declare n_gravadas int; n_pontos int;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode criar ruas';
  end if;

  create temp table alvo on commit drop as
  with ponto as (
    select o.rua_chave, o.rua, o.chave_lugar,
           round(o.lat::numeric, 5)::double precision as lat,
           round(o.lng::numeric, 5)::double precision as lng
      from public.observacoes o
      join public.perfis p on p.id = o.motorista_id and p.ativo
     where o.rua_chave is not null and o.rua_chave <> '' and not o.pendente and not o.recusada
       and (apenas is null or o.rua_chave = any (apenas))
  ),
  firme as (
    select p.rua_chave from ponto p
     group by p.rua_chave
    having count(distinct p.chave_lugar) >= 2
  ),
  medida as (
    select p.rua_chave,
           mode() within group (order by p.rua) as nome,
           avg(p.lat) as lat, avg(p.lng) as lng,
           count(*)::int as vezes,
           max(p.lat) - min(p.lat) as vao_lat,
           (max(p.lng) - min(p.lng)) * cos(radians(avg(p.lat))) as vao_lng
      from ponto p
      join firme f on f.rua_chave = p.rua_chave
     group by p.rua_chave
  ),
  cabe as (
    select m.* from medida m
     where 111320 * sqrt(power(m.vao_lat, 2) + power(m.vao_lng, 2)) <= vao_maximo
  ),
  situada as (
    select c.*, v.cidade, v.bairro, v.conjunto
      from cabe c
      cross join lateral (
        select r.cidade, r.bairro, r.conjunto
          from public.ruas r
         order by power(r.lat - c.lat, 2) + power(r.lng - c.lng, 2)
         limit 1
      ) v
  )
  select s.rua_chave, s.nome, s.lat, s.lng, s.vezes, s.cidade, s.bairro, s.conjunto, (
    select jsonb_agg(jsonb_build_array(q.lat, q.lng) order by
             case when s.vao_lat >= s.vao_lng then q.lat else q.lng end)
      from (select distinct p.lat, p.lng from ponto p where p.rua_chave = s.rua_chave) q
  ) as linha
    from situada s
   where not exists (
     select 1 from public.ruas r
      where r.nome_chave = s.rua_chave and r.cidade = s.cidade and r.fonte <> 'entregas'
   );

  with gravado as (
    insert into public.ruas (nome, nome_chave, tipo, bairro, conjunto, cidade, lat, lng, linha, fonte, atualizado_em)
    select a.nome, a.rua_chave, null::text, a.bairro, a.conjunto, a.cidade, a.lat, a.lng, a.linha, 'entregas', now()
      from alvo a
     where a.linha is not null and jsonb_array_length(a.linha) >= 2
    on conflict (nome_chave, cidade) where fonte = 'entregas'
    do update set nome = excluded.nome, lat = excluded.lat, lng = excluded.lng,
                  linha = excluded.linha, bairro = excluded.bairro, conjunto = excluded.conjunto,
                  atualizado_em = now()
    returning 1 as uma
  )
  select count(*)::int into n_gravadas from gravado;

  select coalesce(sum(a.vezes), 0)::int into n_pontos
    from alvo a where a.linha is not null and jsonb_array_length(a.linha) >= 2;
  return query select coalesce(n_gravadas, 0), coalesce(n_pontos, 0);
end $$;

revoke all on function public.criar_ruas_das_entregas(int, text[]) from public, anon;
grant execute on function public.criar_ruas_das_entregas(int, text[]) to authenticated;

-- O que espera o admin: só os endereços em que o pendente mudaria a resposta da `posicoes` para os
-- outros (porta nova, porta em outro ponto ou outra situação). Passagem longe do pino, sozinha, não
-- muda nada e não aparece. `pino_*` é o pacote da rota dele mais perto do ponto: rota lida de vídeo
-- não sobe pacote, e aí vem nulo.
drop function if exists public.marcas_em_conferencia();

create function public.marcas_em_conferencia()
returns table (motorista_id uuid, nome text, chave_lugar text, endereco text, criado_em timestamptz,
               lat double precision, lng double precision, situacao text,
               lat_antes double precision, lng_antes double precision, situacao_antes text,
               pino_lat double precision, pino_lng double precision, no_pino boolean)
language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra confere as marcações';
  end if;
  for d in
    select x.mid, array_agg(distinct x.chave) as ks
    from (select c.motorista_id as mid, c.chave_lugar as chave from public.correcoes c where c.pendente
          union all
          select o.motorista_id, o.chave_lugar from public.observacoes o where o.pendente) x
    group by x.mid
  loop
    return query
      with com as (select * from public.posicoes_com(d.ks, d.mid)),
           sem as (select * from public.posicoes_com(d.ks, null))
      select d.mid, pf.nome, k.chave,
        coalesce(
          (select pa.endereco || coalesce(', ' || nullif(pa.bairro, ''), '') from public.pacotes pa join public.rotas r on r.id = pa.rota_id
            where r.motorista_id = d.mid and pa.chave_lugar = k.chave order by pa.criado_em desc limit 1),
          (select o.endereco from public.observacoes o
            where o.motorista_id = d.mid and o.chave_lugar = k.chave and o.endereco is not null order by o.criado_em desc limit 1),
          k.chave),
        (select max(t.criado_em) from (
          select c.criado_em from public.correcoes c where c.pendente and c.motorista_id = d.mid and c.chave_lugar = k.chave
          union all
          select o.criado_em from public.observacoes o where o.pendente and o.motorista_id = d.mid and o.chave_lugar = k.chave) t),
        com.lat, com.lng, com.situacao, sem.lat, sem.lng, sem.situacao,
        pino.lat, pino.lng,
        not exists (select 1 from public.correcoes c where c.pendente and c.motorista_id = d.mid and c.chave_lugar = k.chave)
          and not exists (select 1 from public.observacoes o
                           where o.pendente and o.motorista_id = d.mid and o.chave_lugar = k.chave and not o.no_pino)
      from unnest(d.ks) k(chave)
      join public.perfis pf on pf.id = d.mid
      left join com on com.chave_lugar = k.chave
      left join sem on sem.chave_lugar = k.chave
      left join lateral (
        select pa.lat, pa.lng from public.pacotes pa join public.rotas r on r.id = pa.rota_id
        where r.motorista_id = d.mid and pa.chave_lugar = k.chave and pa.lat is not null and com.lat is not null
        order by power(pa.lat - com.lat, 2) + power(pa.lng - com.lng, 2) limit 1) pino on true
      where com.chave_lugar is distinct from sem.chave_lugar
         or com.situacao is distinct from sem.situacao
         or not public.perto(com.lat, com.lng, sem.lat, sem.lng, 1);
  end loop;
end $$;

revoke all on function public.marcas_em_conferencia() from public, anon;
grant execute on function public.marcas_em_conferencia() to authenticated;

-- Aprovar ou recusar o pendente de um motorista nos endereços dados. O lugar com nome sai da mesma
-- marcação ou passagem, no mesmo ponto: é por ele que se acha qual lugar vai junto.
drop function if exists public.decidir_marcas(uuid, text[], boolean);

create function public.decidir_marcas(motorista uuid, chaves text[], aprovar boolean)
returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; m int;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra confere as marcações';
  end if;
  if cardinality(chaves) > 500 then
    raise exception 'no máximo 500 endereços de uma vez';
  end if;
  if aprovar then
    update public.lugares l set pendente = false
     where l.pendente and l.motorista_id = motorista and exists (
       select 1 from public.correcoes c where c.pendente and c.motorista_id = motorista and c.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, c.lat, c.lng, 1)
       union all
       select 1 from public.observacoes o where o.pendente and o.motorista_id = motorista and o.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, o.lat, o.lng, 1));
    update public.correcoes set pendente = false where pendente and correcoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
    update public.observacoes set pendente = false where pendente and observacoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
  else
    delete from public.lugares l
     where l.pendente and l.motorista_id = motorista and exists (
       select 1 from public.correcoes c where c.pendente and c.motorista_id = motorista and c.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, c.lat, c.lng, 1)
       union all
       select 1 from public.observacoes o where o.pendente and o.motorista_id = motorista and o.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, o.lat, o.lng, 1));
    delete from public.correcoes where pendente and correcoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
    update public.observacoes set pendente = false, recusada = true where pendente and observacoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
  end if;
  return n;
end $$;

revoke all on function public.decidir_marcas(uuid, text[], boolean) from public, anon;
grant execute on function public.decidir_marcas(uuid, text[], boolean) to authenticated;

-- ===== 023_nome_no_mapa.sql =====
-- O nome da rua no mapa (17/10). O mapa do app é o OpenStreetMap, que no Robalo tem o traçado de
-- quase todas as ruas, mas com nome de projeto do loteamento: a Professora Albertina Bezerra
-- Ribeiro da planilha e da prefeitura lá é "Rua B". Na cidade, 10% das portas entregues ficam numa
-- rua que o mapa mostra com outro nome ou sem nenhum.
-- Esta coluna diz, para cada trecho do cadastro da prefeitura, como ele está no mapa: 'com_nome'
-- (o mapa já mostra este nome ali), 'sem_nome' (o mapa desenha a rua, com outro nome ou nenhum) ou
-- 'fora' (o mapa não tem o trecho). Os outros trechos ficam sem valor: o nome que a nomear_ruas deu
-- pelas entregas não entra. O celular busca só os das ruas das entregas do dia, e escreve o nome ou
-- desenha o trecho.
-- Quem preenche é `npm run nomes-no-mapa -- gravar`, no computador, com o mapa inteiro: buscando o
-- mapa em volta das entregas, as rodovias, que vão a 7 km do ponto guardado, ficavam de fora.
-- Rodar uma vez em SQL Editor > New query > Run. Depois, no computador: npm run nomes-no-mapa -- gravar

alter table public.ruas add column if not exists no_mapa text;
alter table public.ruas drop constraint if exists ruas_no_mapa_check;
alter table public.ruas add constraint ruas_no_mapa_check check (no_mapa in ('com_nome', 'sem_nome', 'fora'));
create index if not exists ruas_no_mapa on public.ruas (nome_chave) where no_mapa in ('sem_nome', 'fora');

-- ===== 024_regras_avaliadas_uma_vez.sql =====
-- As regras de acesso avaliadas uma vez por consulta, e não uma vez por linha (20/10).
--
-- Rodada na produção em 20/10, entre duas medições com a mesma consulta
-- (`supabase/medir_regras_do_admin.sql`; os números no ABERTO.md, "Regras de acesso (024)").
--
-- As 23 regras chamam `eh_admin()`, `eh_ativo()` e `auth.uid()` soltas. Elas não dependem da
-- linha, mas solta o Postgres pode chamá-las de novo a cada linha que confere. Dentro de um
-- `(select …)` viram uma subconsulta sem nada da linha, que ele calcula uma vez por consulta e
-- reaproveita: é o que o Supabase recomenda (aviso `auth_rls_initplan` do Advisor). A hipótese é
-- que é isso que pesa no Admin, que confere milhares de pacotes de uma vez, e na busca de rua de
-- todo motorista, que confere a base de ruas inteira contra `eh_ativo()`.
--
-- Nenhuma regra muda: mesmos nomes, mesmos comandos, mesmos papéis, a mesma conta. Só a forma de
-- avaliar. `alter policy` troca a expressão sem apagar a regra, então não há instante sem ela.
-- Conferido num Postgres local com o banco-inteiro.sql: o que cada perfil (admin, motorista,
-- outro motorista, motorista desativado) vê em cada tabela e o que consegue gravar, apagar e
-- mudar saiu igual antes e depois.
--
-- Para voltar: o bloco comentado no fim põe cada regra de volta como era.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter policy correcoes_admin_apaga on public.correcoes
  using ((select public.eh_admin()));
alter policy correcoes_criar on public.correcoes
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy correcoes_desfazer on public.correcoes
  using (motorista_id = (select auth.uid()) and (select public.eh_ativo()) and criado_em > now() - interval '1 day');
alter policy correcoes_ver on public.correcoes
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

alter policy lugares_criar on public.lugares
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy lugares_ver on public.lugares
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

alter policy observacoes_criar on public.observacoes
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy observacoes_ver on public.observacoes
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

alter policy pacotes_criar on public.pacotes
  with check ((select public.eh_ativo()) and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = (select auth.uid())));
alter policy pacotes_marcar on public.pacotes
  using ((select public.eh_ativo()) and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = (select auth.uid())))
  with check ((select public.eh_ativo()) and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = (select auth.uid())));
alter policy pacotes_ver on public.pacotes
  using ((select public.eh_admin()) or ((select public.eh_ativo()) and exists (
    select 1 from public.rotas r where r.id = rota_id and r.motorista_id = (select auth.uid()))));

alter policy perfis_admin_edita on public.perfis
  using ((select public.eh_admin())) with check ((select public.eh_admin()));
alter policy perfis_ver on public.perfis
  using (id = (select auth.uid()) or (select public.eh_admin()));

alter policy reclamacoes_criar on public.reclamacoes
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy reclamacoes_tirar on public.reclamacoes
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));
alter policy reclamacoes_ver on public.reclamacoes
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

alter policy rotas_admin_apaga on public.rotas
  using ((select public.eh_admin()));
alter policy rotas_criar on public.rotas
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy rotas_ver on public.rotas
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

alter policy ruas_ver on public.ruas
  using ((select public.eh_ativo()));

alter policy uso_atualizar on public.uso_dos_botoes
  using (motorista_id = (select auth.uid()) and (select public.eh_ativo()))
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy uso_gravar on public.uso_dos_botoes
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
alter policy uso_ver on public.uso_dos_botoes
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- alter policy correcoes_admin_apaga on public.correcoes using (public.eh_admin());
-- alter policy correcoes_criar on public.correcoes with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy correcoes_desfazer on public.correcoes using (motorista_id = auth.uid() and public.eh_ativo() and criado_em > now() - interval '1 day');
-- alter policy correcoes_ver on public.correcoes using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy lugares_criar on public.lugares with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy lugares_ver on public.lugares using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy observacoes_criar on public.observacoes with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy observacoes_ver on public.observacoes using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy pacotes_criar on public.pacotes with check (public.eh_ativo() and exists (select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid()));
-- alter policy pacotes_marcar on public.pacotes using (public.eh_ativo() and exists (select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid())) with check (public.eh_ativo() and exists (select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid()));
-- alter policy pacotes_ver on public.pacotes using (public.eh_admin() or (public.eh_ativo() and exists (select 1 from public.rotas r where r.id = rota_id and r.motorista_id = auth.uid())));
-- alter policy perfis_admin_edita on public.perfis using (public.eh_admin()) with check (public.eh_admin());
-- alter policy perfis_ver on public.perfis using (id = auth.uid() or public.eh_admin());
-- alter policy reclamacoes_criar on public.reclamacoes with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy reclamacoes_tirar on public.reclamacoes using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy reclamacoes_ver on public.reclamacoes using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy rotas_admin_apaga on public.rotas using (public.eh_admin());
-- alter policy rotas_criar on public.rotas with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy rotas_ver on public.rotas using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
-- alter policy ruas_ver on public.ruas using (public.eh_ativo());
-- alter policy uso_atualizar on public.uso_dos_botoes using (motorista_id = auth.uid() and public.eh_ativo()) with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy uso_gravar on public.uso_dos_botoes with check (motorista_id = auth.uid() and public.eh_ativo());
-- alter policy uso_ver on public.uso_dos_botoes using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());

-- ===== 025_buscas_da_base.sql =====
-- As buscas do celular na base de ruas por dentro de funções do banco, com índice de trigramas (20/10).
--
-- Rodada na produção em 20/10, entre duas medições com a mesma consulta
-- (`supabase/medir_buscas_da_base.sql`; os números no ABERTO.md, "Buscas da base de ruas (025)").
-- Os três pares ficaram: nas três buscas, a de hoje lia a tabela inteira ou quase (de 562 a 4.632
-- acessos à memória do banco), e pela função lê de 11 a 133.
--
-- Por que funções, e não só os índices: na base de ruas a regra de acesso (`ruas_ver`) roda antes
-- do filtro da busca, e o Postgres só deixa um índice passar na frente dela quando a comparação é
-- marcada como segura para isso (`leakproof`). O `=` é; o `ilike` e o `~*` não são. Com o índice e a
-- busca direto na tabela, como o app faz hoje, o motorista continua lendo os 23.982 trechos; só o
-- `postgres`, que não passa pela regra, usa o índice. Uma função `security definer` roda como o dono
-- da tabela, sem a regra, então ela confere o que a regra confere: `eh_ativo()`. Quem não está
-- ativo não recebe nada, como hoje. `security invoker` não serve: roda como quem chama, com a regra
-- na frente, e volta a ler a tabela inteira. Marcar o `ilike` como `leakproof` também não: é uma
-- promessa sobre o Postgres inteiro, e só o superusuário pode, o que o Supabase não dá.
--
-- Cuidados de função security definer: `search_path` vazio, todo nome com o esquema, e só
-- `authenticated` pode chamar (o Supabase dá execução ao `anon` por padrão; o revoke tira). Cada
-- função devolve só as colunas que o `servicos/base.ts` usa, com o mesmo filtro, o mesmo limite e
-- sem ordem, como a busca de hoje. O padrão com acento das duas por expressão regular continua
-- montado no app (`comAcento`), num lugar só. Os argumentos vão por posição ($1, $2) para a medição
-- poder preparar o mesmo texto e mostrar o plano de dentro da função.
--
-- Conferido num Postgres 17 local com o banco-inteiro.sql e 23.982 trechos inventados: em 63
-- comparações (admin, motorista, desativado e sem perfil; termos que acham e que não acham), cada
-- função devolveu as mesmas linhas que a busca de hoje, e o sem login é recusado nas duas. Cinco
-- sabotagens quebram a comparação: sem o `eh_ativo()`, com `=` na cidade, com `~` no lugar de `~*`,
-- sem o revoke do `anon` e com outro limite. Com `security invoker` o resultado sai igual, mas a
-- função lê a tabela inteira (2.000 acessos à memória, contra 14 a 625).
--
-- O app não muda com esta migração: continua buscando direto na tabela até a mudança no
-- `servicos/base.ts`, publicada à parte. O que muda já é a gravação na tabela `ruas`, que só as
-- ferramentas do dono e o Admin fazem: repor 20 mil trechos passou de 0,3 s para 0,8 s com um
-- índice e 1,4 s com três, num Postgres local.
--
-- Sem `concurrently`: o SQL Editor manda o arquivo inteiro de uma vez, e assim ele falha (as
-- instruções viram uma transação só). Não faz falta: o índice comum bloqueia só a gravação, por
-- menos de um segundo, e o motorista só lê `ruas`.
--
-- Para voltar: o bloco comentado no fim. Depois que o app chamar as funções, voltar pede publicar
-- antes o app sem elas.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create extension if not exists pg_trgm with schema extensions;

create index if not exists ruas_nome_chave_trgm on public.ruas using gin (nome_chave extensions.gin_trgm_ops);
create index if not exists ruas_bairro_trgm on public.ruas using gin (bairro extensions.gin_trgm_ops);
create index if not exists ruas_conjunto_trgm on public.ruas using gin (conjunto extensions.gin_trgm_ops);

-- A rua pela parte mais comprida do nome, quando o nome inteiro não achou (base.ts, `parecidas`).
create or replace function public.ruas_por_parte_do_nome(parte text, cidade_ text)
returns table (nome text, tipo text, bairro text, conjunto text, cidade text, lat double precision, lng double precision, linha jsonb)
language sql stable security definer set search_path = '' as $$
  select r.nome, r.tipo, r.bairro, r.conjunto, r.cidade, r.lat, r.lng, r.linha
  from public.ruas r
  where (select public.eh_ativo()) and r.nome_chave ilike '%' || $1 || '%' and r.cidade ilike $2
  limit 80
$$;

-- Se o lugar dito no endereço é um bairro (base.ts, `ehBairro`). Hoje o app só olha se veio alguma.
create or replace function public.bairro_na_base(padrao text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (select public.eh_ativo()) and exists (select 1 from public.ruas r where r.bairro ~* $1)
$$;

-- Os trechos do conjunto ou condomínio dito no endereço (base.ts, `lugarNaBase`).
create or replace function public.conjuntos_na_base(padrao text, cidade_ text)
returns table (conjunto text, lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select r.conjunto, r.lat, r.lng
  from public.ruas r
  where (select public.eh_ativo()) and r.conjunto ~* $1 and r.cidade ilike $2
  limit 200
$$;

revoke all on function public.ruas_por_parte_do_nome(text, text), public.bairro_na_base(text),
  public.conjuntos_na_base(text, text) from public, anon;
grant execute on function public.ruas_por_parte_do_nome(text, text), public.bairro_na_base(text),
  public.conjuntos_na_base(text, text) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- drop function if exists public.ruas_por_parte_do_nome(text, text);
-- drop function if exists public.bairro_na_base(text);
-- drop function if exists public.conjuntos_na_base(text, text);
-- drop index if exists public.ruas_nome_chave_trgm;
-- drop index if exists public.ruas_bairro_trgm;
-- drop index if exists public.ruas_conjunto_trgm;
-- A extensão sozinha não muda nada e pode ficar. Para tirar também: drop extension if exists pg_trgm;

-- ===== 026_buscas_de_lista.sql =====
-- O registro de cada busca de lista, só com contagens e tempos, para saber onde vai o minuto (20/10).
--
-- Rodada na produção em 20/10 e conferida em seguida (regra de acesso ligada, as duas regras, só
-- gravar e ler para `authenticated`, nada para o anônimo, o gatilho); ABERTO.md, "Telemetria da
-- busca de lista (026)".
--
-- Uma lista de 60 paradas leva mais de um minuto para ser localizada, e nada guardado hoje diz
-- onde vai esse tempo. `pacotes.fonte` não serve: só a planilha cria pacote, e a lista que demora
-- é a de print, gravação ou colada, que não cria; e ele guarda a origem final da posição, que
-- esconde o caminho (ABERTO.md, "O minuto de localizar a lista"). Esta tabela não depende de rota
-- nem de pacote: uma linha por vez que o app busca as paradas sem posição de uma lista.
--
-- Sem nada de lugar nem de pessoa além de quem buscou: nenhum endereço, CEP, rua, bairro,
-- condomínio, coordenada ou texto da lista, e nenhum campo livre. Só números com limite e a origem
-- da lista numa lista fechada, para não caber outra coisa.
--
-- Quem pode: o motorista ativo grava e lê só os registros dele; quem administra lê todos; ninguém
-- muda nem apaga. Ler os dele é o que deixa a fila reenviar sem erro: com a regra de acesso, o
-- "se já existe, ignora" do Postgres só vale para quem enxerga a linha que já existe (sem isso o
-- reenvio era recusado, conferido num Postgres local). O registro some sozinho depois de 90 dias. Cada motorista
-- grava no máximo 50 por dia, e o que passar é ignorado sem erro: o limite é contra um defeito que
-- grave em laço, não contra uso, e o esperado é de 1 a 5 por dia. As duas coisas ficam num gatilho
-- porque a regra de acesso não conta o que o motorista não pode ler, e o banco não tem agendador.
--
-- O id vem do app, sem valor padrão: a fila entrega pelo menos uma vez, e o registro que ela
-- reenviar depois de uma falha de rede tem de bater no mesmo id e não entrar de novo.
--
-- O app ainda não grava nada aqui; a mudança dele vem depois, publicada à parte.
-- Para voltar: o bloco comentado no fim.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.buscas_de_lista (
  id uuid primary key,
  motorista_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  -- de onde veio a lista; 'mista' é mais de uma de uma vez, e 'de_novo' é buscar outra vez as que
  -- ficaram sem posição (o botão em Conferir, ou os nomes que o censo corrigiu ao abrir o app)
  origem text not null check (origem in ('planilha', 'print', 'gravacao', 'colada', 'mista', 'de_novo')),
  -- a hora do aparelho: a fila pode entregar horas depois, justamente quando não há sinal
  buscado_em timestamptz not null,
  versao text not null check (length(versao) between 1 and 40),
  paradas int not null,
  pendentes int not null,
  tempo_ms int not null,
  -- a espera é a vez na fila do Nominatim (1,1 s entre chamadas); o resto é a chamada em si
  nominatim_chamadas int not null default 0,
  nominatim_espera_ms int not null default 0,
  nominatim_ms int not null default 0,
  cep_chamadas int not null default 0,
  cep_ms int not null default 0,
  censo_ms int not null default 0,
  banco_chamadas int not null default 0,
  banco_ms int not null default 0,
  -- As pendentes cuja porta a nuvem já conhecia (verificada, ou arrumada pelo próprio motorista):
  -- hoje elas passam pela busca inteira e no fim a porta conhecida passa por cima. Quanto tempo e
  -- quantas chamadas ao Nominatim isso custou, e em quantas a busca achou outro lugar, a 30 m ou
  -- mais: essa é a "posição de antes" que fica em Conferir, e o que se perderia pulando a busca.
  conhecidas int not null default 0,
  conhecidas_ms int not null default 0,
  conhecidas_nominatim int not null default 0,
  conhecidas_longe int not null default 0,
  -- onde cada pendente terminou, depois das portas da nuvem; a soma é `pendentes`
  terminou_memoria int not null default 0,
  terminou_censo int not null default 0,
  terminou_base int not null default 0,
  terminou_cep int not null default 0,
  terminou_nominatim int not null default 0,
  terminou_conhecida int not null default 0,
  terminou_sem_posicao int not null default 0,
  terminou_outras int not null default 0,
  criado_em timestamptz not null default now(),
  check (least(paradas, pendentes, nominatim_chamadas, cep_chamadas, banco_chamadas, conhecidas,
    conhecidas_nominatim, conhecidas_longe, terminou_memoria, terminou_censo, terminou_base, terminou_cep,
    terminou_nominatim, terminou_conhecida, terminou_sem_posicao, terminou_outras) >= 0
    and greatest(paradas, pendentes, nominatim_chamadas, cep_chamadas, banco_chamadas, conhecidas,
    conhecidas_nominatim, conhecidas_longe, terminou_memoria, terminou_censo, terminou_base, terminou_cep,
    terminou_nominatim, terminou_conhecida, terminou_sem_posicao, terminou_outras) <= 5000),
  -- até um dia, em milissegundos
  check (least(tempo_ms, nominatim_espera_ms, nominatim_ms, cep_ms, censo_ms, banco_ms, conhecidas_ms) >= 0
    and greatest(tempo_ms, nominatim_espera_ms, nominatim_ms, cep_ms, censo_ms, banco_ms, conhecidas_ms) <= 86400000)
);
create index if not exists buscas_de_lista_quando on public.buscas_de_lista (criado_em desc);

create or replace function public.buscas_de_lista_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.buscas_de_lista b
      where b.motorista_id = new.motorista_id and b.criado_em > now() - interval '1 day') >= 50 then
    return null;
  end if;
  delete from public.buscas_de_lista b where b.criado_em < now() - interval '90 days';
  return new;
end $$;
revoke all on function public.buscas_de_lista_antes() from public, anon, authenticated;

drop trigger if exists buscas_de_lista_antes on public.buscas_de_lista;
create trigger buscas_de_lista_antes before insert on public.buscas_de_lista
  for each row execute function public.buscas_de_lista_antes();

alter table public.buscas_de_lista enable row level security;
-- o Supabase dá tudo ao anon e ao authenticated em tabela nova; aqui fica só gravar e ler
revoke all on public.buscas_de_lista from anon, authenticated;
grant insert, select on public.buscas_de_lista to authenticated;

drop policy if exists buscas_gravar on public.buscas_de_lista;
create policy buscas_gravar on public.buscas_de_lista for insert to authenticated
  with check (motorista_id = (select auth.uid()) and (select public.eh_ativo()));
drop policy if exists buscas_ver on public.buscas_de_lista;
create policy buscas_ver on public.buscas_de_lista for select to authenticated
  using ((motorista_id = (select auth.uid()) and (select public.eh_ativo())) or (select public.eh_admin()));

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Antes, publique o app sem o envio, se ele já estiver gravando aqui.
-- drop table if exists public.buscas_de_lista;
-- drop function if exists public.buscas_de_lista_antes();

-- ===== 027_link_do_mapa.sql =====
-- O banco abre o link curto do Maps para o celular (28/10).
--
-- "Tem que usar os dois, a versão curta e a longa" (dono, 28/10). O cliente manda a localização
-- pelo WhatsApp; o motorista abre no Maps e toca em Compartilhar, e o que chega no app é só o nome
-- do lugar e um link maps.app.goo.gl, que não traz a posição. Ela só aparece para onde o link leva,
-- e o celular não consegue ver isso: o navegador não deixa ler o destino de um link de outro site.
-- O banco consegue. Medido em 28/10 com o link que o dono testou no celular: o primeiro salto leva
-- à página do lugar, com a posição exata no endereço (!3d…!4d…); seguindo até o fim, a página traz
-- a mesma posição uma vez, e também um centro de mapa que não é o lugar. Por isso só vale o !3d…!4d.
--
-- Devolve o destino do link quando o servidor responde com o salto; quando a extensão segue o salto
-- sozinha, devolve só o pedaço !3d…!4d… da página final. Quem lê a posição desse texto é o app, com a
-- mesma regra do link longo colado (logica/texto.ts). Sem posição, devolve nulo.
--
-- Só o link curto do Maps, e só para motorista ativo (ou a chave de serviço, para conferir daqui):
-- o banco não sai abrindo endereço qualquer em nome de quem pede. A extensão desiste em 5 segundos.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create extension if not exists http with schema extensions;

create or replace function public.abrir_link_do_mapa(link text)
returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  r extensions.http_response;
  destino text;
begin
  if not (public.eh_ativo() or auth.role() = 'service_role') then
    return null;
  end if;
  if link !~ '^https://(maps\.app\.goo\.gl|goo\.gl/maps)/[A-Za-z0-9_-]{1,64}$' then
    return null;
  end if;
  r := extensions.http_get(link);
  select h.value into destino from unnest(r.headers) h where lower(h.field) = 'location' limit 1;
  return coalesce(destino, substring(r.content from '!3d-?[0-9]+\.[0-9]+!4d-?[0-9]+\.[0-9]+'));
end $$;

revoke all on function public.abrir_link_do_mapa(text) from public, anon;
grant execute on function public.abrir_link_do_mapa(text) to authenticated, service_role;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- O app sem a função só deixa de abrir o link curto e diz para tocar no mapa.
-- drop function if exists public.abrir_link_do_mapa(text);
-- A extensão sozinha não muda nada e pode ficar. Para tirar também: drop extension if exists http;

-- ===== 028_senha_e_papel.sql =====
-- Gerar senha nova e mudar o papel pela aba Admin (29/10, pedido do dono: "pode fazer", depois de
-- "tudo que o código faz tem na tela de admin?"). Até aqui era `npm run motoristas -- senha`,
-- `-- admin` e `-- motorista`, no computador, porque pedem a chave de serviço, que dentro de um app
-- público entregaria o banco inteiro. Aqui, como a criação de conta (019): funções do banco que só
-- quem administra chama.
--
-- Senha: a receita da 019 (14 caracteres, sem 0/O e 1/l/I, com maiúscula, minúscula e número). Volta
-- uma vez só, para ele mandar ao motorista; o banco guarda só o embaralhado. Só para conta de
-- motorista: a de outro administrador não se troca por aqui. Como no terminal, quem já estava
-- dentro do app continua dentro; a senha nova vale para o próximo login.
--
-- Papel: as travas do terminal (rebaixar o último administrador ativo é recusado; virar
-- administrador deixa a conta ativa), e mais uma: ninguém muda o próprio papel por aqui, porque
-- rebaixar a si mesmo trancaria o Admin para quem está usando.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create extension if not exists pgcrypto;

create or replace function public.nova_senha(motorista uuid)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  -- sem 0/O, 1/l/I: a senha é lida no WhatsApp e digitada no celular
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  s text;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode gerar senha';
  end if;
  if not exists (select 1 from public.perfis p where p.id = motorista and p.papel = 'motorista') then
    raise exception 'só se gera senha nova para conta de motorista';
  end if;
  loop
    select string_agg(substr(letras, 1 + ((get_byte(r.b, 2 * i) * 256 + get_byte(r.b, 2 * i + 1)) % length(letras)), 1), '')
      into s
      from (select gen_random_bytes(28) as b) r, generate_series(0, 13) i;
    exit when s ~ '[0-9]' and s ~ '[A-Z]' and s ~ '[a-z]';
  end loop;
  update auth.users set encrypted_password = crypt(s, gen_salt('bf')), updated_at = now() where id = motorista;
  if not found then
    raise exception 'conta não encontrada';
  end if;
  return s;
end $$;

revoke all on function public.nova_senha(uuid) from public, anon;
grant execute on function public.nova_senha(uuid) to authenticated;

create or replace function public.mudar_papel(pessoa uuid, papel_ text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra pode mudar o papel';
  end if;
  if papel_ not in ('motorista', 'admin') then
    raise exception 'papel desconhecido: %', papel_;
  end if;
  if pessoa = auth.uid() then
    raise exception 'o próprio papel não se muda por aqui';
  end if;
  if papel_ = 'motorista' and not exists (select 1 from public.perfis p where p.papel = 'admin' and p.ativo and p.id <> pessoa) then
    raise exception 'é o único administrador ativo: promova outro antes';
  end if;
  update public.perfis set papel = papel_, ativo = ativo or papel_ = 'admin' where id = pessoa;
  if not found then
    raise exception 'conta não encontrada';
  end if;
end $$;

revoke all on function public.mudar_papel(uuid, text) from public, anon;
grant execute on function public.mudar_papel(uuid, text) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- O app sem as funções diz que falta rodar este arquivo, e o terminal continua servindo.
-- drop function if exists public.nova_senha(uuid);
-- drop function if exists public.mudar_papel(uuid, text);

-- ===== 031_comerciais.sql =====
-- Pino comercial (pedido do Luan, 07/11): lugar com horário de funcionamento, que eles adiantam na
-- rota para não chegar com a porta fechada. A planilha da Shopee não diz (91 planilhas, de 18/09 a
-- 07/11, todas com as mesmas 10 colunas), então quem sabe é quem já foi lá. O dono pediu que a
-- marca valha para todos os motoristas: "se não nem faz sentido".
--
-- Igual ao "cliente xarope" (018): por endereço (chave_lugar, com a sala ou a loja quando houver),
-- uma marca por motorista, e cada um tira só a sua; o admin tira qualquer uma. Retirar a de um não
-- leva a dos outros. Quem marcou e quando o banco põe sozinho: o celular só manda a chave.
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo. Rodar de novo também
-- religa a função, se ela tiver sido desligada pelo bloco do fim: a tabela volta com as marcas.

-- Antes de qualquer alteração. As duas tabelas ao mesmo tempo não deveriam existir (alguém criou uma
-- nova com a outra desligada): parar com erro, sem juntar, apagar ou escolher uma delas. Rode no SQL
-- Editor, que para no primeiro erro; no psql, só com ON_ERROR_STOP.
-- Desligada (bloco do fim): a tabela, com as marcas, volta para onde o app enxerga.
do $$
begin
  if to_regclass('public.comerciais') is not null and to_regclass('desligado.comerciais') is not null then
    raise exception 'public.comerciais e desligado.comerciais existem ao mesmo tempo. Nada foi alterado: confira as duas tabelas e decida qual fica antes de rodar esta migração de novo.';
  end if;
  if to_regclass('desligado.comerciais') is not null and to_regclass('public.comerciais') is null then
    alter table desligado.comerciais set schema public;
  end if;
end $$;
drop function if exists desligado.comerciais_dos_lugares(text[]);

create table if not exists public.comerciais (
  id bigint generated always as identity primary key,
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
-- a fila do celular entrega pelo menos uma vez: a mesma marca reenviada não vira duas
create unique index if not exists comerciais_um on public.comerciais (chave_lugar, motorista_id);

alter table public.comerciais enable row level security;
revoke all on public.comerciais from anon, authenticated;
grant select, delete on public.comerciais to authenticated;
-- só a chave: o dono da marca e a hora não vêm do celular
grant insert (chave_lugar) on public.comerciais to authenticated;

drop policy if exists comerciais_ver on public.comerciais;
create policy comerciais_ver on public.comerciais for select to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());
drop policy if exists comerciais_marcar on public.comerciais;
create policy comerciais_marcar on public.comerciais for insert to authenticated
  with check (motorista_id = auth.uid() and public.eh_ativo());
drop policy if exists comerciais_tirar on public.comerciais;
create policy comerciais_tirar on public.comerciais for delete to authenticated
  using ((motorista_id = auth.uid() and public.eh_ativo()) or public.eh_admin());

-- O que cada motorista recebe ao carregar a rota: se ele marcou e se outro motorista ativo marcou.
-- Sem o nome de quem marcou.
create or replace function public.comerciais_dos_lugares(chaves text[])
returns table (chave_lugar text, minha boolean, outros boolean)
language sql stable security definer set search_path = public as $$
  select c.chave_lugar, bool_or(c.motorista_id = auth.uid()), bool_or(c.motorista_id <> auth.uid())
  from public.comerciais c
  join public.perfis p on p.id = c.motorista_id and p.ativo
  where c.chave_lugar = any (chaves) and public.eh_ativo() and cardinality(chaves) <= 500
  group by c.chave_lugar;
$$;

revoke all on function public.comerciais_dos_lugares(text[]) from public, anon;
grant execute on function public.comerciais_dos_lugares(text[]) to authenticated;

notify pgrst, 'reload schema';

-- ===== Para DESLIGAR o pino comercial, sem apagar nenhuma marca: tire os dois traços e rode.
-- A tabela e a função vão para o esquema "desligado", que a API do app não mostra. O app passa a
-- receber "tabela ausente": guarda no celular o que o motorista marcar ou tirar e tenta de novo
-- depois, sem segurar entregas nem passagens. As marcas continuam no banco, com quem marcou e quando.
-- Para RELIGAR, rode este arquivo inteiro de novo: ele traz a tabela de volta com as marcas, e os
-- celulares mandam o que guardaram.
-- Que a API não mostra o esquema "desligado" foi conferido só no Supabase local (07/11: a API expõe
-- public e graphql_public). No projeto de verdade, confira antes em Settings > API > Exposed schemas.
-- create schema if not exists desligado;
-- revoke all on schema desligado from public, anon, authenticated;
-- alter table public.comerciais set schema desligado;
-- alter function public.comerciais_dos_lugares(text[]) set schema desligado;
-- notify pgrst, 'reload schema';

-- ===== REMOÇÃO DEFINITIVA: APAGA TODAS AS MARCAS DE COMERCIAL, DE TODOS OS MOTORISTAS, SEM VOLTA.
-- Não é o mesmo que desligar. Só depois de um backup conferido e por decisão do dono. Os celulares
-- que ainda tiverem marcas guardadas continuam esperando a tabela que não existe mais.
-- drop function if exists public.comerciais_dos_lugares(text[]);
-- drop function if exists desligado.comerciais_dos_lugares(text[]);
-- drop table if exists public.comerciais;
-- drop table if exists desligado.comerciais;

-- ===== 030_evidencia_do_servidor.sql =====
-- O dia e a hora da evidência quem põe é o banco, e porta verificada só muda com quem administra
-- (07/11). O app nunca manda `dia` nem `criado_em` (servicos/nuvem.ts): os dois vêm do padrão da
-- tabela, o dia em Maceió e a hora em que a marca chega. Mas o banco aceitava os dois vindos de
-- fora, e a contagem das portas e dos lugares usa o dia: um mesmo motorista com dias escolhidos
-- somava passagens. E mesmo com o dia de verdade, dias acumulados pela mesma conta são a mesma
-- fonte repetida, não confirmação de outra pessoa.
--
-- - Gravar: o motorista escreve só as colunas que o app manda. `criado_em`, `dia`,
--   `motorista_id`, `pendente`, `recusada` e `disputa` ficam com o padrão e com o gatilho. Quem
--   manda uma delas recebe erro (42501), em vez de ver o valor trocado sem saber. A chave de
--   serviço (`npm run restaurar`) continua gravando o que o backup tinha.
-- - Disputa: marcação ou passagem nova de quem não administra, a mais de 30 m da porta verificada
--   daquele endereço, nasce pendente e em disputa, de qualquer conta. A até 30 m continua apoiando
--   a porta como antes, e ainda pode mexer nela dentro desses 30 m (limite conhecido). Porta nova,
--   sem nada verificado antes, continua como era.
-- - Na disputa, aprovar não serve: pela contagem, a marca aprovada pode trocar a porta ou não, e o
--   resultado seria da conta, não de quem decidiu. O Admin define a posição como porta (grava a
--   marcação dele, que vence) ou apaga. `decidir_marcas` recusa aprovar enquanto a marca estiver
--   a mais de 30 m da porta verificada.
-- - O que já está gravado não muda: a regra de leitura (`posicoes_com`) é a mesma, e a disputa
--   vale só para o que chegar depois.
--
-- Como toda pendente, a passagem em disputa também sai da âncora do CEP e do nome das ruas.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter table public.correcoes add column if not exists disputa boolean not null default false;
alter table public.observacoes add column if not exists disputa boolean not null default false;

-- Tirar o direito de gravar na tabela inteira tira junto o das colunas. Por isso a ordem: primeiro
-- tira, depois devolve coluna por coluna (e rodar de novo dá no mesmo).
revoke insert on public.correcoes, public.observacoes, public.lugares, public.reclamacoes from authenticated;
grant insert (chave_lugar, lat, lng) on public.correcoes to authenticated;
grant insert (chave_lugar, lat, lng, precisao_m, endereco, rua, rua_chave, no_pino) on public.observacoes to authenticated;
grant insert (nome_chave, nome, cidade, lat, lng, endereco) on public.lugares to authenticated;
grant insert (chave_lugar, motivo) on public.reclamacoes to authenticated;

-- A da 022, e a disputa. O lugar com nome não tem porta: fica só com a conferência.
create or replace function public.nasce_pendente() returns trigger
language plpgsql security definer set search_path = public as $$
declare admin boolean; conferir boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  select p.papel = 'admin', p.conferir into admin, conferir from public.perfis p where p.id = new.motorista_id;
  new.pendente := coalesce(conferir and not admin, false);
  -- separado: o `new.chave_lugar` de dentro não existe no lugar com nome
  if tg_table_name in ('correcoes', 'observacoes') and not coalesce(admin, false) then
    if exists (select 1 from public.posicoes_com(array[new.chave_lugar], null) v
                where v.situacao = 'confirmado' and not public.perto(v.lat, v.lng, new.lat, new.lng)) then
      new.pendente := true;
      new.disputa := true;
    end if;
  end if;
  return new;
end $$;

revoke all on function public.nasce_pendente() from public, anon, authenticated;

-- A da 022, e mais três colunas: `disputa` quando a marca dele ainda está a mais de 30 m da porta
-- verificada, e o ponto dela (`marca_*`), que é o que o Admin define como porta. A disputa com
-- marcação aparece sempre: é alguém dizendo que a porta está em outro lugar. A só de passagem
-- aparece quando mudaria a porta, como antes: passagem longe, sozinha, costuma ser o GPS.
drop function if exists public.marcas_em_conferencia();

create function public.marcas_em_conferencia()
returns table (motorista_id uuid, nome text, chave_lugar text, endereco text, criado_em timestamptz,
               lat double precision, lng double precision, situacao text,
               lat_antes double precision, lng_antes double precision, situacao_antes text,
               pino_lat double precision, pino_lng double precision, no_pino boolean,
               disputa boolean, marca_lat double precision, marca_lng double precision)
language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra confere as marcações';
  end if;
  for d in
    select x.mid, array_agg(distinct x.chave) as ks
    from (select c.motorista_id as mid, c.chave_lugar as chave from public.correcoes c where c.pendente
          union all
          select o.motorista_id, o.chave_lugar from public.observacoes o where o.pendente) x
    group by x.mid
  loop
    return query
      with com as (select * from public.posicoes_com(d.ks, d.mid)),
           sem as (select * from public.posicoes_com(d.ks, null)),
           briga as (
             select distinct on (b.chave) b.chave, b.lat, b.lng, b.de_correcao
             from (select c.chave_lugar as chave, c.lat, c.lng, c.criado_em, true as de_correcao
                     from public.correcoes c
                    where c.pendente and c.disputa and c.motorista_id = d.mid and c.chave_lugar = any (d.ks)
                   union all
                   select o.chave_lugar, o.lat, o.lng, o.criado_em, false
                     from public.observacoes o
                    where o.pendente and o.disputa and not o.recusada and o.motorista_id = d.mid and o.chave_lugar = any (d.ks)) b
             join sem v on v.chave_lugar = b.chave and v.situacao = 'confirmado' and not public.perto(v.lat, v.lng, b.lat, b.lng)
             order by b.chave, b.de_correcao desc, b.criado_em desc)
      select d.mid, pf.nome, k.chave,
        coalesce(
          (select pa.endereco || coalesce(', ' || nullif(pa.bairro, ''), '') from public.pacotes pa join public.rotas r on r.id = pa.rota_id
            where r.motorista_id = d.mid and pa.chave_lugar = k.chave order by pa.criado_em desc limit 1),
          (select o.endereco from public.observacoes o
            where o.motorista_id = d.mid and o.chave_lugar = k.chave and o.endereco is not null order by o.criado_em desc limit 1),
          k.chave),
        (select max(t.criado_em) from (
          select c.criado_em from public.correcoes c where c.pendente and c.motorista_id = d.mid and c.chave_lugar = k.chave
          union all
          select o.criado_em from public.observacoes o where o.pendente and o.motorista_id = d.mid and o.chave_lugar = k.chave) t),
        com.lat, com.lng, com.situacao, sem.lat, sem.lng, sem.situacao,
        pino.lat, pino.lng,
        not exists (select 1 from public.correcoes c where c.pendente and c.motorista_id = d.mid and c.chave_lugar = k.chave)
          and not exists (select 1 from public.observacoes o
                           where o.pendente and o.motorista_id = d.mid and o.chave_lugar = k.chave and not o.no_pino),
        briga.chave is not null, briga.lat, briga.lng
      from unnest(d.ks) k(chave)
      join public.perfis pf on pf.id = d.mid
      left join com on com.chave_lugar = k.chave
      left join sem on sem.chave_lugar = k.chave
      left join briga on briga.chave = k.chave
      left join lateral (
        select pa.lat, pa.lng from public.pacotes pa join public.rotas r on r.id = pa.rota_id
        where r.motorista_id = d.mid and pa.chave_lugar = k.chave and pa.lat is not null and com.lat is not null
        order by power(pa.lat - com.lat, 2) + power(pa.lng - com.lng, 2) limit 1) pino on true
      where com.chave_lugar is distinct from sem.chave_lugar
         or com.situacao is distinct from sem.situacao
         or not public.perto(com.lat, com.lng, sem.lat, sem.lng, 1)
         or briga.de_correcao;
  end loop;
end $$;

revoke all on function public.marcas_em_conferencia() from public, anon;
grant execute on function public.marcas_em_conferencia() to authenticated;

-- A da 022, e a recusa de aprovar a disputa. Depois que o Admin define a porta no ponto dela, a
-- marca deixa de estar longe e pode ser aprovada como qualquer outra.
drop function if exists public.decidir_marcas(uuid, text[], boolean);

create function public.decidir_marcas(motorista uuid, chaves text[], aprovar boolean)
returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; m int;
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra confere as marcações';
  end if;
  if cardinality(chaves) > 500 then
    raise exception 'no máximo 500 endereços de uma vez';
  end if;
  if aprovar and exists (
    select 1
    from (select c.chave_lugar, c.lat, c.lng from public.correcoes c
           where c.pendente and c.disputa and c.motorista_id = motorista and c.chave_lugar = any (chaves)
          union all
          select o.chave_lugar, o.lat, o.lng from public.observacoes o
           where o.pendente and o.disputa and o.motorista_id = motorista and o.chave_lugar = any (chaves)) b
    join public.posicoes_com(chaves, null) v on v.chave_lugar = b.chave_lugar and v.situacao = 'confirmado'
    where not public.perto(v.lat, v.lng, b.lat, b.lng)) then
    raise exception 'marcação em disputa com uma porta verificada: defina a posição como porta ou apague';
  end if;
  if aprovar then
    update public.lugares l set pendente = false
     where l.pendente and l.motorista_id = motorista and exists (
       select 1 from public.correcoes c where c.pendente and c.motorista_id = motorista and c.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, c.lat, c.lng, 1)
       union all
       select 1 from public.observacoes o where o.pendente and o.motorista_id = motorista and o.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, o.lat, o.lng, 1));
    update public.correcoes set pendente = false where pendente and correcoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
    update public.observacoes set pendente = false where pendente and observacoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
  else
    delete from public.lugares l
     where l.pendente and l.motorista_id = motorista and exists (
       select 1 from public.correcoes c where c.pendente and c.motorista_id = motorista and c.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, c.lat, c.lng, 1)
       union all
       select 1 from public.observacoes o where o.pendente and o.motorista_id = motorista and o.chave_lugar = any (chaves) and public.perto(l.lat, l.lng, o.lat, o.lng, 1));
    delete from public.correcoes where pendente and correcoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
    update public.observacoes set pendente = false, recusada = true where pendente and observacoes.motorista_id = motorista and chave_lugar = any (chaves);
    get diagnostics m = row_count; n := n + m;
  end if;
  return n;
end $$;

revoke all on function public.decidir_marcas(uuid, text[], boolean) from public, anon;
grant execute on function public.decidir_marcas(uuid, text[], boolean) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode,
-- e depois rode de novo, da 022, o trecho do `nasce_pendente`, da `marcas_em_conferencia` e da
-- `decidir_marcas`. As colunas `disputa` podem ficar: sem o gatilho, nascem falsas.
-- grant insert on public.correcoes, public.observacoes, public.lugares, public.reclamacoes to authenticated;

-- ===== 032_link_sem_posicao.sql =====
-- O link do cliente que não traz a posição (12/11).
--
-- O cliente manda a localização pelo WhatsApp; o motorista abre no Maps, compartilha, e o link curto
-- (maps.app.goo.gl) de muitos lugares (endereço de casa, conjunto habitacional) leva só ao endereço e
-- ao código do lugar no Google (!1s0x…:0x…), sem a posição. A 027 devolvia isso, e o app dizia "Esse
-- link do Maps não traz a posição". O Luan colou dois desses no mesmo dia.
--
-- A página "embutida" do Google, aberta pelo número desse lugar, traz a posição colada ao código e ao
-- endereço: [["0x…:0x…","<endereço>",[lat,lng]. O centro do mapa é outro registro da página e não é
-- lido. Esta versão da abrir_link_do_mapa, quando o destino do link curto não traz !3d…!4d…, abre essa
-- página e devolve a posição como !3d<lat>!4d<lng>, que o app já lê: o app não muda, e ela vale como
-- qualquer posição de link colado (decisão do dono, 12/11).
--
-- É a posição que o Google tem do LUGAR. Medida em 12/11 contra marcas de GPS de entrega: 15 m num
-- caso e 128 m noutro. A porta continua vindo do "Entreguei aqui".
--
-- Testada num Postgres local (supabase/postgres 17.11, extensão http 1.6): 21 testes, com sabotagens.
-- - O primeiro pedido é o da 027, sem mudar. Lá a extensão seguiu o salto do link curto e devolveu
--   junto o cabeçalho Location do primeiro salto. A de produção também segue (conferido em 12/11:
--   status 200 com um Location; o registro de 28/10 dizia o contrário).
--   A função lê o primeiro Location nos dois casos.
-- - O pedido novo vai a um endereço FIXO do Google, montado só com dígitos (o número do lugar,
--   convertido do hexadecimal): nada do que o motorista manda entra nele. E só sai se o destino do
--   link curto for do próprio Google Maps.
-- - Tempo: 3 s no pedido novo. Nesta extensão, set_config('http.curlopt_timeout_ms', …) não tem efeito;
--   http_set_curlopt tem, mas vale para a sessão inteira, e a conexão do banco é reaproveitada entre
--   pedidos: a saída é uma só e sempre limpa o ajuste (sem isso, o limite vazava para os pedidos
--   seguintes e quebrava links que hoje abrem). A extensão não limita o tamanho da resposta antes de
--   lê-la; a página embutida tem ~3 KB, e acima de 64 KB ela é descartada.
-- - Falha (tempo, rede, página fora ou mudada, sem a posição): devolve o que a 027 devolve hoje, e o
--   app mostra o aviso de link sem posição. Nada é gravado por esta função.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

-- O número do lugar em decimal, a partir do hexadecimal do código (até 16 dígitos, até 2^64).
create or replace function public.numero_do_lugar(hex text) returns text
language plpgsql immutable set search_path = public as $$
declare
  v numeric := 0;
  c text;
begin
  if hex is null or hex !~ '^[0-9a-f]{1,16}$' then
    return null;
  end if;
  foreach c in array regexp_split_to_array(hex, '') loop
    v := v * 16 + (position(c in '0123456789abcdef') - 1);
  end loop;
  return v::text;
end $$;

-- A posição colada ao código do lugar na página embutida, já no formato que o app lê. Só o registro
-- do próprio lugar: o centro do mapa e outros lugares da página não contam.
create or replace function public.posicao_da_embutida(pagina text, codigo text) returns text
language plpgsql immutable set search_path = public as $$
declare
  m text[];
begin
  if pagina is null or codigo is null or codigo !~ '^0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}$' or length(pagina) > 65536 then
    return null;
  end if;
  m := regexp_match(pagina, '\[\["' || codigo || '","(?:[^"\\]|\\.)*",\[(-?[0-9]{1,2}\.[0-9]{4,}),(-?[0-9]{1,3}\.[0-9]{4,})\]');
  if m is null then
    return null;
  end if;
  return '!3d' || m[1] || '!4d' || m[2];
end $$;

revoke all on function public.numero_do_lugar(text), public.posicao_da_embutida(text, text) from public, anon, authenticated;

-- Os dois pedidos. Chamada só pela abrir_link_do_mapa, que confere quem pede e o link antes.
create or replace function public.seguir_link_do_mapa(link text)
returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  r extensions.http_response;
  destino text;
  codigo text[];
begin
  r := extensions.http_get(link);
  select h.value into destino from unnest(r.headers) h where lower(h.field) = 'location' limit 1;
  if destino is null then
    return substring(r.content from '!3d-?[0-9]+\.[0-9]+!4d-?[0-9]+\.[0-9]+');
  end if;
  -- o destino já traz a posição (o lugar de comércio), ou não é do Google Maps: como era
  if destino ~ '!3d-?[0-9]+\.[0-9]+!4d-?[0-9]+\.[0-9]+' or destino !~ '^https://www\.google\.com/maps/' then
    return destino;
  end if;
  codigo := regexp_match(destino, '!1s(0x[0-9a-f]{1,16}:0x([0-9a-f]{1,16}))(?![0-9a-f])');
  if codigo is null then
    return destino;
  end if;
  -- só o pedido novo tem o limite de 3 s; o primeiro fica como a 027 faz hoje
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '3000');
  begin
    r := extensions.http_get('https://www.google.com/maps/embed?origin=mfe&pb=!1m3!3m2!1m1!4s' || public.numero_do_lugar(codigo[2]));
  exception when others then
    return destino;
  end;
  if r.status <> 200 then
    return destino;
  end if;
  return coalesce(public.posicao_da_embutida(r.content, codigo[1]), destino);
end $$;

revoke all on function public.seguir_link_do_mapa(text) from public, anon, authenticated;

-- Quem pede e o link são conferidos aqui. O limite de 3 s, ligado só antes do pedido à página
-- embutida, é limpo na saída, por qualquer caminho.
create or replace function public.abrir_link_do_mapa(link text)
returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  resultado text;
begin
  if not (public.eh_ativo() or auth.role() = 'service_role') then
    return null;
  end if;
  if link !~ '^https://(maps\.app\.goo\.gl|goo\.gl/maps)/[A-Za-z0-9_-]{1,64}$' then
    return null;
  end if;
  begin
    resultado := public.seguir_link_do_mapa(link);
  exception when others then
    resultado := null;
  end;
  perform extensions.http_reset_curlopt();
  return resultado;
end $$;

revoke all on function public.abrir_link_do_mapa(text) from public, anon;
grant execute on function public.abrir_link_do_mapa(text) to authenticated, service_role;

-- ===== Para voltar como era (só se precisar): rode de novo o 027_link_do_mapa.sql e depois tire os
-- dois traços da linha abaixo e rode.
-- drop function if exists public.seguir_link_do_mapa(text), public.numero_do_lugar(text), public.posicao_da_embutida(text, text);

-- ===== 033_nome_das_entregas_no_mapa.sql =====
-- O nome das ruas das entregas no mapa (24/11, dono: "colocar os nomes, deixar o melhor possível pros
-- entregadores").
--
-- A 023 escreve no mapa o nome da prefeitura onde o mapa (OpenStreetMap) mostra outro nome ou nenhum.
-- As ruas que nasceram das entregas (fonte 'entregas') ficaram de fora, porque o traçado delas sai dos
-- pontos das portas, e desenhá-lo seria inventar a rua. Medido em 24/11: as 70 ruas das entregas
-- estão todas desenhadas no mapa, a 1–20 m das portas, só com outro nome ("Rua Zenza" para a Rua
-- Josefina Alves), grafia diferente ("Travessa Izaura") ou nenhum (a Estrada Aguachuma, 80 entregas).
--
-- Esta coluna guarda, para a rua das entregas, o pedaço do traçado do PRÓPRIO MAPA onde ficam as
-- portas dela: uma lista de linhas [[lat, lng], ...]. O celular escreve ali o nome da planilha, e só
-- o nome: nunca desenha um traço a partir das portas. Quem preenche é `npm run nomes-no-mapa -- gravar`,
-- no computador, junto com a marca `no_mapa = 'sem_nome'` na mesma linha. As outras linhas ficam nulas.
--
-- Sem esta coluna, o celular segue com os nomes da prefeitura, como antes.
--
-- Rodar uma vez em SQL Editor > New query > Run. Depois, no computador: npm run nomes-no-mapa -- gravar

alter table public.ruas add column if not exists linha_no_mapa jsonb;

-- ===== Para voltar como era (só se precisar): tire os dois traços da linha abaixo e rode.
-- alter table public.ruas drop column if exists linha_no_mapa;


-- ===== 034_comentarios.sql =====
-- Comentário no pino (dono, 26/11: "opção de comentário no pino, tipo casa da filha, número da
-- casa ao lado é 500"). O que quem já foi lá sabe e a planilha não diz, para o próximo motorista.
--
-- A 018 decidiu que "texto livre sobre cliente é o tipo de coisa que não se guarda". Aqui o dono
-- escolheu um texto curto sobre o LUGAR: até 120 letras, e o banco recusa o que parece telefone
-- (8 dígitos ou mais seguidos, com espaço, ponto, traço ou parênteses no meio). O app avisa antes,
-- mas quem decide é o banco.
--
-- Como o "cliente xarope" (018) e o pino comercial (031): por endereço (a chave do cliente, com o
-- apartamento num condomínio), um comentário por motorista, que ele troca ou apaga; o admin apaga
-- qualquer um. Os outros motoristas recebem o texto e a data, sem o nome de quem escreveu.
-- Quem escreveu e quando o banco põe sozinho.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create table if not exists public.comentarios (
  id bigint generated always as identity primary key,
  chave_lugar text not null check (length(chave_lugar) between 3 and 300),
  texto text not null check (char_length(texto) between 1 and 120 and texto !~ '([0-9][ .()-]*){8,}'),
  motorista_id uuid not null default auth.uid() references public.perfis (id),
  criado_em timestamptz not null default now()
);
-- um por motorista e endereço: escrever de novo troca o texto, e a fila do celular, que entrega
-- pelo menos uma vez, não vira dois
create unique index if not exists comentarios_um on public.comentarios (chave_lugar, motorista_id);

alter table public.comentarios enable row level security;
-- Ninguém lê nem escreve a tabela direto: só pelas funções abaixo, que checam quem é.
revoke all on public.comentarios from anon, authenticated;

-- Escrever, trocar ou apagar (texto vazio) o comentário de quem chama.
create or replace function public.comentar(chave text, texto_ text)
returns void
language plpgsql security definer set search_path = public as $$
declare t text := trim(coalesce(texto_, ''));
begin
  if not public.eh_ativo() then
    raise exception 'conta desativada';
  end if;
  if t = '' then
    delete from public.comentarios c where c.chave_lugar = chave and c.motorista_id = auth.uid();
    return;
  end if;
  insert into public.comentarios (chave_lugar, texto, motorista_id) values (chave, t, auth.uid())
  on conflict (chave_lugar, motorista_id) do update set texto = excluded.texto, criado_em = now();
end $$;

revoke all on function public.comentar(text, text) from public, anon;
grant execute on function public.comentar(text, text) to authenticated;

-- Quem administra apaga o de qualquer motorista, pelo id que a leitura devolve.
create or replace function public.apagar_comentario(id_ bigint)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then
    raise exception 'apenas quem administra apaga o comentário de outro motorista';
  end if;
  delete from public.comentarios c where c.id = id_;
end $$;

revoke all on function public.apagar_comentario(bigint) from public, anon;
grant execute on function public.apagar_comentario(bigint) to authenticated;

-- O que cada motorista recebe ao carregar a rota: de motoristas ativos, sem o nome de quem escreveu.
create or replace function public.comentarios_dos_lugares(chaves text[])
returns table (id bigint, chave_lugar text, texto text, quando timestamptz, minha boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.chave_lugar, c.texto, c.criado_em, c.motorista_id = auth.uid()
  from public.comentarios c
  join public.perfis p on p.id = c.motorista_id and p.ativo
  where c.chave_lugar = any (chaves) and public.eh_ativo() and cardinality(chaves) <= 500
  order by c.criado_em desc;
$$;

revoke all on function public.comentarios_dos_lugares(text[]) from public, anon;
grant execute on function public.comentarios_dos_lugares(text[]) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo de cada linha e rode.
-- Apaga os comentários junto.
-- drop function if exists public.comentarios_dos_lugares(text[]);
-- drop function if exists public.apagar_comentario(bigint);
-- drop function if exists public.comentar(text, text);
-- drop table if exists public.comentarios;

-- ===== 035_relatos.sql =====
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

-- ===== 036_desvios.sql =====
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

-- ===== 037_caminhos.sql =====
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

-- ===== 038_desfazer_separacao.sql =====
-- Desfazer a separação de uma entrada pelo Admin (dono, 07/12: "quero poder fazer tudo que você pode fazer por lá").
-- A porta de um complemento (chave do endereço|complemento) nasce das marcas (correcoes) e das passagens do GPS
-- (observacoes) dessa chave. Com qualquer uma delas, a `posicoes` responde e o celular separa a entrega ao ler a
-- planilha. O app do admin já apaga as marcas, mas não pode mexer nas passagens: em 07/12 eram 45 passagens em
-- 42 chaves de entrada. Sem elas a separação voltava sozinha.
--
-- Esta função faz as duas coisas de uma vez, só para quem administra, e só numa chave que é a do endereço mais um
-- complemento: a porta do número nunca é tocada. As passagens não são apagadas, ficam recusadas, como as que o
-- Admin recusa na conferência. A `posicoes` deixa de contá-las e o registro continua no banco.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

create or replace function public.desfazer_separacao(geral text, entrada text)
returns json
language plpgsql security definer set search_path = public as $$
declare
  marcas int;
  passagens int;
begin
  if not public.eh_admin() then
    raise exception 'só quem administra desfaz uma separação';
  end if;
  if coalesce(geral, '') = '' or entrada is null or length(entrada) <= length(geral) + 1
     or left(entrada, length(geral) + 1) <> geral || '|' then
    raise exception 'não é a chave de uma entrada deste endereço';
  end if;
  delete from public.correcoes where chave_lugar = entrada;
  get diagnostics marcas = row_count;
  update public.observacoes set recusada = true, pendente = false where chave_lugar = entrada and not recusada;
  get diagnostics passagens = row_count;
  return json_build_object('marcas', marcas, 'passagens', passagens);
end $$;

revoke all on function public.desfazer_separacao(text, text) from public, anon;
grant execute on function public.desfazer_separacao(text, text) to authenticated;


-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode.
-- drop function if exists public.desfazer_separacao(text, text);

-- ===== 039_apagar_com_volta.sql =====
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

-- ===== 040_porta_estimada.sql =====
-- A porta que o Admin marca de longe é estimada, não verificada (dono, 08/12, revisando a rota do João em Mosqueiro:
-- "diferente da minha conta quando estou na rua, que já verifica direto pq estou marcando na frente da casa, essas
-- assim que estamos 'na sorte' melhor ser diferente mesmo"). Até aqui, toda marca de quem administra passava na frente
-- de tudo e chegava aos motoristas como "Endereço verificado por quem administra", mesmo a feita olhando o mapa.
--
-- - `correcoes.estimada`: o Admin grava assim o toque no mapa e o link colado do Google. A marca na rua (Estou aqui,
--   Entreguei aqui) e o "Definir"/"Confirmar" no ponto de um motorista continuam como antes. Só vale para quem
--   administra: o gatilho zera a de qualquer outra conta.
-- - Na `posicoes_com`, a estimada sozinha sai como situacao 'estimado' (fonte 'estimada'): o celular leva o pino até
--   ela, em laranja, sem chamar de verificada. Ela fica na frente do ponto da planilha e das marcas antigas, e perde:
--   - para qualquer porta verificada;
--   - para a marca de um motorista feita depois dela, a mais de 30 m. Essa nem nasce em disputa: a disputa (030) é só
--     contra porta 'confirmado'.
-- - Entrega no ponto dela (ou marca de motorista a até 30 m) a verifica, pela contagem de sempre: sai 'confirmado',
--   fonte 'entrega'.
-- - A lixeira (039) guarda a linha inteira; as de antes desta coluna ganham `estimada: false`, para poderem voltar.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo.

alter table public.correcoes add column if not exists estimada boolean not null default false;
grant insert (estimada) on public.correcoes to authenticated;

update public.lixeira
   set linhas = (select jsonb_agg(case when e ? 'estimada' then e else e || '{"estimada": false}'::jsonb end) from jsonb_array_elements(linhas) e)
 where tabela = 'correcoes' and exists (select 1 from jsonb_array_elements(linhas) e where not e ? 'estimada');

-- A da 030, e a estimada só de quem administra.
create or replace function public.nasce_pendente() returns trigger
language plpgsql security definer set search_path = public as $$
declare admin boolean; conferir boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  select p.papel = 'admin', p.conferir into admin, conferir from public.perfis p where p.id = new.motorista_id;
  new.pendente := coalesce(conferir and not admin, false);
  -- separado: o `new.chave_lugar` de dentro não existe no lugar com nome
  if tg_table_name in ('correcoes', 'observacoes') and not coalesce(admin, false) then
    if exists (select 1 from public.posicoes_com(array[new.chave_lugar], null) v
                where v.situacao = 'confirmado' and not public.perto(v.lat, v.lng, new.lat, new.lng)) then
      new.pendente := true;
      new.disputa := true;
    end if;
  end if;
  if tg_table_name = 'correcoes' and not coalesce(admin, false) then
    new.estimada := false;
  end if;
  return new;
end $$;

revoke all on function public.nasce_pendente() from public, anon, authenticated;

-- A da 022, com a marca estimada de quem administra.
create or replace function public.posicoes_com(chaves text[], incluir uuid)
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, motorista_id uuid)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em,
      p.papel = 'admin' and not c.estimada as admin, p.papel = 'admin' and c.estimada as estimada
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves) and (not c.pendente or c.motorista_id = incluir)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em, o.no_pino
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves) and not o.recusada and (not o.pendente or o.motorista_id = incluir)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, estimada, true as de_correcao, false as no_pino from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false, false, no_pino from passagem
  ),
  contada as (
    select a.*,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and b.no_pino and public.perto(a.lat, a.lng, b.lat, b.lng))::int as npp,
      -- a estimada perde para a marca de um motorista feita depois dela, em outro lugar
      a.estimada and exists (select 1 from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and not b.admin and not b.estimada
                              and b.criado_em > a.criado_em and not public.perto(a.lat, a.lng, b.lat, b.lng)) as vencida
    from marca a
  ),
  julgada as (
    select c.*, (c.admin or c.nc >= 2 or (c.nc >= 1 and c.np >= 1) or c.np >= 2 or c.npp >= 1) as confirma
    from contada c
  ),
  melhor as (
    select distinct on (julgada.chave_lugar) julgada.*
    from julgada
    order by julgada.chave_lugar, julgada.admin desc, julgada.confirma desc, (julgada.estimada and not julgada.vencida) desc,
             (julgada.nc * 2 + julgada.np) desc, julgada.de_correcao desc, julgada.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.confirma then 'confirmado' when m.estimada and not m.vencida then 'estimado'
              when m.de_correcao then 'sugestao' else 'pouco' end,
         m.nc, m.np,
         case when m.admin then 'admin' when m.estimada and m.confirma then 'entrega'
              when m.estimada and not m.vencida then 'estimada' when m.nc > 0 then 'correcao' else 'entrega' end,
         m.motorista_id
  from melhor m
  where m.confirma or m.de_correcao;
$$;

revoke all on function public.posicoes_com(text[], uuid) from public, anon, authenticated;


-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode. As estimadas voltam a
-- valer como porta verificada de quem administra, como antes desta.
-- update public.correcoes set estimada = false where estimada;

-- ===== 041_so_hoje.sql =====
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

-- ===== 042_entrega_de_quem_administra.sql =====
-- A entrega de quem administra vale como a de qualquer motorista (dono, 12/12, depois da Travessa Cruzeiro do Sul 460
-- de Mosqueiro: "Tenta entender o motivo que esta ocorrendo esses bugs pra nao ocorrer mais"). O Entreguei da conta
-- dele grava a porta como toda entrega grava (correção + passagem no mesmo ponto), mas a correção saía com o peso de
-- quem administra: passava na frente de qualquer porta, sem disputa, e chegava como "verificado por quem administra".
-- Na 460, o toque de 06/12 foi 355 m longe do ponto da Shopee e a ~600 m da casa. Medido em 12/12: das 376 correções
-- que a conta dele fez ao entregar, 14 passaram por cima de uma porta que os motoristas já tinham confirmado.
--
-- - `correcoes.da_entrega`: o celular manda verdadeiro quando a correção sai do Entreguei (a porta vista na entrega).
--   As marcas de propósito continuam sem ela: o Admin, o "Porta errada? Estou aqui", o Definir e o Confirmar.
-- - Na `posicoes_com`, a correção da_entrega de quem administra conta como a de um motorista: precisa da contagem de
--   sempre para confirmar (a passagem da mesma entrega já basta, como para eles), e não fura a fila das outras.
-- - No gatilho, ela entra na disputa como a de um motorista: longe de uma porta confirmada, nasce pendente e aparece no
--   Admin para decidir. Antes de mudar uma porta que os motoristas confirmaram, ele decide de propósito.
-- - As correções de antes desta ficam como estavam (da_entrega falso): o banco não sabe dizer quais foram de entrega.
-- - A lixeira (039) guarda a linha inteira; as de antes desta coluna ganham `da_entrega: false`, para poderem voltar.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo. Rode ANTES de publicar o app que manda
-- a coluna: sem ela, o banco recusa a correção do Entreguei e ela fica presa na fila do celular.

alter table public.correcoes add column if not exists da_entrega boolean not null default false;
grant insert (da_entrega) on public.correcoes to authenticated;

update public.lixeira
   set linhas = (select jsonb_agg(case when e ? 'da_entrega' then e else e || '{"da_entrega": false}'::jsonb end) from jsonb_array_elements(linhas) e)
 where tabela = 'correcoes' and exists (select 1 from jsonb_array_elements(linhas) e where not e ? 'da_entrega');

-- A da 040, com a correção do Entreguei de quem administra julgada como a de um motorista.
create or replace function public.nasce_pendente() returns trigger
language plpgsql security definer set search_path = public as $$
declare admin boolean; conferir boolean; julgar boolean;
begin
  if auth.role() = 'service_role' then
    return new;
  end if;
  select p.papel = 'admin', p.conferir into admin, conferir from public.perfis p where p.id = new.motorista_id;
  new.pendente := coalesce(conferir and not admin, false);
  julgar := tg_table_name in ('correcoes', 'observacoes') and not coalesce(admin, false);
  -- separado: só a correção tem `da_entrega`
  if tg_table_name = 'correcoes' then
    julgar := julgar or new.da_entrega;
  end if;
  -- separado: o `new.chave_lugar` de dentro não existe no lugar com nome
  if julgar then
    if exists (select 1 from public.posicoes_com(array[new.chave_lugar], null) v
                where v.situacao = 'confirmado' and not public.perto(v.lat, v.lng, new.lat, new.lng)) then
      new.pendente := true;
      new.disputa := true;
    end if;
  end if;
  if tg_table_name = 'correcoes' and not coalesce(admin, false) then
    new.estimada := false;
  end if;
  return new;
end $$;

revoke all on function public.nasce_pendente() from public, anon, authenticated;

-- A da 040, com a correção do Entreguei de quem administra sem o peso de quem administra.
create or replace function public.posicoes_com(chaves text[], incluir uuid)
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, motorista_id uuid)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em,
      p.papel = 'admin' and not c.estimada and not c.da_entrega as admin, p.papel = 'admin' and c.estimada as estimada
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves) and (not c.pendente or c.motorista_id = incluir)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em, o.no_pino
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves) and not o.recusada and (not o.pendente or o.motorista_id = incluir)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, estimada, true as de_correcao, false as no_pino from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false, false, no_pino from passagem
  ),
  contada as (
    select a.*,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and b.no_pino and public.perto(a.lat, a.lng, b.lat, b.lng))::int as npp,
      -- a estimada perde para a marca de um motorista feita depois dela, em outro lugar
      a.estimada and exists (select 1 from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and not b.admin and not b.estimada
                              and b.criado_em > a.criado_em and not public.perto(a.lat, a.lng, b.lat, b.lng)) as vencida
    from marca a
  ),
  julgada as (
    select c.*, (c.admin or c.nc >= 2 or (c.nc >= 1 and c.np >= 1) or c.np >= 2 or c.npp >= 1) as confirma
    from contada c
  ),
  melhor as (
    select distinct on (julgada.chave_lugar) julgada.*
    from julgada
    order by julgada.chave_lugar, julgada.admin desc, julgada.confirma desc, (julgada.estimada and not julgada.vencida) desc,
             (julgada.nc * 2 + julgada.np) desc, julgada.de_correcao desc, julgada.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.confirma then 'confirmado' when m.estimada and not m.vencida then 'estimado'
              when m.de_correcao then 'sugestao' else 'pouco' end,
         m.nc, m.np,
         case when m.admin then 'admin' when m.estimada and m.confirma then 'entrega'
              when m.estimada and not m.vencida then 'estimada' when m.nc > 0 then 'correcao' else 'entrega' end,
         m.motorista_id
  from melhor m
  where m.confirma or m.de_correcao;
$$;

revoke all on function public.posicoes_com(text[], uuid) from public, anon, authenticated;


-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode. As correções do
-- Entreguei de quem administra voltam a valer como porta de quem administra; o gatilho e a função ficam, e sem marca
-- nenhuma fazem o mesmo que a 040.
-- update public.correcoes set da_entrega = false where da_entrega;

-- ===== 043_entrega_longe_do_pino.sql =====
-- O Entreguei longe do pino não confirma a porta sozinho (dono, 12/12: "Tenta entender o motivo que esta ocorrendo
-- esses bugs pra nao ocorrer mais"). Toda entrega grava a porta onde o GPS estava no toque, até 3 km do pino. Medido em
-- 12/12, em 9.175 entregas desde 19/09, comparando com a entrega seguinte de outro motorista na mesma casa:
--
--   distância do toque ao pino da rota   com prova   certa   dúvida   errada
--   até 30 m                              1.930       94%     3%       3%
--   30 a 150 m                            316         70%     27%      3%
--   150 m a 1 km                          123         45%     5%       50%
--   mais de 1 km                          23          30%     4%       65%
--
-- Longe, metade estava errada: tocado de outra casa (70% das erradas: até 30 m e 2 minutos de outra
-- entrega) ou sozinho, como a Travessa Cruzeiro do Sul 460. E virava porta confirmada para todos.
--
-- - `correcoes.longe`: o celular manda verdadeiro quando a correção do Entreguei sai a 150 m ou mais do pino que o
--   motorista seguia.
-- - Na `posicoes_com`, ela não conta para confirmar: nem a si mesma, nem a passagem da mesma entrega. Chega aos outros
--   como sugestão ("Outro motorista marcou este endereço em outro lugar", no Conferir), e o pino deles fica onde
--   estava. Confirma como sempre quando outra entrega cai no mesmo ponto (duas passagens) ou outra marca concorda.
-- - Ela também não vence a porta estimada por quem administra: a estimada fica até uma entrega confirmar uma das duas.
-- - Longe de uma porta confirmada, a disputa é a de sempre (030).
-- - A lixeira (039) guarda a linha inteira; as de antes desta coluna ganham `longe: false`, para poderem voltar.
--
-- Rodar uma vez em SQL Editor > New query > Run, depois da 042. Pode rodar de novo sem medo. Rode ANTES de publicar o
-- app que manda a coluna: sem ela, o banco recusa a correção e ela fica presa na fila do celular.

alter table public.correcoes add column if not exists longe boolean not null default false;
grant insert (longe) on public.correcoes to authenticated;

update public.lixeira
   set linhas = (select jsonb_agg(case when e ? 'longe' then e else e || '{"longe": false}'::jsonb end) from jsonb_array_elements(linhas) e)
 where tabela = 'correcoes' and exists (select 1 from jsonb_array_elements(linhas) e where not e ? 'longe');

-- A da 042, com a correção do Entreguei longe do pino fora da contagem.
create or replace function public.posicoes_com(chaves text[], incluir uuid)
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, motorista_id uuid)
language sql stable security definer set search_path = public as $$
  with correcao as (
    select distinct on (c.chave_lugar, c.motorista_id)
      c.chave_lugar, c.motorista_id, c.lat, c.lng, c.criado_em,
      p.papel = 'admin' and not c.estimada and not c.da_entrega as admin, p.papel = 'admin' and c.estimada as estimada,
      c.longe
    from public.correcoes c
    join public.perfis p on p.id = c.motorista_id and p.ativo
    where c.chave_lugar = any (chaves) and (not c.pendente or c.motorista_id = incluir)
    order by c.chave_lugar, c.motorista_id, c.criado_em desc
  ),
  passagem as (
    select distinct on (o.chave_lugar, o.motorista_id, o.dia)
      o.chave_lugar, o.motorista_id, o.lat, o.lng, o.criado_em, o.no_pino
    from public.observacoes o
    join public.perfis p on p.id = o.motorista_id and p.ativo
    where o.chave_lugar = any (chaves) and not o.recusada and (not o.pendente or o.motorista_id = incluir)
    order by o.chave_lugar, o.motorista_id, o.dia, o.criado_em desc
  ),
  marca as (
    select chave_lugar, motorista_id, lat, lng, criado_em, admin, estimada, true as de_correcao, false as no_pino, longe from correcao
    union all
    select chave_lugar, motorista_id, lat, lng, criado_em, false, false, false, no_pino, false from passagem
  ),
  contada as (
    select a.*,
      -- a correção do Entreguei longe do pino não conta: nem a favor dela, nem da passagem da mesma entrega
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and not b.longe and public.perto(a.lat, a.lng, b.lat, b.lng))::int as nc,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and public.perto(a.lat, a.lng, b.lat, b.lng))::int as np,
      (select count(*) from marca b where b.chave_lugar = a.chave_lugar and not b.de_correcao and b.no_pino and public.perto(a.lat, a.lng, b.lat, b.lng))::int as npp,
      -- a estimada perde para a marca de um motorista feita depois dela, em outro lugar
      a.estimada and exists (select 1 from marca b where b.chave_lugar = a.chave_lugar and b.de_correcao and not b.admin and not b.estimada and not b.longe
                              and b.criado_em > a.criado_em and not public.perto(a.lat, a.lng, b.lat, b.lng)) as vencida
    from marca a
  ),
  julgada as (
    select c.*, (c.admin or c.nc >= 2 or (c.nc >= 1 and c.np >= 1) or c.np >= 2 or c.npp >= 1) as confirma
    from contada c
  ),
  melhor as (
    select distinct on (julgada.chave_lugar) julgada.*
    from julgada
    order by julgada.chave_lugar, julgada.admin desc, julgada.confirma desc, (julgada.estimada and not julgada.vencida) desc,
             (julgada.nc * 2 + julgada.np) desc, julgada.de_correcao desc, julgada.criado_em desc
  )
  select m.chave_lugar, m.lat, m.lng,
         case when m.confirma then 'confirmado' when m.estimada and not m.vencida then 'estimado'
              when m.de_correcao then 'sugestao' else 'pouco' end,
         m.nc, m.np,
         case when m.admin then 'admin' when m.estimada and m.confirma then 'entrega'
              when m.estimada and not m.vencida then 'estimada' when m.nc > 0 then 'correcao' else 'entrega' end,
         m.motorista_id
  from melhor m
  where m.confirma or m.de_correcao;
$$;

revoke all on function public.posicoes_com(text[], uuid) from public, anon, authenticated;


-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode. As correções longe voltam
-- a contar como as outras; a função fica, e sem marca nenhuma faz o mesmo que a 042.
-- update public.correcoes set longe = false where longe;

-- ===== 044_entradas.sql =====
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

-- ===== 045_portas_sem_numero.sql =====
-- O número com o nome de um S/N do mesmo CEP (dono, na rua, 23/12, Rua do Cemitério, 50, "Rosa de saron": o pino da
-- Shopee caiu a 523 m da Mercearia Rosa de Saron, que o Pedro tinha entregado e marcado no dia anterior, escrita sem
-- número). A porta do S/N fica na chave "CEP|sn|complemento" (21/12), e a do número em "CEP|número": o celular só
-- pergunta pelas chaves que ele monta, e as duas nunca se encontravam.
--
-- Esta função devolve as portas dos S/N com complemento dos CEPs perguntados, como a `posicoes` devolve (a mesma conta,
-- `posicoes_com`). Quem decide se o nome bate é o celular (logica/portaPeloNome.ts), e o pino vai como estimado, em
-- laranja, nunca como verificado. Só leitura: nada é gravado. A chave antiga "CEP|sn", de todo S/N do CEP, não entra.
--
-- Rodar uma vez em SQL Editor > New query > Run. Pode rodar de novo sem medo. Antes de rodar, o celular faz a pergunta,
-- recebe erro e segue como hoje.

create or replace function public.portas_sem_numero(ceps text[])
returns table (chave_lugar text, lat double precision, lng double precision, situacao text,
               motoristas int, entregas int, fonte text, minha boolean)
language sql stable security definer set search_path = public as $$
  with pedidos as (
    -- só CEP de 8 dígitos: o texto vai para dentro do like
    select distinct c from unnest(ceps) c where c ~ '^[0-9]{8}$'
  ),
  chaves as (
    select distinct x.chave_lugar from public.correcoes x join pedidos on x.chave_lugar like pedidos.c || '|sn|%'
    union
    select distinct o.chave_lugar from public.observacoes o join pedidos on o.chave_lugar like pedidos.c || '|sn|%'
  )
  select p.chave_lugar, p.lat, p.lng, p.situacao, p.motoristas, p.entregas, p.fonte, p.motorista_id = auth.uid()
  from public.posicoes_com(array(select chave_lugar from chaves), null) p
  where public.eh_ativo() and cardinality(ceps) <= 100;
$$;

revoke all on function public.portas_sem_numero(text[]) from public, anon;
grant execute on function public.portas_sem_numero(text[]) to authenticated;

-- ===== Para voltar como era (só se precisar): tire os dois traços do começo da linha e rode.
-- drop function if exists public.portas_sem_numero(text[]);

-- ===== 046_separar_sozinho.sql =====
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


-- ===== 047_erros_do_celular.sql =====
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


-- ===== 048_devolver_honesto.sql =====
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


-- ===== 049_restaurar_com_ids.sql =====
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


-- ===== 050_separacao_respeita_conferencia.sql =====
-- A separação sozinha (046) respeita a conferência e o que o Admin tirou (auditoria de segurança de 28/12; dono, 28/12:
-- "o conserto certo é excluir quem está em conferência ou desativado, não o status pendente em si").
--
-- A 046 separa a entrada com duas passagens a mais de 30 m da porta confirmada. Toda passagem assim, de quem não
-- administra, nasce pendente e em disputa (030): é o caso que a regra existe para pegar, e ela continua contando. O que
-- mudou:
--
-- - Na criação: a passagem de quem está em conferência (perfis.conferir, sem ser admin) ou desativado não separa, nem
--   como a nova nem como a anterior. Antes um motorista novo em conferência, sozinho, criava uma porta para todos.
-- - Na leitura: `portas_separadas()` só devolve a separação enquanto as passagens que a provaram existem, não estão
--   recusadas e são de motorista ativo e fora da conferência. Apagar uma passagem no Admin, recusar ou desativar o
--   motorista tira a separação de todos, sem reescrever linha; Devolver da lixeira as duas traz de volta, e uma só não.
--   O autor em conferência também não a vê (dono, 28/12: "o mais seguro é não aparecer para ninguém"), diferente da
--   marca pendente, que a 022 mostra a ele.
-- - "Desfazer separação" do Admin (038) também junta a separação automática daquela entrada, com quem juntou. Sem
--   separação automática, junta 0 e o resto é o de antes.
--
-- A linha da separação que sumiu na leitura fica na tabela: a entrada não se separa de novo sozinha, como a juntada.
-- Medido em 28/12, só leitura: `portas_separadas` vazia na produção (281 passagens com chave da entrada, 19 em
-- disputa). Nada a migrar.
--
-- Rodar uma vez em SQL Editor > New query > Run, depois da 049. Pode rodar de novo sem medo. Se rodar a 046 de novo,
-- rode esta depois: a 046 põe de volta as funções de antes.

-- O motorista cujas passagens contam para separar: ativo e fora da conferência (quem administra nunca está).
create or replace function public.separa_pelas_passagens(motorista uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis p where p.id = motorista and p.ativo and (not p.conferir or p.papel = 'admin'))
$$;
revoke all on function public.separa_pelas_passagens(uuid) from public, anon, authenticated;

create or replace function public.separar_sozinho() returns trigger
language plpgsql security definer set search_path = public as $$
declare porta record; outra record;
begin
  if new.chave_entrada is null or new.recusada or not public.separa_pelas_passagens(new.motorista_id) then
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
     and public.separa_pelas_passagens(o.motorista_id)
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

-- As separações ativas dos números ou das entradas pedidas, só enquanto todas as passagens que as provaram valem.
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
    where (s.chave_lugar = any (chaves) or s.chave_entrada = any (chaves)) and s.juntada_em is null
      and (select count(*) from public.observacoes o
            where o.id = any (s.passagens) and not o.recusada and public.separa_pelas_passagens(o.motorista_id))
          = cardinality(s.passagens);
end $$;
revoke all on function public.portas_separadas(text[]) from public, anon;
grant execute on function public.portas_separadas(text[]) to authenticated;

-- A da 038, e a separação automática da entrada juntada, com quem juntou.
create or replace function public.desfazer_separacao(geral text, entrada text)
returns json
language plpgsql security definer set search_path = public as $$
declare
  marcas int;
  passagens int;
  automaticas int;
begin
  if not public.eh_admin() then
    raise exception 'só quem administra desfaz uma separação';
  end if;
  if coalesce(geral, '') = '' or entrada is null or length(entrada) <= length(geral) + 1
     or left(entrada, length(geral) + 1) <> geral || '|' then
    raise exception 'não é a chave de uma entrada deste endereço';
  end if;
  delete from public.correcoes where chave_lugar = entrada;
  get diagnostics marcas = row_count;
  update public.observacoes set recusada = true, pendente = false where chave_lugar = entrada and not recusada;
  get diagnostics passagens = row_count;
  update public.portas_separadas set juntada_em = now(), juntada_por = auth.uid()
   where chave_entrada = entrada and juntada_em is null;
  get diagnostics automaticas = row_count;
  return json_build_object('marcas', marcas, 'passagens', passagens, 'automaticas', automaticas);
end $$;

revoke all on function public.desfazer_separacao(text, text) from public, anon;
grant execute on function public.desfazer_separacao(text, text) to authenticated;

-- ===== Para voltar como era (só se precisar): rode de novo a 046 (supabase/046_separar_sozinho.sql) e, do arquivo
-- supabase/038_desfazer_separacao.sql, o bloco do desfazer_separacao. Depois, tirando os dois traços:
-- drop function if exists public.separa_pelas_passagens(uuid);
