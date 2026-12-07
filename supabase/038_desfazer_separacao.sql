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
