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
