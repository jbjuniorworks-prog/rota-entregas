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
