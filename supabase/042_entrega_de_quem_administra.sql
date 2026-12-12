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
