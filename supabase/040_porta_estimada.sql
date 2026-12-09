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
