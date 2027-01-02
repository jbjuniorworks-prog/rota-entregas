# Threat model: rota-entregas
<!-- threat-model-format: 1 -->

Rascunho de 28/12, escrito a partir do código. Vale como texto do dono só depois que ele ler e corrigir.
O que não está no repositório vem marcado `(assumed)`.

## System
App de rota (PWA em React, Vite e Leaflet) para os entregadores de uma operação da Shopee em Aracaju.
Publicado como site estático no GitHub Pages a partir da `main`. Os dados ficam num projeto Supabase
(Postgres, Auth e PostgREST), que o app acessa direto do celular, com a chave pública `anon` embutida no
bundle. O repositório é público. Não vão para o celular: `ferramentas/` (scripts do dono, com a chave de
serviço), `testes/` e `supabase/` (as migrações, que o dono roda no SQL Editor).
Contas: poucos motoristas e um ou dois administradores, todos criados pelo Admin. O cadastro aberto do
Supabase fica desligado (`disable_signup: true` na configuração pública do login, conferida em 28/12), e
as contas anônimas também; `supabase/021_conta_nasce_desativada.sql` segura se a opção for religada.

## Principals
- P1 Qualquer pessoa na internet: tem a URL do Supabase e a chave `anon` (estão no bundle e no repositório
  público) e pode chamar o PostgREST, o Auth e as RPCs direto, sem o app. Trusted for: nothing.
- P2 Conta sem perfil ativo: motorista desativado com sessão ainda válida, ou conta criada fora do Admin
  (pelo cadastro do Supabase, se for ligado). Controla os mesmos pedidos de P1, com um JWT de `authenticated`.
  Trusted for: ler o próprio perfil.
- P3 Quem gera ou repassa a planilha: o arquivo `.xlsx`/`.csv` da SPX, que chega pelo download ou pelo
  compartilhamento do WhatsApp (share target). Controla todo o texto das células: endereço, bairro, CEP, Stop,
  coordenadas. Trusted for: nothing.
- P4 Motorista ativo: carrega a planilha, marca entregas e portas, comenta lugares, manda relatos, grava o
  próprio caminho de GPS. Controla os argumentos das RPCs e das escritas em `rotas`, `pacotes`, `correcoes`
  e afins. Trusted for: as próprias rotas e pacotes; contribuir com marcações de porta que valem para todos,
  passando pela conferência quando `perfis.conferir` está ligado; ler as posições compartilhadas das chaves
  de lugar que pedir.
- P5 Serviços externos que o app consulta: roteamento (OSRM), geocodificação, IBGE, tiles do mapa.
  Controlam as respostas. Trusted for: nothing além de dados de mapa.
- P6 Administrador ativo (`perfis.papel = 'admin'`): cria contas, gera senha, muda papel, decide
  conferências, apaga e devolve marcações. Trusted for: tudo o que o Admin faz.
- P7 Dono no terminal: roda `ferramentas/` com a chave `service_role`, lida do arquivo de ambiente local.
  Trusted for: tudo.
- P8 Quem abre PR no repositório público: controla o código do PR, que roda no CI sem segredos.
  Trusted for: nothing.

## Assets
- A1 Dados de cliente: endereço, CEP e bairro de cada pacote (`pacotes`), comentários de lugar, relatos com
  contexto. Vazar expõe endereços de pessoas reais.
- A2 Portas compartilhadas (`correcoes`, `lugares`, `posicoes`): o ponto em que todos os motoristas entregam.
  Uma porta adulterada manda a equipe inteira para a casa errada.
- A3 Contas e papéis: o papel `admin`, o `ativo` de cada perfil, as senhas que `criar_motorista` e
  `nova_senha` devolvem uma vez.
- A4 Localização dos motoristas: caminho de GPS (`caminhos`), desvios, horários de entrega.
- A5 A chave `service_role` e o site publicado: quem tem a chave lê e escreve o banco inteiro; quem publica
  na `main` troca o app de todos.
- A6 O estado no celular (`localStorage`, fila offline): a rota do dia, que tem de continuar certa sem rede.

## Wanted
- W1 P1 ou P2 lê ou escreve qualquer tabela, ou executa qualquer RPC além das de autenticação. Where: S1.
  Why: o banco é a única barreira entre a chave pública e os dados de cliente (021 já tratou um caso).
- W2 Um motorista lê as rotas, os pacotes (endereços) ou o caminho de GPS de outro motorista. Where: S1.
  Why: dado de cliente e localização de pessoa (assumed).
- W3 Um motorista vira admin, ativa a própria conta, ou executa uma RPC de admin (criar conta, gerar senha,
  mudar papel, decidir conferência, apagar ou devolver marcação). Where: S1, S2. Why: A3 (assumed).
- W4 Um motorista muda a porta compartilhada de um lugar contornando as regras: sem passar pela conferência
  quando ela está ligada, ou por cima de uma porta de admin. Where: S1. Why: A2 (assumed).
- W5 Texto vindo da planilha, de um comentário, de um relato ou de um nome de rua vira HTML ou script na tela
  de outra pessoa, em especial no Admin. Where: S2, S3. Why: um motorista ou uma planilha atacaria o admin
  (assumed).
- W6 Segredo ou dado real entra no repositório ou no bundle publicado: chave de serviço, arquivo de
  ambiente, planilha, print, telefone, e-mail de pessoa real. Where: S5. Why: o repositório é público
  (CLAUDE.md, "Dado real não entra").
- W7 A fila offline aplica numa conta o que foi feito em outra, depois de trocar de conta no mesmo celular,
  ou conta em dobro o que foi reenviado. Where: S4. Why: motoristas já rodaram rota na conta de outro
  (assumed).

## Not wanted
(Vazio no primeiro rascunho. O dono acrescenta os tipos de achado que já fechou como "não vale agir".)

## Validation
- V1 Um achado em S1 diz qual principal (P1, P2, P4) faz o pedido, qual é o pedido (tabela e método do
  PostgREST, ou RPC e argumentos) e qual política ou função, com arquivo e linha em `supabase/`, deixa passar.
  A ordem de leitura é a das migrações: `supabase/000_rodar_tudo.sql` lista todas, e
  `supabase/banco-inteiro.sql` é o banco montado de uma vez.
- V2 Os testes do repositório não provam RLS: `npm test` roda contra uma nuvem simulada, e
  `npm run test:unidade` testa lógica pura. Prova de RLS precisa de um Postgres local montado com
  `supabase/banco-inteiro.sql`. Nunca usar `npm run test:nuvem` para validar: ele escreve no banco de
  produção (CLAUDE.md).
- V3 Um achado de tela (S2, S3) mostra a entrada (célula da planilha, comentário) e a linha que a põe na
  tela sem escapar. Conferir no tamanho de celular (412×915) com `testes/planilhas/rota-d.xlsx` (CLAUDE.md).

## Surfaces
### S1 Banco: políticas RLS e RPCs
- paths: `supabase/*.sql`
- reached by: P1, P2, P4, P6
- input: pedidos do PostgREST e argumentos de RPC, com ou sem JWT de `authenticated`
- invariants:
  - I1 Toda tabela de `public` tem RLS ligada, e nada é concedido a `anon`: as concessões são
    `to authenticated`. Enforced: `supabase/banco-inteiro.sql` (`enable row level security`, `grant ... to authenticated`).
  - I2 O que o motorista lê e escreve exige perfil ativo; desativar o perfil corta o acesso mesmo com a
    sessão ainda válida. Enforced: `supabase/001_inicial.sql` `public.eh_ativo`, políticas `rotas_ver`,
    `rotas_criar`, `pacotes_ver`, `correcoes_criar`.
  - I3 Pacote só se lê, cria ou altera em rota cujo `motorista_id` é `auth.uid()`, ou por admin.
    `registrar_posicoes` é `security invoker` e passa pela mesma política. Enforced: `pacotes_ver`,
    `pacotes_criar`, `pacotes_marcar`; `supabase/011_registro.sql` `registrar_posicoes`.
  - I4 Toda RPC de admin começa por `if not public.eh_admin() then raise`, e só admin altera `perfis`.
    Enforced: `criar_motorista` (019), `nova_senha` e `mudar_papel` (028), `decidir_marcas` (022),
    `apagar_com_volta` (039), `devolver_da_lixeira` (039/048); política `perfis_admin_edita`.
  - I5 Conta nova nasce desativada, a não ser que um admin ativo a crie. Enforced:
    `supabase/021_conta_nasce_desativada.sql` `criar_perfil`.
  - I6 Ninguém muda o próprio papel, e o último admin ativo não é rebaixado. Enforced: `mudar_papel`.
  - I7 O motorista só apaga a própria marcação, e só nas primeiras 24 horas. Enforced: `correcoes_desfazer`.
  - I8 `restaurar_linhas` só roda com a chave de serviço. Enforced: `supabase/049_restaurar_com_ids.sql`
    (`revoke ... from public, anon, authenticated`; `grant ... to service_role`).
  - I9 Toda função `security definer` fixa o `search_path`. Enforced: a cláusula `set search_path` de cada
    função em `supabase/*.sql`.
- sinks: `auth.users` (criar conta, trocar senha), apagar marcações e rotas, `posicoes` (a porta que todos veem)

### S2 Telas do app: mapa, cartões e Admin
- paths: `app/src/componentes/**`
- reached by: P3, P4, P5 (o texto que eles controlam chega aqui); P6 vê o Admin
- input: endereços e números da planilha, comentários, relatos, nomes de rua, respostas de serviços externos
- invariants:
  - I10 Todo HTML que o Leaflet recebe (`L.divIcon`, `bindPopup`) passa o texto por `esc`. Enforced:
    `app/src/componentes/Mapa.tsx` `esc`.
  - I11 O resto das telas mostra texto pelo React, que escapa; o app não usa `dangerouslySetInnerHTML`
    nem `innerHTML`. Enforced: `app/src/componentes/**` (nenhum uso encontrado em 28/12).
  - I12 As ações do Admin só chamam RPCs, e a checagem de papel fica no banco (I4), não na tela.
    Enforced: `app/src/servicos/admin.ts`.
- sinks: `L.divIcon` `html`, `bindPopup`, links `href` montados com dados (WhatsApp, Maps, Waze)

### S3 Planilha e compartilhamento
- paths: `app/src/servicos/arquivos.ts`, `app/src/logica/planilha.ts`, `app/src/logica/importar.ts`, `app/public/sw.js`, `app/public/manifest.webmanifest`
- reached by: P3, P4
- input: os bytes do arquivo escolhido ou compartilhado (`.xlsx`, `.xls`, `.csv`, `.txt`, imagem, PDF)
- invariants:
  - I13 A planilha é lida pela SheetJS como dados, sem fórmulas executadas pelo app. Enforced:
    `app/src/servicos/arquivos.ts` (`XLSX.read`, `type: 'array'`).
  - I14 O número de parada só é aceito como 1 a 4 dígitos; o resto vira pacote adicional. Enforced:
    `app/src/logica/importar.ts` `numeroDaParada`.
  - I15 O share target só aceita POST em `/compartilhar` e guarda o arquivo no cache `compartilhado`, que
    é apagado a cada novo compartilhamento. Enforced: `app/public/sw.js`.
- sinks: o estado no `localStorage`, os pacotes enviados para `pacotes`

### S4 Sessão e fila offline
- paths: `app/src/servicos/nuvem.ts`, `app/src/servicos/rede.ts`, `app/src/loja.ts`, `app/src/acoes/**`
- reached by: P4, P2
- input: a sessão do Supabase guardada no celular, as escritas em fila esperando rede
- invariants:
  - I16 O app usa só a chave `anon`; a sessão do usuário fica no `localStorage`, numa chave própria.
    Enforced: `app/src/servicos/nuvem.ts` (`createClient`, `storageKey`).
  - I17 A fila manda o valor acumulado, e o servidor fica com o maior, para que reenvio não conte em dobro.
    Enforced: `supabase/016_uso_dos_botoes.sql` `contar_uso` (`greatest`).
- sinks: escritas em `rotas`, `pacotes`, `correcoes`, `uso_dos_botoes`

### S5 Repositório, CI e publicação
- paths: `.github/workflows/**`, `ferramentas/guarda-segredos.mjs`, `package.json`, `package-lock.json`, `vite.config.ts`
- reached by: P8, P7
- input: o código de um PR, as dependências do `package-lock.json`, os arquivos que entram num commit
- invariants:
  - I18 O CI recusa planilha fora de `testes/planilhas`, arquivo de ambiente, chave, e-mail de pessoa real,
    código de pacote e telefone. Enforced: `ferramentas/guarda-segredos.mjs`, passo do
    `.github/workflows/publicar.yml`. O mesmo script roda no `pre-commit`:
    `ferramentas/hooks/pre-commit`, ligado por `git config core.hooksPath ferramentas/hooks`. Essa configuração
    é de cada cópia do repositório, não vai no git; numa cópia nova sem ela, só o CI segura.
  - I19 Só um push na `main` publica; PR roda os testes sem permissão de Pages e sem segredos. Enforced:
    `.github/workflows/publicar.yml` (`if: github.ref == 'refs/heads/main' && github.event_name != 'pull_request'`).
  - I20 As actions são fixadas por SHA. Enforced: `.github/workflows/publicar.yml`.
- sinks: o site no GitHub Pages, o histórico público do git

### S6 Ferramentas do dono
- paths: `ferramentas/**`
- reached by: P7
- input: a chave `service_role` do arquivo de ambiente local, planilhas e dados reais no disco do dono
- invariants:
  - I21 A chave de serviço só é lida do arquivo de ambiente local, nunca do código. Enforced:
    `ferramentas/banco.mjs` `ambiente`.
  - I22 Script que comanda o celular de teste corta toda gravação em todas as abas e recusa rodar com mais
    de uma aba do app. Enforced: `ferramentas/celular-leitura.mjs` `soLeitura`.
- sinks: o banco de produção com a chave de serviço

## Global invariants
- G1 A chave `service_role` nunca vai para o app nem para o repositório: o app usa só a chave `anon`
  (I16), e as ferramentas leem a chave do arquivo de ambiente (I21), que fica fora do git (assumed).
- G2 Toda autorização mora no banco (S1). O app esconder um botão não é controle.
