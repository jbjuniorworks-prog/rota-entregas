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
