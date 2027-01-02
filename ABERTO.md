# O que está aberto

Para não ter que reconstruir de memória a cada conversa. Curto de propósito: o **porquê** de cada
decisão está na mensagem do commit que a fez, não aqui.

Atualizado em 01/01/2027.

## O que vem agora (25/12)

Uma linha por frente, com o estado e a próxima ação. O detalhe está na seção da data indicada. A lista de outubro,
logo abaixo, fica como registro.

**Da revisão por eixos de 01/01** (seção "A revisão por eixos"): eixo 1, o que toca dado, fechado. Um defeito consertado no branch `fila-sem-sessao` (commit local, sem push): a fila jogava fora o trabalho quando a sessão ficava sem token. Próximo: os testes de banco no CI, depois o eixo 2 (o que o motorista vê na rua).

**Da revisão completa de 25/12** (seção logo abaixo): o lag do GPS (#188) e o backup com as 19 tabelas (#189)
mergeados em 25/12 com o CI verde. O aviso automático de erro foi levantado e aprovado em três PRs (item logo
abaixo); o PR 1, escudos e registro no celular, foi mergeado no #191 (eb82b34) e publicado em 25/12; o PR 2, o envio pela
fila, no #197 (26/12); o PR 3, a 047 e o quadro no Admin, é o #198 (a 047 já rodada). O backup das
21h de 25/12 saiu com as 19 tabelas e foi conferido. O resto ficou proposto, sem código.

**Aprovado, medido antes de fazer:**
1. **A pergunta no Entreguei: "a porta é aqui?"** (aprovada pelo dono em 15/12). Porta verificada, entrega com
   legenda (complemento) e GPS a mais de 30 m do pino: "A <legenda> fica aqui?". Sim separa aquela legenda neste
   ponto; Não fica como hoje. **Medida em 23/12, não feita:** de 26/11 a 23/12 (28 dias), nas entregas em pino
   verificado com complemento e sem separar, a passagem ficou a mais de 30 m do pino 449 vezes (cerca de 16 por dia na
   equipe), em 295 entradas (endereço e complemento). Só 18 delas voltaram em outro dia ao mesmo ponto (até 30 m); 264
   apareceram uma vez só. Com os 15 m de hoje (`MESMA_PORTA`), seriam 1.082 vezes, quase 39 por dia. A pergunta cairia
   quase sempre num caso de uma vez: GPS, portaria, vizinho. **Trocada pelo separar sozinho** (aprovado em 23/12, com
   limites): duas entregas da mesma entrada em dias diferentes, no mesmo ponto e longe da porta geral; vira porta
   estimada, nunca verificada; a porta geral fica; nada é sobrescrito; desfaz pelo Juntar, com evento contado; sem
   rodar offline nem duplicar. **Feito no #184, mergeado em 24/12** (4d2a55d), com a 046 rodada pelo dono antes e
   conferida (a coluna, a tabela vazia e as duas funções respondem; o gatilho não se confere pela API): a conta no
   servidor, 30 m entre as duas e 30 m da porta, e o botão "Juntar à porta do número". Só vale daqui para a frente: a
   primeira separação precisa de duas entregas novas, em dias diferentes. Ler `portas_separadas` em alguns dias (em
   25/12, às 21h: vazia na produção e no backup).
   **Visto no celular isolado em 24/12** (banco falso no PC, nada na produção): a próxima
   importação mostra a entrada separada como estimativa, a porta geral fica, e o Juntar não é desfeito na planilha
   seguinte. O celular achou dois defeitos, corrigidos no mesmo PR: o aviso e o cartão chamavam a porta separada de
   "estimada por quem administra" (f6388e3), e o Juntar deixava o pino no ponto da planilha, dizendo "Na porta do
   número" (0ee26cb). Falta ver no celular a barra "Pinos novos" e o Juntar sem rede. Os 18 casos de 26/11 a 23/12 são o
   alcance estimado no histórico, não separações a aplicar: o que já está gravado não é separado. No zoom 19 das
   planilhas reais, 4722 pinos viraram 4718, causa não identificada.
   **28/12, a 050 (auditoria de segurança):** a passagem de quem está em conferência ou desativado não separa mais, e
   a separação só vale na leitura enquanto as duas passagens existem, não estão recusadas e são de motorista ativo fora
   da conferência (apagar, recusar ou desativar tira de todos; Devolver as duas traz de volta). O "Desfazer separação"
   do Admin junta também a automática. A passagem em disputa de motorista comum continua contando: é o caso da regra.
   Medido antes: `portas_separadas` vazia na produção. O dono rodou a 050 em 28/12, e o #211 entrou (c60e9e9). A 050
   está aplicada (conferido em 01/01, só leitura: a função `separa_pelas_passagens` responde). Em 29/12, mais cinco
   sabotagens no banco descartável, cada uma derrubou o teste:
   - a criação recusando a passagem pendente (o conserto que a auditoria sugeria): nada separa, casos 1 e 6 a 11;
   - a leitura recusando a passagem pendente: casos 6, 9 e 10;
   - o desfazer devolvendo vazio sem nada a juntar: casos 12 e 13;
   - o desfazer dando erro sem nada a juntar: o teste para com erro;
   - o motorista comum conseguindo desfazer: caso 15.

   Ficou para depois:
   - **com prioridade (dono, 28/12):** avisar no app quando uma porta separada some por desativação ou recusa, para o
     motorista não ver a porta mudar sem explicação;
   - mostrar as separações automáticas no Admin (hoje o "Desfazer separação" só aparece com porta da entrada);
   - o "Juntar" de motorista em conferência;
   - a aprovação da conferência que aprova marcas feitas depois de a lista abrir.
2. **Varrer o privado do celular de teste** de tempos em tempos (o Luan manda vídeo de defeito no privado, sem marcar
   o celular no grupo, e o coletor do grupo não vê). Sem responder sem o dono.

**Esperando a decisão do dono:**
3. **A rota de ontem no painel do Admin** (20/12): publicada no #183 (23/12). A rota aberta até dois dias antes, com
   entrega hoje, entra no painel de hoje. Validada só pela reprodução somente leitura com os dados de 20/12: a do
   Jefferson entrou sem duplicar nem mudar as outras três. Não foi conferida naquele dia no painel publicado.
4. **A planilha sem paradas** (15/12): **PR #185 aberto** (23/12). O plano da gaiola, escolhido junto, só dá os números
   quando a planilha não tem nenhum número de parada; a parcial fica como veio. Medido em 23/12: das 123 planilhas de
   rota da pasta (as outras 10 são romaneios), 96 parciais, 21 completas, 6 sem número nenhum. O PR também tira as
   linhas do plano da rota: antes, o mesmo pacote virava duas paradas.
   **29/12, o rótulo ADS** (a planilha do Marcus de 28/12 veio toda "-"): levantamento feito em 29/12. **PR #214 aberto**
   (30/12), com o rótulo e a releitura juntos; o resumo dele está no fim deste item.
   - **O app leu certo:** é ADS só a célula exatamente "-" (`importar.ts:15`).
   - **Quantas rotas:** 7 planilhas sem número nenhum no banco (13 rotas com as cópias). Têm de 17 a 58 lugares e de
     22 a 125 pacotes; a do Marcus é a maior.
   - **Como elas chegaram:** todas foram carregadas tarde (das 10h às 20h, contra as 7h das outras). Causa não
     identificada.
   - **O ADS de verdade existe:** 96 das 117 planilhas numeradas têm algum, mediana 3, no máximo 14, 351 linhas. São os
     pacotes que não estão na gaiola (16/11). Ele fica.
   - **Onde o ADS aparece:**
     - o balão do pino;
     - a barra e a lista do cartão;
     - a aba da lista do pino;
     - a faixa "Próxima · ADS";
     - a etiqueta da linha que falta.
   - **Onde não aparece:** o Conferir, o Admin e as entregas antigas não mostram ADS. O banco guarda `parada` nula, e
     o ADS se perde ao gravar.
   - **O que o número muda:** a ordem e a estimativa são do app, pelas ruas. O número só ordena dentro do pino, junta
     visitas da mesma parada a pé e conta no topo.
   - **Sem número nenhum:**
     - o contador "lugares" do topo some, porque só aparece com parada da Shopee;
     - o aviso da gaiola já se cala (`PLANILHA_SEM_SEQUENCIA`, 30%);
     - juntar a vizinha de mesmo número fica desligado, porque toda ADS conta como "não seguida".

     Trocar só o `adicional` por falso religaria essa junção para a rota inteira. O caso precisa de uma marca
     própria.
   - **Com o #185:** o plano da gaiola preenche o número quando existe. O "-" que sobra é ADS de verdade. O rótulo não
     promete preencher número: só deixa de chamar de "a mais" a entrega normal.
   - **A ADS escondida na parada numerada** (Luan, 29/12, no grupo): "devia ter um circulozinho também para o ADS, para
     a gente saber qual é o adicionado". A ADS com o mesmo endereço escrito de uma entrega numerada entra nela
     (`importar.ts:72`). No cartão do pino ela conta na aba da parada (`listaDoPino.ts:24`), e na lista dos pacotes
     da entrega não leva marca nenhuma (`TelaRota.tsx:309`). Na planilha dele: duas das três ADS, numa entrega da P5
     e numa da P3. Medido nas 121 planilhas: 82 das 340 ADS (24%) entram numa entrega numerada. **Feito no #213**
     (29/12): a aba ADS com uma linha e um ✓ para cada ADS juntada, "· 1 ADS" na aba da parada e "ADS ·" na lista
     dos pacotes. Falta: o balão "P4+5 ADS" foi lido pelo dono como "P4 mais 5 adicionados".
   - **Baixar de novo resolveu** (dono, 29/12): a segunda planilha veio normal. Causa da primeira não identificada.
     Ela não foi lida no app; o banco só tem as duas cópias sem número. Ler de novo também não ajudaria hoje: o
     pacote repetido é pulado (`importar.ts:70`), e o número que chegou depois não entra. Proposta, não construída:
     - na planilha toda sem número, o resumo da leitura pede para baixar de novo;
     - a leitura de novo preenche parada e sequência dos pacotes que estavam sem.

     As duas planilhas comparadas (29/12, contagens; arquivos fora do git):
     - mesmo AT e mesmas colunas. O arquivo não traz hora de exportação: a data interna é fixa, de 2006;
     - a segunda tem **54 dos 125 pacotes**, todos presentes na primeira. 49 têm número e 5 são ADS;
     - os números vão de 2 a 41 e faltam 11 deles. A Shopee numerou uma rota maior que a que a segunda lista.
       Isso combina com a primeira ter sido baixada antes da numeração, mas não prova;
     - os 71 que saíram o Marcus entregou sem dar baixa no app (dono, 29/12). A segunda foi baixada depois disso e
       lista só o que faltava entregar. Os 48 entregues na conta do dono são todos dela. Na leitura de novo, o
       pacote que não veio não pode sair da rota: ele pode já ter sido entregue;
     - 36 das 54 posições mudaram entre uma e outra, 12 em mais de 50 m (até 2,5 km). Contra a entrega marcada,
       a primeira ficou mais perto em 8 e a segunda em 3. A leitura de novo preenche o número e não troca a
       posição.
   - **O #214** (30/12, aberto, sem merge):
     - **O rótulo.** Na planilha sem número nenhum, o "-" vira uma marca própria, `semNumero`, e não ADS. Nada de ADS
       no balão, na faixa ou no cartão (aba "Sem parada"), e o resumo pede para baixar de novo, sem prometer número.
     - **A releitura.** Ela completa: o pacote sem número recebe o número da planilha nova, ou vira ADS quando ela
       numera as outras. Nenhum pacote sai, nenhum pino se move, a entregue fica, o número que já existia fica. A
       releitura também toda "-" não muda nada.
     - **A vizinhança de mesmo número** (`geo.ts:95`) trata a "sem número" como ADS, como antes. A posição dos pinos
       não mudou nas 6 planilhas reais toda "-".
     - **Verificado:** 11 testes de unidade e 3 de navegador, 13 sabotagens, a suíte inteira e as 161 rodadas reais
       com as mesmas contagens da main. Não visto num celular.
     - **Fica para depois:** a posição da planilha nova, o plano da gaiola (#185) e o balão "P4+5 ADS".
5. **Da revisão dos caminhos** (22/12, seção abaixo): o pino ir sozinho para a porta verificada; remover uma parada
   tirar só ela da ordem; a parada marcada no mapa entrar sozinha na rota.
6. **A regravação das chaves S/N no banco** (21/12): **não autorizada.** `npm run previa-sn` mostra o que faria.

**Para depois, combinado:**
7. `dvh` na lista do pino (a tira de mapa no celular); dois Desfazer com escopos diferentes, só com botões que se
   distinguem à vista ("Desfazer esta entrega" / "Desfazer o Juntar"); o Desfazer no aviso do endereço trocado e
   achado; o rótulo "Ainda não buscado" da pendente que já foi buscada; a busca sozinha também ao abrir o app.

**Publicado, esperando a rua:**
 8. **O Entregar sem marcar não vai mais para a conferência** (#182, 23/12): a disputa nascida de um Entregar comum,
    longe da porta, só aparece para quem administra quando o motorista marcou a porta. Duas correções do Definir
    feitas por engano (9487, 8212) foram para a lixeira 6.
 9. **O mapa que não apaga sem sinal** (#179, 23/12): o pedaço de mapa que falha é pedido de novo sozinho, sem apagar
    os que já estavam desenhados. Antes, o `redraw()` apagava tudo e o mapa ficava cinza até recarregar a página.
    No diagnóstico de 60 s sem rede, o mapa nunca ficou cinza, e voltou inteiro 1 s depois da rede.
10. **O pino pelo nome** (#180, 23/12; a 045 rodada pelo dono no mesmo dia). Quando o número não tem porta e o ponto da
    Shopee fica a mais de 150 m da única porta S/N do CEP com o mesmo nome no complemento, o pino vai para essa porta,
    laranja (emprestada), e o cartão diz de quem é a porta. A P16 de 23/12 (mercearia) teria ido para a porta
    certa, a 523 m do ponto da Shopee. Nos 6 casos medidos, o ponto da Shopee já estava a até 80 m da porta e
    fica onde está.
11. **A busca sozinha quando a rede volta** (#176, 23/12). Conferida no celular de teste em 23/12 (seção da revisão
    dos caminhos). O caso em que a busca acha só no e2e: no endereço de teste a busca nunca acha.
12. **Vistos só no teste, não num celular de motorista:** a entrada da porta (#131), os endereços divididos (#139 a
    #141), o S/N pelo complemento (#143), o mapa sem sinal (#179), o pino pelo nome (#180), a conferência sem o Entregar
    comum (#182), a rota de ontem no painel (#183).

**Números de uso:** lidos em 23/12 (seção "Os botões de saída da porta") e em 01/01. Leitura de 01/01, só leitura do
banco de produção, de 23/12 a 31/12:
- Dias com rota: dono 6, Luan 6, João 4, Pedro 4, Marquinhos 1. Depois de 29/12 só o dono (30/12) e o Luan (30 e 31/12).
- **A ordem refeita ao vivo (#215): 0 vezes, e ainda não diz nada.** Ela foi ao ar em 30/12 às 14h13; nesse dia o dono e
  o Luan já tinham terminado. O único dia de rua com a versão nova foi o do Luan em 31/12, curto (35 toques, o último às
  08h48), e o contador vai na fila sem forçar o envio. Ler de novo depois de uns dias de rota cheia.
- **Portas separadas sozinhas (#184): a tabela continua vazia** desde 24/12. Precisa de duas entregas novas da mesma
  entrada em dias diferentes, longe da porta geral.
- **"Só esta entrega, hoje": 0** (tabela vazia). **"Não foi na porta": 1** (João). **"Entregar sem marcar a porta": 0.**
- Entreguei aqui: dono 78, Pedro 44, Luan 42, João 38. Entreguei do cartão do pino: João 181, Luan 158, Pedro 140,
  dono 110. Waze: Luan 22, João 3. "Ir até aqui": João 33, dono 4. Porta errada: 7 no total.
- Erros do celular: 0 linhas desde 23/12. Entradas da porta (#131): 2 novas.
Os scripts e as saídas ficaram no rascunho da sessão, fora do git.

## A revisão por eixos (01/01): eixo 1, o que toca dado

A revisão completa dividida por risco, um eixo por vez: o dado, depois o que o motorista vê na rua, depois segurança e
custo, e a organização por último. Cada eixo fecha com o que foi visto e o que ficou de fora.

**Visto:** a fila offline e o cliente da nuvem (`logica/fila.ts`, `servicos/nuvem.ts`), a 046 e a contagem de marcas
da `posicoes_com`. Os testes de banco da 046 à 050 rodados no Postgres descartável (`ferramentas/testar-banco.sh`): os
cinco passam. Reenviar correção não dobra (a posição usa a última de cada motorista), e a 046 não separa duas vezes.

**Defeito consertado (branch `fila-sem-sessao`):** com o token vencido e a renovação falhando (sem rede, ou a sessão
encerrada no servidor), a biblioteca do Supabase mandava o pedido com a chave pública. O banco recusava (42501), e a
fila jogava fora a entrega, a correção e a passagem que iam; na sessão encerrada, a fila inteira, porque o laço seguia
com o mesmo cliente. Agora o pedido de dados que levaria a chave pública não sai (`chaveDoMotorista`) e a fila
espera. Na sessão encerrada, a tela de entrar diz quantos envios estão guardados. Teste: `fila-sem-sessao.spec.ts`,
os dois casos, falhando antes do conserto. Não se sabe se já aconteceu na equipe.

**O descarte agora fica registrado:** o item que a fila joga fora vai antes ao registro de erros do aparelho (047),
como `FilaDescartou`, com o tipo e o código (o 42501 vai como 42_501, porque 5 dígitos seguidos o banco recusa). **Ler o
quadro de erros do Admin alguns dias depois de publicado**, para saber se o caso aparece.

**Ficou de fora do eixo 1:**
- a leitura do código das 048, 049 e 050: só os testes e as sabotagens rodaram;
- duas abas do app no mesmo celular: o `enviando` da fila é de cada aba, e as duas podem mandar o mesmo item; não olhado;
- a rota sem número AT: perdida a resposta de criar, o id é sorteado de novo, os pacotes vão para a segunda e sobra uma
  rota vazia;
- o corte das 3.000 da fila continua calado: não passa pelo registro;
- o pino comercial leva o token guardado quando o envio começa. Vencido no meio, a recusa pode vir com um código que
  a fila não conta como falta de rede (só o PGRST301 conta). Não conferido qual código o Supabase devolve;
- os testes de banco fora do CI: feito no #225 (01/01), o workflow "Testar o banco".

**Eixo 2, o que o motorista vê na rua (01/01, primeira passada):** os fluxos percorridos no navegador em 412×915
com a rota-d e a nuvem simulada, fotografados passo a passo (roteiro no rascunho da sessão, fora do git): importar,
lista, Conferir, voltar do Waze, entregar sem rede e desfazer. Um defeito: o Desfazer de um pino movido a mais de
300 m deixava o aviso "uma posição mudou muito" (PR #226). Ficou de fora:
- o "Só esta entrega, hoje", com o mesmo defeito no Desfazer dele (uso 0 até 01/01): consertado no branch
  `desfazer-so-hoje-volta-o-aviso`. Falta o pino de hoje levado duas vezes: o Desfazer do segundo devolve o pino à
  porta, mas o aviso volta a como estava depois do primeiro ("mudou muito" ligado). Não consertado: o caso é raro, e
  nele sobra um aviso, não falta;
- a lista aberta mostra a primeira parada só em y≈730 de 915 (gosto, lista de melhorias);
- o Juntar não foi percorrido (tem 5 testes no mesmo tamanho de tela).

**O #226 no moto g54 e no tablet (01/01, noite):** build isolado, GPS simulado. Os três casos passaram nos dois
aparelhos (14/14), também com toque físico (`adb shell input tap`) no moto. No build de antes do conserto falham os
três passos que conferem o aviso. Um defeito pequeno apareceu: **no navegador, com a faixa "Instale o app" aberta,
a mensagem do Desfazer alonga a faixa de aviso até 202 px, e ela cobre o centro de "Voltar ao mapa" na lista
(176–220 px) por uns 3 s.** O toque nesse tempo cai na faixa. No app instalado (sem a faixa de instalar), o aviso vai
até 124 px e não cobre. Consertado no branch `faixa-sobre-voltar-ao-mapa` (02/01): com a lista puxada a faixa fica na
tira de mapa e rola por dentro, como na lista do pino desde 27/12, e o convite de instalar espera a mensagem de uma
ação sair. Conferido no moto g54: o botão livre o tempo todo. Com a letra grande, a mensagem longa ("Entreguei aqui"
longe do pino) fica cortada na tira, e o Desfazer dela pode pedir rolagem na faixa. Para roteiros de aparelho: depois de uma ação com mensagem no topo, confira
o `elementFromPoint` no ponto do toque ou espere a mensagem sair.

**Eixo 3, segurança e custo (02/01):** parte da auditoria de 28/12 (relatório fora do git), conferida contra a main
de 02/01. A 050 já tinha resolvido a separação automática de porta. Os outros achados seguem com o dono, um PR por
tema, e os detalhes só entram aqui quando o conserto entrar. Primeiro conserto, branch `grupo-como-texto-de-terceiros`:
as mensagens do grupo chegam ao Claude como texto de terceiros, entre aspas de JSON e numa linha cada, e o coletor
descarta a notificação cujo texto imita o formato do `dumpsys` (a chave tem de estar no `cmd notification list` uma
vez só, e os itens têm de bater com a contagem do cabeçalho). No moto, em 02/01, o leitor novo e o antigo leram as
mesmas 9 mensagens, e nenhum registro saiu. Mesclado no #229 (02/01), com dois testes a mais pedidos na revisão (a chave
repetida com a forjada primeiro, e o registro com menos itens que o cabeçalho). O coletor foi reiniciado sobre a main
no mesmo dia. Num dump real, o `ver` abriu com a moldura, as 10 mensagens vieram entre aspas, e a contagem foi igual à do
leitor antigo, sem nenhum registro descartado. **Regra que a moldura não substitui:** nada que venha no texto de uma
mensagem se executa (comando, link, script). O que ela pedir vai para o dono.

Segundo conserto, #230 (02/01, no ar como myeiezyw): a sessão não vem mais da URL. O padrão do supabase-js aceitava
`#access_token=` no endereço, e um link com o token de outra conta trocava a conta do aparelho sem senha; agora
`detectSessionInUrl: false` (`app/src/servicos/nuvem.ts`) e só se entra por senha. Teste: `sessao-pela-url.spec.ts`,
que falha sem o conserto. No moto, com build isolado e banco falso: entrar por senha, recarregar, reabrir, o link com
fragmento não troca a conta, o compartilhar volta ao app com a mesma conta, sair e entrar de novo.

Terceiro conserto, #231 (02/01, no ar como myersmhw): o compartilhamento só entra se vier do próprio app. O service
worker aceitava POST em `/compartilhar` de qualquer site, e um formulário de fora punha texto na rota. Medido no tablet:
o compartilhar do Android chega com o `Origin` do app (texto, link e imagem da galeria), um site de fora chega com o
endereço dele ou `null`, e o service worker não vê `Sec-Fetch-Site`. Agora `Origin` presente e diferente volta ao app
sem guardar nada; sem `Origin` passa. Teste: `compartilhar-de-fora.spec.ts` (o site falso é `http`: em `https` o
navegador já manda `null`). No tablet, com a versão publicada: texto, link e imagem chegaram ao `receber`, e o
formulário de uma página de fora voltou ao app antes dele.

Custo: o backup de 02/01 tem 91,7 mil linhas e 7,5 MB, e cresce uns 2,5 MB por mês. O plano e o tráfego
do Supabase não foram conferidos (ficam no painel).

## Dois aparelhos no USB (31/12, dono: "temos um novo celular conectado ao pc, nesse temos bateria pra testar sem medo")

Um Galaxy Tab A 8.0 (SM-T290) ficou ligado no PC junto do moto g54. Com dois aparelhos o `adb` sem `-s` recusa, e o
coletor do grupo parou de ler o WhatsApp até o #217: `ferramentas/aparelho.mjs` escolhe o celular de teste pelo
`ANDROID_SERIAL` e, sem ele, pelo único com WhatsApp. Para usar o tablet de propósito:
`ANDROID_SERIAL=<número do adb devices> npm run celular`.

O tablet recebeu o LineageOS 22.2 (Android 15) em 31/12, porque o Chrome 87 da Samsung não roda o app. O dono pôs a
conta Google, e o Chrome 159 veio da Play. Nele o GPS falso entra pelo próprio Android (provedor de teste do sistema,
com a "Precisão de Local" do Google desligada), o que o moto não deixa. A rota-d inteira foi dirigida no build isolado:
80 de 80 entregues em 31 min, o cartão sempre na parada certa, nenhum erro de JavaScript, memória entre 13 e 17 MB.

## A rota sem sinal (31/12, dono: "testa a rota sem sinal no tablet")

No tablet, build isolado, rota-d, GPS pelo provedor de teste do Android. O banco falso chega pelo cabo, então "sem
sinal" foi o Wi-Fi desligado **e** a ponte do cabo tirada. Com sinal, 3 entregas; sem sinal, 8; reabrir o app sem
sinal; mais 2; voltar o sinal. O cartão esteve sempre na parada certa, nenhum erro de JavaScript. Depois de 1 minuto o
topo mostrou "N a enviar há N min" (chegou a 22). Reaberto sem sinal, a rota, as 11 entregas e a fila continuaram lá.
Com o sinal de volta, a fila subiu em uns 10 s (25 escritas novas no banco falso), o contador sumiu e os pedaços de
mapa que faltavam vieram em 20 s.

Achado: reaberto sem sinal, o mapa ficava todo cinza (12 de 12 pedaços), com os pinos, o cartão e os botões
funcionando. Os pedaços vêm do tile.openstreetmap.org, que o `sw.js` não guardava. **Feito no mesmo dia (mapa-guardado):**
o `sw.js` guarda os pedaços que o mapa já mostrou, até 2000 (os mais antigos saem). Pede à rede primeiro, como antes,
e usa o guardado quando a rede falha ou demora mais de 3 s (o 4G sem dados continua "online" e não responde). Só
guarda a resposta com CORS, por isso o mapa passou a pedir com `crossOrigin`: a resposta opaca ocupa megabytes na cota
do navegador. Baixar a cidade adiantado continua fora, porque a regra do OpenStreetMap proíbe. No tablet, build
isolado: montada e reaberta com sinal, Wi-Fi e cabo cortados, reaberta: 6 de 6 pedaços na tela desenhados, pinos e
cartão no lugar, nenhum erro de JavaScript. O teste `mapa-sem-sinal.spec.ts` faz o mesmo com o service worker ligado.
Ele falha se o `sw.js` não guarda, e falha também se guarda e não serve. Efeito que fica: só aparece o que o motorista já
viu com sinal. Um lugar novo, aberto pela primeira vez sem sinal, continua cinza.

A primeira abertura: o arquivo principal do app (`index-*.js`) carrega antes de o service worker assumir a página e
não ficava guardado. Reaberto sem sinal logo depois, a tela ficou branca. Com uma reabertura com sinal antes, ele fica
guardado e reabre normal. Acontece na rua com motorista novo, celular trocado ou app limpo, aberto uma vez só antes de
perder o sinal. **Feito em 01/01 (app-guardado-na-primeira):** quando o service worker fica pronto, o app manda a ele
a lista do que já carregou, e ele guarda o que faltar. Só arquivo deste endereço com versão no nome. A busca desses
arquivos no guardado ignora o `Vary`: o servidor de teste manda `Vary: Origin`, e sem isso o guardado pela lista não
servia ao pedido do `<script crossorigin>`. No tablet, build isolado: entrar, planilha e rota na primeira abertura;
Wi-Fi e cabo cortados, reaberto: o app com mapa, 12 pinos e o cartão da próxima, nenhum erro de JavaScript.
`primeira-abertura.spec.ts` falha sem a lista guardada e falha sem o `ignoreVary`. Na simulação as entregas vinham a
cada 15 a 20 s, então o "fim pelas" que mudou ao reabrir não foi investigado.

## O mapa travando ao dirigir com a rota cheia (31/12, #219, medido no tablet e no moto)

Dirigindo com os 80 pinos da rota-d (GPS falso, 12 m/s), o mapa ia a 12 quadros por segundo no moto, e 7 a 26 no
tablet; parado, 60. Escondendo só os pinos, 56: não era a bolinha, a linha da rota, a sombra nem o balão. Com
`.leaflet-marker-pane{will-change:transform}` (estilo.css), o build isolado foi de 12 para 59 dirigindo, com os
quadros acima de 50 ms de 671 para 0 em 30 s, e o arrasto de 47 para 60. O porquê dentro do navegador não está
provado. O teste e2e só garante que a regra está lá (o computador do CI não trava). A pinça do DevTools não mudava o
zoom; no tablet ela foi feita escrevendo dois dedos direto no sensor de toque (`/dev/input/event1`, com a depuração
como superusuário ligada só para isso e desligada depois), que o Android trata como dedo: zoom 17 → 19 → 17, seis
vezes em cada build, 58 quadros por segundo antes e depois, os pinos no lugar. A mudança não piorou a pinça.

## A ordem refeita pelo GPS, ao vivo (30/12, dono na rua, com a foto do app mandando para longe com três pinos do lado: "ele ficar preso em um pino enquanto você tá do lado de outro é loucura"; "estou falando pra aprender ao vivo")

Andando, no máximo uma vez por minuto, o app refaz a ordem do que falta a partir de onde ele está
(`reorganizarDoGps` em `logica/reorganizar.ts`, chamada de `ordemAoVivo` em `acoes/reorganizar.ts` a cada leitura do GPS).
Só troca quando a próxima muda; a próxima da tela fica pelo menos um minuto, troque ela por onde trocar. Não troca a 80 m
da próxima (a distância da faixa "Chegando"; aprovado com 30 m, mudado porque a próxima trocava com a faixa já
dizendo "Chegando"), com o app escondido (o Waze na frente, a tela apagada), com o cartão de um pino aberto, com o
"Ir até aqui", mexendo num pino, com um Desfazer na tela, na "Sequência das entregas", nem com GPS pior que 50 m. A
conta dura 40 ms, a cada minuto. Sem rede, a conta usa a linha reta (a perna dele até a nova
próxima é sempre em linha reta, x1,35 a 7 m/s). Conta `ordem-ao-vivo` no uso do Admin.

**Medido antes, no GPS gravado** (37 dias, 149 h entre entregas, leitura a cada 30 s): a próxima da tela era a que ele
entregou em 49,0% do tempo; com esta regra, 60,4%, com 4,5 trocas por hora sem entrega e 5,3% delas de ida e volta.
Recusadas na mesma medição: o histórico de quem entrega (52%, palpite em só 14% dos passos), a conta só com o pino do
lado (55–57%) e as travas de 2 e 3 minutos (acertam menos). Juntar esta com a do pino do lado dava 62,4%, com o dobro de ida e volta.

**O celular de teste achou** (build isolado, GPS falso pela página, porque o Chrome do Android ignora o do DevTools): a
ordem não mudava nunca na rota-d. Uma visita junta entregas de até 300 m (a mesma chave), e cada pino era comparado
com o ponto da visita: a segunda entrega dela parecia um pino que andou, e a rota inteira ficava parada. Nas rotas
reais, 5 de 168 (3%) têm uma visita assim. A montagem agora guarda o ponto de cada entrega (`pts`), e o pacote
separado depois vale o ponto de quem ele segue. `reorganizarDaqui` e `andouDemais` comparavam do mesmo jeito (numa rota
assim a entrega fora da ordem não refazia a ordem, qualquer pino arrumado refazia a rota, e a entrega espalhada que
andava para perto do ponto da visita passava sem ser vista): as três usam `pontoDaMontagem` desde o PR seguinte.

Nas planilhas reais (sem GPS, então só a montagem é exercitada), a `main` e esta saem iguais: 161 rodadas, 14.333 paradas,
a mesma distância total, nenhum cartão ruim, nenhum erro.

**Falta:** ver na rua se as 4,5 trocas por hora incomodam, e ler o `ordem-ao-vivo` no Admin em alguns dias. O Desfazer, o
mexer num pino e o "ocupado" não têm teste no navegador; os outros impedimentos têm (`ordem-ao-vivo.spec.ts`).

## O pino longe de tudo (27/12, rota do João: pino da planilha a 16,8 km do resto da rota; dono: "é um defeito sim, depois de tantas rotas já era pra ter identificado esse padrão")

**O defeito:** a leitura da planilha marca "longe das outras entregas" (`marcarIsoladas`) antes de olhar o censo e o
CEP, e a checagem do CEP (`marcarLongeDoCep`, `longeDoProprioCep`) só olhava a precisão "planilha". O pino mais
suspeito pulava o aviso vermelho do CEP. A entrega de 27/12 estava a 15 km das portas do próprio CEP, sem aviso.

**Medido antes:** nas 121 planilhas reais (8.058 paradas, sem as portas da nuvem), 8 paradas ficaram "longe"; das 7 com
entrega depois, 6 tinham o pino a 11–25 km da porta. Longe da rota e a mais de 10 km das portas do próprio CEP: 4 (3
endereços), as 4 erradas. No banco, desde 09/10, só 22 pacotes ficaram "longe" depois de tudo: a porta que outro motorista já
verificou corrige o endereço que já teve entrega, e o que escapa é o cliente novo.

**Feito:** o ponto da planilha marcado "longe" passa pela checagem do CEP como os outros. Com os dois sinais juntos, o
pino vai para a porta do censo do CEP e do número (a vizinha mais perto, quando o número exato não está lá), e o ponto
da planilha fica em Conferir; sem porta no censo, fica onde está, com o aviso. Vale na leitura e ao abrir o app. Nas
121 planilhas: 3 levadas, de 17,4 km para 34 m da porta real (duas, o mesmo endereço) e de 15,3 km para 2,2 km. O
caminho geral do censo (`levarParaOCenso`) ficou como estava: numa conta aproximada (mesma rua e mais de 80 m), não moveria nenhuma das 8.

**Recusado depois de medir:** usar só a parte antes da barra do bairro ("Robalo / Rodovia Dos Náufragos"): 1 caso no
banco, nenhum nas 121 planilhas.

**Para depois:** casar as grafias diferentes do bairro ("Rubalo", "Pov. Areia Branca -zona de exp"), que deixavam a
parada sem vizinhas para o `moverPeloBairro`; e a etiqueta "longe" em 17 portas verificadas de uma rota de 17/12
(o pino estava certo, causa não identificada).

## Um pacote só, no pino que junta pacotes (27/12, João: "tentei separar os pinos, não consegui"; dono: "viu como é trabalhoso na rua? vamos arrumar isso")

A P13 (sem complemento) e a P11 (com a travessa no complemento), do mesmo número, viraram um pino: a chave que junta
as linhas da planilha só guarda complemento de unidade (apto, bloco, casa, lote, quadra). Ele tocou em Entreguei aqui
na casa da P11 e entregou as duas; o cartão entregue não tinha como tirar uma, e o conserto eram seis toques em dois
lugares, o último mudando a porta do número.

- **Feito:** cada pacote da lista com o seu ✓. Na parada aberta, entrega só ele; na entregue, desfaz só ele (e a nuvem
  desfaz só o pacote dele). A que fica aberta vai para o ponto dela na planilha quando a Shopee a pôs em outra parada e
  a mais de 150 m do pino, como "manual" (o Atualizar, o censo e o bairro não a levam de volta); o pino juntado fica em
  Conferir. O ponto de cada linha passou a ser guardado na leitura: **rota lida antes desta versão só separa**, sem ir
  para o ponto da planilha.
- **Medido:** 121 planilhas, 1.561 pinos juntando linhas do mesmo endereço escrito; 85 com paradas diferentes da
  Shopee (mediana de 12 m entre os pontos); com duas paradas numeradas a mais de 150 m, 2, e mais o do João. Por isso
  a leitura da planilha continua juntando: os dados não sustentam separar na leitura.
- **Fora, para depois:** a porta geral do número 80 foi aprendida com as entregas da travessa (sem chave própria); a
  entrega sem complemento ali continua na porta da outra cliente até alguém separar a porta. Ler os contadores
  `entregue-pacote` e `desfazer-pacote` em alguns dias.
- **Pedido do Pedro, no mesmo dia:** o pino de muitas entregas abria com 80% da tela e cobria o mapa. Feito no #207:
  abre baixo e a lista sobe pela alça (seção "O pino de muitas entregas abre baixo", abaixo).

## A porta antiga do S/N para o endereço que a entregou (27/12, Luan: "Esse endereço já foi verificado, porque ainda está aparecendo para verificar?")

Desde 21/12 (#143) a porta de um S/N com CEP é a do complemento, e a antiga ("CEP|sn") só estima, em laranja. O S/N
do Luan, entregue por ele em 09/12, abria como "porta de outro S/N do CEP", e o comentário dele de 09/12 não aparecia:
os dois estavam na chave antiga. Medido: os 6 pacotes com a porta emprestada desde 21/12 (4 endereços) tinham, na chave
antiga, a entrega do mesmo endereço escrito, a menos de 30 m do pino.

- **Feito (só a ferramenta):** `npm run sn-mesmo-endereco` copia para a chave nova do endereço a passagem, a marca do
  mesmo Entreguei aqui (mesmo motorista, dia e ponto) e o comentário do dia. A antiga fica. Prévia de 27/12: 36
  passagens, 21 marcas e 9 comentários, em 27 chaves (20 com complemento, 7 do "-"); ficam 27 passagens de chave nova
  que já tem porta, 2 com lugares diferentes, 2 recusadas, 42 marcas sem passagem par e 4 comentários.
- **A gravação (`-- gravar`) espera o sim do dono.** O arquivo com os ids das cópias fica em
  `%LOCALAPPDATA%\rota-entregas`, e `-- desfazer <arquivo>` as apaga.
- **Fora:** a marca sem passagem par (Arrumar, a de quem administra) e a regravação completa de 21/12, ainda não
  autorizada (`npm run previa-sn`). Uma chave do "-" junta duas escritas da mesma rua (uma com o nome de uma mercearia
  antes do S/N): fica como a regra do "-" já faz com as entregas de hoje.

## O pino de muitas entregas abre baixo (27/12, Pedro, com print: "cobre o mapa quase todo; eu só quero olhar o número do endereço")

O cartão do pino com quatro entregas ou mais, ou com três endereços ou mais, abria com 80% da tela desde 01/12. O Luan tinha pedido isso para dar baixa em quarenta. O Pedro, ao tocar num pino só para olhar, perdia o mapa.

- Agora abre com os 52vh de um pino tocado, com o pino à vista acima do cartão.
- A alça no alto ("Subir a lista" / "Baixar a lista") sobe a lista. Funciona tocando ou arrastando.
- Alta, a lista fica com a tela menos uma tira de mapa de 14vh, como o Ver a lista. Os 80vh de antes davam 692 px numa tela de 809 no Chrome do celular de teste, porque o vh do Android conta a tela sem a barra de endereço. A tira caía para 68 px, e o aviso "Instale o app" cobria a alça.
- Escolher uma parada na barra (P1, P2) também sobe: ali ele vai dar baixa.
- Outro pino de muitas entregas abre baixo de novo.
- Contadores: `subir-lista-do-pino` e `baixar-lista-do-pino`. Ler em alguns dias quantos sobem: se quase todos sobem, o Luan perdeu um toque por pino.

## O Voltar para a rota que encerrava a rota (27/12, dono na rua, com print: "quando coloco pra depois e volto pra rota continua encerrando")

O "Voltar para a rota" tirava a marca de depois e deixava a parada fora da sequência, esperando um "Refazer a rota". O refazer precisa de rede. A parada não contava em lugar nenhum: o cartão mostrava "faltam 0", e com a sequência vazia dava a rota por finalizada, com o Encerrar.

- Agora ela volta direto para a sequência, no trecho que falta, onde o desvio em linha reta é menor (`logica/encaixar.ts`). Com rede, o refazer automático melhora a ordem depois.
- Por entregar, com posição e fora da sequência (uma parada nova, por exemplo) agora conta no "faltam". Com ela, o cartão diz "Sequência concluída. Falta(m) N fora da sequência", e não "Rota finalizada".

## O km da rota, do primeiro pino ao último (27/12, Luan no grupo: "consegue estimar o km total da rota?"; dono: "do primeiro pino ao último consegue?")

O cartão do fim diz "Cerca de N km do primeiro ao último pino, pelas ruas, na ordem das entregas". O número sai das entregas feitas, na ordem da hora de cada uma, ligadas pelo serviço de rotas (`logica/kmDaRota.ts`, `acoes/km.ts`). Fica guardado na rota, e abrir de novo sem rede ainda o mostra. Sem rede no fim, o cartão diz que o km sai quando a rede voltar. Com o serviço fora, diz que não conseguiu e dá "Tentar de novo".

- Medido contra o caminho gravado do dono, sem buracos: 23,4 contra 23,1 km (27/12), 20,2 contra 18,6 (24/12), 18,4 contra 13,5 (23/12). A estimativa nunca saiu abaixo do GPS e chegou a um terço acima. Por isso o texto diz "cerca de".
- Com "Gravar meu caminho" ligado e o caminho inteiro (nenhum buraco de 5 min entre a primeira e a última entrega), o cartão mostra também o km do caminho gravado. Com buraco, não mostra: o número sairia a menos. Em 27/12, só o dono gravava o caminho inteiro.
- No Admin, cada linha de "Rotas de hoje" tem "Ver o km": o mesmo cálculo, pelos pacotes entregues até a hora do toque. Ele só calcula no toque, porque o painel se refaz a cada 30 s.
- Fica de fora a ida de casa até o primeiro pino e a volta do último.
- Fica para depois:
  - o km previsto ao abrir a planilha, que Luan pediu primeiro;
  - o km que se refaz quando um pino muda de lugar;
  - o km no painel com os buracos do GPS, para quem grava.
- Visto no celular depois de devolver uma parada do "depois": o cartão do fim ainda mostra "As posições mudaram… Refazer a rota". Não mexido aqui.

## A revisão completa de 25/12 (dono: "faz uma revisão completa do aplicativo, procurando bugs, lags, erros")

Medido no PC: build local com a nuvem falsa dos testes, `rota-d.xlsx` (80 paradas), tela de 412×915 e o Chrome com a
CPU 4x mais lenta. O banco de produção só foi lido. O moto g54 não estava ligado: nada aqui foi medido num celular.

**Mergeados em 25/12** (dono: "dois PRs separados, sem merge"; o merge veio depois, com o CI verde):
- **O lag do GPS** (#188). Cada leitura do GPS redesenha o app, e os pinos (`empilhar`) e o
  topo (`pinosDoDia`) comparam todas as paradas entre si. `mesmoNumeroNoCep` (#139, no ar desde 20/12) lia o endereço
  dos dois lados antes de olhar a distância. No experimento com a troca de ordem, cada leitura passou de 383 ms para
  60 ms (mediana), as tarefas longas em 60 leituras de 22,6 s para 0,8 s, e abrir a lista de 608 ms para 249 ms. Para
  outro PR: guardar a leitura do endereço de cada parada, para os 60 ms que sobram. **Conferido no moto g54 em
  25/12** (sensação de uso, não prova dos 60 ms): build isolado com o banco falso no PC, `rota-d.xlsx` com a rota
  montada, GPS simulado com uma leitura por segundo, o mesmo roteiro no build de antes (83f48df) e no de depois.
  Parado 20 s: de 21 travamentos (2,4 s somados, uns 120 ms por leitura) para 1 (53 ms). Cinco arrastos do mapa: de
  15 travamentos (1,6 s) para nenhum. Tocar um pino até a tela mudar: de 344 a 448 ms para 240 a 304 ms. O toque no
  pino ainda leva cerca de um quarto de segundo, sem tarefa longa no meio: causa não medida.
- **O backup diário sem 9 das 19 tabelas** (#189). A lista de `ferramentas/banco.mjs` parou em 10. O backup de 25/12
  não levou comentários, lixeira, entradas, portas separadas, comerciais, relatos, desvios, caminhos e só-hoje. O PR
  também restaura e confere as nove. Testado com backup e restauração em dois Supabase locais (Docker), sem a
  produção. O teste achou um limite que já existia: a restauração renumera os ids, e no banco restaurado o "Devolver"
  da lixeira insere o id antigo, que já era de outra marca; nada volta e o registro da lixeira é apagado.
  **A restauração não é equivalente à produção até isso ser corrigido:** um backup restaurado recupera os dados, mas o
  desfazer das exclusões do Admin não funciona lá. **Prioridade média** (revisão de 25/12: "se o objetivo do backup é
  recuperar o sistema após uma perda, essa diferença importa"). O conserto é restaurar mantendo os ids, o que
  precisa de migração (uma função só para a chave de serviço) ou de acesso SQL ao banco de destino. Junto: o Devolver
  não apagar o registro quando nada voltou, e repor `perfis.conferir`, que a restauração também não traz.
  **Levantamento de 26/12, aprovado pelo dono em dois PRs, nesta ordem, uma migração de cada vez:**
  1. **O Devolver honesto (048, branch `devolver-honesto`).** O defeito vale também na produção: a 039 apagava o
     registro da lixeira mesmo quando a linha não entrava (passagem do mesmo motorista no mesmo lugar e dia), e o
     Desfazer de 15 s dizia "Devolvida" sem olhar. Num banco restaurado era pior: a reposição de `pendente`/`disputa`
     casava pelo id e escrevia por cima da outra linha com aquele id. Medido em 26/12, só leitura: os 6 registros da
     lixeira de produção são marcas, e os 6 voltariam inteiros. Agora o registro só sai quando tudo volta, fica só com
     o que não voltou, e o Admin diz "Nada voltou" ou "Voltou 1 de 2". Teste de banco (4 sabotagens, 4 derrubam) e
     e2e (2 sabotagens, 2 derrubam). **Antes do merge:** o dono roda a 048, e um registro de teste na lixeira de
     produção prova o caso das duas passagens no mesmo dia.
     **Feito:** #201 mergeado em 26/12. A 048 foi rodada pelo dono e validada na produção, com uma conta admin
     temporária e lugares falsos: de duas passagens, voltou 1, a outra ficou sozinha no registro, e tocar de novo não
     mudou nada. Tudo apagado no fim; a lixeira voltou aos registros 1 a 6.
  2. **Restaurar mantendo os ids (049, branch `restaurar-com-ids`).**
     - `restaurar_linhas`: só a chave de serviço chama, com lista fechada de tabelas. Insere com o id de antes, com os
       gatilhos de inserção desligados só durante a cópia (sem isso, a 046 separaria entradas que a produção não
       separou). Acerta a numeração sem voltar para trás e contando as marcas e passagens da lixeira, para a marca nova
       não pegar o número de uma apagada.
     - Contas com o mesmo id: a API aceita, conferido no local e na produção (conta temporária, apagada).
     - A conferência compara o id das tabelas, o id das contas e o `perfis.conferir`, que a restauração agora repõe.
     - As senhas novas saem na tela na criação de cada conta, e a restauração segue se o banco de antes não responder.
     - O passo a passo de uma recuperação de verdade está no README.
     - Testado: o teste de banco (9 sabotagens, 9 derrubam); a lista de tabelas, por teste de unidade contra as
       migrações e a 049 (2 sabotagens); e ponta a ponta em dois Supabase locais (Docker), onde origem e destino
       ficaram com os mesmos ids e o Devolver funcionou no restaurado (4 sabotagens, 4 derrubam a conferência).
     - **Não testado:** uma restauração num projeto da nuvem, e a fila de um celular subindo para um projeto novo.
     - **Antes do merge:** o dono roda a 049 na produção, e a função tem de recusar quem não é a chave de serviço.
  - **Para depois:** a senha dos motoristas numa recuperação de verdade (o e-mail de troca do Supabase, não conferido).
  **Conferido no backup das 21h de 25/12** (pasta `2026-12-26`, a data em UTC): os 19 arquivos de tabela mais o de
  contas; em cada tabela, o arquivo, o resumo e a produção lida às 21h30 têm o mesmo número de linhas; a lixeira
  (6 registros) é igual à da produção, com o que cada um guarda; portas separadas, relatos e só-hoje estão vazias
  também na produção.
- **O aviso automático de erro, em três PRs** (aprovado em 25/12, nesta ordem). O levantamento reproduziu o pior
  caso: uma parada guardada sem o texto deixava o app branco ao abrir, e branco a cada abertura, sem botão para sair.
  Só o mapa tinha escudo, e nenhum erro solto ficava registrado.
  1. **Escudos e registro no celular** (#191, no ar). Escudo na raiz, no topo, no painel (onde abre o Admin) e
     em cada janela, com socorro de texto fixo e "Tentar de novo". O erro que um escudo pega entra no registro como
     de desenho e segue para o console e o teste de tela, que continua falhando com ele (um `test.fail` cobra isso).
     O registro (`logica/erros.ts`) guarda o erro solto e a promessa recusada, limpos de aspas, de `Key (...)=(...)`,
     de e-mail e de número de 5 dígitos ou mais; no máximo 50 por sessão e 20 tipos; nunca redesenha a tela nem mexe
     na rota ou na fila. Por ora o registro não sai do celular. Com a parada sem texto, o socorro aparece só no topo,
     e o mapa e o cartão da próxima seguem funcionando. O mapa também lança, numa promessa que o `EscudoDoMapa` não
     pega (escudo só pega desenho); o registro guarda esse como `promessa`, e o do topo como `tela`. **Conferido no
     moto g54 em 25/12** (build isolado, banco falso no PC): rota normal sem socorro, pino e Mais abrem; com a parada
     sem texto o app não fica branco, o topo e o mapa mostram o socorro, a lista abre e o Entreguei marca; com o texto
     de volta o socorro some. A pedido do dono, a limpeza ganhou teste com e-mail, valor do Postgres e telefone, e o
     teste achou o valor com parênteses dentro vazando o resto; consertado no mesmo PR. Para depois: com o topo caído,
     o botão do Mais some junto; o escudo do mapa diz "Não consegui carregar o mapa" também quando ele caiu ao desenhar.
     O registro é só local: deixá-lo rodar alguns dias dá amostras dos aparelhos que der para inspecionar, não a
     frequência de erros na equipe inteira, que só vem com o envio (2 e 3).
  2. **Envio automático** (#197, mergeado e publicado em 26/12, 264c429). Depois da fila do motorista e da busca, uma vez por envio,
     os tipos que mudaram vão num pedido só para a `registrar_erros` (047), cada um com o acumulado do dia: o banco
     fica com o maior, e o reenvio não conta em dobro. Nunca entram no "N para enviar". Sem a 047, esperam no celular
     e tentam de novo a cada 10 min; outra recusa (conta desativada) os deixa sair calados. A conta trocada no meio
     do pedido não marca nada como enviado. O relato do Mais leva os 5 últimos (assinatura e contagem); o pior caso
     medido no Postgres 17 dá 2.995 bytes, do limite de 4.000 do contexto. Testado: unidade (9 casos da fila, 6 da
     parte pura) e e2e (3), cada um derrubado por uma sabotagem (12 de 12); suíte inteira verde no PC (1.141 de
     unidade, 698 de e2e). Não visto num celular.
  3. **A 047 e o quadro no Admin** (#198, 26/12). A 047 foi rodada pelo dono em 26/12 e conferida só lendo: a tabela
     `erros_do_celular` responde, vazia, e sem conta a tabela e as duas funções recusam (42501, não PGRST202). A
     tabela guarda uma linha por tipo de um celular num dia e fica com o maior número de vezes; recusa mensagem com
     5 dígitos seguidos; pula o item ruim sem derrubar o pedido; 50 itens por pedido e 300 linhas por motorista por
     dia. "Erros do app" no Admin (fechado de início) soma por tipo: vezes, motoristas, dias, tela, versão e pilha; o
     relato mostra os erros do celular de quem mandou. Backup e restauração levam a tabela. Testado: o banco num
     Postgres descartável (7 sabotagens, 7 derrubam) e o Admin no e2e (4 de 4). Não testado: a restauração num
     segundo Supabase e o quadro com dados reais. **Ler o quadro depois de um dia de entregas.**
     **Lido em 29/12: vazio, nenhuma linha desde 26/12.** O envio para a produção foi provado num teste controlado
     (29/12, aprovado pelo dono). No celular de teste, conta "Teste Celular", com a fila vazia, foi provocado um erro de
     propósito. Só a `registrar_erros` podia gravar. Ela respondeu 200 em menos de 100 s, e entrou exatamente 1 linha,
     id 1, do tipo provocado e sem dado de cliente. O quadro vazio quer dizer que nenhum celular que envia registrou
     erro; só o do dono está provado numa versão de 27/12 ou depois.
     **O Admin não tem como apagar uma linha** (`admin.ts:112` só lê): a linha de teste continua lá, à espera da
     decisão do dono.
  O botão "Abrir sem a rota (ela fica guardada)" fica fora dos três. O registro local só mostra se o estado que quebra
  a cada abertura acontece nos aparelhos inspecionados; quantas vezes acontece na equipe, só o envio mostra.
- **O `_leaflet_pos` no CI do main do #190** (25/12). Teste frágil: `comercial.spec.ts` tocava em Sair logo depois do
  `montar`, ainda na animação de zoom, e o Leaflet 1.9.4 encerra o zoom por um timer de 250 ms que roda depois do
  `remove()` e lê o painel apagado. Visto 1 vez em 361 rodadas do CI desde 07/11; no PC, nenhuma em 91 rodadas do
  teste (40 sozinho, 40 com a CPU 4x mais lenta, 10 com o arquivo repetido e 1 no conjunto completo). O conserto do
  teste está no #193 (o `trocarPara` espera o zoom acabar), sem merge. A mesma corrida no app (o Sair, ou a sessão
  que acaba, no meio de um zoom) é a #192, **consertada no branch `sair-no-meio-do-zoom`** (25/12, sem merge): antes do
  `remove()`, a limpeza do mapa dá a animação por encerrada, e o timer sai logo. O e2e `mapa-desmontado.spec.ts` toca
  em Sair no meio de um zoom: falhava 5 de 5 sem a linha, passa 5 de 5 com ela.
- **Os dois testes instáveis de 26/12, consertados no branch `testes-instaveis`** (sem merge):
  - `mapa.spec.ts`, "o toque no ponto de um condomínio abre as que faltam": o teste lia o lugar dos pinos antes de o
    mapa terminar de se ajustar ao fechar o cartão. O `invalidateSize` sem arraste vem na hora, e o arraste que mantém
    o meio (uns 217 px) só vem do `ResizeObserver` na etapa de desenho seguinte. Duas leituras antes dele davam
    iguais, e o dedo ia para onde o pino estava. Cada leitura agora espera dois quadros. No PC: 1 falha em 300 antes,
    0 em 300 depois; com o pino entregue posto por cima de propósito, o teste novo falha 3 de 3. Só o teste mudou.
  - `faixa-telas.spec.ts`, "a mensagem de cima não empurra o mapa": o defeito era do app. A cada entrega, o
    " · 1 para enviar (agora)" quebrava a linha do topo (65 para 81 px, em 360, 412 e 432 px), e o mapa descia
    16 px até a fila subir; o teste falhava quando a foto pegava esse momento. Decisão do dono (26/12): o contador só
    aparece com a fila esperando há 1 minuto ou mais, como "4 a enviar há 5 min". Com sinal ele não aparece. Sem
    sinal, aparece uma vez e fica. O teste novo "sem sinal, a entrega não faz o topo crescer" falha com o contador
    imediato; o antigo passou 40 de 40 no PC (antes, 1 falha em 10). As marcas de comercial não tinham relógio de
    espera e, sozinhas, nunca mostrariam o contador: ganharam o seu (`comerciaisDesde`), com teste de unidade que
    falha sem a linha que o zera.

**Proposto, sem código:**
- **O service worker** (app/public/sw.js). O `activate` apaga os caches de outro nome, mas o `rota-v2` não muda de
  nome, e os arquivos de cada publicação se acumulam dentro dele. O número da versão fica no arquivo principal, e o
  mapa e o Admin o importam: os três mudam de nome a cada publicação (uns 250 KB comprimidos baixados de novo). Foram
  102 merges na `main` de 01 a 25/12. Não há `navigator.storage.persist()`. Medir no celular o espaço ocupado.
- **Lint no CI** (26/12). Os 2 `exhaustive-deps` foram consertados no #199 (mergeado), reestruturando o código: o
  porquê do Admin depende dos campos da rota, com um e2e que pega a busca repetida a cada 30 s, e o `deslizeDe` saiu do
  componente do mapa. O ESLint 10 roda no CI depois do typecheck (branch `lint-no-ci`), com as recomendadas do ESLint e
  do typescript-eslint e as duas dos hooks como erro. Os 37 `catch` vazios ganharam o motivo, e `no-empty` vale em tudo.
  A única exceção é o `any` que já existia (477 em 77 arquivos, 406 nos e2e), listado arquivo por arquivo em
  `eslint.config.js`; arquivo novo pega a regra. O `no-control-regex` achou duas regex com um backspace (0x08) gravado
  no lugar do `\b`: no cartão (desde 02/12; sem efeito medido nas 121 planilhas reais, porque o `decompor` já tira o
  CEP) e no teste da faixa em tela pequena (desde 30/11; a verificação passava com o aviso aberto). **Para depois:**
  tipar o `any`, arquivo por arquivo; formatação no CI (não há formatador no repositório); as 5 vulnerabilidades do
  `npm audit` no Vite e no Vitest, que já existiam (3 críticas, só nas ferramentas de desenvolvimento).
- **Datas "desde" em UTC** (admin.ts:154 e :407, verificadas.ts:15): depois das 21h, a janela começava um dia depois
  do que devia. **Consertado no branch `datas-desde-locais`** (25/12, sem merge): `desdeEmMaceio` (`logica/painel.ts`)
  dá o primeiro dia no calendário de Maceió, o de `rotas.dia`. Um e2e por janela (rotas do Admin, uso dos botões,
  Minhas portas), às 22h: os três falhavam no código antigo e passavam às 20h.
- **Tela**, cada uma com o visual antes, para o grupo:
  - as ferramentas da lista empurram a primeira parada para uns 70% da altura;
  - o cartão da Conferir tem uns 270 px e 5 botões cinza iguais;
  - o cartão do pino tem 11 toques, e "Comercial" parece etiqueta;
  - "Posição da planilha" tem o verde de "Número encontrado", e "Verificado" é um verde-azulado quase igual;
  - 79 textos com "(s)";
  - o aviso preto cobre o + do zoom e o centralizar;
  - a busca do Admin fica cortada no celular, e a senha encosta no Entrar.
- **Antes de piloto pago ou de outra cidade:** o OSRM de demonstração e os quadradinhos do OpenStreetMap não servem
  para uso comercial ou pesado.
- **Este arquivo tem quase 5.500 linhas.** Arquivar o registro antigo.

**O que está bem:** de fora, só com a chave pública e sem login, as 19 tabelas e as funções recusam. O
`npm audit --omit=dev` não acha vulnerabilidade. A fila offline está sólida.

**Separar sozinho (#184):** lido em 25/12, 0 separações e 0 passagens com `chave_entrada` desde a publicação (~21h20
de 24/12). Ler de novo no primeiro dia de entrega.

## Os botões de saída da porta, lidos em 23/12 (dono: "separe sempre quem tem o botão disponível de quem de fato o usou")

Só leitura do banco de produção (`uso_dos_botoes`, `so_hoje`, `pacotes`, `correcoes`, desde 26/11), por motorista:
Luan, Pedro, João, Jefferson e a conta do dono. A conta do celular de teste ficou fora.

- **"Só esta entrega, hoje" (#122, desde 09/12): 0 usos, e a tabela `so_hoje` está vazia.** A pergunta só aparece
  quando o pino de uma porta verificada é levado a 300 m ou mais dela. O app não conta quantas vezes ela apareceu;
  pela vizinha mais perto, as correções a 300 m ou mais da anterior da mesma chave: 9 em 1.094, de 09/12 a 23/12
  (dono 5, Luan 2, Pedro 2). Essa conta inclui Entreguei aqui, que não faz a pergunta: é um teto. O caso é raro (menos
  de uma vez por dia na equipe toda), e duas semanas não bastam para dizer se o botão serve.
- **"Não foi na porta" (no aviso de 10 s depois do Entreguei aqui): 0 usos em cerca de 1.350 vezes em que podia
  aparecer** (os toques no Entreguei aqui: Pedro 499, dono 289, João 270, Luan 230, Jefferson 63; alguns terminam
  sem porta e sem o botão, então é teto). Desfazer depois é pouco também: "Desfazer a porta" no cartão, 13 vezes, 5
  logo depois de um Entreguei aqui.
- **"Entregar sem marcar a porta" (no cartão da próxima): 2 usos, os dois do Pedro.**
- **Entregas que podiam marcar a porta** (lugares por dia sem porta verificada antes da entrega, aproximado pela
  precisão final do pacote e pelas correções do mesmo motorista no dia): cerca de 2.760. Marcadas: cerca de metade
  (Pedro 494, João 266, dono 265, Luan 230, Jefferson 62). As outras foram entregues **sem marcar**, quase todas pelo
  "Entreguei" do cartão do pino (3.109 toques no total, que conta também as portas já verificadas) ou pelo visto da
  lista, que não têm contador.
- **Leitura:** a saída que os motoristas usam já existe e está à vista, o "Entreguei" ao lado do "Entreguei aqui" no
  cartão do pino. Os dois botões novos quase não aparecem no caminho deles: o "sem marcar" fica no cartão da próxima,
  como link embaixo, e o "Não foi na porta" passa em 10 s depois do toque. Desfazer depois também é raro. Zero uso não
  prova que os botões são inúteis: os dados não separam "não precisou" de "não viu". Não há o que mudar agora.
- **Furos da medida:** o app não conta quantas vezes cada botão apareceu, só os toques; o "Entreguei" do cartão da
  próxima e o visto da lista não têm contador; a precisão do pacote é a do fim do dia, não a do momento da entrega.
  Os scripts e as saídas ficaram no rascunho da sessão, fora do git.

## A lista de outubro (registro)

Esta ordem valia sobre a de 12/10, logo abaixo.

1. **Leitura da gravação do Meli e Editar** (14/10). Publicada em 15/10 (`60e555d`), aguardando a
   rua. Próximo: conferir parada por parada a próxima gravação lida no celular, de preferência
   mandada como Documento, e tentar o Editar com um link do Maps sem posição.
2. **Mapa que para de seguir** (15/10, em "Tela nova"). Publicada em 15/10 (`f08736e`), aguardando
   a rua. Próximo: abrir uma parada pela Lista, fechar o cartão e ver o mapa voltar a acompanhar
   sem tocar na mira.
3. **Auditoria de entregar e desfazer** (12/10). Primeira rodada feita em 20/10: os quatro riscos
   reproduzidos com teste (seção "Auditoria da fila do motorista (20/10)"). A troca de conta foi
   consertada e publicada em 20/10 (`918d045`); depois o "ok, 0 linhas" e os outros três, um por vez.
4. **Desfazer retira a passagem** (12/10, em "Desfazer a entrega"). Decidida, não feita. Próximo:
   na auditoria, conferir o caminho e escrever a migração para o dono rodar.
5. **Parada sem pino** (14/10). **Reproduzida e consertada em 03/11**, na branch `app-sem-banco`
   (`2c35f3a`). Era: ela não podia ser marcada como entregue, e o aviso "N parada(s) sem local" não
   levava até ela. Publicado em 07/11 (PR #3).
6. **Resumo da leitura com o total do Meli** (12/10). Pendente. Próximo: mostrar a diferença entre
   as linhas lidas e o total do topo da lista, nunca como "faltam N".
7. **Achados da leitura, não mexidos** (14/10): o cartão aberto com CEP engole os fechados da mesma
   porta, e a chave do endereço não olha o nome do condomínio. Confirmados com linhas montadas,
   não vistos errando numa gravação. Próximo: medir nas gravações antes de criar regra.
8. **Diagnóstico curto no Admin** (12/10). Pendente. Próximo: definir os motivos fechados de "teve
   problema nesta rota?".
9. **Leitura sem regra segura** (14/10): a etiqueta para escolher a porta, o total do topo como
   teto e o censo para desempatar a porta (2611). Suspensas. Próximo: só com medição nova.
10. **Trava de marcação em lote** (04/10). Pendente, sem pressa, a pedido do dono: portas de
    endereços diferentes gravadas no mesmo ponto em poucos minutos.
11. **Falso positivo da trava de segredos** (15/10). **Consertado em 03/11**, na branch
    `ferramentas-e-protecao` (`d68ad0d`). Era: a linha da chave de serviço sem valor (o nome, o
    sinal de igual e nada mais), seguida de qualquer outra, contava como chave com valor: o `\s*` de
    `guarda-segredos.mjs` atravessava a quebra de linha. Agora compara só na mesma linha, com teste
    nas duas direções: a vazia passa e a chave com valor continua barrada. Publicado em 06/11
    (PR #1).
12. **Parágrafo repetido em "Falha viva"** (15/10). Feito em 19/10: saiu só a repetição.
13. **Porta verificada no lugar errado, sem conserto fácil** (15/10, pedido do Pedro, Avenida
    Canal de Santa Maria 28). Lido no código, não reproduzido. Hoje só a marcação do admin conserta,
    e para isso a parada tem de estar no celular dele (a planilha do Pedro) ou ir pelo
    `npm run portas`. O "Apagar" do Admin tira só a marcação: a passagem da entrega fica, e uma
    passagem no pino sozinha já verifica (`npp >= 1` em `posicoes`). O próprio motorista, marcando
    no mapa, troca a marcação dele, mas a passagem dele continua verificando o lugar errado para os
    outros, embora o cartão diga "Se estiver errado, arrume em Conferir". O Admin só lista lugares
    com marcação, sem busca. **Publicado em 15/10 (`c162fcb`):** "Procurar um endereço" no Admin, por
    rua e número ou CEP e número, nos pacotes e nas chaves das marcações e passagens. Mostra a porta
    que vale e de onde vem, e "Marcar como admin" grava a certa tocando no mapa, depois de
    confirmar. Próximo: o Pedro dizer onde fica a porta certa; o dono marca pela busca, e confere-se
    a chave e o celular de outro motorista.
14. **Admin retirar a validade de uma passagem** (15/10). Pendente, depois da auditoria de entregar e
    desfazer. Invalidar a prova ou apagar o registro são decisões diferentes, e dependem de quanta
    auditoria se quer guardar. Precisa de migração.
15. **Painel de problemas no Admin** (item 8). Contado em 15/10, só leitura, endereços com marcação
    ou entrega nos últimos 30 dias: 2.244, com 1.756 portas valendo (1.752 verificadas; 320 pelo
    admin). A conta refaz a `posicoes` no script: não foi comparada com a nuvem, que só responde a
    usuário logado. Grafias diferentes e "motorista sem enviar" ficaram fora.
    - **Verificada por um motorista só:** 1.383, quase toda porta, e sozinha não é problema. Com
      planilha para comparar, 1.380; a mais de 300 m da planilha, 22 (18 até 1 km, 4 acima).
    - **Em disputa**, prova a mais de 30 m da porta que vale: de outro motorista, 18 (10 até 100 m,
      6 até 500 m, 2 acima); só do mesmo motorista, em outro dia, 39 (10, 23 e 6). Outras 80 já
      foram decididas pelo admin.
    - **Marcação em lote** (5 ou mais endereços em 10 min, a até 30 m do primeiro): 22 levas, de 5
      a 36 endereços. Muito acima do esperado: pode ser entrega na portaria de condomínio. A conta
      mede só esse padrão, e zero não provaria que o risco sumiu.
    - **Amostra (15/10), 10 de cada grupo,** decidida pela porta do censo com o número exato. O censo
      é referência, não juiz: "problema real" seria suspeita forte, não certeza.
      - Longe da planilha: nenhum problema real, 2 falsos alertas (a porta que vale bate com o censo)
        e 8 ambíguos, todos por o censo não ter o número.
      - Disputa com outro motorista: nenhum problema real, 5 falsos alertas (a porta que vale bate
        com o censo; quem errou foi a outra prova) e 5 ambíguos.
      - Lote: nenhum problema real, 1 falso alerta, 5 ambíguos e 4 em que nenhuma porta que vale
        ficou no ponto da leva, inclusive a de 36 endereços. Elas nunca chegaram a valer.
    - **Conclusão: nenhum dos três tipos entra no painel agora.** Nenhum chega a 7 de 10. Nos
      ambíguos, o admin não teria na tela o que decide, e o lote não tem ação. O que é acionável já
      tem caminho: "Precisa de você" e "Procurar um endereço". Nos casos que o censo decidiu, a porta
      que vale bateu com ele, inclusive nas disputas.
    - **Ressalvas:** a porta foi recalculada no script, sem comparar com a resposta da nuvem; a
      amostra mede só os critérios definidos, não todos os casos possíveis; a porta do Pedro não
      entrou nela. Voltar ao painel só com um dado novo que decida os ambíguos, como mais portas
      confirmadas ou o censo cobrindo mais números.
16. **Motorista novo em conferência** (15/10, seção abaixo). Publicado em 15/10 (`fd23581`), com
    a 022 rodada e o `test:nuvem` em 8 de 8. Aguardando a rua. Próximo: o dono decidir no Admin o
    que César e Tomaz mandarem, e ver se uns 5 por dia pesam; encerrar a conferência de cada um
    quando confiar. **Apagar várias de uma vez** (16/10, pedido do dono, com as 33 do César):
    cada endereço tem uma caixa de marcar (o endereço inteiro marca), "Escolher as N" pega as que
    mudam a porta, e "Apagar as N escolhidas" fica presa embaixo, com a mesma pergunta antes.
    Aprovar continua um por um. Publicado em 16/10 (`1c51821`).
17. **Grupos circulados no mapa** (16/10, ideia do Luan, inspirada no Circuit). Pedido do dono:
    "numa tela só, por onde e quantas quer marcar". Publicado em 16/10 (`9cba57a`), aguardando a
    rua. Próximo: o Luan usar numa rota e dizer se a ordem saiu como ele queria; o contador
    "Circular grupos no mapa" do Admin mostra se alguém usa.
    - **Como ficou:** "Circular grupos no mapa" no cartão de montar a rota e no alto da
      Lista. Um dedo desenha em volta das entregas, dois mexem no mapa.
      Cada círculo é um grupo, com número e cor, e os pinos dentro dele ganham a cor. O cartão diz
      quantas entregas e pacotes cada um tem e quantas ficaram fora; "Desfazer" tira o último.
      "Montar nesta ordem" faz de cada grupo uma área, na ordem do dedo, e as de fora vão por
      último. Dentro de cada grupo, a melhor ordem de sempre. Voltar ou o X desistem sem mudar nada.
    - **Decisões:** quem já está num grupo fica nele (o círculo seguinte, com pressa, pega a borda do
      anterior); entregue, deixada para depois e sem posição não entram; toque ou risco curto não é
      círculo; o primeiro grupo não pega a cor das que ficaram fora; o cartão não cresce com os
      grupos, senão o mapa encolhia e os pinos fugiam do dedo (achado no teste).
    - **Testado:** em unidade e na tela com a `rota-d.xlsx` em 412×915, desenhando com o mouse.
      Cinco sabotagens quebraram os testes. **Não testado no aparelho:** o desenho com o dedo e a
      pinça de dois dedos num Android de verdade.
    - **No celular do Luan o dedo não desenhava nada (16/10), publicado em `d682100`.** A regra de
      toque do Leaflet (`.leaflet-container.leaflet-touch-zoom`) tem o peso da minha e chega depois,
      no pedaço do mapa: o navegador tomava o arrasto como rolagem e cancelava o traço no primeiro
      movimento. Com o mouse, o do teste, isso não acontece. Agora a regra vai pelo id do mapa, o
      segundo dedo se reconhece pelo `isPrimary`, e há teste com toque de verdade (CDP): pinça
      girando aproxima e não desenha; um dedo desenha. Os dois quebram com o código antigo.
    - **Entrar em "Circular" afastava o mapa** que ele tinha aproximado (dono, 16/10): o modo
      enquadrava todas as entregas, com a saída da rota de antes junto, e elas viravam um pino só.
      Agora o mapa fica como ele deixou. Sem teste que quebre: no navegador de teste a mudança de
      altura do cartão interrompe a animação do enquadramento, e o zoom não mudava nem antes.
    - **Livre para voltar atrás:** "Tirar os grupos", na Lista, devolve as entregas dos círculos à
      área de antes e refaz a rota numa só. As áreas feitas à mão em "Áreas e horários" ficam.
18. **A ordem e a saída, óbvias para o motorista** (16/10, pedido do dono: "tem que ser livre" e
    "tudo óbvio"). Publicado em 16/10 (`43fe26a`), aguardando a rua.
    - **A ordem é escolha dele, à vista:** "Melhor caminho" ou "Sequência das entregas" (parada 1,
      2, 3) no cartão de montar a rota e no alto da Lista, onde trocar já refaz a rota. Vale também
      dentro dos grupos circulados. Era uma caixa em "Ponto de saída e de chegada".
    - **Um toque monta (dono, 16/10):** no cartão de montar, "Melhor caminho" e "Sequência das
      entregas" já montam a rota, que aparece no mapa. O "Montar a rota" separado saiu do cartão.
    - **A saída é sempre onde ele está.** O endereço de saída digitado ficava guardado no celular e
      valia escondido nos dias seguintes; agora toda montagem pega o GPS, e um endereço guardado de
      antes não vale mais. Saíram o "Sair de outro endereço" e o "trocar" do cartão. A tela virou
      "Ponto de chegada", com o ponto final, o voltar ao ponto de saída e as paradas por trecho.
      Sem GPS, a rota sai sem ponto de saída, como já saía. O "Resetar a rota" não leva mais a saída
      de ontem para o dia novo: ela aparecia no mapa e entrava no enquadramento.
    - **No Circuit, hoje Spoke:** desde 21/08/2026, depois de otimizar, "Refine > Manually order
      route": ele desenha com o dedo um laço em volta das paradas que quer primeiro, depois das
      seguintes, e reotimiza. Os grupos podem ser aumentados, apagados, desfeitos e reordenados. As
      paradas fora de laço entram onde for melhor ou todas no fim. A página não diz se reordena
      dentro de cada grupo.
    - **No app, quase tudo já existe:** "Áreas e horários" monta a rota área por área, otimiza
      dentro de cada uma, e a Lista sobe e desce áreas. Falta pôr os pinos numa área desenhando no
      mapa: hoje a área vem da importação inteira ou de um em um, em Conferir.
    - **Sem medida de uso das áreas** antes disso: nenhum contador mostrava se alguém as usava.

Resolvida: **várias entregas na mesma porta** (item 4 de 12/10). Cartões iguais viram uma parada
cada (`26a82c1`, publicada em `60e555d`), e os cinco da Augusto Franco 2000 de 07/10 voltaram a ser
cinco. O que sobra é o item 7.

Fora da lista:
- as seções "para olhar na rua" esperam um relato da rua, sem trabalho de código antes;
- "Falha viva" guarda os defeitos conhecidos sem conserto decidido;
- as medições sem data (Barra dos Coqueiros, regras por tipo de rota, rua de nome genérico no
  mapa) estão nas seções de 09/10.

## A revisão dos caminhos da rua (21–22/12, dono: "faz todos os caminhos possíveis dos entregadores na rua"; "pode fazer todos, um PR cada"): publicado em 22/12 (#147 a #163)

- Feita no celular de teste com o build isolado (banco falso no PC). Primeiro com a rota-d inventada, depois com uma planilha real lida da produção e gravando só no PC.
- Uma mudança por PR:
  - #147: o mapa que ficou em branco sem sinal carrega sozinho;
  - #148: o aviso de GPS em português;
  - #149: a barra das portas verificadas fecha no ×;
  - #150: o painel volta ao começo no Depois e no Conferir;
  - #151: o Entreguei aqui no resultado da busca do Conferir;
  - #152: remover uma parada fora da rota não desmonta a rota.
- Cada um teve o teste falhando antes e passando depois, sabotagem, e2e completo e conferência no celular (o #148 só no e2e).
- **Decisões do dono, não feitas:**
  - o pino ir sozinho para a porta verificada (hoje só no Atualizar, regra de 13/10);
  - remover uma parada da rota tirar só ela da ordem, em vez de desmontar tudo.
- **Medido e recusado:** tratar o complemento "casa" como sem complemento. Na produção, em 22/12: 1.231 de 26.788 entregas com número têm só "casa". Em 93 números, "casa" convive com outros complementos, e lá é outra porta. Só 3 das 78 portas por complemento são "casa", e nenhuma entrega foi para elas.
- Os achados da segunda rodada, um PR cada, conferidos no celular com toque de verdade e publicados no mesmo dia:
  - #154: "Desfazer a entrega" no resultado da busca do Conferir, com confirmação (a porta volta junto);
  - #155: remover uma parada mostra aviso com Desfazer, que devolve a parada e a rota, mesmo sem rede;
  - #156: o "Ir até aqui" não empurra mais o Waze e o Depois para fora da tela ("Voltar à ordem" no canto do cartão);
  - #157: com a lista aberta a faixa da curva some, e volta no mapa;
  - #158: o endereço colado que não é achado vira aviso "N sem local, fora da rota", com "Marcar no mapa";
  - #159: a rota refeita sozinha espera o aviso da entrega sair, em vez de tomar o lugar do Desfazer dela.
- As planilhas reais com os seis juntos (160 rodadas) deram o mesmo mapa da main.
- **Achados da terceira rodada (22/12):**
  - marcando um lugar no mapa, a faixa da curva fica embaixo do aviso de "toque no mapa": escondida durante a marcação no #160, conferido no celular;
  - com a faixa fora, o + e o − do mapa iam para trás do aviso de "toque no mapa": abaixo dele no #162;
  - no "Arrumar o pino" pelo cartão do pino, o cartão "Neste pino" continuava aberto, e sobrava do mapa uma tira de ~80 px
    (~190 px com o #160), com o pino que se arruma podendo ficar fora dela. Dono, depois de ver o protótipo no celular:
    "pode fazer o PR do cartão saindo". No #163, em tela estreita o painel sai enquanto se marca, o mapa vai até o pino
    sem mudar o zoom, e marcado o cartão volta com o pino no lugar novo acima dele. Deitado, o cartão fica ao lado;
  - marcado o endereço colado sem local, o aviso dizia "A sequência continua de pé", mas ele ainda não estava na rota.
    Medido depois no e2e: ele não entra sozinho (a rota refeita sozinha só olha os pinos que já estão nela); fica no
    aviso "fora da rota" do cartão, com o Refazer a rota. No celular ele tinha entrado ~13 s depois, por causa não
    identificada. O aviso agora diz "Ela ainda está fora da rota: refaça a rota para ela entrar". Para decidir: a
    marcada entrar sozinha na rota.
  - a faixa da curva por cima de um pino fechado (revisão de 22/12): o toque passa por ela e abre o cartão daquele
    pino. Já era assim (estilo.css, `.faixa`, `pointer-events:none`); agora tem teste de guarda em `faixa-telas.spec.ts`,
    que quebra com a faixa recebendo o toque. No celular, com o dedo, abriu o cartão certo. Mas o pino embaixo da faixa
    não se via (a faixa é opaca e o cobriu inteiro, balão junto). Dono, depois do protótipo no celular: "pode fazer o
    PR com a mira dentro da faixa". Em pé, a faixa fica encostada embaixo do topo e o mapa começa abaixo dela, com a
    mira dentro dela, à direita; a mensagem de cima fica por cima do mapa, logo abaixo da faixa, sem empurrar o mapa.
    Deitado fica como era (o teste do toque através da faixa passou a rodar deitado). Custo: o mapa muda de tamanho
    quando a faixa aparece ou some, e arrastar começando em cima da faixa não move o mapa.
    Regressão achada no celular de teste na mesma noite: com a faixa encostada, a lista de um pino com várias entregas
    (até 80% da tela) deixava o mapa com 0 px e a página rolava, cortando o topo. Consertado tirando a altura da faixa da
    conta da lista (#168); 2 testes em 432×809 (o tamanho do celular de teste) que falham sem o conserto. No celular
    a tira fica com 52 px: lá o `80vh` conta a tela sem a barra de endereço. Trocar por `dvh` fica para depois.
- **Juntar e Editar no celular de teste (22/12, noite, ambiente isolado, `rota-e.xlsx`).** Prioridades do dono, um PR cada.
  #169, #170 e #171 publicados em 23/12, com o "pode" do dono, e conferidos no celular de teste na madrugada de 23/12
  (build isolado da main, `rota-e.xlsx`): o Editar que não acha deixou o pino e a parada pendente, ficou no Conferir e
  o aviso trouxe Desfazer e "Ver no mapa"; o "Buscar sem posição" manteve o pino; o "Separar os 4 pacotes" fica logo
  abaixo do endereço, e separando pelo cartão do pino o cartão aberto já mostrou as 4. O Desfazer do aviso do Editar não
  foi tocado no celular (o aviso de 10 s passou antes); está nos testes de `posicoes.spec.ts`:
  1. o Editar com um endereço novo que a busca não acha apagava a posição boa (a porta marcada), e a parada saía da
     rota como "Não encontrado". Agora o pino fica onde estava, a parada fica à espera de outra busca (inclusive no
     "Buscar sem posição"), e o aviso tem Desfazer, que volta o endereço de antes. Sem rede, o mesmo Desfazer.
     #169, 4 testes em `posicoes.spec.ts`;
  2. o Editar pelo Conferir pulava para o mapa sem avisar. Agora fica no Conferir, e o aviso tem "Ver no mapa", que abre o
     pino. Com o link a mais de 100 m, a rota refeita sozinha uns 10 s depois aparece ali mesmo, com o Desfazer dela.
     #170, 4 testes em `refazer-sozinha.spec.ts`;
  3. depois de Juntar, o "Desfazer a porta" do cartão de uma entrega desfaz só a dela: as outras ficam no ponto juntado e
     a porta do endereço continua para os outros motoristas. O Desfazer do aviso do Juntar desfaz tudo. A fazer: deixar
     claro se vale para a parada ou para o endereço todo. O dono escolheu (A) em 23/12: o do cartão desfaz o Juntar
     inteiro, como o do aviso. #173, publicado em 23/12: o cartão diz "Entregas juntadas por você às HH:MM." e a pergunta
     "Desfazer o Juntar das N entregas…". Conferido no celular com o build isolado da main publicada: o Juntar mandou a
     porta do endereço ao banco falso, o Desfazer do cartão mandou o DELETE dela (a do complemento ficou), e as 4
     voltaram separadas. (A nota anterior dizia que o banco falso não tinha recebido nada: era o contador do script do
     celular que estava errado; o registro do banco falso tinha o DELETE.);
  4. sem rede, o texto editado fica "pendente" com a posição de antes, e nada busca de novo sozinho quando a rede volta.
     Medido no celular de teste (23/12): com a rede de volta, 0 pedidos de busca em 45 s; tocando em "Buscar 2 sem
     posição", 4 pedidos no mesmo contador. Só o botão do Conferir busca. O dono pediu (23/12) a busca sozinha com
     limites: #176, publicado em 23/12 (só a pendente sem resposta, nunca a porta firme; uma vez por volta da rede,
     depois de 5 s; 3 tentativas por parada; a não achada continua pendente para o botão). Conferido no celular de teste
     em 23/12 (build isolado da main publicada, `rota-e.xlsx`): sem rede, dois endereços editados (um com número, um sem)
     e um terceiro numa parada marcada à mão antes; os três ficaram com o pino de antes. Com a rede de volta, o app
     buscou sozinho só os dois, não a marcada à mão; nenhum foi achado (o endereço de teste nunca é), e os três ficaram
     pendentes, com a posição de antes. Na segunda volta da rede, nenhuma busca nova. O "Buscar 3 sem posição" buscou
     os três e manteve as posições. O caso em que a busca acha ficou só no e2e;
  5. "Separar os N pacotes" ficava abaixo da dobra: agora é um link logo abaixo do endereço. E, separados pelo cartão do
     pino, o cartão aberto só mostrava a primeira entrega até fechar e abrir o pino: agora já mostra todas. #171, 2 testes
     em `separar.spec.ts` (432×809); planilhas reais iguais à main;
  6. o topo pula de "0/2 paradas" para "0/5 paradas" ao separar, com 2 pinos no mapa (`pinos.ts` conta cada separada
     como um lugar): alinhar o texto à regra. O dono escolheu "lugares" em 23/12; #174, publicado e conferido no
     celular ("0/2 lugares", "0/5 lugares" depois de separar).
  - Fica para depois: `dvh` na lista do pino (a tira de mapa no celular), o Desfazer no aviso do endereço trocado e
    achado, e o rótulo "Ainda não buscado" da pendente que foi buscada e não achada.
- **Sem teste nesta rodada:** o Pedir localização no WhatsApp (abriria o WhatsApp do celular de teste, que está no grupo; o caminho foi lido no código).

## A porta do S/N pelo complemento (21/12, Luan: a Ed. Reserva Aimoré abriu verificada na porta de outro S/N do CEP, a 7,3 km; dono: "oq fazer pra n juntar os errados, e juntar os certos"): publicado em 21/12 (#143), só o código

- A chave do S/N com CEP era "CEP|sn", uma porta para todo S/N do CEP. Medido no banco: 5 das 49 chaves S/N misturavam
  complementos, e 2 eram de fato lugares diferentes (já separados à mão). Agora é "CEP|sn|<complemento>", e "CEP|sn|-"
  quando o complemento não diz a porta. O "-, Casa" e o S/N sem CEP ficam como eram.
- A porta antiga continua no banco e só serve de estimativa: até 300 m do ponto da Shopee o pino vai para ela, em
  laranja; mais longe, sem o ponto da Shopee ou sem ponto nenhum, ela fica só em Conferir. Os 300 m são a regra
  combinada com o dono, não um limite medido: o histórico tinha só os dois casos.
- Ela não ensina a porta: o Arrumar confirmado em cima dela não grava, e o Entreguei ali não manda o "no pino". O
  Admin recusa gravar na chave antiga.
- **A regravação do banco não está aprovada.** `npm run previa-sn` mostra o que ela faria, sem gravar. Em 21/12: 40
  chaves antigas; 66 passagens iriam para a chave do endereço delas; 41 marcas iriam para uma chave nova e 21
  ficariam por dúvida (8 sem entrega candidata no dia, entre elas as duas da casa de cuia, e 13 cujo complemento não
  diz a porta). Comparando a porta antiga com o ponto da Shopee, 18 a até 300 m e 7 a mais; só com o GPS da entrega,
  13; com nenhum dos dois, 2. Depois da regravação, 36 complementos ganhariam porta própria.
- Fica para depois: o S/N sem CEP (chave pela rua), ligar o S/N ao número quando o complemento é um ponto conhecido
  (PR 2, a casa de cuia é o 137), a família do "-, Casa", e o Definir do Admin sugerir o Separar quando o pacote tem
  complemento (Aguachuma 12, 21/12), e o leitor de endereços: "Travessa I 115 / Estrada Três Porquinhos, S/N" é lido
  como o nº 115 (21/12; a marca do Luan e do dono resolveu aquela grafia, não a leitura).
- Sem teste no celular de verdade. O que conferir no banco: o Arrumar confirmado no pino laranja sem mover não cria
  marca nenhuma, nem na chave nova nem na antiga; escolher outro ponto cria uma marca só na chave nova, nesse ponto.
  Até a regravação, as marcas feitas antes de 21/12 seguem na chave antiga.

## O mesmo prédio escrito de jeitos diferentes (19/12, dois vídeos do Luan no privado do celular de teste; dono: "são bugs de endereço, entender o que houve em cada caso"): publicado em 20/12 (#139, #140, #141)

- O que ele disse veio em texto, citando cada vídeo, às 20:29 e 20:30, e na fala dos vídeos, transcrita no PC (local).
  O vigia do grupo não pega conversa privada: os vídeos ficaram sem ninguém ver até o dono perguntar.
- No nº 145, "R Cinco" é o nome antigo da Antônio Valdione de Sá: o mesmo condomínio virou três endereços, e ele tocou
  três vezes em Entreguei. No nº 55, o nome do condomínio no campo da rua deu "2 endereços", e o pino, que não era o da
  próxima, mostrou só a lista, sem o Waze. No 518, "Rua estrada da Jabotiana" e "Estrada da Jabotiana" viraram dois
  pinos e as paradas 16 e 19; entregues, ficaram uma embaixo da outra no zoom máximo.
- #141: mesmo CEP de rua e número (com a letra) a até 50 m é o mesmo endereço no cartão, nos pinos, nas visitas, e
  juntas na ordem da parada. Medido no banco: 420 divididos em 189 de 315 rotas, 356 a até 50 m. Planilhas reais,
  157 rodadas: 159 pinos a menos no zoom 21, nenhum defeito novo, distância igual (-0,005%).
- #139: entregues que se cobrem viram um pino no zoom máximo. #140: a lista do pino diz que o Waze está no endereço.
- Fica para depois: o ponto das duas do 518 continua diferente (Shopee e IBGE); acima de 50 m não junta; o vigia
  pegar também o privado dos motoristas.

## Cada planilha com a sua cor (19/12, dono: "já pode aplicar as cores nas planilhas diferentes", depois do Pedro fazer três rotas num celular e dar as cores à mão): publicado em 19/12 (#136)

- Numa área com duas ou mais planilhas, a primeira fica com a cor da área e as outras pegam cores que nenhuma área usa
  (`coresDasPlanilhas.ts`, `loja.cor`). Pino, número do cartão, lista e Conferir. A ordem da rota não muda.
- Medido antes e recusado: uma área por planilha. Nos 31 dias de várias planilhas juntas, a rota ficou 13% mais longa
  (até 44% num dia), porque faz uma área inteira antes da outra. O commit da tentativa ficou só local (`da87d5b`).
- Planilhas reais, 39 rodadas juntas, antes e depois: distância da rota idêntica, as mesmas contagens de defeito.
- Fica para depois: o nome da planilha no cartão, para saber de quem é cada cor; mais de seis planilhas repetem cores.

## O painel do dia ao vivo (19/12, dono: "como fazemos pra deixar 100% atualizado essa parte ao vivo?"): publicado em 19/12 (#137)

- Com o Admin na tela, o dia se refaz sozinho a cada 30 s e ao voltar para a aba. Só o dia: as marcações e a
  conferência não mudam sozinhas. Sem rede, fica a tabela de antes, com a hora em que chegou. O mapa não reenquadra.
- O celular já mandava cada entrega na hora. O que não chega é o que está sem sinal: nenhum painel mostra isso.
- Fica para depois: "a caminho" e "sem sinal há X min" pelo GPS que já chega (`caminhos`); tempo real do Supabase.

## A cópia do motorista à frente da do admin (19/12, dono: "são 3 rotas até agora, isso que tá errado tbm"): publicado em 19/12 (#135)

- Era: sem entrega nas duas, ficava a cópia enviada primeiro. O dono abriu a própria planilha às 07:29 e passou para o
  Pedro (07:44), e o painel mostrava a rota na conta do dono.
- Agora, sem entrega nas duas, a do motorista fica. Medido: dos 17 dias em que o admin abriu primeiro, o motorista fez
  11 e o admin 2. Com a primeira entrega, fica a de quem entregou, como antes.

## A entrada da porta (15/12, dono, com o print da Rua Josefina Leite 22: "sempre pela rua K, mas é por cima, aí é uma puta volta"; "pensei que já estava funcionando assim, a gente na rua criando caminhos"): publicado em 15/12 (#131, 044 rodada pelo dono)

- Era: os desvios (036) e os caminhos (037) só eram gravados; nada no app os lia. A linha ia até o ponto de rua mais
  perto da porta, que na Josefina 22 é a Rua K, sem passagem, a 88 m dela. Em 14/12 a volta custou ~1,4 km.
- Agora: no Entreguei, se ele chegou à porta por outro lado que não o fim da linha do app, o trecho dos últimos minutos
  até a porta vai para `entradas` (`entradaDoRastro`, `entradaDaPorta.ts`). Nas rotas seguintes, de qualquer motorista,
  a linha e os tempos vão até o começo do trecho e a linha segue o trecho até a porta.
- Medido em 15/12: das 1.462 chegadas com porta desde 06/12 (919 com caminho), só 10 portas ficam a 40 m ou mais de
  qualquer rua do mapa, e 2 delas foram entradas por outro lado. É um conserto para poucas portas, as que custam a volta.
- Josefina 22: a entrada foi gravada a partir do caminho de 14/12 (id 1, na conta do dono), depois da 044.
- A 044 rodou antes do merge; tabela e funções responderam pela API em 15/12. Ainda não visto num celular na rua.
- Fica para depois: tirar entradas dos caminhos já gravados (037), ver e apagar no Admin, Waze e Maps até a entrada,
  usar os desvios repetidos, mandar ao OpenStreetMap as ruas que faltam.

## O Entreguei longe do pino vira sugestão (12/12, depois da Travessa Cruzeiro do Sul 460 de Mosqueiro; dono: "Tenta entender o motivo que esta ocorrendo esses bugs pra nao ocorrer mais"): publicado em 12/12 (#129, 043 rodada pelo dono)

- Era: toda entrega a até 3 km do pino gravava a porta onde o GPS estava no toque, e ela chegava confirmada para todos.
- Medido em 12/12, em 9.175 entregas desde 19/09, contra a entrega seguinte de outro motorista na mesma casa: até 150 m
  do pino da rota, 3% erradas; de 150 m a 1 km, 50%; acima, 65%. 70% das erradas foram tocadas a até 30 m e 2 minutos
  de outra entrega (várias casas do mesmo lugar). O padrão sozinho não serve de regra: nos casos com prova, aparece em
  80 erradas e em 80 certas.
- Agora: o Entreguei a 150 m ou mais do pino que ele seguia vai como `longe` (`entregueLonge`, `geo.ts`). A 043 não
  conta essa correção para confirmar: chega aos outros como sugestão no Conferir, o pino deles fica, e a porta confirma
  quando outra entrega cai no mesmo ponto. O aviso de quem entregou diz "Longe do pino: vai para os outros como
  sugestão, até outra entrega confirmar." O "Separar aqui" é de propósito e fica de fora.
- Custo: nas certas desse tipo (metade), mais um motorista vai pelo pino antigo antes de a porta confirmar.
- Ler em 2 a 3 semanas: quantas correções `longe` por semana, quantas viraram confirmadas e em quanto tempo.
- A 043 rodou depois da 042, antes do merge; as colunas e a `posicoes_com` responderam pela API em 12/12. Ainda
  não visto num celular.

## A entrega de quem administra vale como a de um motorista (12/12, Travessa Cruzeiro do Sul 460 de Mosqueiro: a porta da conta do dono, de um Entreguei de 06/12, ficava a ~600 m da casa): publicado em 12/12 (#128, 042 rodada pelo dono)

- Era: toda correção da conta de quem administra tinha o peso dele, inclusive a que o Entreguei grava: passava na
  frente de qualquer porta, sem disputa, e chegava como "verificado por quem administra". Medido em 12/12: das 376
  correções que a conta dele fez ao entregar, 14 passaram por cima de uma porta já confirmada por motoristas (4 a mais
  de 100 m).
- Agora: o celular manda `da_entrega` na correção do Entreguei. A 042 a conta como a de um motorista, e longe de uma
  porta confirmada ela nasce em disputa no Admin. As marcas de propósito (Admin, Estou aqui, Separar aqui, Definir,
  Confirmar) continuam com o peso de quem administra.
- Não teria evitado a 460 sozinha: lá ninguém tinha entregue antes. Quem pega esse caso é a sugestão da 043.
- As correções de antes ficam como estavam: o banco não sabe quais foram de entrega.
- A 042 rodou antes do merge. A regra da disputa não se lê pela API: aparece na primeira entrega do dono longe de
  uma porta confirmada.

## A rota do dono no painel do Admin (11/12, dono, com 10 entregas e nenhum pino marcado: "minha rota nunca aparece aqui pra revisar"): publicado em 11/12 (#125)

- Era: a rota na conta de quem administra só entrava em "Rotas de hoje" com uma marcação de pino dele num endereço
  dela (regra de 19/10, para esconder os testes). No banco, de 20/11 a 09/12 todas as rotas dele com entrega tinham
  marcação, mas só apareciam a partir da primeira; em 11/12 a dele tinha 10 entregas e nenhuma marcação.
- Agora (`resumirDia`, `painel.ts`): uma entrega também conta. As duas cópias de planilha que ele abriu em 11/12 (uma
  é a do João, mesmo AT) não têm entrega e continuam fora.
- Ficou de fora: antes da primeira entrega a rota dele ainda não aparece; ainda não há como separar, sem entrega,
  a rota dele de uma planilha que ele só abriu para olhar.
- A publicação só passou na terceira tentativa: na primeira falhou `conta.spec.ts:1124` (a conferência); na segunda,
  `mapa.spec.ts:1724` (o toque no pino do condomínio), nas duas vezes de cada uma.
  - O da conferência era o teste: ele esperava uma ordem fixa entre duas marcações criadas com o relógio da hora, e o
    app as mostra da mais nova para a mais antiga. Consertado no #126.
  - O do condomínio passa 10 de 10 aqui. Causa não identificada.
- Teste instável: os de troca de conta com envio preso em `comercial.spec.ts` (:296 em 11/12, :464 em 09/12)
  falham uma vez na suíte inteira e passam sozinhos (10 de 10 e 25 de 25). Causa não identificada.

## A rota do dono desde que abre, e as cópias de quem só olha (12/12, dono, às 07h sem entrega: "minha conta continua sem aparecer no administrador"; "Luan olhou e aparece lá"): publicado em 12/12 (#127)

- Era: com o #125, a rota da conta dele só entrava em "Rotas de hoje" com a primeira entrega. E a planilha aberta de
  novo com o mesmo AT, de quem só olhava, ia para "Rotas para conferir"; quando a original era a dele, ficava
  escondida e a cópia do Luan ocupava a tabela como rota do Luan.
- Agora (`resumirDia`, `painel.ts`):
  - a rota da conta dele entra desde que abre, menos a que fica sem entrega num dia em que outra rota dele já tem;
  - a mesma rota (o mesmo AT) aberta numa conta depois de outra, ou sem entrega quando a outra tem, sai do painel
    inteiro, de qualquer conta. Com entrega, fica.
- Pelo nome do arquivo só, sem AT, continua para conferir.
- Medido nas 20 rotas da conta dele de 20/11 a 12/12: as 17 com entrega entram desde que abriram, e a cópia e as duas
  sem entrega ficam fora. No painel de cada dia de 20/11 a 12/12, antes e depois, só mudaram 4 cópias sem entrega,
  que saíram de "para conferir" ou da tabela (21/11, 26/11 e 12/12).

## A entrega do lado deixada para o fim (09/12, dono, na rota às 11:49: "eu teria uma puta volta"): publicado em 09/12 (#123)

- Era: às 11:49 o app mandou o dono para longe e deixou P21, P16, P18, P17 e P11, todas a 1 ou 2 min dele, para o fim.
  A conta (vizinho mais próximo, 2-opt, mover uma parada) parava num ótimo local, e contava com voltar ali no fim.
  Pelos tempos de rua: 34 min a ordem do app, 32 a que ele fez.
- Medido em 30 rotas (30/11 a 09/12, tempos do OSRM), replanejando a cada 2 entregas da ordem que o motorista fez:
  "deixar para trás" é ter uma parada a 2 min ou menos e a rota ir a 4 min ou mais antes de voltar a ela (a régua de
  10 min não achou nem o caso das 11:49). A conta antiga fazia isso em 19% das vezes.
- Agora (`otimizacao.ts`): a busca vira busca local com trechos de 1 a 3 paradas (de frente ou de trás) e
  perturbações com semente (a mesma rota dá a mesma ordem), e depois `naoDeixarParaTras`: a parada perto vem logo em
  seguida, se custar até 2 min, e a regra inteira não soma mais que 2 min. Resultado nas 30 rotas: 9% das vezes,
  0,26 min mais curta que a antiga em média, no pior caso 2 min mais longa que a busca sem a regra. Sem o teto
  total ela chegava a 5% com até 23 min a mais.
- No celular de teste: depois do Entreguei, mediana 66 ms (antes 2 ms), e batia nos 300 ms em 1 de cada 10; o teto
  ficou em 150 ms (`TEMPO_DA_CONTA`), com a mesma ordem nas 30 rotas. Montar: até 1 s (antes 0,06 s).
- Ficou de fora: o ponto final ("Terminar perto de") não foi medido à parte; ninguém sabe ainda se o dono volta para
  casa depois da última. Os 9% que sobram não foram olhados um a um.

## Só esta entrega, hoje (09/12, dono: "uma cliente me mandou a localização do trabalho dela, como faríamos pra ter um endereço alternativo?"): publicado em 09/12 (#122); 041 rodada e conferida em 09/12

- Era: levar o pino até outro lugar passava pelo `corrigirPosicao`, que guarda o ponto como a porta do endereço. O
  trabalho da cliente virava a porta da casa, para o próximo pacote e para os outros motoristas. A entrega lá também
  ensinava: a passagem do Entreguei e a porta do "Entreguei aqui".
- Medido antes, nas marcas de 21/09 a 09/12: 491 movimentos de pino em endereço que já tinha porta verificada por
  entrega com GPS. 80 deles a 300 m ou mais, 5,6 por semana nas últimas 8 semanas, uns 28 da conta do dono. 13
  endereços se repetiram em dias diferentes. Não há degrau claro entre 150 e 300 m: o corte ficou em 300 m.
- Agora: a 300 m ou mais de uma porta verificada, o Compartilhar, o link colado, o Marcar no mapa, o Estou aqui e o
  "Pôr o pino aqui" perguntam: "Só esta entrega, hoje", "A porta do endereço mudou" ou Cancelar.
  - O "só hoje" move só aquela parada, sem as irmãs. Não lembra nem grava porta, e a entrega (Entreguei e
    "Entreguei aqui") não manda passagem nem porta.
  - Mexer de novo no pino continua só hoje, e o Desfazer volta o pino para a porta.
  - Abaixo de 300 m, ou sem porta verificada, como antes. O painel do Admin não passa por aqui.
- A contagem é o `contar('so-hoje')` mais a 041 (`so_hoje`: chave do endereço, chave da unidade, metros).
- `chaveUnidade` (`texto.ts`) dá `bl3|ap202` tanto para "Bloco 3 apto 202" quanto para "Ap 202 Bl 03". Nos 23.732
  pacotes: 27% com unidade, nenhuma palavra lida como unidade, e 47% dos de condomínio com chave.
- Ficou de fora:
  - a pergunta dentro da "Qual porta você está marcando?": com complemento, o Estou aqui ainda não oferece o só hoje;
  - na porta verificada, o Marcar no mapa pergunta "Mudar a porta verificada?" antes de saber o destino, e depois
    esta;
  - a tabela de lugares alternativos, só se a 041 mostrar repetição;
  - o prédio sem a palavra "condomínio", reconhecido pelo histórico.
- Próximo: em 2 ou 3 semanas, ler a `so_hoje`: quantas por semana, e quantas unidades repetem.

## Arrumar o pino sem os outros no caminho (09/12, áudio do Luan num condomínio: "ficava apertando os outros pinos"): publicado em 09/12 (#121)

- Com o "Arrumar o pino" armado, o toque em cima de outro pino abria o cartão dele e não marcava nada. Agora os
  outros pinos ficam translúcidos e o toque passa por todos até o mapa, que marca o lugar; o arrumado fica como
  estava. Cancelou ou marcou, tudo volta. Só a classe `.arrumando` no mapa e no pino (Mapa.tsx, estilo.css).
- `arrumar-pino.spec.ts`: o toque em cima de outro pino marca o lugar; os outros translúcidos e o arrumado não.
  Cada um falhou sem a sua regra.

## As mensagens do grupo que marcam o celular de teste (09/12, dono: "da pra fazer olhando as msg que te marcarem"): publicado em 09/12 (#120)

- `npm run grupo -- vigiar` lê a notificação do WhatsApp do celular de teste a cada 20 s (adb `dumpsys`, sem abrir o
  app) e guarda só as mensagens de grupo com "@" para o celular, fora do repositório (`%LOCALAPPDATA%\rota-entregas\grupo`).
  Os hooks do `.claude/settings.json` (início da sessão e cada mensagem do dono) mostram ao Claude as que ainda não mostraram.
- A notificação guarda só as últimas 7 mensagens da conversa: com o coletor parado, a marcada some no meio da conversa.
  Ele ainda não inicia com o Windows: o dono decide.
- Falta conferir: como a menção ao celular aparece no texto (o padrão é "@Você"; outro nome vai em `config.json`), e se
  o WhatsApp avisa a marcação com o grupo silenciado. Áudio não tem texto: quem manda áudio marca num texto curto.

## A mesma planilha compartilhada de novo (08/12, visto no celular de teste com a rota do dono): publicado em 09/12 (#119)

- Compartilhar de novo uma planilha que já estava toda na rota dizia "Não achei endereços…" e levava para o Início.
  Agora fica na rota e diz "Essa planilha já está carregada: as N entrega(s) dela já estão na rota." Pelo botão da
  planilha já ficava, com "0 parada(s) da planilha, N já existia(m)".
## O celular de teste sem gravar na produção (08/12: uma rota "Teste Celular" de 49 pacotes entrou no banco): publicado em 09/12 (#118)

- `npm run celular` abria uma aba nova do app a cada rodada (chegou a 11). As abas dividem o localStorage, e a fila de
  uma delas mandou a rota por fora do corte do script, que era só da página. Agora a ferramenta abre sempre a mesma aba
  (`application_id` do Chrome) e avisa quando há mais de uma do app.
- `soLeitura()` (`ferramentas/celular-leitura.mjs`): corte no contexto, todas as abas; recusa rodar com mais de uma aba
  do app. Passam a entrada na conta, a leitura de tabela e as funções de leitura; toda outra função é cortada, e um
  teste obriga cada função que o app chama a estar classificada como leitura ou escrita.
- Conferido no celular: com o corte, um POST de uma segunda aba aberta depois foi cortado; com o corte só da página, o
  mesmo POST chegou ao banco (numa tabela que não existe: 401, nada gravado). Duas rodadas de `npm run celular`: uma aba.

## O bairro de cada pacote na parada juntada (08/12, dono, na própria rota: "temos que entender isso hj, pra n se repetir no futuro"): publicado em 08/12 (#117)

- A planilha escreve o mesmo bairro de dois jeitos ("Areia Branca" e "Areia Branca -zona expanção."). Dois clientes
  do mesmo número chegam numa parada só, e ela fica com o bairro da primeira linha. Separada, a outra montava a chave
  do complemento com esse bairro, que não sai do complemento: a porta ia para uma chave que a mesma entrega, chegando
  sozinha, nunca procura. Agora cada item guarda o bairro da linha dele (`ItemDaParada.bairro`), e a separação na mão
  (`separarParada`) e a que chega com a planilha (`conhecidasParaSeparar`) usam esse. Rota gravada antes não tem:
  vale o da parada, como antes.
- Medido nas portas de complemento gravadas: 3 de 59 chaves só saem com o bairro de outra linha, todas no Areia Branca.
  Duas ficam a 3 m e 8 m da porta do número, que continua valendo para elas. A terceira (outro endereço) não tem
  porta do número: copiar a marca para a chave certa espera o sim do dono.
- O mesmo dia, sem código: um "14 c" de loteamento caía no fim da rua por uma marca minha de 02/12. Marca nova
  (8211) no ponto da Shopee, a chácara, com o sim do dono; a de 02/12 continua guardada. O "14" sem complemento é
  outra casa, no fim da rua, e divide a chave do número com a chácara: apareceu 1 vez em 12 pacotes, e fica na chácara
  até alguém tocar Porta errada nele (as escritas novas do loteamento vieram 3 vezes).
## A porta estimada (08/12, dono: "essas assim que estamos 'na sorte' melhor ser diferente mesmo"): publicado em 08/12 (#116); 040 rodada pelo dono em 08/12 (conferido: a coluna `estimada` responde)

- `040_porta_estimada.sql`: `correcoes.estimada`. Só o admin a grava (o gatilho zera a de motorista). Na `posicoes_com`,
  a marca estimada não passa na frente de tudo nem conta como verificada: sai como `situacao = 'estimado'`. Uma entrega
  no ponto a verifica, como já acontecia. A marca de um motorista feita depois dela e fora do raio a derruba: a nuvem para
  de mandar a estimada e passa a mandar a dele, que vale como qualquer marca de motorista. A estimada não abre disputa (a disputa é só contra a verificada).
- O Admin grava como estimada toda marca feita tocando no mapa: revisão, placar, Procurar um endereço, complemento.
  Definir, Separar e Confirmar a marca de um motorista continuam verificando. Sem a 040 rodada, grava como antes, e o
  aviso diz que foi como verificada.
- No celular: o pino vai para a estimada, em laranja (como a porta do censo), com "Pino estimado por quem administra,
  pelo mapa: ninguém entregou aqui ainda. Confira na porta." A posição de antes fica em Conferir, e o aviso da planilha
  conta quantas vieram estimadas. Com a rota montada, espera o Atualizar, como a verificada.
- A 040 testada num Postgres local (imagem do Supabase) com o `banco-inteiro.sql`, rodada duas vezes: cada regra
  quebra quando a linha que a garante sai.
- **Fica de fora:** o `gravarPorta` de Conferir uma entrega antiga (`acoes/antiga.ts`) vai pela fila offline sem a
  coluna. Mandar `estimada` por ali, sem a 040 rodada, faria o banco recusar e a fila descartar a marca
  (`logica/fila.ts`, erro que não é de rede); voltar a ele depois da 040.

## A revisão com a rota em volta (08/12, dono, na rota do João em Mosqueiro: "n mostra junta com a rota que o motorista está fazendo, ai n da pra saber se é uma boa mudança"): na branch `revisao-com-a-rota`

- "Ver no mapa" da revisão mostra o endereço (R, S, P) no meio da rota do motorista: as entregues com o visto, as que
  faltam com o número da parada, e o quadro abre no endereço e nas 3 vizinhas mais perto. Acima de 40 pontos as
  outras viram bolinhas e o endereço continua pino. A posição de agora do motorista não aparece: a nuvem não a guarda.
- "Primeira vez" fica fechada, com o "Marcar como admin" como segundo botão: nada diz que o ponto da Shopee está errado.
- Marcar pela revisão ou pelo placar dá 15 s de Desfazer (pela lixeira da 039), e a marca fica em "Marcadas agora"
  com "Apagar esta marca". O pino do motorista que já carregou a rota só muda quando ele toca em Atualizar.
- Antes, à mão, na rota do João de 08/12 (35 sem porta verificada, 16 de primeira vez): 7 dos de primeira vez a
  7–90 m de uma entrega ou porta verificada da mesma rua ou CEP; no Google, pelo celular de teste, o Tanga Voou a 10 m do pino e a
  academia a 36 m. A mercearia e a chácara do complemento têm homônimas no Google a 8 km e 2,8 km, em outro número; os
  pinos seguem a numeração das vizinhas entregues e ficaram. Nenhuma porta gravada.
- A marca de longe do Admin chega ao motorista como estimada: ver "A porta estimada", acima.

## Apagar com volta, e o endereço no Google Maps (07/12, dono: "quero poder fazer tudo que você pode fazer por lá"): na branch `marcas-com-volta`; 039 rodada pelo dono em 07/12 (conferido: a lixeira responde e as duas funções recusam quem não é admin)

- `039_apagar_com_volta.sql`: a `lixeira` (só o admin vê) e duas funções só de admin. Apagar guarda a linha inteira;
  devolver põe de volta com o mesmo id, data e motorista, e repõe `pendente`, `disputa` e `recusada`, que o gatilho da
  022 recalcularia. A passagem do mesmo motorista no mesmo dia que chegou depois fica, e a antiga não volta.
- No histórico do endereço, cada marca e cada passagem do GPS ganha "Apagar", com o Desfazer de 15 s. Depois disso,
  "Apagadas pelo Admin" lista a lixeira com "Devolver". O "Apagar" das marcações (Precisa de você, Marcadas) passa
  pela lixeira também; sem a 039 rodada, apaga como antes, sem prometer volta.
- "Procurar no Google Maps" no histórico abre a busca do endereço com bairro e cidade. De lá, tocar e segurar no
  lugar, copiar, e voltar em "Marcar como admin" > "Colar link do mapa" (que já existia).
- A 039 testada num Postgres local (imagem do Supabase) com o `banco-inteiro.sql`: motorista recusado, admin apaga,
  motorista não vê a lixeira, a marca volta igual (mesmo id, data, motorista e pendente), e a passagem nova do dia
  fica. Cada uma dessas quebra quando a linha que a garante sai da função.
- Mover uma marca antiga de motorista: não feito. Marcar como admin no ponto certo já vale por cima, e apagar a errada
  resolve o resto.

## O placar da revisão (07/12, dono: "faz completo, e atualizando todo dia com as rotas feitas"): na branch `placar-da-revisao`

- Seção "Placar da revisão" no Admin, contada a cada abertura: cada endereço entregue nos 14 dias, com o ponto da
  Shopee guardado, compara a passagem da entrega com o pino da rota e com o ponto da Shopee (acerto até 100 m). Diz
  quantos avisos de 500 m eram a Shopee errando e quantos a porta, e quanto a Shopee erra na primeira vez.
- O último dia antes de hoje lista as entregas a mais de 100 m do pino, com mapa (R, S e E de onde entregou), histórico
  e "Marcar como admin". O título da seção já diz quantas são, fechada.
- Só conta planilhas abertas depois da publicação de `revisao-da-rota` (a `linha` com o ponto da Shopee). Até lá mostra
  "Nada para contar ainda".
- Medido antes, só lendo: o `lat`/`lng` do pacote entregue quase nunca é a passagem da entrega (7 de 201 das de
  primeira vez a até 2 m), então é o pino de antes. Uma rota refeita depois de entregar pode regravá-lo; não medido.
- Celular de teste, só lendo, com o ponto da Shopee tirado das 14 planilhas reais de 23/11 a 07/12: 293 endereços; os
  8 avisos de 500 m eram todos a Shopee errando; na primeira vez a Shopee errou por mais de 100 m em 7 de 54 (13%);
  6 entregues a mais de 100 m da porta. Pronto em ~2,2 s; uma tarefa longa a mais (~130 ms) que sem o placar.
- A medir com os dias: se o aviso de 500 m continuar sempre do lado da porta, ele vira ruído na revisão e pode sair.

## A revisão da rota do dia no Admin (07/12, dono: "só com a nuvem"): na branch `revisao-da-rota`

- "Revisar a rota" em cada linha de "Rotas de hoje" com entregas faltando: sem chave, número com outro cliente
  separado, pino da planilha a mais de 10 km do CEP e primeira vez (sem porta). Cada um com mapa, histórico e marca
  de admin (na entrada, quando é de outro cliente).
- Medido em 7 dias (1270 endereços): 5 de "outro cliente" e 90 sem porta, contando as portas de hoje. A primeira
  regra (complemento antigo diferente do de hoje) dava 31 em 145 e foi recusada.
- O ponto da Shopee: o celular passa a guardá-lo na coluna `linha` dos pacotes (antes, o `registrar_posicoes`
  sobrescrevia `lat`/`lng` com o pino decidido). A revisão avisa a porta a mais de 500 m dele: 21 em 720 endereços
  da semana de 01/12 (com 150 m seriam 72). Só vale para planilhas carregadas depois da publicação.
- "Revisar uma planilha" no Admin: escolhe o arquivo e revisa contra as portas e o ponto da Shopee, antes de qualquer
  motorista abrir.
- Celular de teste, só lendo: as 3 rotas de hoje revisadas em ~1,7 s cada, e duas planilhas reais em ~1,1 s, sem
  travar; a do Luan de 05/12 mostrou as 4 portas a mais de 500 m que a medição achou.

## A porta de um complemento pelo Admin (07/12, dono: "quero poder fazer tudo que você pode fazer por lá"): publicado em 07/12 (#111); 038 rodada pelo dono em 07/12 (conferido: recusa quem não é admin)

- Em "Ver histórico", "Entradas deste número": cada complemento das planilhas, se usa a porta do número ou tem a
  dela (distância e origem), com "Marcar/Mudar a porta desta entrada" e "Desfazer separação".
- A porta da entrada também nasce das passagens do GPS, que o app não pode mexer; a 038 apaga as marcas e recusa as
  passagens.
- Verificado: 4 testes de unidade e 1 e2e, cada um quebrado por sabotagem; no celular de teste, só lendo, o 107 dos
  Náufragos mostra a entrada do Jamed separada a 3,4 km e a outra na porta do número. O desfazer não foi rodado em
  produção.

## O mapa do dia que travava no celular (07/12, dono: "o mapa que mostra todas as entregas fica travando no celular"): na branch `mapa-do-dia-leve`

- Medido no celular de teste com as 3 rotas do dia (147 pontos): a pinça a 22 quadros/s, com travadas de até 0,4 s.
  Escondendo só os pinos, 81/s; as imagens do mapa e a lista do Admin não mudavam nada.
- Acima de 40 pontos, o mapa do Admin desenha bolinhas numa camada só (canvas), com a inicial ou o ✓ dentro e o mesmo
  balão no toque. Depois: 79/s, nenhum quadro acima de 50 ms, toque abrindo o balão.
- Ainda trava um pouco o primeiro arraste numa área nova (as imagens das ruas chegando); não mexido.
## A rota de um motorista no mapa do Admin (07/12, dono: "ao clicar, o mapa só mostrar a rota clicada e os que foram entregues"): na branch `rota-de-um-no-mapa`

- Em "Rotas de hoje", o nome do motorista é um botão: o mapa mostra só a rota dele, as entregues na cor dele com ✓ e as
  que faltam em cinza. O "Atualizar" mantém a escolhida; "Ver o dia no mapa" volta a mostrar todas.
- Verificado: e2e novo em `admin-pendencias.spec.ts`, que falha sem o filtro por rota e sem o Atualizar manter a escolhida.
- Falta: ver no computador dele, com rotas de verdade, durante o dia.

## O histórico de um endereço no Admin (07/12, dono: "a ideia é que todo serviço que você faça pra mim, eu consiga fazer visualmente também"): na branch `historico-do-endereco`

- **Por quê:** no 107 dos Náufragos (06/12), o que mostrou que a porta verificada era de outro cliente foi a
  entrega antiga naquela chave, com outro complemento. O "Procurar um endereço" só mostrava o resumo da porta
  ("1 marcação e 1 entrega"). Eu achei isso por script, e o dono não tinha como ver.
- **Agora:** cada endereço achado tem "Ver histórico". Ele mostra as marcas de porta, incluindo as portas próprias dos
  complementos (chave|complemento). Mostra as entregas, com o dia, quem entregou e o complemento que a planilha
  escreveu, e as passagens do GPS e os comentários. Cada linha traz a distância até a porta de hoje, em vermelho
  acima de 100 m. Com dois complementos ou mais nas entregas, um aviso diz que pode ser mais de um cliente.
  "Ver tudo no mapa" põe a porta e tudo isso no mapa. Não grava nada. Os comentários vêm sem o nome de quem
  escreveu: a 034 não o entrega, e mostrar o nome pede migração.
- **Testado:** 4 de unidade (`historicoDoLugar.test.ts`) e 1 e2e em `conta.spec.ts` (412×915), com dados
  inventados no desenho do 107. Duas sabotagens quebraram o e2e: sem o complemento da planilha e sem as portas dos
  complementos. A nuvem simulada passou a entender o filtro `like`.
- **Falta:** ele usar no celular. Os outros itens da lista de 07/12 (porta de complemento pelo Admin, revisão da
  rota do dia, link do Google, apagar com volta, mexer em marca antiga) vêm em PRs separados.

## A planilha compartilhada que já saía rodando (07/12, dono: "toda vez que eu compartilho a rota com o app, ele já entra em rota, sem eu poder escolher melhor caminho ou sequência"): na branch `compartilhar-sem-montar`

- **O caso:** pelo botão da planilha, e pelo Adicionar, o app para no cartão "Montar a rota pelo: Melhor caminho /
  Sequência das entregas". Pelo Compartilhar do Android, `lerCompartilhado` chamava `montarRota()` no fim. A rota
  saía na ordem guardada do dia anterior, e o mapa já seguia o GPS. Com rota na tela, ele a refazia sozinho.
- **Agora:** a planilha compartilhada faz o mesmo que pelo botão. Sem rota, para no cartão de escolher. Com rota, ela
  fica como está, e o aviso diz para tocar em "Refazer a rota". O que chega assim sem planilha (comanda, print, texto)
  ainda refaz a rota que já está na tela. Sem rota, também para no cartão.
- **Testado:** 2 e2e novos em `compartilhar-arquivo.spec.ts` (412×915). Os dois falharam antes do conserto: a rota
  montada sozinha, e a ordem refeita com as paradas novas. Bateria: tipos, 920 de unidade, 528 e2e. As planilhas
  reais não rodaram: elas entram pelo botão, que não mudou, e o mapa e o cartão também não mudaram.
- **Falta:** ver no celular dele, compartilhando a planilha do WhatsApp.

## A porta de um complemento que não chegava, e a marca de longe na porta do número (06/12, dono, na rua: "confirma, não pode acontecer essas coisas"): na branch `porta-do-complemento-de-longe`

- **O caso:** um número com dois clientes. A porta verificada do número era de um, e o outro ganhou porta própria
  (CEP|número|complemento) às 07:05, pelo Admin. A rota do dono tinha sido carregada às 05:50. O pino dele ficou na
  porta do outro cliente, a 3,4 km. Na porta certa, o "Pôr o pino aqui" gravou a marca na porta do número, e a do
  outro cliente mudou junto. Arrumado na nuvem a mão no mesmo dia, com cópia das linhas.
- **Duas falhas, dois commits:**
  - A separação pelo complemento só acontecia ao ler a planilha (`separarAsConhecidas`). Agora o `verPinosNovos`
    também pergunta pelas chaves dos complementos, com a mesma regra (a porta a mais de 30 m da do número). A
    verificada, ou a do próprio motorista, entra na barra do Atualizar, que separa a entrega e leva o pino. A marca
    que ninguém confirmou não abre a barra.
  - A mais de 3 km da porta verificada, o "Pôr o pino aqui" só perguntava "Mudar a porta verificada?". Com
    complemento, ele agora mostra a pergunta "Qual porta você está marcando?", como de perto. "O endereço todo é aqui",
    de longe, põe o pino direto, sem voltar ao aviso de longe demais.
- **Testado:** 4 e2e novos em `posicoes.spec.ts` e `qual-porta.spec.ts` (412×915). Três falharam antes do conserto.
  O quarto guarda a regra da marca sem verificação, que já não abria a barra antes. Cada regra foi sabotada, e o
  teste dela quebrou. Bateria: tipos, 920 de unidade, 526 e2e.
- **Planilhas reais:** 144 rodadas na `main` e na branch, com os mesmos contadores de problema (0 erro, 0 leque,
  34 pinos sem a parada, 0 toque errado, 0 balão sobre balão, 0 cartão ruim). Em 13 rodadas, um pino visível a mais
  ou a menos num zoom, nos dois sentidos. A rodada usa a nuvem simulada vazia, sem porta nenhuma: o código novo
  não acha o que separar, e a diferença é de uma rodada para outra.
- **No celular de teste** (build local, endereço inventado, portas respondidas no próprio celular, nada gravado na
  nuvem): a barra apareceu e o Atualizar levou o pino à porta do complemento (0 m). A 3,4 km, "Porta errada" e depois
  "Pôr o pino aqui" mostraram a pergunta. O estado do celular foi reposto, e a fila ficou igual.
- **Falta:** ver na rua.

## As próximas paradas na faixa da chegada (06/12, dono, na rua, com foto da faixa "Chegando P31 ×3": "mostrar também as próximas P que estão sendo seguidas, para o entregador já ver ou pegar os pacotes"): na branch `proximas-na-faixa`

- **O que faz:** chegando, a faixa ganha a linha "Depois: P11 ×2 · P21", com as 2 paradas da Shopee seguintes na
  ordem da rota. Só no "Chegando": no resto do caminho a faixa fica só com a curva. O dono escolheu 2 ("2 deve ta
  bom"), olhando o desenho de antes e depois.
- **A regra** (`depoisDaVez`, `logica/linhaQueFalta.ts`):
  - um pino é uma parada na linha, como na etiqueta da chegada;
  - a entregue e a deixada para depois não entram;
  - a mesma parada da Shopee em pinos seguidos é uma só, com os pacotes somados: o print do app mostrou
    "P11 · P11";
  - uma entrega sem número da Shopee corta a linha ali, em vez de ser pulada calada.
- **Limite:** a faixa só existe com o guia das curvas ligado. Quem desligou não vê a linha.
- **Testado:** 7 testes de unidade e 2 e2e em `faixa-da-curva.spec.ts` (412×915). Cada regra foi sabotada e o
  teste dela quebrou. Bateria: tipos, 920 de unidade, 522 e2e. As planilhas reais não rodaram: o
  `planilhas-reais.spec.ts` não liga o GPS, e a faixa só aparece com ele.
- **No celular de teste** (06/12, build local, rota de teste de 80 paradas): o GPS simulado andou pela linha da rota
  até a porta, com a nuvem bloqueada (a fila de envio ficou igual). Chegando na P31 a faixa mostrou
  "Depois: P31 · P21 ×2": o pino seguinte é outro pino da mesma P31.
- **Falta:** ver na rua, com GPS de verdade.

## O caminho gravado para a nuvem (05/12, dono: "parece que não serve de nada o gravando a rota lá, não mapeamos melhor, várias ruas que entramos não ganham desenho no mapa"): publicado em 06/12 (#102); 037 rodada pelo dono em 06/12 (conferido: a tabela responde, vazia, e a função recusa chamada sem conta)

- **Causa:** o Teste do caminho (24/11) guardava os pontos só no celular, para medir bateria e cobertura. Nada
  chegava à nuvem, então nada podia ensinar o mapa. Os desvios (036) chegam, mas são poucos e só onde a linha foi
  largada: 95% dos pontos deles caem em rua de carro do OpenStreetMap, e as faltas somam 7 lugares e 686 m.
- **Feito:** com "gravando" ligado e uma rota aberta, os pontos vão para a tabela `caminhos` (037) pelo
  `registrar_caminho`, em blocos de até 360 pontos (uma hora andando). Ficam guardados no celular até a nuvem
  receber: sem sinal ou sem a 037 no banco, esperam; o bloco recusado sai. Manda ao juntar 30 pontos, ao sair da
  tela e a cada 5 minutos. Sem rota aberta, nada vai. Só [lat, lng, instante, precisão]: nem endereço, nem cliente.
- **Limite conhecido:** se o bloco chega ao banco mas a resposta se perde e, antes do reenvio, entram pontos novos,
  o reenvio leva outro id e os primeiros pontos ficam duas vezes. Para achar ruas, repetido não muda o resultado.
- Testado: 5 testes de unidade (`caminhoNaNuvem.test.ts`) e 3 e2e novos em `caminho.spec.ts`. "Com a rota aberta"
  falha sem a regra da rota; "sem a 037" falha tratando o banco sem a função como recusa; a unidade do `tirarBloco`
  falha sem a conferência do começo da fila. Não visto no celular, e nenhum caminho de verdade chegou ainda.
- **Corrigido depois de publicar:** o título da tela ainda dizia "Fica só neste celular. Nada vai para a nuvem." Agora
  diz que, com rota aberta, o caminho vai para a nuvem. 1 e2e, que falha com o título antigo.
- **Teste frágil, sem conserto ainda:** os testes do caminho partem da hora real e adiantam o relógio até uns 25 min;
  rodados entre 23:35 e meia-noite, os pontos caem em dois dias e 3 falham. Fixar a hora de começo.
- **Falta:** avisar no grupo que o caminho vai para a nuvem com "gravando" ligado e rota aberta;
  depois de alguns dias, a ferramenta que cruza caminhos e desvios com as ruas do OpenStreetMap, e com ela decidir
  entre desenhar as ruas que faltam no app e mandar a lista para o OpenStreetMap.

## O pino tocado atrás do cartão (05/12, visto no celular de teste, na varredura pedida pelo dono): publicado em 06/12 (#101)

- **O que acontecia:** o cartão do pino sobe, o mapa encolhe mantendo o meio, e o pino tocado perto do pé do mapa
  ficava atrás do cartão. Perto do alto, o pino e o balão da parada saíam por cima da tela (ou, navegando, ficavam
  atrás da faixa da curva).
- **Feito:** depois de o cartão assentar, o mapa anda só o que falta para o pino e o balão caberem entre o alto do
  mapa (ou a faixa) e o cartão. Com o mapa girado fica como estava (o giro já volta no pino, 28/11).
- **Também:** o cartão que termina de crescer depois de o pino estar à vista. Por 1,5 s depois de abrir, cada mudança
  de tamanho do mapa confere de novo. E a lista de um pino com 5 ou mais paradas, que deixa uns 130 px de mapa: com
  um aviso na faixa de cima (sem sinal, por exemplo) não cabe o pino com o balão, e o pino ficava acima da tela. Agora
  vai para logo acima do cartão, venha de cima ou de baixo. Foi o que o CI pegou duas vezes (o pino em -111 px).
- Testado: 4 e2e (`pino-a-vista.spec.ts`): no pé, no alto, o cartão que cresce depois, e a lista com o aviso em
  cima. Cada um falha sem a sua parte do conserto (o pino em 492 px com o cartão em 439; o topo do pino em -8 px;
  118 px atrás do cartão; -135 px). Planilhas reais: 802 cartões abertos, nenhum ruim, como antes.

## Pinos juntos que só se separavam segurando a pinça (05/12, dono: "os pinos juntos ... só libera se segurar a tela no max"): publicado em 06/12 (#100)

- **Causa, medida:** o zoom parava no 19, o último do OpenStreetMap. Ali os pinos a menos de uns 7 m (24 px) ainda
  se cobrem e viram um pino com a lista. Segurando a pinça além do máximo eles se separavam, e soltando o mapa
  voltava ao 19. Nas 91 planilhas reais: 182 pinos juntavam endereços diferentes em pontos diferentes no 19 (2 por
  rota), metade a menos de 6 m.
- **Feito:** o mapa vai até o 21, com o desenho do 19 ampliado (`maxNativeZoom`). A regra das casas (15/11) continua
  valendo do 19 para cima. Medido, pinos assim por zoom: 182 no 19, 91 no 20, 51 no 21, 39 no 22, 36 no 24. Os que
  sobram estão no mesmo ponto ou a menos de 2 m: a lista do pino.
- Testado: 3 e2e em `leque.spec.ts`. "Casas a 4 m" falha no código de antes (o mapa parava no 19). "Casas a 9 m"
  falha com a regra das casas só no máximo novo. "O desenho do 19" falha sem o `maxNativeZoom` (pedia o 21, que o
  OpenStreetMap não tem). As duas pinças de `mapa.spec.ts` passaram a ir além do 21. Planilhas reais antes e depois:
  iguais no 17 e no 19 (fora 1 e 2 pinos em milhares, variação da medição); a reprodução mede também o 21.
- **Ideias, sem fazer:** o número da casa no balão a partir do 20; as ruas da prefeitura desenhadas por cima no 20 e
  21 (medir a cobertura antes).

## O mapa do Admin travando (05/12, dono: "na página de admin está travando o mapa das entregas"): publicado em 05/12 (#99)

- **Causa, medida:** desde 27/11 o GPS fica ligado em qualquer tela, e cada leitura redesenhava o app inteiro. No
  Admin, isso redesenhava centenas de endereços e os pinos do dia. Com o volume de 05/12 (472 pacotes do dia) e o
  processador 4x mais lento, 15 s com o GPS andando deram 15 travadas e 2,5 s parados. Com o GPS parado, nenhuma.
- **Feito:** fora da Rota, a leitura do GPS fica guardada sem redesenhar a tela. A bolinha só existe na Rota, e a
  troca de tela já redesenha com a leitura mais nova. Medido depois: nenhuma travada, e arrastar o mapa caiu de
  1,9 s para 0,75 s.
- Testado: 1 e2e (`gps-fora-da-rota.spec.ts`). Falha no código de antes (4 redesenhos em 4 leituras). Na Rota nada
  muda: os testes da faixa e da bolinha passam com e sem a linha. Não visto no celular.
- **Sem conserto ainda:** a demora para abrir o Admin (5 a 7,5 s no processador lento). Candidatas: 330 marcas
  pendentes antigas que a `marcas_em_conferencia` recalcula a cada abertura (algumas de outubro), os pinos do dia
  como elementos da página, e as consultas em paralelo. Medir cada uma antes de mexer.

## Porta errada: só esta entrada ou o endereço todo (05/12, dono: "não foi lido o resto do endereço da pessoa pra diferenciar dos pinos verificados"): publicado em 05/12 (#98)

- **O que acontecia:** a porta verificada do número era de outro cliente. O "Porta errada? Estou aqui" só trocava a do
  número, e na conta de motorista isso vira disputa no Admin. O "Outra porta deste número? Separar aqui" não foi
  usado nenhuma vez.
- **Medido antes:** regra pelo GPS (13/70 certas), texto parecido (2/5) e aviso "confira o complemento" (5 certos em
  41, perde 185 de 190) foram recusados. O "Porta errada" foi tocado 46 vezes desde 25/11.
- **Feito:** na porta verificada, com complemento e a mais de 30 m dela, o botão pergunta "Qual porta você está
  marcando?": "Só '…' fica aqui" (a porta do complemento, sem disputa: a chave CEP|número|complemento não tem porta
  verificada) ou "O endereço todo é aqui" (o caminho de antes). Sem complemento, perto da porta ou a mais de 3 km:
  como antes. Visual levado ao grupo antes. Contas `porta-so-desta` e `porta-do-endereco-todo`.
- Testado: 6 e2e (`qual-porta.spec.ts`). Os 4 da pergunta falham no código de antes; duas sabotagens (responder
  "só esta" com a do número, e tirar a régua dos 30 m) fazem falhar o teste de cada uma. Não visto no celular.
- **Item futuro:** o link "Outra porta deste número? Separar aqui" ficou repetido; tirar depois de ler as contas.
- **Curva do Rio I, 1003, decidido com os dados:** são dois clientes. "Proximo lanchonete da josinha" (Pedro, 02/12,
  "Portão grande branco") e "Perto d josinha bolo cs decaro" (Luan, 04/12, "final da rua"), 128 m um do outro. O
  Definir de 04/12 levou a porta do número para o do Luan. Conserto proposto: porta separada para o do Pedro.
- **Visto, sem conserto (João, áudio no grupo):** ao arrumar um pino até 25 m de outra entrega marcada, o "Pôr esta no
  mesmo ponto?" leva o pino para a coordenada exata da vizinha. Rua José da Vitória, 600, 03/12: duas vezes no ponto
  do 530 em 40 s. Medir antes de mudar.

## A segunda rota do dia tomada por repetida (04/12, dono: "corridas que são diferentes mas estão iguais e pedindo pra conferir"): na branch `segunda-rota-do-dia`

- **O que aconteceu:** a rota da tarde do Luan (outro AT, 56 pacotes) chegou como "(2)04-12-2026 Luan….xlsx". O
  painel do dia tira o "(n)" do nome e a deu como "repetida" até a primeira entrega: ficou fora dos números e em
  "Rotas para conferir", com o "Apagar rota".
- **Medido no banco:** 15 dias com o mesmo nome de arquivo e AT diferentes (11 eram a segunda rota do mesmo motorista)
  e 47 com o mesmo AT (de fato a mesma rota).
- **Feito:** com o AT nas duas rotas, a comparação é pelo AT; sem ele, pelo nome, como antes.
- Testado: 2 de unidade e 1 e2e. Os dois de unidade e o e2e falham no código de antes.
- **Visto e sem conserto:** a disputa de 30 m. A `marcas_em_conferencia` já esconde a marca que ficou a até 30 m da
  porta. A passagem sozinha só aparece quando mudaria a porta.
- **Para o dono decidir:** Curva do Rio I, 1003. A porta é a da lanchonete, dedução pelo nome em 02/12 e depois
  no ponto da entrega do Pedro. A marca do Luan de 04/12 ("perto da Josinha bolo") está a 128 m dela.

## A faixa presa numa curva de longe (01/12, print do dono: "6,2 km, vire à direita" com a porta a 20 m): publicado em 01/12 (#82)

- Medido: dali até a porta (condomínio na Av. Etelvino Alves de Lima) o serviço de ruas dá caminhos de 0 a 75 m.
  O de 6,2 km foi pedido de longe. A curva só contava como feita com o GPS a 25 m dela. Causa provável: tela
  apagada ou outro app na frente na hora da curva (não confirmada). Assim, ela ficava na faixa até a porta.
- Feito: curva que ficou para trás dele, ao longo da linha, conta como feita. A 80 m da porta, curva a mais de
  160 m é pulada e a faixa diz "Chegando".
- Testado: 5 de unidade (sem cada regra, a dela quebra) e 1 e2e (sem passar a linha à faixa, quebra).
- Não sei: se o "Faça o retorno, 180 m" da outra foto (Rua do Cemitério, 06:06) era o mesmo caso ou um retorno
  de verdade; a foto não mostra onde ele estava.
- Os balões encavalados das duas fotos: na seção seguinte.

## O "4.650" lido como 4, e a mesma rua com outro CEP (02/12, rota do Pedro: "muita coisa ficou errada"): número publicado em 02/12 (#95); o outro CEP medido e recusado

- **O que aconteceu:** 84 pacotes, 55 com porta verificada e 29 sem. Três pinos saíram longe: um número com ponto de
  milhar (266 m), uma rua que veio com outro CEP (1,7 km) e um sem dado para decidir (900 m). Os motoristas marcaram
  os três na rua.
- **Número com ponto:** "4.650" virava o número 4, e o 4650, com dezenas de entregas, não era achado. São 6 de 21.793
  pacotes. Agora o ponto de milhar faz parte do número no `decompor`, na letra da porta, na busca pelo CEP
  (`numeroDepoisDaRua`, que tinha o mesmo defeito) e no `chavesDoLugar` das ferramentas.
- Testado: 2 testes novos e 1 ampliado. Cada um dos quatro lugares foi sabotado, e cada sabotagem quebrou um teste.
- **Portas dos números cortados, apagadas em 02/12** (dono: "oq estiver errado pode tirar"): correções 7441, 7444,
  454, 7092 e 7208. Conferido depois: `49009109|4`, `49038443|4` e `49004003|8` ficaram sem porta, e as de 4650, 4000
  e 8750 continuam no mesmo ponto. As passagens 792 e 10348 ficaram: sozinhas, não dão porta. Cópia das linhas no
  computador do dono, fora do git.
- **Mesma rua e número com outro CEP, medido e recusado.** A regra acerta: com os 5 primeiros dígitos do CEP iguais e
  rua de nome próprio, 44 de 44 portas previstas ficaram a até 22 m. Mas só melhoraria 3 pinos em 9 semanas, e pede
  uma consulta nova no banco (migração 037). Aceitar 4 dígitos traz mais casos (129) e um erro de 3,4 km. Refazer a
  conta se aparecer outro caso grande.
- **Portas gravadas a pedido do dono:** Curva do Rio I, 1003 e 67 (7445 e 7446), no ponto da lanchonete citada no
  endereço. Foi dedução pelo nome, sem visita.
- **Para conferir na rua:** José da Vitória 45, Eulina das Dores 227, Wilson Oliveira 87 e Galdino Marques 158.
- A marcação 7443 (Vicente de Almeida 150, CEP 49000-590) não está mais no banco em 02/12.

## Todas as planilhas, sozinhas e juntas (02/12, dono: "testa com todas as planilhas que temos"; "testa várias planilhas juntas"): publicado em 02/12 (#92); a ferramenta na branch `planilhas-reais`

- A conferência virou ferramenta: `PLANILHAS=<pasta> npm run test:real` (`testes/e2e/planilhas-reais.spec.ts`, fora
  do `npm test`). Cada rodada vai para `test-results/planilhas-reais.jsonl`. No CLAUDE.md: rodar antes de publicar
  mudança no mapa ou no cartão, e a lista das regras de tela do dono com o teste de cada uma.
- **Pasta organizada (06/12, dono: "renomeia pra ficarem certinhas na sequência de cada dia"):** os nomes viraram
  "AAAA-MM-DD Nome.xlsx", e a segunda rota do motorista no dia "… - rota 2.xlsx" (pela hora do download). O "(1)" não
  era a mesma planilha baixada de novo, como a ferramenta supunha: nos 7 casos, outra rota da tarde, sem nenhuma
  linha em comum. As 2 cópias idênticas foram para `repetidas/`, e o de-para está em `renomeadas.csv` na pasta. A
  ferramenta passou a juntar só a primeira rota de cada motorista: muda 3 dias (08/10 e 13/10 juntavam duas rotas ou
  a mesma planilha duas vezes; 23/09 só tinha um motorista). Agora: 107 sozinhas e 34 dias juntos, 141 rodadas.

- Rodado no computador, com as planilhas reais da pasta Planilhas do dono (fora do git): as 99 sozinhas e as do
  mesmo dia juntas (32 dias, de 2 a 4 planilhas). São 131 rodadas e 12.075 entregas.
- Cada rodada carrega, monta, olha os pinos de um quinto das paradas no zoom 17 e 19, e abre até 6 cartões de pino
  com várias entregas.
- Resultado, com #91 no ar:
  - 0 planilhas que não carregaram;
  - 0 erros de JavaScript;
  - 0 pinos em leque;
  - 0 toques em outro pino;
  - 0 balões por cima de balão;
  - 748 cartões abertos certos;
  - pino sem a parada à vista: 0 no zoom 19, e 70 de 5.498 no zoom 17, em lugar cheio.
- Feito: o balão tenta também as quatro diagonais (em cima e embaixo, deslocado para um lado, com a setinha a 8 px
  do meio do pino) antes de sumir.
- Medido de novo: no zoom 17, de 70 para 31 de 5.499. O resto continua em zero.
- Testado: 1 de unidade e 1 e2e (a diagonal, e onde o balão fica na tela). Os dois quebram sem as diagonais.

## Rua D que o mapa chama de Rua E (02/12, vídeo do João, Areia Branca, CEP 49007-298): nada construído

- No vídeo: entrega da P9 (Rua D, 100) feita e porta marcada (confirmada, 4 entregas). O mapa escreve "Rua E" na
  rua, e a placa na esquina diz "Rua D". Ele deixou comentário no lugar, que os outros veem.
- Por que o app não corrige sozinho: o `criar_ruas_das_entregas` não cria rua com nome que já existe em outra
  fonte, e há dezenas de "Rua D" no OSM da cidade (uma por loteamento). Sem a rua, o `nomes-no-mapa` não escreve
  o nome ali.
- Para a entrega, já está resolvido: a porta está certa, e o pino da próxima planilha cai nela.
- O conserto de raiz é no OpenStreetMap, o mapa de onde vêm o desenho, os nomes das curvas da faixa e a busca:
  renomear aquela rua para "Rua D", com a foto da placa como fonte. É edição pública, numa conta do dono, e ele
  decide.

## Sem leque: os pinos que se cobrem viram um, e o toque abre a lista (02/12, dono, com a foto do condomínio em arco: "não queremos mais desse tipo; sempre que for aparecer assim, melhor a lista; temos que achar o melhor caminho visual e clicável"): publicado em 02/12 (#91)

- Feito:
  - `juntarAsQueSeCobrem` no lugar do leque (`emLeque`, `abrirAsQueSeCobrem`, `abrirEmVoltaDaProxima`, que saíram):
    as pilhas que se cobrem (menos de 24 px nos dois sentidos, também em cadeia) viram uma, no ponto da primeira
    pela rota. Entregue não junta.
  - No zoom máximo, 24 px dão uns 7 m: as casas a 8 m (15/11) continuam com um pino cada.
  - A próxima com o pino dela (#74) vale entre 24 e 38 px; mais perto que isso, ela e a vizinha viram um pino.
    Tradeoff consciente com o pedido de 30/11, porque o cartão agora separa os endereços.
  - O cartão de um pino com 3 endereços ou mais (ou 4 ou mais entregas) é a lista: uma linha por endereço, com o
    número, a parada da Shopee, o bloco e o apartamento, e o ✓. Tocar no endereço abre o cartão só dele, com o
    Entreguei aqui e o Arrumar, e o voltar traz a lista.
  - Se a próxima (ou a do "Ir até aqui") está no pino, o cartão dela vem aberto no alto da lista: é a entrega
    que ele está fazendo, sem toque a mais.
  - Dois endereços continuam como cartões, um para cada.
- Medido antes e depois em 3 planilhas reais (01/12 e 02/12, e uma de 10/11), zoom 16 a 19, só no computador:
  - pinos em leque: 14 → 0;
  - pinos sem a parada à vista no zoom máximo: 2 → 0;
  - toque que cai no pino errado: 0 → 0.
  - A medição antiga contava como toque errado o balão de pino na beira da tela, que fica fora da tela.
- Testado:
  - 5 de unidade, e os e2e do leque, das separadas, do condomínio e do 30/11 reescritos. Sem juntar, 4 quebram;
  - 2 e2e da lista: uma linha por endereço, que abre o cartão dele; e a próxima aberta no alto. Cada um quebra
    sem a sua parte.

## O balão que nunca aparecia (02/12, vídeo do Pedro: "já estou na parada 29, e o pontinho não mostra a parada 29"): publicado em 02/12 (#90)

- Visto no vídeo: o pino "8+1" (P3+29 ×9) a uns 37 px do pino da próxima nunca mostrou o balão, em zoom
  nenhum. A regra de #83 escondia o balão que, em cima, batia em outro pino, mesmo com o outro lado vazio.
- Feito: antes de esconder, o balão tenta à direita, à esquerda e embaixo do pino, com a setinha para ele
  (`baloesQueCabem` devolve o lado). No leque continua na cabeça do pino inclinado.
- Testado: 5 de unidade e 1 e2e (o caso do vídeo: o balão à esquerda, e o toque nele abre o pino). Só com
  "em cima", os dois quebram.

## O 85 da avenida são dois condomínios (01/12, Luan, com print: uma entrega da lista "não é desse condomínio, é do mais na frente"): publicado em 01/12 (#87 e #88)

- Medido (59 pacotes no 85 dos três CEPs):
  - o 85A é a Alameda das Águas (16 de 19 com nome);
  - o 85B e o 85 sem letra são a Alameda dos Jardins.
- A porta guardada (`chaveLugar`) ignora a letra: o 85A usa a porta do 85, e o pino das Águas cai nos Jardins.
- Tentado e desfeito: juntar o 85, o 85A e o 85B num pino quando colados. Misturaria os dois condomínios.
- Feito: o cartão diz a letra no endereço comum de cada grupo (85A, 85B), com 1 e2e.
- Medido para o próximo passo:
  - 109 de 21.260 pacotes têm letra na porta, em 45 chaves;
  - 12 dessas chaves misturam letras, e três delas são o 85.
- Dono: "é separado mesmo os dois, Águas do Jardins". Feito e publicado em 01/12 (#88):
  - `chaveLugar` guarda a letra ("85a"), como a ferramenta das portas (`chavesDoLugar`) já guardava;
  - no banco, antes de publicar: das 33 chaves de uma letra só, as 25 com porta confirmada ganharam a mesma
    porta na chave com letra (ids 7322 a 7346, conta admin do dono). Conferido: as 25 respondem confirmadas.
    As 8 restantes não tinham porta. As 12 que misturam letras aprendem na próxima entrega.
  - o 85A (Águas) ainda não tem porta: a primeira entrega com "Entreguei aqui" no portão das Águas ensina.
- Testado: 2 de unidade e 1 e2e, que quebram sem a letra. O teste antigo "15A é a porta 15" agora diz 15a.

## Outra porta do mesmo número, na rua (01/12, dono, Rua Recanto Evangélico, 30: "separa essa que marquei agora, para não perder a outra que é certa; é bom termos essa função na rua também"): publicado em 01/12 (#86)

- O caso: a porta do número era a do Pedro de 20/11 (cliente "próximo ao bar do china", entregue ali em 3 dias). O
  dono entregou a "casa de esquina rosa salmão" 96 m adiante pelo "Porta errada? Estou aqui": a conta admin trocou
  a porta do número para todos.
- Gravado no banco a pedido dele (01/12): a marca virou a porta da chave do complemento (id 7315) e as duas
  correções de hoje (7313, 7314) saíram da chave do número. Conferido depois: o número responde a porta do
  Pedro, e o complemento responde a marca dele.
- Feito no app: "Outra porta deste número? Separar aqui", abaixo do "Porta errada?". Aparece só na porta
  verificada, numa entrega com complemento. A entrega é marcada separada, e a porta vai para a chave do
  complemento onde ele está, como o "Separar como outra porta" do Admin. Conta `outra-porta-aqui`.
- Testado: 2 e2e. Sem separar, a correção ia para a chave do número; sem a condição, o botão aparecia sem
  complemento.

## A lista no cartão do pino (01/12, Luan: "uns quarenta pacotes num pino só, tem que botar uma barra de rolagem"; "quinze da parada 1 e trinta da parada 2"): publicado em 01/12 (#85)

- Visto antes no app: num pino de 40, a lista ficava fechada num "As 40 entregas deste endereço", abaixo dos
  botões, num cartão de meia tela, e as linhas não diziam a parada da Shopee. No teste, a lista rolou com o
  dedo; o "não rola" do celular dele não se repetiu (causa não identificada).
- Mostrado antes na página de 01/12 (quatro jeitos e um teste de tocar). O dono e o Luan escolheram a lista com
  a barra das paradas ("menu bar").
- Feito, com 4 ou mais entregas no pino (`logica/listaDoPino.ts`, `ListaDoPino`):
  - o cartão com 80% da tela;
  - a barra Todas, P1, P2..., presa no alto, com quantas faltam;
  - em Todas, o cartão de sempre com a lista aberta e a parada em cada linha;
  - numa parada, só as dela e "Entreguei as N da P1" (pergunta antes, como o Entreguei de sempre);
  - o ✓ de cada linha dá baixa e desfaz.
- Testado: 3 de unidade e 3 e2e. Sem o cartão alto, sem a aba filtrar ou sem o desfazer, o e2e daquela parte
  quebra.
- Não visto num celular de verdade.

## A avenida dos três nomes (01/12, Luan: "a Etelvino Alves de Lima, a Quirino, a João Goulart, são quatro diferentes"): publicado em 01/12 (#84)

- Medido no banco, só leitura:
  - 383 pacotes: Quirino 49040-700 (252), Etelvino Alves de Lima 49040-696 (88), Pres. João Goulart 49040-690 (43);
  - o mesmo número nos três nomes cai no mesmo lugar: o 85 (condomínio) a até 17 m, o 235, o 930 e o 970 a até
    12 m, o 830 e o 888 a uns 50 m;
  - cada nome tem a sua porta verificada.
- Era o "arco-íris" do condomínio: um pino para cada nome, abertos em leque.
- Feito: com esses três CEPs, a chave do endereço (`chaveEndereco`) usa a mesma rua. O mesmo número vira o mesmo
  endereço: um pino e um grupo no cartão. Pelo CEP, e não pelo nome: há uma Rua Etelvino Alves Lima em outro
  bairro (49037-200).
- Testado: 2 de unidade e 1 e2e (sem a regra, o de unidade e o e2e quebram).
- Não feito: a chave da porta (`chaveLugar`) continua uma por CEP, então o condomínio tem até três portas
  verificadas. Juntar é regravar o banco (`rechavear`) e pede o sim do dono.

## Balões que se tocam (01/12, dono: "o ideal é conseguir clicar em balões que estejam perto, igual esses, porque do jeito que estava não dava, e de uma forma agradável"): publicado em 01/12 (#83)

- Medido antes (rota de 80 paradas, zoom 15 a 19): o toque em nenhum balão abria o pino dele, porque o balão
  do Leaflet não se toca e o dedo caía no mapa ou no pino de baixo. Nos zooms 15 e 16, 95% dos balões batiam
  em outro balão ou pino.
- Feito:
  - o balão é parte do pino, e o toque nele abre o pino. Com o mapa girado, fica em pé junto;
  - tem uma setinha para o pino dono;
  - só aparece o balão que não cobre outro balão nem outro pino (`baloesQueCabem`). A preferência é da
    próxima, depois da ordem da rota. O que não cabe está no cartão do pino.
- Medido depois: todos os balões abrem o seu pino. Na rota de 80, no zoom 16 aparecem os 80; no 15, de
  longe, 12 de 21. No condomínio de teste (7 entregas no mesmo ponto, leque), todos aparecem.
- Testado:
  - 5 de unidade; sem cada regra, a dela quebra;
  - 2 e2e: leque do condomínio e vizinhos na rua. Sem o toque, quebra o do leque; sem esconder o que não
    cabe, quebra o da rua.
- Não feito: com o mapa girado, a conta de quem cabe é feita com o norte para cima; os balões giram junto e
  podem encostar.

## O app aprendendo com os desvios (30/11, dono: "temos que ensinar com o que estamos rodando, já que estou fazendo tudo para evitar que abram outros mapas"): publicado em 30/11 (#80); 036 rodada pelo dono em 30/11 (conferido: tabela e as duas funções respondem)

- O "Teste do caminho" (24/11) grava só no celular e não ensina nada: era para medir bateria e cobertura.
- Feito, a coleta: cada vez que o caminho é refeito porque ele largou a linha (252 vezes na semana de 23 a 30/11),
  o celular guarda o rastro do último minuto e meio (GPS de até 30 m), acha onde ele saiu (o último ponto ainda a
  25 m da linha), e 45 s depois manda pela fila o trecho evitado (300 m da linha dali) e o caminho que fez no lugar,
  até 60 pontos cada. Nada da entrega: nem endereço, nem cliente, nem parada. Conta `desvio-anotado`.
- `supabase/036_desvios.sql`: tabela `desvios` sem acesso direto; `registrar_desvio` (conta ativa, id do celular)
  e `desvios_recentes` (só admin). Sem a 036, os desvios esperam na fila do celular.
- Próximo, depois de uma semana de desvios: juntar os trechos evitados por mais de um motorista ou dia, e o app
  pedir ao serviço de ruas um caminho que não passe por eles.

## Como cada um vai de pino em pino, e o "Ir até aqui" (30/11, dono: "o que podemos fazer para o app pensar melhor na hora de fazer a rota, ou de como estamos dirigindo e se adaptar"; "dentro do app ter um 'ir até esse pino'"; "analisar como cada motorista vai para os pinos"): publicado em 30/11 (#79)

- Medido, 14 dias, em linha reta entre os pontos das entregas na ordem em que foram marcadas, contra o melhor caminho
  pelos mesmos pontos (vizinho mais perto + 2-opt) e contra a ordem da Shopee:
  - Luan: feito 99 km, melhor 69 (+43%), Shopee 116; voltou a uma casa deixada para trás 8 vezes em 265 visitas.
  - Pedro: 152 km, melhor 105 (+44%), Shopee 171; 75 casas deixadas para trás em 683 visitas.
  - dono: 193 km, melhor 141 (+36%), Shopee 232; 36 em 449.
  - João: 64 km, melhor 44 (+46%), Shopee 63; 11 em 148.
  - As voltas são quase todas casa que ficou para trás (130, uns 40 km de ida e volta), não cliente ausente (16).
  - 7 dias de botões: 1.062 entregas pelo cartão do pino, 10 pelo da próxima; caminho refeito 252 vezes; Waze 46.
- Recusado por agora: tornar próxima, sozinho, a entrega que ficou a menos de 120 m. O dono: "tem muita coisa,
  obras nas ruas, ficam inacessíveis, temos que pegar caminhos absurdos"; deixar para trás muitas vezes é o caminho.
- Feito: "Ir até aqui" no cartão de qualquer pino. A linha, as curvas, o caminho refeito, o seguir e o pino destacado
  vão até ele (`destinoDaVez`); o cartão de baixo passa a ser o dele ("Indo até"), com uma faixa "Voltar para a ordem
  da rota". Entregue, volta sozinho para a ordem. A ordem da rota não muda. Contas `ir-ate-aqui`, `voltar-para-ordem`.
- Próximo, para o app pensar melhor: contar a cada entrega se era a próxima do app (só a posição), e onde o caminho é
  refeito (rua com obra que todo mundo evita); isso precisa de tabela nova, então depois das contagens.

## Pedir a localização ao cliente pelo WhatsApp (30/11, dono: "nos endereços que não estão verificados, mandar msg no zap deles"; Luan, no grupo: "tem uns números com 55 79 e 55 55 79 que o WhatsApp não identifica"): publicado em 30/11 (#78)

- A planilha não traz telefone, e mandar sozinho exigiria o número e a API paga do WhatsApp Business. Na rota do
  dono de 30/11, 4 dos 40 endereços que faltavam não tinham porta verificada.
- Feito: nas entregas sem porta verificada, "Pedir a localização no WhatsApp" (cartão da próxima e cartão do
  pino). Pede o número (vem já com o que ele copiou do app da Shopee, para conferir), arruma o formato (55 repetido,
  0 do interurbano, sem DDD vira 79, celular sem o 9) e abre a conversa com a mensagem pronta. Conta
  `pedir-localizacao`.
- O número não é guardado nem vai para a nuvem: monta o link e some. A resposta do cliente entra pelo Compartilhar
  ou pelo "Colar link do mapa", que já existiam.

## Pôr o pino onde ele está, de longe (30/11, vídeo do João pelo dono: "tentando arrumar um pino e não consegue"): publicado em 30/11 (#77)

- No vídeo (28 s): a #34 (P18, Rodovia dos Náufragos, 88) com o pino a 6,5 km. O "Entreguei aqui" entregou e deixou
  o pino lá (a régua dos 3 km, do Pedro na base, 26/10); ele arrastou e aproximou o mapa uns 10 s, entrou no
  "Arrumar o pino" (só "Colar link do mapa" e "Cancelar"), tocou no mapa ainda cinza e conseguiu aos 24 s.
- Feito: o aviso de "longe demais" (do "Entreguei aqui" e do "Estou aqui") tem o botão "Pôr o pino aqui", que
  pergunta com a distância; e a faixa do "Arrumar o pino" tem o "Onde estou" (conta `arrumar-onde-estou`). A
  régua dos 3 km fica: sem o toque dele, nada muda de lugar.
- Na porta verificada, o "Pôr o pino aqui" pede a confirmação de sempre antes.

## O mapa andando junto com o carro (30/11, dono: "tudo fluido, todas as ações no mapa, reagindo bem à nossa movimentação, na mão e no carro"): publicado em 30/11 (#76)

- Medido no navegador, processador 6 vezes mais lento, seguindo a 36 km/h com o GPS de 1 a 1,6 s: o mapa ficava
  parado em 32 a 40% dos quadros (deslizava 0,9 s e esperava a próxima leitura) e saltava 10 a 20 px num quadro.
- Os saltos, pelo registro de cada chamada que move o mapa: a leitura nova chegando no meio do deslize faz o
  Leaflet encerrar o de antes e avisar o fim da mexida ali mesmo, e o "voltar para ele" (do fim da pinça)
  recentrava sem animação; e o giro assentado disparava um fim de mexida falso para redesenhar os nomes, com o
  mesmo efeito na curva.
- Feito: andando (2 m/s ou mais, com rumo), a bolinha e o mapa vão até onde ele estará na próxima leitura, pela
  velocidade do GPS, no tempo médio entre leituras; o "voltar para ele" não age no meio de um deslize; o giro
  avisa só os nomes das ruas. Medido de novo: parado em 12% dos quadros, sem salto na chegada das leituras; na
  curva sobra o próprio giro.
- Os ladrilhos em branco não puderam ser medidos (no teste o mapa não baixa os ladrilhos). No vídeo do João
  (30/11, 22 s) o mapa aparece cinza perto dele depois de aproximar: carregar os ladrilhos com o mapa andando
  (`updateWhenIdle: false`) fica para medir no celular.
- Na mão (arrastar, pinçar, tocar no pino) ainda não houve conserto; o da pinça é o #75.

## O zoom fluido (30/11, vídeo do Luan pelo dono: "o zoom para onde quer e fica dando umas travadas"): publicado em 30/11 (#75)

- Quadro a quadro (20 s, tela de montar): cada pinça acompanha os dedos e, ao soltar, o mapa ia para o zoom
  inteiro mais perto; a pinça pequena voltava para a vista de antes (6,0 s e 8,0 s iguais ao começo). E os pinos
  sumiam em cada animação de zoom e voltavam no fim.
- Medido no navegador com dedos de verdade (CDP): os dedos pediam 16,26 e o mapa parava no 16; pediam 16,68 e
  ia ao 17. Com o processador 6 vezes mais lento, sem quadros acima de 67 ms: a travada é o pulo e o sumiço,
  não a máquina.
- Feito: `zoomSnap: 0` (o zoom fica onde os dedos soltam; o + e o − continuam de 1 em 1) e os pinos
  acompanham a animação (sem o `markerZoomAnimation: false` de 21/09). O `zoomend` de 14/11 continua pondo cada
  pino no seu ponto.
- O enquadramento da rota ficou mais justo (14,79 em vez de 14 na rota-d): o teste dos círculos desenhava por
  cima da mira e perdia o canto; agora desenha abaixo dela.

## A próxima parada com o pino dela (30/11, dono, com a foto do "P8+13 ×2" chegando na P8: "tem que dividir logo os pinos, atrapalha, pensamos que é o mesmo lugar"): publicado em 30/11 (#74)

- A P8 (Mangabeiras 126) e a P13 (197) ficam a 16 m: abaixo do zoom máximo o desenho juntava as duas (38 px).
  Na foto anterior, a Rua C 14 e a Rosa Mística 40, a 103 m, também viravam um pino.
- Medido nas rotas de 30/11 (dono, Pedro, Luan): no zoom 17, de 5 a 7 pinos por rota juntavam lugares a mais de
  20 m. Só juntar o mesmo endereço abria em V de 13 a 31 pinos por rota; juntar só até 25 m não separava o caso
  da foto (16 m). Recusados os dois.
- Feito: a próxima parada só junta o mesmo endereço, em qualquer zoom. Quando ela cobre o pino das vizinhas que
  deixou de fora, as duas abrem em V, cada uma ligada ao seu ponto por um traço (por cima, ela tirava o toque da
  pilha embaixo). O resto do mapa continua juntando pelo desenho.
- Também em 30/11, achado na varredura da rota do dono: a porta de admin da Rua C, 14 foi gravada em 29/11 10:01
  pela conta do dono a 43 m da Rosa Mística 82, a 572 m das três entregas de antes.
- Resolvido em 02/12, com o sim do dono ("é só organizar qual é qual; pode fazer"). Eram duas casas na mesma chave:
  - a "14, Lot :santa Maria" foi entregue em 29 e 30/11, com ele no pino, onde está a porta do número. Ficou;
  - a "14 c, Lot. Santa Maria (Areia Branca), zona de expansão" foi entregue em 15, 22 e 26/11 perto de
    -11.0636. Em 28/11 a conta do dono tinha posto a porta do complemento junto da outra casa;
  - gravada a porta do complemento no ponto da entrega de 26/11 (correção 7437, conta admin do dono).
  - Conferido depois: o número e o complemento respondem cada um a sua.

## Os lugares de uma entrega e o WhatsApp, no Admin (30/11, dono: "achar endereços, ter o nome da pessoa, telefone se possível, localização, e compartilhar com o WhatsApp tudo que precisar; localização da Shopee e da nossa verificada, ou da entrega que precisa resolver"): na branch `admin-lugares`

- Nome e telefone do cliente não existem nos nossos dados: a planilha da Shopee só traz AT ID, sequência, parada,
  código, endereço, bairro, cidade, CEP e o ponto. Não há o que mostrar sem outra fonte.
- Na entrega achada (busca do Admin e do Conferir, para quem administra) e no mapa dela: até três lugares, cada um
  com Maps, Waze e Copiar: a porta verificada de hoje (`posicoes`, só a confirmada), onde a entrega foi marcada e o
  ponto da Shopee. A menos de 15 m, dois viram uma linha só ("Porta verificada e onde foi entregue").
- "Mandar no WhatsApp": abre o WhatsApp (wa.me) com endereço, CEP, pacote, P, dia, motorista, hora da entrega e um
  link do Google Maps por lugar; ele escolhe para quem.
- No mapa da entrega antiga, para quem administra, a porta verificada aparece como V quando está a mais de 15 m.
- Se a leitura das portas verificadas falhar, a busca segue sem elas.

## Girar o mapa à mão (30/11, Luan, pelo dono: "mesmo sem estar seguindo, devemos conseguir girar o mapa, ter controle sobre"): publicado em 30/11 (#72)

- Dois dedos girando giram o mapa, como no Google Maps, a partir de 12° de torção (uma pinça com uns graus de torção
  não gira). Fora do seguir, ou parado; seguindo e andando, o giro é o do caminho, e o feito à mão sai.
- A bússola (botão com o N, abaixo da mira) aparece com o mapa girado à mão e volta o norte para cima.
- O toque e o arrasto agora funcionam com o mapa girado: o ponto do dedo e o deslocamento chegam ao Leaflet
  desgirados (`paraOMapa`, em `logica/giro.ts`; o arrasto também desfaz a escala da caixa girada). O arrasto, que
  ficava desligado com o mapa girado (#63), voltou a valer, também seguindo.
- Testado: 5 de unidade da conta e da torção; 4 e2e (a bússola; arrastar com o mapa a 90° leva o mapa junto do dedo;
  o "Arrumar o pino" marca o ponto tocado com o mapa girado; dois dedos de verdade, pelo navegador, giram o mapa).
  Sem desgirar o toque, sem desgirar o arrasto e sem os dois dedos, cada um quebra. Tipos, 849 de unidade e 463 e2e.
  No celular, falta ver a torção junto com a pinça.

## Aviso de CEPs diferentes na mesma parada da Shopee: medido e recusado (30/11, dono: "faça o aviso também")

- O caso: o pedido da Rua C, 100 (Lot. Galego, CEP 49008-590) veio na mesma P6 da Rua C, 47 (Lot. Santa Rita, CEP
  49007-400), com o pino da planilha a 4 m da 47; foi entregue lá, e a casa certa ficava a 2,8 km (porta de admin
  id 7224, gravada com o ponto que o dono mandou).
- Medido em todas as rotas da nuvem (8.028 paradas da Shopee): 792 (9,9%) juntam CEPs diferentes; nas 635 com as duas
  portas conhecidas, a distância mediana é 38 m, 394 a até 50 m, e só 58 a mais de 300 m. Os 5 primeiros dígitos do
  CEP diferentes não separam: mediana de 24 m. O mesmo nome de rua com CEP diferente (167 paradas) também é quase
  sempre o mesmo lugar.
- Um aviso por esse critério apareceria numa parada a cada dez e acertaria uma vez a cada catorze: barulho. Não entra.

## Dúvida ou problema mandado pelo motorista (30/11, dono: "pensar em uma forma dos entregadores te mandarem dúvidas também ou bugs"): publicado em 30/11 (#71); 035 rodada pelo dono em 30/11 (conferido: tabela e as três funções respondem)

- Mais > Meu > "Mandar dúvida ou problema": um texto de até 1000 letras. Vai pela fila, como a entrega: sem sinal,
  espera; e espera também a migração, se ainda não rodou (o relato fica no celular de quem mandou).
- Vai junto, sem ele escrever: versão do app, a tela de onde abriu, tamanho da tela, se estava sem internet, a
  margem do GPS e a idade dele (não a posição), e a contagem da rota. Nada de endereço nem coordenada; o teste
  confere que não sai coordenada.
- Telefone não sai do celular: a mesma regra do comentário (034), no app e no banco.
- O dono lê no Admin, em "Relatos dos motoristas", com nome, hora, tela e versão, e marca como resolvido. A seção
  abre sozinha quando há relato sem resolver. Sem a 035, ela diz que falta rodar.
- `supabase/035_relatos.sql`: tabela `relatos` sem acesso direto; `relatar` (conta ativa; o id feito no celular
  impede o repetido, porque a fila entrega pelo menos uma vez), `relatos_recentes` e `marcar_relato` (só admin).
- Fica para depois: foto junto do relato (por ora, o print vai pelo WhatsApp) e aviso ao dono quando chega um.

## A varredura de telas (30/11, dono: "refez todas as situações que mandei print? o mapa está responsivo a todas as situações?"): publicado em 30/11 (#70)

- Varredura em 360×640, 390×844, 412×915 e deitado (915×412), com GPS de mentira andando, mapa girado, cartão
  minimizado, cartão do pino, sem internet e com GPS de 80 m. Página mais larga que a tela, botão fora da tela, faixa
  sobre a mira: nada. Sem internet e com GPS ruim, nada quebrou (com GPS ruim a linha não é cortada nem o mapa gira).
- Achou três defeitos, consertados:
  - Deitado (a partir de 900 px, cartão numa coluna e mapa na outra), a faixa ficava por cima do cartão, cobrindo o
    Entreguei: agora fica sobre o mapa, e a mensagem do topo volta para a coluna do cartão.
  - A 360 px, com o nome da rua em duas linhas, a faixa passava dos 110 px fixos e cobria o + do mapa: o + agora fica
    abaixo de onde a faixa termina, medido (`--faixa-baixo`).
  - "Depois, ●" quando a manobra seguinte é a chegada: agora "Depois, chegada".
- Testado: 3 e2e (`faixa-telas.spec.ts`), cada um quebrando sem o seu conserto. O do + passava sem o conserto: a faixa
  não recebe toque, e o elementFromPoint a atravessava; passou a medir pela posição. Tipos, 845 de unidade e 462 e2e.


## O P da Shopee no cartão do pino (30/11, dono, com a foto do cartão "Neste pino: 7 Rodovia Ecologista..." sem o P: "o P4, P5 sempre tem que estar à vista, porque é ele que vamos atrás no carro para entregar"): publicado em 30/11 (#69)

- Cada entrega do cartão do pino mostra a etiqueta da parada ("P48 ×2", `etiquetaDaParada`) em destaque, acima do
  endereço. O número do círculo continua sendo a ordem do app.
- Testado: 1 e2e (a primeira entrega do cartão com a etiqueta); sem ela, quebra. Tipos, 845 de unidade e 454 e2e.
  Print a 412×915.

## O nome do arquivo que virava parada (30/11, dono, com print: "ao compartilhar o arquivo, fica assim"): publicado em 30/11 (#68)

- A planilha compartilhada do WhatsApp chega com um texto junto ("Documento de Jb", o nome de quem mandou). O
  texto que não tinha cara de endereço entrava linha a linha, e virava uma parada "Não encontrado".
- Agora, com arquivo junto, só entra do texto o que tem cara de endereço (`extrairEnderecos`). Sem arquivo, o
  texto continua entrando linha a linha, como antes.
- Testado: 2 e2e (a planilha com "Documento de Jb" entra sem a parada a mais; um endereço escrito junto com o
  arquivo continua entrando). O primeiro quebra sem o conserto, com a parada "Documento de Jb". Tipos, 845 de
  unidade e 455 e2e.

## Procurar uma entrega no Admin, e ir até ela (29/11, dono: "tentei achar uma entrega específica, olhar no mapa, pegar a localização de uma planilha que já foi feita e não dá; tá muita burocracia"; "às vezes quero ir na localização para resolver algum problema e não tenho acesso a nada lá"): publicado em 30/11 (#67)

- A busca das entregas de outros dias já existia, mas em Mais > Conferir (quem administra já via as rotas de
  todos). Agora também no topo do Admin: endereço, código do pacote ou bairro, com dia, motorista e de onde vem o
  ponto (onde a entrega foi marcada, ou a posição da planilha).
- Cada entrega achada, e a entrega aberta no mapa do app, tem "Maps", "Waze" e "Copiar localização" (o link do
  Google Maps do ponto; sem área de transferência, o link fica na mensagem para copiar à mão).
- A lista dos achados saiu do Conferir para `componentes/EntregasAntigas.tsx`, usada pelos dois.
- Depois, o dono: "quando é pino antigo não dá para ver nada, testei ontem, só vi a posição no pino lá". Ele pediu os
  dados, os dois pontos, a rota daquele dia e os botões. A entrega antiga aberta no mapa agora mostra a parada da
  Shopee (P4), a hora, o motorista, bairro, CEP, pacote e a posição na rota; o ✓ onde a entrega foi marcada e o "PL"
  onde a planilha punha o pino (quando a mais de 15 m), com a distância; e, em cinza, as outras entregas da mesma rota
  com a ordem (`entregasDaRota`). O mapa enquadra a entrega e a planilha, não a rota inteira.
- Testado depois: 1 e2e (os dados, a distância, o PL e a outra entrega no mapa); sem buscar a rota e sem o ponto da
  planilha, quebra. O primeiro texto dizia "as outras 0 entregas"; o teste pegou. Tipos, 845 de unidade e 458 e2e.
- Depois, o dono, vendo o print: "muito poluída; na rua é só o que já estava, aí faz sentido para o Admin". O detalhe
  (os dados, o PL, a rota do dia) e os botões Maps, Waze e Copiar ficam só para quem administra, na tela da entrega
  antiga e na lista dos achados. O motorista vê a entrega antiga como antes, só com ela no mapa.
- Testado: 1 e2e do motorista (como antes, sem o detalhe, só o ✓ no mapa); mostrando o detalhe a todos, quebra. Os de
  detalhe e dos botões rodam como Admin. Tipos, 845 de unidade e 459 e2e.
- E, em seguida: "o motorista que marcou errado e entregou errado precisa da marcação antiga também, para ver qual é a
  certa". O ponto da planilha (PL) volta para o motorista, no mapa e numa linha ("✓ onde foi marcada, a 25 m da planilha
  (PL)"). A rota do dia, os dados e os botões seguem só no Admin. Sem o PL para o motorista, o teste dele quebra.
- Testado: 4 e2e (a busca no Admin com o motorista e o Ver no mapa; o Maps e o Waze no ponto da entrega; o copiar
  na área de transferência; os botões no cartão da entrega aberta). Sem a busca no Admin e sem os botões, quebram.
  Tipos, 845 de unidade e 457 e2e; uma vez o "salto do GPS" estourou o tempo abrindo o navegador (máquina
  ocupada), e passou 5 de 5 sozinho.

## O número da parada no pino, com o mapa girado (28/11, dono, com a foto do mapa girado: "pra facilitar também, tem que deixar a parada mostrando no pino"): publicado em 30/11 (#66)

- Com o mapa girando, o balão "P" do Leaflet ficava escondido (giraria torto em relação ao pino, #63). Agora o
  mesmo texto ("P30", "ADS", "×4", "!") é desenhado dentro do próprio pino, acima dele, e fica em pé com o pino
  (gira de volta em volta da ponta). Com o norte para cima, continua o balão de sempre.
- Testado: 2 e2e (girado, o balão aparece em pé, acima e alinhado ao pino; com o norte para cima, o de sempre).
  Sem o balão no pino, quebra. O primeiro ajuste o encostava na cabeça do pino; o teste pegou. Tipos, 841 de
  unidade e 449 e2e. Print a 412×915.
- Depois, o dono: "precisamos ver qual parada é para pegar os pacotes, igual P4×5, e ao chegar poderia abrir a
  aba onde tem Entreguei, para adiantar". Na mesma branch:
  - A etiqueta "P4 ×5" (`etiquetaDaParada`, em `logica/paradasDaShopee.ts`, que era o balão do mapa) aparece
    também na barra do cartão minimizado, antes do endereço, e na faixa da chegada, junto do "Chegando".
  - Com o cartão minimizado, a menos de 60 m da próxima (GPS de até 30 m), ele abre sozinho com os botões de
    entregar. Uma vez por parada: minimizou de novo, fica. Não mexe na escolha de minimizar: entregue ela, a
    próxima já vem minimizada. Conta `abriu-ao-chegar`.
  - Testado: 4 de unidade da etiqueta, 3 e2e (a barra mostra a etiqueta; abre a 40 m e não a 200 m, e não reabre
    depois de minimizar; depois da entrega, a próxima minimizada) e a faixa com a etiqueta. Sem abrir ao chegar e
    sem as etiquetas, quebram. Tipos, 845 de unidade e 452 e2e. Print da barra a 412 px.

## A página que arrastava para o lado com o mapa girado (28/11, dono, com print: "continua com bug, consigo arrastar para o lado"): publicado em 28/11 (#65)

- Publicado no #63 e no #64: o mapa girado cresce até a diagonal da área (aplicarGiro), e o contêiner dele não
  cortava o que passava. A página ficava 147 px mais larga que a tela (412 px), e arrastando o app ia para o lado,
  com um vão cinza. Conserto: `.mapwrap{overflow:hidden}`.
- Até ele chegar, o contorno é desligar "Mapa gira com o caminho" em Mais > Ajustes deste celular.
- Testado: 1 e2e (girado, a página não fica mais larga nem mais alta que a tela, e não rola); sem o conserto,
  quebra com 147 px a mais. Tipos, 841 de unidade e 448 e2e. Os testes do giro não viam: mediam o mapa, não a página.

## O giro suave (28/11, dono, depois de ver na rua: "ficou bom, só não está suave, parece que vira dando umas pancadas"): publicado em 28/11 (#64)

- Causas, pelo código: o giro mudava de 10 em 10 graus; cada leitura do GPS reiniciava uma animação de CSS de
  0,6 s; e o mapa pulava de lugar a cada leitura, sem animação, o que no mapa girado parecia mais um tranco.
- Agora o giro na tela persegue o destino quadro a quadro (`suavizarGiro`, 220 ms de constante, assenta em ~1,3 s),
  sem recomeçar quando o destino muda; o limite caiu para 4°; e, girando, o mapa anda animado em 0,9 s, o tempo
  de uma leitura do GPS à seguinte. Os nomes das ruas só se redesenham quando o giro assenta.
- Testado: 4 de unidade da suavização e 2 e2e (uma virada de 6° gira; o andar não pula). Sem o limite novo e
  sem a animação do andar, cada um quebra. Tipos, 841 de unidade e 445 e2e. Se ficou suave, só na rua.
- Depois (dono: "tanto a rotação quanto as linhas sumindo, quanto mais suave melhor"): a bolinha virou um
  marcador só, que desliza até a leitura nova em 0,9 s (salto de mais de 150 m vai direto); a linha é desenhada
  uma vez por trecho e cortada a cada quadro onde a bolinha está; o mapa anda animado também com o norte para
  cima. Bolinha, corte e mapa andam juntos: ela fica parada no lugar dela na tela.
- E, na rua, com foto: "ao clicar em outro pino buga". Reproduzido: com o mapa girado (160°), o toque abria o
  cartão do pino certo, mas o norte voltava girando em volta do meio e o pino tocado ia para fora da tela. Agora
  o norte volta já centrado no pino tocado.
- Fica como está: os nomes que vêm desenhados no mapa (OpenStreetMap, em imagem) giram junto e podem ficar de
  cabeça para baixo; só os nossos (os brancos, das ruas das entregas) se viram. Consertar pediria outro mapa.
- Testado depois: 1 e2e do corte deslizando e 1 do toque no pino girado; sem o deslize e sem centrar no pino,
  cada um quebra (o do pino só quebrou com o giro de 160° da reprodução; com 90°, passava sem o conserto).
  Tipos, 841 de unidade e 447 e2e.

## O mapa gira com o caminho (28/11, dono: "e se ao invés do mapa se movimentar, nossa visão que se adaptasse ao caminho?", com a foto da faixa "↖ vire levemente à esquerda" e a linha descendo na tela): publicado em 28/11 (#63)

- O dono escolheu "o caminho sempre para cima" (no lugar de só enquadrar o caminho com o zoom) e fazer o giro
  no próprio app (no lugar do leaflet-rotate, que é GPL-3.0).
- Gira só navegando: seguindo, na Rota, sem cartão de pino, sem o toque no mapa armado, e com rumo (andando).
  O elemento do mapa gira inteiro e cresce até a diagonal da área, para os cantos não ficarem vazios; o
  Leaflet não sabe do giro (`aplicarGiro`, em Mapa.tsx; `proximoGiro`, em `logica/giro.ts`). O rumo muda o
  giro a partir de 10°, pelo caminho curto, animado em 0,6 s.
- Os pinos giram de volta em volta da ponta e ficam em pé; a bolinha gira junto e a seta aponta para cima;
  os nomes das ruas seguem as ruas e viram quando ficariam de cabeça para baixo (`anguloLegivel`); os balões
  "P11" somem enquanto gira (ficariam tortos em relação ao pino).
- Arrastar com um dedo fica desligado enquanto gira (o arrasto andaria torto); a pinça é em volta do meio e
  funciona. Para olhar em volta: tocar num pino (o cartão abre e o norte volta) ou na mira.
- Com o giro, "adiante" é para cima: ele fica 28% da altura abaixo do meio.
- O + e o − e o crédito do OpenStreetMap saíram de dentro do mapa, para não girarem. Dois defeitos vistos só
  no print, antes de subir: a camada nova herdava o fundo cinza do Leaflet e cobria o mapa; e o z-index dela
  punha o crédito (que a licença dos mapas pede) atrás da borda do cartão. Há teste para o crédito agora.
- Chave "Mapa gira com o caminho" em Ajustes deste celular, ligada de começo; conta `giro-ligar`/`giro-desligar`.
- Testado: 6 de unidade e 4 e2e com um GPS de mentira que manda rumo (sem o giro, sem os pinos em pé, com os
  controles dentro do mapa e com o z-index de volta, cada um quebra o seu). Tipos, 837 de unidade e 443 e2e.
  Prints a 412×915. Não visto no celular: a animação, o desempenho do mapa maior e o rumo do GPS de verdade.

## O Mais organizado (28/11, dono: "é bom organizar esse Mais, cheio de coisa"): publicado em 28/11 (#62)

- Eram 14 itens soltos. Agora em grupos: "Rota de hoje" (conferir, refazer, copiar para o WhatsApp, ler mais
  uma planilha, encerrar), "Antes de sair" (romaneio, ponto de chegada, áreas e horários) e "Meu" (minhas
  portas verificadas, ajustes, Admin). O reset vem por último, separado por uma linha.
- O dono escolheu, entre só pôr títulos e tirar os liga/desliga do Mais, a segunda: som perto do pino, guia das
  curvas e teste do caminho foram para a tela "Ajustes deste celular", com chaves que mostram se está ligado.
  Gravando o caminho, o item diz "(gravando o caminho)", como antes dizia no Mais.
- Testado: 2 e2e novos (os grupos e a ordem; a chave mostra e troca) e os de som, guia e teste do caminho
  passaram a chegar pela tela nova. Tipos, 831 de unidade e 439 e2e. Prints a 412×915. Não visto no celular.

## Guia das curvas liga e desliga (28/11, Pedro, pelo dono: "gostaria que desse para ativar e desativar aquele guia por cima do mapa, vamos aprimorando"): publicado em 28/11 (#61); a partir do #62, em Mais > Ajustes deste celular

- No Mais: "Esconder o guia das curvas" / "Mostrar o guia das curvas", como o som perto do pino. Vale para
  este celular e conta, ligado de começo. Desligado, só a faixa some: o caminho até a próxima continua sendo
  pedido, porque é a linha do mapa.
- Conta `guia-ligar` e `guia-desligar` em `uso_dos_botoes`.
- Testado: 1 e2e (esconde, a escolha fica guardada, volta); sem a checagem na faixa, quebra. Tipos, 831 de
  unidade e 437 e2e, já junto com o #60. Não visto no celular.

## Olhar à frente (27/11, dono: "olhar pra frente acho interessante, vamos testar"): publicado em 28/11 (#60)

- Escolhido no lugar do mapa girando, que pedia um complemento no Leaflet e refazer o que calcula posição na
  tela (leque em V, nomes das ruas, circular, toque no mapa, empilhar).
- Andando, com rumo, o meio do mapa fica adiante dele: 28% da altura acima, indo para o norte; 30% da largura
  à direita, indo para o leste (`olharAFrente`, em `logica/seguir.ts`). O rumo vai em passos de 15°. O norte
  continua para cima. Parado, o rumo é o último que o GPS deu andando (como a seta da bolinha): o mapa fica
  como estava; sem rumo nenhum, ele no meio, como antes.
- Testado: 3 de unidade e 1 e2e com um GPS de mentira que manda rumo e velocidade (o do navegador de teste
  não manda); sem o deslocamento, o e2e quebra. Tipos, 831 de unidade e 436 e2e. Não visto no celular.

## A faixa da próxima curva (27/11, dono: "pode ir", depois do caminho refeito; foto do Google Maps com "↰ 30 m, Av. Principal; depois, ↱"): publicado em 27/11 (#59)

- Quando a próxima muda, o app pede ao serviço de ruas o caminho de onde ele está até ela, com as manobras
  (`steps=true`). Esse caminho passa a ser a linha desenhada até a próxima, para a faixa e a linha não
  discordarem. Fora dela, o caminho refeito (#57) também traz as manobras.
- A faixa, em cima do mapa: seta, distância até a curva, a rua (ou a frase, sem nome no mapa), e
  "Depois, ↱" quando a seguinte vem a até 150 m. A curva conta como feita a 25 m dela, ou quando ele já
  anda para a seguinte. Na chegada, "Chegando".
- A mensagem de baixo do topo (Entregue, Desfazer) cobria a faixa: as duas ficam agora num bloco só, uma
  embaixo da outra, e o +/- do mapa desce.
- Dois defeitos achados pelo teste antes de subir: o pedido só saía numa leitura nova do GPS (parado na porta,
  o celular pode não mandar); e a resposta da parada de antes, chegando depois da entrega, era jogada fora
  sem pedir a da nova. Agora a troca da próxima pede na hora, e a resposta descartada pede a seguinte.
- Pedidos ao serviço de ruas: um por parada, mais os de caminho refeito. Para dois motoristas, umas 150 por
  dia; o servidor gratuito pede no máximo um por segundo.
- Testado: 10 de unidade (o "1000 m" que devia ser "1,0 km" foi pego aqui) e 1 e2e (sem a faixa, quebra; sem
  pedir de novo, quebra). Tipos, 828 de unidade e 435 e2e. Prints a 412×915 com e sem a mensagem. Não visto no
  celular, e as manobras de verdade do serviço de ruas nas ruas de Aracaju não foram vistas.

## O cartão do pino que fechava na chegada (27/11, dono na rota: "fui finalizar uma entrega que estava na minha frente, apareceu a Rua Dionísio 208 e foi marcada lá"): publicado em 27/11 (#58)

- Lido na nuvem (só leitura): a entrega do P33 (Recanto Santo Antônio 32A) estava certa; a Rua João
  Dionízio 208 (seq 65, a anterior na ordem) não ficou como entregue nem com porta marcada (desfeita, ou
  ainda na fila do celular). Nenhuma outra parada a menos de 400 m do P33: não foi pino empilhado.
- Causa provável, pelo código: o cartão de um pino aberto fecha quando ele anda 50 m de onde abriu (Pedro,
  07/11, que entregou e saiu com o cartão aberto). Quem abre o cartão chegando e anda até a porta também
  anda 50 m: o cartão fechava e o da próxima, a 208, aparecia debaixo do dedo.
- Conserto: chegando perto do pino do cartão (mais perto que ao abrir, ou a menos de 50 m), com entrega
  por fazer nele, o cartão fica. E por 1 s depois de o cartão trocar sozinho, os botões de entregar da
  próxima não fazem nada.
- Testado: 3 de unidade e 2 e2e novos, cada um quebrando com a sua sabotagem. Tipos, 818 de unidade e
  434 e2e. Não visto no celular.
- Fica de fora: a confirmação ao entregar uma parada longe do GPS, proposta ao dono; não pedida ainda.

## Caminho refeito quando ele sai da linha (27/11, dono, com a foto do Google Maps: "se conseguimos deixar o mapa se adaptando à nossa movimentação, paramos de usar o Maps e o Waze; pode fazer o que for preciso"): publicado em 27/11 (#57)

- Fora da linha até a próxima por mais de 50 m, durante 10 s, com GPS de até 30 m e a mais de 80 m
  da parada: o app pede ao serviço de ruas o caminho de onde ele está até a próxima, e desenha esse no
  lugar (`logica/desvio.ts`, `acoes/desvio.ts`). Vale até a próxima mudar.
- No máximo um pedido a cada 20 s, e só com a Rota na frente: o Admin aberto no computador, longe de
  tudo, pediria o dia inteiro.
- O ponto de agora vai para o serviço de ruas (gratuito, `router.project-osrm.org`) a cada caminho
  refeito, como a saída da rota já ia. O caminho gravado do teste do caminho continua só no celular; o
  teste "nada do caminho vai para a rede" passou a deixar de fora só esse serviço, e diz por quê.
- Conta `caminho-refeito` em `uso_dos_botoes`: ler em alguns dias quantas vezes por rota.
- Testado: 7 de unidade da decisão (sem a espera e os 10 s, 4 quebram) e 1 e2e (sem a vigia, quebra).
  Tipos, 815 de unidade e 432 e2e. Não visto no celular.
- Falta, na ordem combinada: a faixa da próxima curva; o mapa girando com o rumo.

## A linha da rota começa no entregador (27/11, foto do dono ao vivo: "a linha continua atrás de onde estou, atrapalha mais que ajuda"): publicado em 27/11 (#56)

- A linha até a próxima começava na última entrega feita, mesmo depois de ele já ter saído dali.
  Agora, na Rota, com GPS de até 30 m e o entregador a até 40 m da linha, ela começa no ponto da
  linha mais perto dele (`aPartirDeMim` em `logica/linhaQueFalta.ts`). Longe da linha, fica como antes.
- Só o trecho até a próxima é cortado. Numa rua de ida e volta vale a primeira passagem, como no corte
  das paradas: a volta continua desenhada.
- A linha foi para uma camada própria e é redesenhada a cada ~1 m andado, sem refazer os pinos.
- Na mesma foto, o dono: "pra onde vou exatamente? tem vários lados pintados". A linha desenhava a rota
  inteira que faltava e saía para mais de um lado dele. Ele escolheu (entre só a próxima, a próxima forte
  com o resto apagado ou tracejado) ver **só o caminho até a próxima** (`linhaAteAProxima`, que tomou o
  lugar de `linhaQueFalta`), e só na área dela. Sem GPS, a rota sai da primeira parada: até a primeira
  entrega não há linha.
- Testado: unidade e e2e quebram com cada sabotagem (sem o GPS; sem a primeira passagem; linha até o
  fim). Tipos, 805 de unidade e 428 e2e. Não visto no celular.
- **GPS ligado em todas as telas** (dono: "pode deixar ativo o GPS o tempo todo, testamos deixando
  gravando e não come bateria"). Ele só ficava na Rota. Com a localização já liberada, fica ligado em
  qualquer tela (`main.tsx`); sem ela, só a Rota pede, para o app não abrir perguntando. O app
  escondido (Waze, tela apagada) continua sem GPS: isso é do navegador, como o teste do caminho mostra.
- **A linha que sumia** (dono, 10:15, foto com 14 de 53 e "no app: #19": "a rota sumiu, sem eu fazer
  nada, só ir entregando"). Causa achada no código e reproduzida no e2e (a linha do celular não vai
  para a nuvem, então o caso da foto não foi refeito): depois de uma entrega fora da ordem, a linha
  nova sai da entregue, mas o corte ainda passava pelas entregues de antes, que não estão no traço, e
  o corte ia parar perto do fim. Conserto: a área guarda onde a linha começa (`linhaDesde`), e parada a
  mais de 150 m do traço não puxa o corte (para a rota que já estava no celular). E o pedido da linha
  nova, que antes só se repetia na próxima entrega, tenta de novo a cada 20 s.
- Testado: tipos, 808 de unidade e 431 e2e; cada conserto quebra o seu teste quando desligado.

## Um botão de entregar no cartão da próxima (27/11, dono: "cada um só aparecer na hora que precisa"): publicado em 27/11 (#55, versão `mwye8i1b`)

- Na porta por verificar, o cartão tinha "Entreguei aqui" grande e "Entreguei" pequeno na fileira do
  Waze. Agora o botão é só o "Entreguei aqui" (mesma regra `podeAqui`); a fileira fica com Waze e Depois.
- A saída para quem entregou perto, mas não na porta (portaria, vizinho, cliente na rua), veio da
  revisão que o dono colou: o link "Entregar sem marcar a porta" embaixo da fileira, e, depois do
  Entreguei aqui, o "Não foi na porta" ao lado do Desfazer, que tira só a porta.
- Medido antes (`uso_dos_botoes`, 16/11 a 27/11): Entreguei aqui 302/92/118 e Entreguei do cartão do
  pino 405/138/168 (Pedro, Luan, dono). Não separa a escolha de não marcar: o Entreguei pequeno da
  próxima não era contado. Agora conta `entregar-sem-porta` e `nao-foi-na-porta`: ler em alguns dias.
- Testado: 3 e2e novos, que quebram sem a mudança; os testes que clicavam o Entreguei pequeno pelo nome
  passaram a usar a ação de entregar do cartão. Tipos, 803 de unidade e 427 e2e. Não visto no celular.
- O cartão do pino (lista de endereços de um ponto) ficou como estava: um passo de cada vez.

## Publicação de #45 a #54 (26/11, dono: "pode mergear")

- Os dez PRs entraram na `main` entre 26/11 21:2x e 21:4x; a versão `mwy9m12t` foi ao ar às 21:50
  (execução 45918997847, testar e publicar). Conferidos o `versao.json` e os textos novos no JS
  publicado, os pedaços do Admin e do mapa incluídos.
- O #50 falhou no CI no teste do comercial A → B → A, o que o #53 conserta; entrou por último, com a
  branch atualizada, e passou. O `conta.spec.ts:899` falhou uma vez e passou na repetição: causa não
  investigada.
- A 034 foi rodada pelo dono em 27/11. Conferido só lendo: `comentarios_dos_lugares` responde e a tabela
  existe, vazia.
- Rua Três, 123: o dono apagou a disputa em 27/11. A porta ficou no primeiro ponto (09:26); a entrega do
  Pedro foi no segundo.

## Conferir com mapa, xarope à vista, comentário no pino e sem emojis (26/11, noite): publicado em 26/11 (#50 a #54, versão `mwy9m12t`); 034 rodada em 27/11

Decidido pelo dono (perguntas de 26/11): as duas telas do Conferir; comentário para todos os
motoristas; texto curto sobre o lugar, sem telefone. Os nove branches de 26/11 juntos (branch local
`combinacao-26-11b`, só para teste): tipos, 803 de unidade e 421 e2e.

- **`xarope-no-conferir`:** "queria colocar cliente xarope e não conseguia". No Conferir ele existia,
  mas só no cartão aberto tocando no endereço. Agora é um botão ao lado do Editar.
- **`procurar-com-mapa`:** a entrega de outro dia (busca dos dias anteriores, também sem rota) tinha só
  um link do Google Maps. "Ver no mapa" abre uma tela nova com o mapa do app no ponto dela, "Marcar a
  porta no mapa" (correção de motorista pela chave, pela fila) e o cliente xarope (pela chave com o
  apartamento). Não tem "Estou aqui": a tela não liga o GPS.
- **`comentario-no-pino`** (montado em cima do `procurar-com-mapa`, que entra antes): a 034 cria
  `comentarios` e três funções (`comentar`, `apagar_comentario` só do admin, `comentarios_dos_lugares`
  sem o nome de quem escreveu). Até 120 letras; o banco e o app recusam o que parece telefone, e o CEP
  (8 dígitos) cai junto, limite conhecido. Um por motorista e endereço, pela chave do xarope. Aparece no
  cartão do pino, da próxima (só leitura: os botões têm de caber em 384×760) e no Conferir. A 018 tinha
  decidido não guardar texto livre sobre cliente; o dono escolheu texto curto sobre o lugar.
  - Testada num Postgres 17 descartável, com o mínimo do Supabase: 14 checagens, a migração rodada duas
    vezes, e sem a regra do telefone o teste dela falha. Não rodada no Supabase de verdade.
  - O teste do comercial A → B → A passou a falhar 3 de 3 com a leitura nova: um registro mostrou a
    sessão nova de A mandando os dois desejos antes do "online" do teste, o que está certo. O teste
    agora afirma que um desejo só sai mandado pela sessão nova; desligar a checagem de conta depois do
    envio (`enviarComerciais`) ainda o quebra.
  - **Falta:** o dono rodar a `034_comentarios.sql` no SQL Editor. Sem ela o app não mostra nada e o
    comentário escrito fica na fila esperando.
- **`sem-emojis`:** "tira os emojis". Saíram dos botões do xarope, dos títulos e contadores do Admin e do
  botão da senha (agora "Ver"/"Ocultar"). Ficaram o ✓ e o ⏸ dos pinos e as bolinhas de cor das áreas no
  texto copiado para o WhatsApp.
- **`antiga-como-na-rota`** (montado em cima do `comentario-no-pino`, que entra antes): "aparecer igual
  como se estivesse em rota: entregou errado, cliente xarope, comentário". A entrega antiga vira uma
  parada só daquela tela, com a chave do cliente fixa (`Parada.chaveCliente`); o aviso e os botões do
  xarope e o comentário da rota servem nela. Ao abrir, lê da nuvem o xarope e os comentários do
  endereço. "Porta errada? Estou aqui" pega uma leitura do GPS. Com os dez juntos: 803 de unidade e 424 e2e.
- **A 034 não rodou:** o dono pediu (fora do computador) que eu rodasse o que fosse preciso. Daqui não
  dá: as ferramentas só têm a chave de serviço, que não cria tabela, e o CLI do Supabase deste computador
  não abre ("Could not create process"). Senha do banco não se pede pelo chat. Fica para o SQL Editor.

## Quatro pedidos da rua de 26/11 (duas fotos do dono, "pode seguir"): publicado em 26/11 (#46 a #49, versão `mwy9m12t`)

Cada um com teste que quebrou com o conserto sabotado. Os quatro juntos com o `definir-limpa`
(branch local `combinacao-26-11`, só para teste): tipos, 794 de unidade e 413 e2e.

- **`sem-ponto-de-saida`:** "parar de ficar botando o ponto de saída, atrapalha; o ponto de saída
  sempre será nosso GPS". Sai o pino "S" do mapa e o ponto do enquadramento; a saída continua guardada
  para a rota e para o "Voltar ao ponto de saída".
- **`linha-do-que-falta`** (montado em cima do `sem-ponto-de-saida`, que entra antes): foto do mapa
  com a linha passando nos pinos feitos, "sempre ao próximo". A linha da área é um traço só; agora é
  cortada no ponto mais perto de cada parada, na ordem da rota, procurando para a frente (rua de ida e
  volta), e fica só o trecho que chega a uma que falta (`logica/linhaQueFalta.ts`). A deixada para
  depois conta como feita. Sem a saída do GPS, a linha já começa na primeira parada: só da segunda
  entrega em diante um trecho some. Limite: o corte é pelo ponto mais perto, não pelos trechos que o
  serviço de ruas devolve; não visto com uma rota de verdade no celular.
- **`fechar-aviso`:** print do resumo da leitura parado em cima do mapa. Toda mensagem tem "×" (44 px)
  que a tira, com o Desfazer junto. Nome "Tirar a mensagem": um teste do mapa acha o "Fechar" do
  cartão pelo nome. Arrastar para o lado ficou fora ("ou só fechar, acho que é só").
- **`encerrar-com-sobras`:** "mesmo que tenha pinos que ficaram pra depois, normalmente é ocorrência,
  tem que ter a opção finalizar a rota". O cartão de fim com sobras ganhou o "Encerrar a rota", e o
  Mais o tem sempre que há rota (a ocorrência que ninguém deixou para depois segura o cartão na
  próxima). Os dois perguntam antes, dizendo quantas ficam sem entregar. Substitui a regra de 16/11
  (sem Encerrar com sobras), e o teste dela.
- **Item futuro:** guardar onde cada trecho começa quando o serviço de ruas devolve a linha, em vez de
  procurar o ponto mais perto.

## O "Definir esta posição como porta" que não resolvia (25/11, print do Admin, dono: "pq não consigo definir essa posição?"): publicado em 26/11 (#45, versão `mwy9m12t`)

- **Rua Três, 123, Matapoã (`49008141|123`), medido na produção (só leitura):** em 24/11 Pedro marcou
  a porta em dois pontos a 249 m um do outro, às 09:26 e às 09:28, e entregou às 09:38 no segundo. As
  duas marcas nasceram em disputa (030). O Definir grava a porta de admin no ponto que o cartão mostra
  (a marca pendente mais nova longe da porta), mas não decide as marcas do motorista: a outra ficava a
  249 m da porta nova, continuava em disputa, e o cartão voltava com a mesma hora (a da marca mais nova,
  não a da mostrada) e os mesmos "249 m". Cada toque trocou a porta de lado: 6 vezes (24/11 09:29,
  09:30, 09:30, 12:04, 17:54; 25/11 20:58). Desde as 20:58 de 25/11 vale o primeiro ponto (09:26). A
  `posicoes_com` já conta só a correção mais nova de cada motorista; a disputa olha todas as pendentes.
- **Conserto:** depois de gravar a porta, o Definir chama `decidir_marcas(..., aprovar = false)` para o
  motorista e o endereço, como o "Separar como outra porta" já fazia: as marcas pendentes do motorista ali saem
  e as passagens pendentes ficam recusadas. A porta de admin vence a contagem, então nada que valia
  deixa de valer. A pergunta passa a dizer isso. Só no app, sem migração.
- **Limites:** as duas chamadas não são uma transação. Se a segunda falhar, o cartão volta como antes,
  com o erro na tela. Como no Separar, um lugar com nome pendente do motorista no ponto de uma dessas
  marcas também sai (só acontece com motorista em conferência).
- **Mais dois endereços com o mesmo jeito**, só com passagens: Luan no `49004024|455` (447 m) e Pedro no
  `49007222|12` (89 m).
- **Testado (local):** 1 e2e novo, com uma nuvem falsa que faz a conta da 030; o cartão some depois de
  um toque. Sem a linha do conserto, o cartão volta (1 em vez de 0). O teste da disputa que já existia
  foi ajustado para a chamada nova. Bateria no PR.
- **Falta:** o dono decidir qual dos dois pontos é a porta da Rua Três, 123 (a última marca e a entrega
  de Pedro foram no segundo; o pino da planilha de 28/09 ficava a ~40 m dele) e apagar a disputa no
  Admin. **Item futuro:** o cartão mostrar a hora da marca que ele mostra.

## Rota do dono de 25/11 conferida antes de sair: uma porta regravada e confirmada na entrega; quatro pedidos da rua publicados em 25/11 (#40 a #43, versão `mwweyc8t`), falta ver no celular

- **Recanto Santo Antônio 32A (`49007190|32`):** a porta que valia era a estimativa 5813 de 15/11, posta
  pelas vizinhas colada no nº 30. Naquele dia o dono passou no nº 30 às 13:37 sem entregar o 32A e o
  entregou às 14:03 na outra ponta da mesma rua, a 596 m (GPS 3 m, 132 m da parada seguinte: não foi
  toque atrasado). Com o "sim" do dono, gravada porta de admin no ponto dessa entrega (id 6872, 08:42). A
  5813 ficou no histórico. **Confirmada:** a entrega de 25/11 foi às 17:44, a 2 m dessa porta.
- **As cinco estimativas de 15/11, medidas:** a do censo (5812) bateu com duas entregas (10 m e 4 m). As
  quatro pelas vizinhas erraram: 69, 150 e 350 m (o dono arrumou na porta no mesmo dia) e 596 m (esta).
  Pesa contra fazer o app estimar pelas vizinhas.
- **Conferido e deixado:** 57 das 71 chaves com porta. As portas a 300 m ou mais do pino da planilha têm
  marca e entrega que as sustentam, ou foram aprovadas hoje às 08:09. Dos 15 sem porta, os pinos batem
  com vizinhas, censo ou rua da base. As duas entregas antigas longe do pino (Rua H 100, Avenida Real
  1100) foram toques em lote do Leudy em 27/09 (4 em 8 s e 7 em 2 min): não valem como porta. Sem dado
  que decida: Rodovia dos Náufragos 1317.
- **Rodovia dos Náufragos 88 (P18, `49008093|88`), achado pelos prints do mapa:** o app deixou o pino da
  planilha, junto do nº 105 da mesma parada. O censo (CEP, salto 1) e a porta verificada do nº 87 ficam a
  4 m um do outro, a 1 km dali, ao lado do P15 (nº 77). A regra de `discordaDaPorta` (80 m, mesma rua,
  rodovia não é genérica) parecia levar para o censo; causa não identificada. Nada gravado: sem porta
  verificada, o cartão continua com "Estou aqui" na rua. **Resolvido na rua:** o pino da planilha estava
  certo. O dono marcou a porta nele às 11:28 (conta admin) e entregou ali às 11:38. A suspeita do censo
  e do P15 não valia.
- **Ideia do dono, nada feito: "sequência de arrumação".** Com a rota pronta, o app indicar as paradas
  que podem ser arrumadas juntas no carro, na ordem em que se passa ("61/1/60", print do mapa às 09:11).
  A carga eles mesmos fazem; o app só agrupa. Feito à mão para esta rota (10 conjuntos, agrupamento por
  distância e ordem do otimizador do app em linha reta). Levantar antes de construir: a ordem real só
  existe no celular, e o mesmo número de parada pode estar em dois lugares (hoje P8 e P18). O dono deixou
  para decidir em casa.
- **Quatro pedidos da rua, feitos em quatro branches a partir da `main` b8e4a23, publicados no mesmo
  dia** ("revisa tudo e pode fazer", dono, 25/11). Cada um com teste que quebrou com o conserto
  sabotado, e olhado a 412×915 com a `rota-d`:
  - **`maps-um-pino`:** o "Maps" do cartão do pino levava o trecho de até 9 (feito assim em 16/10 a
    pedido do dono). Na rua: "continua indo pra 9 pinos, só quero um". Agora vai só ao pino; o trecho
    fica no link "Maps com as próximas N", embaixo dos botões.
  - **`porta-errada`:** foto das 11:21, P18 (Náufragos 105 Casa 8, `49009001|105`): o cartão da porta
    verificada mandava arrumar em Conferir endereços (menu, busca digitada, Estou aqui, pergunta
    longa). Essa porta veio de um só "Entreguei aqui" do Leudy em 29/09: pela 017, correção e passagem
    no mesmo ponto já valem como verificada para todos. Agora o cartão tem "Porta errada? Estou aqui",
    com a pergunta de `podeMexer` curta; na conta admin ela diz que vale para todos (a correção do
    admin passa na frente na 017). "Entreguei aqui" continua escondido. O aviso de GPS a mais de 3 km
    mandava procurar "Arrumar o pino", que a porta verificada não tem: agora aponta o "Marcar no mapa".
  - **`aviso-aproxime`:** foto das 12:39, P24 (`49008578|168` e `49008578|sn`): "Entregas de ruas
    diferentes neste pino: aproxime o mapa para marcar a porta de cada uma", para duas da mesma
    travessa, a ~54 m, as duas verificadas. Agora diz a distância e some quando não há porta a marcar.
  - **`desfazer-porta`:** "às vezes o cliente fala depois que é uma localização errada". Medido em
    25/11 (6332 correções, 19/09 a 25/11, sem a conta do dono, que tem gravações de script): 286 vezes
    um motorista mudou em mais de 25 m a porta que o próprio motorista tinha marcado; 82 em até 10 s,
    56 de 10 s a 2 min, 63 de 2 a 30 min, 70 de 30 min a 1 dia, 15 depois de um dia. Não mede se voltou
    ao ponto de antes ou foi a um terceiro, e o que foi desfeito nos 10 s já saiu do banco. Agora a
    porta marcada neste celular hoje se desfaz pelo cartão do pino, da próxima e de Conferir, o dia
    todo; na entregue, a entrega fica.
  - **Na bateria inteira da `porta-errada`**, duas falhas que não se repetiram:
    - **20 "spawn EPERM" do vitest, com os 776 testes passando.** Pelos horários, nenhum outro teste
      rodava junto (13:10:01 a 13:10:14; o seguinte começou às 13:10:36). Testado de novo 5 vezes a
      unidade inteira: 3 com dois vitest ao mesmo tempo e 2 com vitest, typecheck e testes de um
      arquivo juntos. Nenhum erro.
    - **"o mapa anda junto com ele" estourou o tempo ao abrir a página.** Testado de novo 5 vezes
      sozinho e 5 com a máquina carregada: 75 de 75 passaram.
    - A causa das duas não está identificada. Se voltarem, guardar a saída inteira e a hora.
  - **PRs abertos em 25/11:** #40 (`maps-um-pino`), #41 (`porta-errada`, depois do #40), #42
    (`aviso-aproxime`), #43 (`desfazer-porta`) e #44 (este registro).
  - **Publicados em 25/11:** merge dos cinco nessa ordem, das 14:39 às 14:43, a pedido do dono durante a
    rota ("faça os merge, que estou nas entregas"). A versão `mwweyc8t` foi ao ar às 14:44 (execução
    45667746755 da `main`, testar e publicar). Conferidos o `versao.json` publicado e os quatro textos
    novos no JS publicado. O celular do dono mostrou a versão nova às 15:23 (foto do P5). Falta ver na
    rua: o "Desfazer a porta", o "Porta errada? Estou aqui" e o aviso com a distância.
  - **Item futuro:** "Colar link do mapa" e "Arrumar o pino" também na porta verificada; o novo só tem
    o "Estou aqui", que é o de quem está na porta.
- **Quatro entregas ficaram para trás (foto das 13:31):** ADS Rua C 356, P26, P25 e P36, perto do P28
  (entregue 13:07) e do P29 (13:14). Depois do P29 a entrega seguinte foi a Rua Quatro 200 (13:30, o
  outro ADS), e a rota passou a mandar voltar. As quatro estavam a 240–450 m do P28 e do P29. A ordem
  que o app mostrava só existe no celular: não se sabe se a rota pulou as quatro ou se o caminho saiu
  dela. Nada feito.
- **Pedido do dono, nada feito: "dar um jeito de guiar melhor pra ir aos pinos".** Medido em 25/11
  (`uso_dos_botoes`, 16/11 a 25/11, só leitura): o Waze e o Maps quase não são usados. Luan: 0 a 10
  toques no Waze por dia, para 57 a 135 entregas. Pedro: 0 a 2. Dono: até 6 no Maps e 16 no trecho
  de 9. Quem guia é o mapa do app. Antes de construir, falta saber o que falhou no P29: se o cartão da
  próxima mostrava as quatro de baixo ou a Rua Quatro.

## Ruas que faltam e nomes das ruas das entregas (24/11, dono: "colocar os nomes, deixar o melhor possível pros entregadores"): na branch `nomes-das-entregas`

- **Pergunta do dono:** fazer um mapa nosso, a partir do OpenStreetMap, para pôr as ruas que faltam.
- **Medido (produção, só leitura, 20/09 a 24/11), recusado:** rua que falta no desenho quase não toca
  entrega. Nenhuma das 6.564 passagens caiu nos 40 trechos da prefeitura que o mapa não tem. Das portas
  arrumadas à mão, 0,6% ficam a mais de 40 m de rua desenhada; dos pacotes entregues, 0,9%. As 70 ruas
  que nasceram das entregas estão todas desenhadas, a 1–20 m das portas: o que muda é o nome.
- **Gameleira, o único lugar:** duas portas (José Pereira dos Santos, 3 visitas; Idalina Leite, 4) a
  83–200 m de rua desenhada. No satélite há caminhos de terra, mas não dá para dizer qual o carro usa:
  não foi desenhado nada. O traçado certo vem do teste do caminho, na próxima entrega ali.
- **Feito, os nomes:** a 033 põe `ruas.linha_no_mapa`. A `npm run nomes-no-mapa -- gravar` passa a pôr,
  para cada rua das entregas, o pedaço do traçado do próprio mapa onde ficam as portas dela, e o
  celular escreve ali o nome da planilha, sem traço. Regra contra a porta de esquina: 2 portas na
  mesma rua do mapa quando o nome é só outra grafia (Izaura, Isaura), 3 e 30% das portas quando é
  outro nome (Rua Zenza, Rua Josefina Alves). No ensaio com os dados de 24/11: 41 das 70 ruas, em 44
  trechos. A regra de 17/10 (nome deduzido não entra) continua para os 'motorista'.
- **Testado:** 9 de unidade e 2 na tela. Sabotagens: 14 nos de unidade e 4 nos da tela, cada uma
  quebrou o seu teste. Print com o mapa de verdade: a Rua Josefina Alves em cima da "Rua Zenza". Bateria no PR.
- **Falta, depois do merge:** o dono rodar a 033 no SQL Editor; depois `npm run nomes-no-mapa -- gravar`.

## Teste do caminho (24/11, dono: "testar se gasta muita bateria, depois revertemos se preciso"): na branch `caminho-teste`

- **Pergunta:** gravar o caminho do motorista, para o mapa aprender com ele, gasta muita bateria?
- **O que o código já diz:** com a Rota aberta, o GPS do app já fica ligado em alta precisão
  (`seguirMinhaPosicao`). Gravar só guarda o que ele lê, e o gasto a mais deve ser perto de zero. O
  limite provável são os buracos: com o Waze por cima ou a tela apagada, o navegador costuma não mandar
  o GPS.
- **O teste:** Mais → Teste do caminho, desligado de começo. Gravando, guarda no celular um ponto a cada
  10 s andando ou 1 min parado, e a bateria a cada 5 min (que continua sendo lida desligado, para
  comparar). A tela mostra, do dia, os pontos, a cobertura, os buracos de mais de 2 min por causa (app
  escondido, fora da Rota, Rota sem leitura), se o navegador mandou GPS com o app escondido, e a bateria
  por hora gravando e sem gravar. Nada vai para a nuvem; fica no IndexedDB, um banco por conta.
- **Testado:** 21 de unidade e 8 na tela, a 412×915, com o GPS e o relógio simulados. Treze sabotagens
  na regra e nove na ligação, cada uma quebrou o seu teste. Bateria: tipos, 762 de unidade e 394 e2e.
  Não visto num celular.
- **Próximo:** o dono liga no celular dele, faz uma rota com o Waze como sempre, e lê a tela do teste.
  Se o navegador não manda GPS com o app escondido, gravar o caminho de verdade pede um app de Android,
  e aí sim gasta bateria. Mandar o caminho para a nuvem só depois disso, e com o consentimento dos
  motoristas.
## Mais dois números com dois clientes numa chave (21/11): separados no banco, falta ver a próxima planilha

- **Chico Mendes, 15 (Areia Branca, CEP genérico):** a disputa do Pedro de 20/11 era de outro cliente. O
  "Lote 20 quadra 07" o Pedro arrumou e entregou em 06/11 e 20/11 no mesmo ponto. O "Rua M1 Loteamento
  bot rojão" o dono arrumou e entregou em 15/11, a 276 m dali, e a porta de admin dele valia para os
  dois. Gravadas portas de admin por complemento (`|lote 20 quadra 07` no ponto do Pedro,
  `|rua m1 loteamento bot rojao` no do dono). A geral ficou no ponto do dono. As marcas do Pedro de
  20/11 continuam em "Em conferência": "Definir como porta" ali levaria a geral para o ponto dele.
- **Avenida Matapoã, 42 (CEP 49008-540), rota do dono de 21/11:** a porta geral (admin, 29/09) é de
  "depois do quarto quebra mola", 88 m fora da avenida. O "bar de Wellington ou depósito" o Leudy
  entregou em 27/09 a 16 m do pino da planilha, a 11 m da avenida, e o P11 de hoje ("em frente bar
  Wellington") tem o pino a 90 m dali. Gravada porta de admin em `49008540|42|bar de wellington ou
  deposito` no ponto do Leudy. Vale para a próxima planilha lida: a separação por complemento só
  roda ao ler a planilha.
- **Olhado e deixado:** Rua J 98 (o Leudy corrigiu a si mesmo em 29/09; a porta fica a 22 m do pino de
  hoje), Oviêdo Santos 135 e Pantanal 652 (porta do Luan de 30/10 a 725 m e 369 m do pino da planilha,
  os dois pontos na rua; os dados não desempatam). 38 das 61 chaves da rota não têm nada na base.

## Noite de 23/11 (dono: "revisa o app, faz tudo, sobe o PR"): duas branches commitadas, nada enviado

O push e a abertura de PR pediam confirmação, e o dono pediu para não ser chamado durante a noite.
As branches ficaram só locais, com o texto do PR pronto no diretório de rascunho da sessão.

- **`linha-rente-a-rua`:** o traço da rota cortava quarteirão porque a linha vinha simplificada pelo
  tamanho da rota inteira. Numa de 46 km (a do dono, com a Soledade), metade dos pontos ficava a mais
  de 15 m da rua, até 89 m. Agora a linha vem inteira (1.014 pontos, 24 KB). Bateria: 723 de
  unidade e 371 e2e.
- **`juntar-separadas`:** o botão "Juntar as N entregas deste endereço" no cartão de uma separada.
  A posição firme vira a porta do endereço, também na nuvem. Na leitura da planilha, a porta de
  complemento a até 30 m da porta do endereço não separa mais: 21 das 38 do banco estão nesse caso.
  Bateria: 729 de unidade e 378 e2e.
- **O Mirante (Rua A, 250, CEP 49089-141, Soledade):** 15 pacotes, todos a 21,5 km do lugar. As 6
  marcas do dono ficaram nas chaves de complemento, e a porta do endereço continua vazia. O script
  `porta-mirante.mjs` grava a porta do endereço no ponto das 6 marcas. Ensaiado, não gravado.

**Medido e recusado:**
- **Levar condomínio para a porta do censo quando a planilha está longe:** acima de 1 km, a planilha
  estava a uma mediana de 70 m da porta verificada, e o censo a 1,7 km. E o censo nem tem o CEP
  49089-141.
- **Mover o pino pelo bairro escrito:** a 2 km, a porta verificada estava no bairro escrito em só 20
  de 35 casos. Acima de 10 km, em 13 de 13, mas o centro do bairro pelo mapa erra 10 km no Marivan,
  e a Soledade tem menos de 3 portas na base. Fazer certo pede o centro de cada bairro tirado das
  nossas portas, uma função nova no banco. Fica como proposta.

**Mapa sem Waze ou Maps:** desde 16/11, o Pedro tocou 11 vezes no Waze e no Maps em 856 entregas, o
Luan 22 vezes em 606, e o dono 51 vezes em 298 (36 delas no Maps com vários pontos). Os motoristas
já navegam pelo app. A linha rente à rua era o defeito visível. Próximos passos possíveis, sem
escopo aprovado: a próxima curva escrita no cartão (o OSRM dá os passos) e refazer o trecho quando
ele sai da linha.

**Revisão de dados (produção, só leitura, 24/11):**
- 131 disputas abertas (70 correções e 61 passagens), 62 delas dos últimos 7 dias.
- 100 passagens pendentes com mais de 30 dias.
- 60 pacotes sem chave, nenhum dos últimos 7 dias. Nenhum sem posição.
- 26 `catch {}` em `acoes/` e `servicos/`, que engolem erros. Não revisados um a um.

## Separar como outra porta, no Admin (21/11, dono): na branch `outra-porta`, nada enviado

- **Por quê:** dois clientes no mesmo número (Chico Mendes 100 e 15, Matapoã 42) dividiam a porta, e
  a entrega certa de um virava disputa com a do outro. Separar era um script.
- **Medido em 21/11 (produção, só leitura):** 101 disputas abertas. Em 37, a chave já teve pacotes de
  complementos diferentes e marcas a mais de 100 m uma da outra. São 115 chaves nesse padrão ao
  todo, e só 9 de CEP genérico. "Complemento diferente" conta também "Casa" contra nada: é teto, e
  quantas eram outra porta de verdade só a revisão diz.
- **Feito:** na disputa, "Separar como outra porta" grava a marca do motorista como porta de admin
  na chave do complemento do pacote dele (`chave|complemento`) e apaga a marca dele da chave geral.
  A porta geral não muda. O celular já usava a porta do complemento ao ler a planilha
  (`separarAsConhecidas`): não mudou nada ali. A chave sai de `outraPorta`, que remonta o texto do
  pacote como a planilha monta (`textoDaLinha`, agora uma função só para os dois).
- **Recusa em vez de chute:** sem complemento; com pacotes do motorista naquele número de entradas
  diferentes (ou um sem complemento), porque a marca não diz de qual pacote é; e com o pacote de
  outro endereço-base. Cada recusa diz o motivo.
- **Testado:** 8 de unidade (`outraPorta.test.ts`) e 7 e2e (`outra-porta.spec.ts`, 412×915). O
  fluxo inteiro: o Admin separa, a planilha é lida de novo e a entrada vai para a porta nova, com
  CEP genérico (`rota-e`) e com CEP próprio (`rota-f`). Os testes de unidade falharam antes do
  código existir. Sabotagens: 6 (gravar na chave geral, chave errada, não tirar da disputa, gravar no
  ponto da porta, escolher a primeira entrada, texto sem bairro e CEP), cada uma quebrou o seu teste.
  Print do cartão da disputa a 412×915 conferido. Bateria: tipos, 722 de unidade e 371 de e2e.
  **Não testado** com o banco de verdade.
- **Desfazer:** não tem caminho na tela. O "Procurar um endereço" só marca, e não conferi se a porta do
  complemento aparece com "Apagar" nas listas de marcações. Por enquanto, por script.
- **Fora deste PR:** guardar a marca de origem e listar as separações com "Desfazer" (migração);
  normalizar "qd"/"quadra" e "07"/"7" e regravar as chaves; ligar duas grafias à mesma porta.

## Revisão do app (24/11, dono: "revisar o app todo"): na branch `nao-perder-calado`, nada enviado

- **Consertado:**
  - Com o armazenamento do celular cheio, a rota e a fila deixavam de ser guardadas sem aviso. Agora
    uma faixa vermelha fixa fica no topo enquanto gravar falhar.
  - A fila cheia tirava, ao fim de um envio, a operação seguinte, que nunca tinha ido.
- **Revisado e deixado:** os 26 `catch {}`. Os que tocam dado degradam de propósito e não escondem
  perda.
- **Itens futuros:**
  - A fila relê a si mesma inteira a cada envio: uns 8 s para 3.000 itens.
  - O Admin acumula 131 disputas abertas e 100 passagens pendentes há mais de 30 dias.
  - O cache do app (`rota-v2`) guarda os arquivos de toda versão publicada e cresce a cada uma.
- **Testado:** 1 de unidade e 2 e2e, cada um falhando com o seu conserto desligado, e o teste da auditoria de 20/10 atualizado (ele registrava o "sem aviso"). Bateria:
  723 de unidade e 373 e2e. **Não testado** num celular de verdade com a memória cheia.

## Os pinos do mesmo ponto em V (18/11, print do Luan, pelo dono): publicado em 18/11 (#31, versão `mwmgl3xs`), falta ver no celular

- **O print:** no zoom máximo, a P6 e a P40, no mesmo ponto, ficavam uma em cima da outra, ligadas
  por uma barra em pé. O dono: "ao invés de deixar assim com uma barra reta, vamos deixar em formato
  de V com os dois pinos, pra visualmente saber que é o mesmo lugar".
- **Causa (`logica/pinos.ts`):** o leque abria em círculo em volta do ponto, a partir de cima. Com
  dois pinos, um ia para cima e o outro para baixo, e os traços até cada um viravam uma linha em pé
  atrás deles.
- **Escolha do dono:** entre três formas, mostradas em prints do app com endereços inventados, a 3: o
  V com os pinos inclinados, cada um apontando para o ponto.
- **Conserto:** os pinos do mesmo ponto abrem por cima dele, 60 graus entre um e o seguinte e no
  máximo 120 no V inteiro. Com mais pinos, os braços crescem para eles não se cobrirem. Cada pino
  gira em volta da âncora para apontar o seu ponto, o número continua em pé e o balão vai junto
  para a cabeça do pino. O traço ganhou borda branca. Vale para os dois leques: o das separadas
  (`emLeque`) e o das casas diferentes que se cobrem no zoom máximo (`abrirAsQueSeCobrem`). Neste,
  os pinos vão da esquerda para a direita, como os pontos estão. Antes cada um ia para o lado em que
  o seu ponto estava, e agora estar mais ao norte ou ao sul já não conta. Só o desenho muda: a
  posição gravada é a mesma.
- **Testado:** 6 de unidade novos (`pinos.test.ts`) e 2 e2e (`leque.spec.ts`, 412×915, as 4
  separadas da `rota-e`: todas por cima do ponto, cada uma inclinada para o lado em que está). Um
  de unidade foi reescrito: "cada uma do seu lado" agora olha leste e oeste, e não norte e sul.
  Sabotagens: 4 na regra (círculo, sem ordenar da esquerda para a direita, inclinação ao contrário,
  sem o teto dos 120 graus) e 2 no mapa (círculo, pino sem inclinar), cada uma quebrou o seu teste.
  Bateria: tipos, 714 de unidade e 364 de e2e. Print do build no tamanho do celular conferido.
  **Não testado** num celular de verdade.
- **Limite:** com muitos pinos no mesmo ponto o V cresce. Com 8, os braços têm uns 120 px.
- **Publicado em 18/11:** #31 mergeado às 15:31 pela conta jbjuniorworks-prog. O run da `main`
  (`91b1387`, 714 de unidade e 364 e2e) publicou a versão `mwmgl3xs` (15:32). Os 3 testes de
  `leque.spec.ts` passaram contra o site no ar. Com rota andando, o app só avisa e espera o Atualizar.

## Pino longe do próprio CEP (23/11, dono: "já é a segunda vez, nem um aviso nem nada"): na branch `longe-do-cep`, nada enviado

- **O caso:** o condomínio Mirante Mais Viver (CEP 49089-141, Soledade) veio com o pino da planilha no
  meio da rota do dono, a 14 km da faixa do CEP. O de 16/11 estava a 15 km.
- **Medido e recusado:** mover pelo CEP (com o pino a mais de 10 km, a porta verificada ficou perto do
  pino em 4 de 5 casos); pelo bairro escrito (20 de 35 a 2 km); pelos dois juntos (o pino estava certo
  em 10 de 13 a 8 km); e levar o condomínio para a porta do censo.
- **Feito:** avisar sem mover. Aviso vermelho na rota, borda de dúvida no pino e uma linha na leitura
  da planilha, enquanto a posição for a da planilha. Roda na leitura e na abertura do app, com o censo
  da cidade de cada entrega. No histórico de 62 dias, dispararia em 9 pinos.
- **Testado:** 10 de unidade (um com o censo de verdade) e 6 e2e. 9 sabotagens, cada uma quebrou o seu
  teste. Bateria: 732 de unidade e 377 e2e. Prints a 412×915. **Não testado** num celular de verdade.

## As paradas do topo são os pinos do mapa (18/11, Luan, pelo dono): publicado em 18/11 (#30, versão `mwm7vjw4`), falta ver no celular

- **Pedido:** "Luan quer que as paradas que aparecem pra ele sejam a quantidade de pinos no mapa".
- **Por quê, medido:** na rota dele de 18/11 eram 60 pacotes, 54 entregas, 40 paradas da Shopee e 50
  pontos distintos no mapa. Nove paradas da Shopee estavam em mais de um ponto (a P37, com dois
  endereços a 919 m), e dois pontos tinham mais de uma parada (a P6 e a P40).
- **Decisão do dono:** o pino é o lugar, como o mapa mostra no zoom máximo, e não muda com o zoom. O
  contador substitui o das paradas da Shopee e continua com o nome "paradas".
- **Regra (`pinosDoDia`, `pinos.ts`):** o mesmo endereço a até 150 m, ou a mesma porta pelo nome, é um
  pino. É a regra do "mesmo lugar" que o mapa usa para empilhar, agora uma função só. A separada é
  sempre um pino, mesmo entregue: no mapa, entregue, ela pode cair na pilha das outras, e o total do
  dia encolheria. O pino conta como feito quando tudo dele foi entregue. Sem posição não há pino.
- **Ficou como era:** o contador só aparece na rota de planilha da Shopee; na lista do Meli o lado
  fica vazio. Os rótulos P6, P40 continuam nos pinos.
- **Testado:** 5 de unidade, um por regra, e 2 na tela, em 412×915. Com a `rota-f` e a `rota-g`
  juntas, são 6 entregas, 5 paradas da Shopee e 4 pinos; o topo diz "0/4 paradas". Na `rota-f`, o
  desfazer de uma das três entregas do mesmo pino tira o pino da conta. Cada regra desligada quebrou o
  teste dela. Saíram 3 testes da regra antiga (a P9 de duas planilhas, o pacote sem número de parada
  e as 7 paradas da `rota-a`). Não visto num celular de verdade.
- **Publicado em 18/11:** #29 e #30 mergeados às 11:27 pela conta jbjuniorworks-prog, com o Luan
  (38/60) e o Pedro (32/132) no meio da rota. O run da `main` (`2050014`, 362 e2e) publicou a versão
  `mwm7vjw4` (11:28). Com rota andando, o app só avisa e espera o Atualizar. Os 6 testes das duas
  mudanças passaram contra o site no ar.
- **Depende de `paradas-juntas`:** as duas mexem na mesma linha de `TelaRota.tsx`, e esta nasceu dela.
  Mergear a `paradas-juntas` primeiro.

## O fim da rota "pelas 14h" (24/11, Luan, pelo dono): PR #37

- **Pedido:** "que a primeira entrega tenha uma média de tempo que irá finalizar a rota". Isso já
  existia desde 02/10, o "fim às" do topo, mas em cinza, e ele não via.
- **Medido (produção, só leitura, 127 rotas, 48 do Luan):** na 1ª entrega, a previsão erra uns 21 min
  nas rotas dele (28 min em todas). Com 25% feito, 33 min. Na metade, 18 min. Com 75%, 14 min. A conta
  só pelo ritmo do dia não acerta melhor. As pausas longas é que mais erram.
- **Mudança:** até a metade das entregas, "fim pelas 14h", arredondado para 15 min. Da metade em
  diante, "fim às 13:55". O texto passa a vir forte, na cor do texto. O cálculo não mudou.
- **"Pelas", e não "por volta das":** a primeira versão dizia "fim por volta das 14h" e quebrou a
  linha do topo na CI, onde a fonte é mais larga. Medido depois, com fontes parecidas com a do
  Android: "por volta das" quebra também num celular de 360 px, e "pelas" cabe a 360 e a 412 px.
- **Testado:** 5 de unidade e 3 na tela, a 412×915 com a `rota-d`. Sete sabotagens, cada uma quebrou
  o seu teste: metade com `>`, `floor`, sem arredondar, sempre "pelas", o texto antigo no topo, sem o
  estilo forte e a letra grande que quebra a linha. Bateria: tipos, 727 de unidade e 374 e2e. Não
  visto num celular.

## A P40 escondida na parada juntada (18/11, vídeo do Luan, Rua Tuta 106): publicado em 18/11 (#29, versão `mwm7vjw4`), falta ver no celular

- **O vídeo (antes das 08:13, sem o áudio ouvido):** dois pinos no mesmo ponto, 6 com "P6" e 7 com
  "P40", os dois "Rua Tuta, 106", perto do mesmo restaurante, com o complemento escrito de dois
  jeitos. Os dois têm o aviso vermelho "Na porta da vizinha de mesmo número". Depois ele filma a casa.
  O relato ("não aparecia uma parada, porque estavam juntas") foi lido pelo dono, não pelo áudio.
- **Pelo banco:** a Shopee pôs os dois pacotes em paradas diferentes (P6 e P40). O app juntou os dois
  numa parada do celular. O Luan usou "Separar os pacotes da parada" 2 vezes no dia, cada uma seguida
  de "Entreguei aqui". Entregou os dois às 08:14, a 19 m da porta que o Pedro verificou 8 vezes.
- **Causa (reproduzida com as funções do app):** `chaveEndereco` só olha apto, bloco, casa, sala e
  quadra no complemento. Por isso as duas linhas juntam numa parada (`adicionarDaPlanilha`), que fica
  com o `stop` da primeira. O `stop` da segunda fica só em `itens`. O balão do pino mostra "P6"
  (`Mapa.tsx`, só `x.stop`), o "Próxima · parada 6" também, e a busca por "40" não acha nada. Só o
  contador do topo (`paradasDaShopee`) lê os itens: conta as 2.
- **Dono, 18/11:** "o problema foi não mostrar as duas paradas pro motorista, logo ele não sabia
  exatamente".
- **Feito:** uma regra só, `numerosDaShopee` (`paradasDaShopee.ts`), que o contador também passou a
  usar. O balão do pino mostra "P6+40 ×2". O cartão da próxima diz "paradas 6 e 40". Na lista dos
  pacotes da parada, cada pacote diz a parada dele ("P40 · #60 ·"), só quando há mais de uma. A busca
  acha a parada juntada pela parada ("40") e pelo número no app ("#60") de qualquer pacote dela.
- **Testado:** 2 de unidade na busca e 3 na tela, em 412×915 com a `rota-g.xlsx` (inventada, nova). Cada
  um falhou com a sua parte do conserto desligada. A tela do pino (o cartão "Neste pino") usa a mesma
  lista de pacotes da próxima, mas não tem teste próprio. Bateria completa: 364 de ponta a ponta,
  703 de unidade, tipos e build. Não visto num celular de verdade.
- **Fora do escopo (item futuro):** depois de separar, as duas recebem o aviso vermelho "porta da
  vizinha", embora sejam o mesmo lugar, com porta verificada.

## Portas pedidas pelo Luan com link do Maps (18/11): as três gravadas, a da Rua J a confirmar na porta

- **"Rua ao lado do Restaurante Rei do Guaiamum, 11, Travessa jangata" (Areia Branca, CEP genérico,
  P16, 2 pacotes):** o pino da planilha estava a 692 m do ponto que ele mandou. A "Travessa Jagata" da
  base (OSM) fica a 10 m do ponto, e a Rodovia Ecologista Chico Mendes a 78 m. Gravada porta de admin
  na chave `r|rodovia ecologista chico mendes rua ao lado do restaurante rei do guaiamum|11|areia
  branca|aracaju`. A `posicoes_com` responde confirmado.

- **Maria Leda Brito Reis, 416 (Mosqueiro, CEP genérico):** o pino da planilha estava a 4,1 km do
  ponto que ele mandou. O ponto fica a 9 m da linha da rua na base de ruas (OSM). Gravada porta de
  admin, como o `npm run portas`, na chave `r|rua maria leda brito reis|416|mosqueiro|aracaju`. A
  `posicoes_com` responde confirmado. A entrega ainda estava aberta no celular dele: o pino vai ao
  tocar em Atualizar.
- **Rua J, 35 (Areia Branca):** o link é o lugar "Areia Branca" do Google, o ponto do bairro, não a
  casa. Há uma Rua J a 63 m dele e a 480 m do pino da planilha, então o pino estava mesmo longe.
  Gravada porta de admin no ponto do bairro, a pedido do dono ("pode gravar, ele vai gravar na porta
  depois"), na chave `r|rodovia ecologista chico mendes rua j|35|areia branca|aracaju`. A
  `posicoes_com` responde confirmado.
  - **Para a porta exata:** na porta verificada não há "Entreguei aqui" nem "Arrumar o pino", e a
    porta de admin vence a marca de motorista. O "Entreguei" do Luan na porta, a mais de 30 m deste
    ponto, chega em "Em conferência" como disputa. Lá, "Definir como porta" põe a porta no lugar dele.

## Dois clientes numa porta só: Chico Mendes, 100 (18/11, print do Luan na rota): separado no banco em 18/11, falta ver a próxima planilha

- **O que o print mostrou:** a parada 37 da Shopee tem dois pacotes, o "100, por trás do condomínio
  portal" e o "50A, atrás do condomínio portal". O 50A estava no lugar dele. O 100 estava numa rua
  transversal, a 919 m dali, com "Endereço verificado".
- **Por quê:** o CEP é o 49007-000, o genérico da área. Com CEP terminado em 000, a chave é só
  rua, número e bairro (`chaveLugar`), e o complemento fica fora. A porta verificada do "100" era
  de outro cliente, na rua transversal: 5 pacotes entregues pelo Pedro em 27/10, 30/10 e 07/11,
  sempre com o mesmo complemento. É o mesmo padrão do "Chico Mendes, 67" de 26/10, na mesma rodovia.
- **O que o Luan fez (pelo banco):** tocou em Entreguei no pino verificado (a marca subiu às 09:18:59,
  com GPS a 2 m dele). O print das 09:23 mostra a entrega aberta de novo, então ele desfez depois do
  prazo, e a marca ficou (item 4, "Desfazer retira a passagem"). Às 09:38 ele deixou duas correções a
  919 m, a uns 70 m da porta do 50A, e entregou. As duas nasceram em disputa (030), como devia.
- **A decisão das 10:01:** a conta de admin definiu a porta do "100" no ponto do Luan. O cliente de
  hoje fica certo, mas a chave geral passa a valer para o outro também. O próximo pacote da rua
  transversal vai cair atrás do condomínio, como verificado. Na disputa, o Admin só sabe mover a
  porta de todos ou apagar a marca. Não há saída para "é outro cliente".
- **O que já existe:** ao ler a planilha, `separarAsConhecidas` pergunta à nuvem pela chave com
  complemento também da entrega sozinha. Com porta em `…|100|areia branca|aracaju|por tras do
  condominio portal`, ela chega separada, e a chave geral fica para os outros.
- **Separado em 18/11, 10:12, a pedido do dono ("temos que separar já"), sem código:** duas portas
  de admin, gravadas como o `npm run portas` grava (apaga a correção anterior do admin na chave e
  insere a nova). A chave com complemento ficou no ponto do Luan, e a chave geral voltou à rua
  transversal, no ponto da correção do Pedro de 27/10. A única linha apagada foi a correção de admin
  das 10:01 (id 6190), cujo ponto passou para a chave com complemento. As chaves saíram das funções
  do app (`chaveLugar`, `chaveDaParada`), e a geral bate com a do pacote de hoje. A `posicoes_com`
  responde as duas como confirmadas, pelo admin, cada uma no seu ponto. Os 3 testes de
  `separar.spec.ts` com "chega separada" passaram. Só funciona se o cliente repetir o mesmo
  complemento.
  - **10:13:38:** a conta de admin gravou de novo a porta geral no ponto do condomínio (id 6202), 55 s
    depois. Pelo horário, parece o "Definir como porta" da disputa do Luan, mas o botão não foi
    confirmado. Ficou como está.
  - **10:19, a pedido do dono ("tem que separar as duas"):** porta de admin também na chave com o
    complemento `rua mae alcena casa100`, na rua transversal (id 6206). Os 5 pacotes desse cliente têm o
    mesmo texto e a chave geral de sempre. A `posicoes_com` responde agora: o complemento do condomínio
    no condomínio, o da rua transversal na rua transversal, e a chave geral no condomínio. Os dois
    clientes conhecidos não dependem mais da chave geral, que só vale para um terceiro "100" de outro
    complemento.
  - **Falta:** ver a próxima planilha de cada um chegar separada, cada uma na sua porta.
- **Medido, sem conclusão:** de 4.201 chaves com marca de motorista, 161 têm marcas em dois lugares a
  mais de 150 m. Comparando só o complemento, não dá para separar "cliente diferente" de "condomínio
  com apartamentos diferentes", e o próprio 100 saiu como "mesmo cliente", por causa da marca desfeita
  do Luan. Ainda não se sabe quantos são como este.
- **Para decidir:** se a disputa ganha a saída "é outro cliente", que gravaria a porta pela chave
  com complemento sem mexer na geral. Hoje esse conserto precisa de script.

## O CI que parou a publicação de #20 a #23 (16/11): era o teste, não o app; consertado no teste (#24) e publicado com eles em 16/11

- **O que houve:** depois do merge de #20 a #23, o CI da main falhou em `mapa.spec.ts` ("o toque no
  ponto de um condomínio..."), na tentativa e na repetição, com 92 px entre dois pinos que deviam
  estar juntos. Nada foi publicado; o app no ar continuou `mwicfxnm`.
- **Medido:** a main com um log a mais passou no CI, e tirando um PR por vez também (5 rodadas, em
  branches `diag-*`). No Linux local (Docker, Node 22), passou.
- **A causa, reproduzida:** ao fechar o cartão do pino, a caixa do mapa cresce de 388 para 571 px,
  e só no quadro seguinte o Leaflet sabe e arrasta o mapa 92 px para manter o meio. O teste media o
  pino das que faltam e o da entregue em duas chamadas: caindo o quadro entre elas, saíam 92 px.
  Com o ajuste do mapa atrasado de propósito, o teste antigo com uma pausa entre as medidas deu
  92 px três vezes de três; sem o atraso, passou. Os dois pinos andam sempre juntos.
- **Conserto, só no teste:** os dois saem da mesma leitura, com o mapa do tamanho da caixa e
  parado, e o toque usa essa posição. Sabotado: a entregue desenhada 40 px ao lado falha em "um em
  cima do outro"; a entregue por cima faz o toque abrir a errada; com o mapa atrasado, passa.
- **Não visto:** por que naquela rodada do CI o quadro caiu entre as duas medidas, e nas outras
  não. Máquina mais lenta é o provável, sem prova.
- **Publicado em 16/11 (`ae02959`, versão `mwj2iqwh`, 06:35):** o dono fez o merge do #24 e o CI
  da main passou de primeira (651 de unidade, 337 de ponta a ponta) e publicou #20 a #24 juntos.
  Conferido no endereço publicado: `versao.json` diz `mwj2iqwh`; os textos novos de #21, #22 e
  #23 estão nos arquivos servidos; o do mapa (#20) é igual ao montado aqui da mesma main, fora o
  nome do arquivo principal que ele importa.

## Casas diferentes no zoom máximo (15/11, dono: "as entregas era uma na frente da casa da outra, e os pinos juntaram"): publicado em 16/11 (#20, versão `mwj2iqwh`), falta ver no celular

- **O que se via:** o 426 e o 425 da rota de 15/11, com as portas a 8,1 m, eram um pino só, e o 30 e
  o 32, a 1,8 m, também. O mapa do Admin, que não empilha, mostrava dois.
- **Causa (`logica/pinos.ts`):** pinos a menos de 38 px viram um. No zoom 19, o máximo, isso dá
  uns 11 m, e nenhum zoom separava.
- **Medido no histórico** (114 rotas, 5.566 endereços entregues): 98 rotas com pelo menos um par de
  endereços diferentes a menos de 11,1 m; 441 pares, 162 deles a menos de 2 m; 642 endereços (11,5%)
  presos num pino dividido.
- **Conserto:** no zoom máximo, só junta o mesmo endereço (ou a mesma porta pelo nome). Os de
  endereços diferentes que ainda se cobrem (a menos de 24 px; o pino tem 30) abrem em leque em
  volta do meio deles, cada um do lado onde está, com o traço até o ponto. Só os que faltam. Nos
  zooms menores continua juntando.
- **Testado:** 6 de unidade (`pinos.test.ts`) e 1 e2e (`leque.spec.ts`, 412×915, duas casas a 1,5 m
  marcadas pelo Conferir: um pino no zoom 18, dois no 19, cada um com o seu cartão e o seu Arrumar).
  Sabotagens: 6 na regra e 2 no mapa, cada uma quebrou o seu teste. Prints conferidos nos dois zooms.
  Bateria: tipos, 634 de unidade e 327 de e2e. **Não testado** num celular de verdade.

## Fim da rota e dia seguinte (16/11, dono: "finalizei a última entrega, o app fica nisso mesmo, não finaliza nada; aí temos que resetar a rota?"): na branch `fim-da-rota`, nada enviado

- **Como era:** depois da última entrega, o cartão dizia "Todas as entregas da rota foram feitas!" e
  mais nada. A rota do celular não tinha data, e o dia seguinte começava com a de ontem até alguém
  achar "Resetar a rota" no Mais. A planilha nova lida por cima somava com ela.
- **Escolhas do dono:**
  - No fim da rota, um cartão "Rota finalizada" com o botão "Encerrar a rota".
  - No dia seguinte, a rota de ontem toda feita sai sozinha. Se ficou entrega por fazer, o app
    pergunta, dizendo quantas.
- **Regra (`logica/diaNovo.ts`):**
  - Ler endereços grava o dia, em Aracaju.
  - O dia da rota é o mais novo entre esse e o da última entrega. A rota guardada antes desta versão
    fica com o dia das entregas.
  - Num dia depois desse: toda entregue, limpa; com entrega por fazer (a deixada para depois conta),
    pergunta; sem data nenhuma, não mexe.
  - Ler de novo a mesma planilha no dia seguinte não muda o dia, porque nada entrou.
- **Na tela:**
  - O cartão de fim mostra "Rota finalizada", o dia em uma linha ("43 entregas, das 07:12 às
    14:03") e "Encerrar a rota". Encerrar limpa como o reset, sem a pergunta. O Desfazer fica no
    aviso pelos 10 minutos do backup e volta para a rota.
  - Com entrega deixada para depois, o cartão continua "Sequência concluída", sem o botão.
  - A virada do dia acontece ao abrir o app e ao voltar para ele.
  - A pergunta (laranja) fica no cartão de montar e nos avisos da rota, com "Começar do zero" e
    "Continuar a de 16/11".
- **Testado:**
  - 12 testes de unidade (`diaNovo.test.ts`) e 8 e2e (`fim.spec.ts`, em 412×915, com o relógio do
    teste virando de 16/11 para 17/11).
  - Sabotagens: 11 na regra e 10 na tela, cada uma quebrou o seu teste.
  - O teste achou um defeito: o Desfazer devolvia a rota, mas deixava a tela no começo.
  - Bateria: tipos, 663 testes de unidade e 345 e2e. Com as quatro branches juntas: tipos e 692
    testes de unidade.
  - **Não testado** num celular de verdade.

## Rota que segue a entrega fora da ordem (15/11, dono, na rota: "a rota não se adapta quando faço um pino diferente"): publicado em 15/11 (#18, versão `mwicfxnm`), falta ver no celular

- **Pedido:** entregando outra parada que não a do cartão, o cartão voltava para a pulada, já para
  trás dele. A ordem só mudava com "Refazer a rota", que precisa de rede.
- **Medido antes, na rota dele de 15/11 (só leitura):** 67 pacotes em 46 entregas, mediana de 6 min
  entre elas; 24 portas marcadas na hora da entrega e nenhum pino de parada por entregar mexido. A
  ordem do app fica só no celular: quantas vezes ele saiu dela não dá para medir.
- **Regra (`logica/reorganizar.ts`):** ao montar, a rota guarda os tempos entre as visitas de cada
  área (`tempos`, sem a saída), que já vinham do serviço de ruas e eram jogados fora. Entregue uma
  parada fora do bloco do cartão, o que falta da área é ordenado de novo a partir dela, no celular,
  sem rede. Nada muda quando: era a do cartão ou do mesmo bloco; a ordem nova sai igual; está em
  "Sequência das entregas"; a rota é de antes desta versão; a entregue, ou uma que falta, andou
  mais de 100 m desde a montagem (aí fica o "Refazer a rota" de antes).
- **Na tela (`acoes/reorganizar.ts`):** o aviso da entrega diz "Fora da ordem: a sequência agora
  segue daqui."; o Desfazer da entrega, no aviso ou na lista, devolve a ordem de antes, se nada
  mexeu nela depois. A linha verde da área sai até haver rede, e é pedida de novo a cada entrega e
  quando a rede volta.
- **Limites:** só dentro da área da entrega (outra área com prazo continua na frente); parte do
  ponto medido da entregue, não do GPS; a volta para a saída não é recalculada no total.
- **Testado:** 14 testes de unidade (`reorganizar.test.ts`) e 3 e2e em 412×915
  (`reorganizar.spec.ts`). Sabotagens: 12 na regra e 5 na tela, cada uma quebrou o seu teste; o
  teste da linha passava sem o aviso de rede de volta (o `setOffline` não barra o que o próprio
  teste responde) e foi corrigido. Medido: 4 a 8 ms para 60 visitas no computador, uns 31 mil
  caracteres a mais na memória do celular. Bateria: tipos, 628 de unidade e 325 de e2e. **Não
  testado** num celular de verdade.
- **Para depois:** com rede, refazer sozinho quando muda o pino de uma parada por entregar (15/11,
  item 3 da proposta; 0 casos na rota dele) e contar, sem endereço, quantas entregas saem da ordem.

## Rota que se refaz quando um pino anda demais (15/11, dono: "quando mudamos pinos, ela reage?"): publicado em 16/11 (#21, versão `mwj2iqwh`), falta ver no celular

- **Medido antes, no histórico** (111 dias de rota): em 26, um pino de parada por entregar andou mais
  de 100 m pelo menos 10 min antes da entrega dela (54 casos). Os pinos verificados que chegam da
  nuvem no meio do dia não entram nessa conta.
- **Regra (`logica/reorganizar.ts`):** `andouDemais` quando uma parada da ordem, por entregar e não
  adiada, está a mais de 100 m do ponto medido na montagem (o mesmo limite que desliga a
  reorganização da entrega fora da ordem); não vale em "Sequência das entregas" nem em rota sem os
  tempos. `pontoDePartida`: o GPS, se é de até 2 min e ±100 m; senão, a última entrega.
- **No app (`acoes/reorganizar.ts`):** 10 s depois da última mudança de pino, com rede, ela se refaz
  sozinha, uma vez só por leva de pinos. Sem rede não tenta, e tenta quando a rede volta. Sem
  resposta do serviço de ruas, fica a de antes. Aviso "Um pino mudou de lugar, e a rota foi
  refeita." com Desfazer; desfeita, aquela rota não é refeita sozinha de novo. Não muda de tela nem
  o enquadramento.
- **Testado:** 11 de unidade e 3 e2e (`refazer-sozinha.spec.ts`, 412×915, serviço de ruas de mentira,
  pinos movidos pelo Arrumar). Sabotagens: 8 na regra e 6 no app, cada uma quebrou o seu teste; o
  teste da espera passava sem ela na primeira versão e foi corrigido. Bateria: tipos, 639 de unidade e 329 de e2e.
  **Não testado** num celular de verdade.
- Cobre o "para depois" da seção "Rota que segue a entrega fora da ordem", menos contar as entregas
  fora da ordem.

## Conferir romaneio (16/11, dono: "identificar já os que estão fora de rota pra avisar aos analistas enquanto pegamos a rota logo cedo"): na branch `conferir-romaneio`, nada enviado

- **O romaneio:** a planilha do galpão inteiro, uma linha por pacote, só com o bairro e a gaiola
  ("Neighborhood", "Corridor Cage"). Não tem código de pacote, endereço nem cidade. Os números do
  galpão ficam fora daqui: o repositório é público.
- **Medido em 16/11:** a rota do dono batia com uma gaiola (60 dos 65 pacotes) e a do Pedro com
  outra (os 77 da gaiola, mais 6). Os sem número de parada, 6 em cada rota, eram justamente os que não
  estavam na gaiola: vieram de outras. Do bairro principal do dono, 2 estavam numa gaiola a 13 km do
  bairro, 2 noutra a 16 km e 2 noutra a 3 km.
- **Regra (`logica/romaneio.ts`):** o núcleo de cada gaiola são os bairros com pelo menos 10% dos
  pacotes dela. O meio de cada bairro é a mediana das portas do censo das quatro cidades. O bairro
  com até 3 pacotes na gaiola, a mais de 5 km de todo bairro do núcleo, entra na lista, com as
  gaiolas onde ele é do núcleo. O nome que existe em duas cidades do censo, com os meios a mais de
  3 km, fica com os dois lugares e vale o mais perto da gaiola: na dúvida, não acusa. A gaiola sem
  núcleo de lugar certo conta inteira como sem conferir.
- **Na tela (Mais, "Conferir romaneio", para todos):** escolhe a planilha e vê os de fora na sua
  gaiola, os da sua área parados em outras gaiolas e o galpão inteiro. Cada lista tem um botão que
  copia o texto para o WhatsApp dos analistas. A gaiola digitada fica no celular. Sem o censo de uma
  das cidades (sem sinal na primeira vez), a tela diz isso. Nada vai para a nuvem; o toque é
  contado ("romaneio", "romaneio-copiar").
- **Limites:**
  - O bairro é o que o cliente escreveu. No histórico, a porta verificada fica a mais de 5 km do
    meio do bairro escrito em 1,7% de 3.887 entregas.
  - Na gaiola do dono, em 16/11, um pacote sai na lista a 16 km, com o pino da planilha dentro da rota. Ali
    quem estava certo era o endereço: o pacote não foi entregue, e o pino foi levado para o CEP
    escrito. A lista acertou.
  - Os 2 que estavam a 3 km ficam de fora.
  - Sem código de pacote, o analista acha o pacote na gaiola pelo bairro. Um romaneio com o código
    e o CEP, ou a coordenada, permitiria conferir pacote por pacote.
- **Testado:**
  - 18 testes de unidade (`romaneio.test.ts`) e 6 e2e (`romaneio.spec.ts`, em 412×915, com um
    romaneio inventado sobre bairros do censo).
  - Sabotagens: 13 na regra e 9 na tela, cada uma quebrou o seu teste. Três testes não guardavam e
    foram corrigidos. O teste do núcleo ambíguo achou um defeito: os pacotes do núcleo não contavam
    como sem conferir.
  - Bateria: tipos, 669 testes de unidade e 343 e2e.
  - No romaneio real de 16/11, fora do git: uns 0,3% dos pacotes na lista e 6,5% sem conferir. Da
    gaiola do dono, a lista acha os 4 que estavam a 13 e 16 km.
  - **Não testado** num celular de verdade nem com o romaneio de outro dia.

## Som perto do pino (15/11, dono, na rota: "um barulho pra quando chegar perto de um pino"): publicado em 15/11 (#17, versão `mwhtsvge`), falta ouvir no celular

- **Pedido:** indo para uma entrega, ele passa na porta de outra sem ver, olhando a rua ou o outro
  celular.
- **Medido antes, no histórico** (111 rotas, 5.566 paradas; a posição de cada uma é o GPS da
  passagem, senão o pino da planilha): com 40 m, 6,7% das paradas foram entregues depois de o
  motorista já ter parado a menos de 40 m delas, em outra entrega, e ido embora; 14,3% ficaram a
  menos de 40 m da linha reta entre duas entregas anteriores. O histórico não separa distração de
  escolha de ordem. Tocando uma vez por parada, seriam uns 49 toques numa rota de 50.
- **Regra (`logica/aviso.ts`):** a menos de 40 m de uma parada por entregar, com o GPS a ±40 m ou
  melhor, toca uma vez: dois bipes e vibração (`servicos/som.ts`), um toque só por leitura do GPS,
  por mais paradas que sejam. A mesma parada só toca de novo depois de ele se afastar 100 m.
  Entregue e pino em dúvida (os de Conferir) não tocam. Ligado de começo; "Desligar o som perto do
  pino" no Mais, por celular.
- **Limites:** a especificação da localização só entrega posição com a página visível: com a tela
  apagada ou outro app por cima, não toca. Antes do primeiro toque na tela desde que o app abriu,
  o navegador não deixa tocar nem vibrar.
- **Testado:** 10 testes de unidade (`logica/aviso.test.ts`) e 2 e2e (`aviso.spec.ts`), que escutam
  a vibração e os bipes pedidos ao aparelho. Sabotagens: sem a chamada no GPS, sem o desligar, sem
  a memória entre leituras, sem o rearmar, sem tirar entregue, dúvida e GPS impreciso; cada uma
  quebrou o seu teste. Bateria: tipos, 614 de unidade e 322 de e2e. **Não testado** num celular de
  verdade: o volume no trânsito e de capacete é o que falta ver.
- **Para depois:** manter a tela acesa com o app aberto (Wake Lock), para o aviso não parar quando
  a tela apaga sozinha. É outra frente.

## Paradas da Shopee no topo (17/11, Luan, pelo dono: "ele quer as paradas, não os verificados"): na branch `paradas-no-topo`, nada enviado

- **O que se via:** na rota de condomínios do Luan de 17/11, o topo dizia "45 de 81 entregas" e
  "28/81 verificados". As 81 são paradas do celular, uma por apartamento; na planilha eram 117
  pacotes em 13 paradas da Shopee, as P1 a P13 dos balões do mapa.
- **Escolha do dono:** as paradas no lugar dos verificados; o "N de M entregas" fica.
- **Mudança:** ao lado da barra, "N/M paradas" em vez de "N/M verificados". Regra em
  `logica/paradasDaShopee.ts`:
  - a parada da Shopee só conta feita com tudo o que é dela entregue;
  - a P9 de uma planilha não é a P9 de outra;
  - o pacote sem número de parada não conta;
  - sem planilha da Shopee (a lista do Meli), o lado da barra fica vazio.
- **Os verificados continuam** no cartão de montar a rota e em "Minhas portas verificadas" (Mais e
  cartão do fim). A marca de porta verificada continua chegando às entregues, ao abrir, ao voltar e
  a cada 3 min. Durante a rota, ela não aparece mais em lugar nenhum: só o cartão de montar a conta.
- **Testado:**
  - 6 testes de unidade e 5 e2e (`paradas-topo.spec.ts`, 412×915). Os 3 e2e do topo antigo
    (`minhas-portas.spec.ts`) passaram a ler a marca guardada no celular.
  - Sabotagens: 4 na regra e 5 na tela, cada uma quebrou o seu teste. Print conferido.
  - **Não testado** num celular de verdade.
- **Para depois:** a consulta de 3 em 3 min só serve agora ao cartão de montar; ver se ainda vale.

## Minhas portas verificadas e o "13/45" do topo (15/11, Luan, pelo dono: "aquela lista de verificados aparecendo pra eles também"): publicado em 16/11 (#22, versão `mwj2iqwh`), falta ver no celular; em 17/11 o topo passou a contar as paradas da Shopee (seção acima)

- **Escolha do dono:** cada motorista vê só os números dele.
- **Tela dos 14 dias (`TelaVerificadas.tsx`):** no Mais e no cartão de fim da rota. O total dos
  últimos 14 dias (a janela do Admin) e cada rota, a mais nova primeiro, com "Por que algum não
  verificou?" nas palavras do motorista. A conta é a de cada rota do Admin (`porQueNaoVerificou`),
  somada (`minhasPortas`); um teste confere que bate com o "Portas verificadas por motorista".
  O banco já limita o motorista às próprias rotas, mas abre todas para quem administra: a consulta
  (`servicos/verificadas.ts`) filtra pela conta aberta. Sem migração.
- **Na tela dos pinos, "N/M verificados"** ao lado da barra das entregas (o dono: "o que eles forem
  verificando, só mostra 13/45"; preferiu isso a um atalho no fim da lista). Conta o pino
  verificado e a entregue cuja porta a nuvem verificou depois: entregue, o pino não recebia mais o
  "confirmado" (`aplicarCompartilhadas` pula as entregues), então a entregue ganhou
  `portaVerificada`. A pergunta à nuvem (`conferirVerificadas`) é ao abrir, ao voltar para o app e
  a cada 3 min, no máximo uma vez por minuto; a porta do "Entreguei aqui" sobe 10 min depois, e o
  número acompanha com esse atraso. Desfeita a entrega, sai da conta.
- **Testado:** 6 de unidade e 6 e2e (`minhas-portas.spec.ts`, 412×915: conta de motorista e de
  administrador com a rota de outro na nuvem simulada; o atalho do fim; o topo subindo ao voltar,
  ao abrir e pelo relógio do teste, e descendo ao desfazer). Sabotagens: 6 nas regras e 10 na
  tela, cada uma quebrou o seu teste. Prints conferidos. Bateria: tipos, 634 de unidade e 332 de
  e2e. **Não testado** num celular de verdade nem com a nuvem de verdade.

## Aviso dos pacotes fora da gaiola (16/11, dono: "um aviso em vermelho avisando que 3 pacotes não estão na sua gaiola"): na branch `aviso-fora-da-gaiola`, nada enviado

- **Medido em 16/11:** pelo romaneio do galpão, os 6 pacotes sem número de parada da rota do dono e
  os 6 da do Pedro eram exatamente os que não estavam na gaiola de cada um. Estavam em gaiolas a até
  16 km. No histórico, 162 das 193 rotas de planilha têm pacote sem número, em geral 3 por rota, e
  todos com código de pacote. Em 152 rotas eles são até 10% da planilha; 9 rotas vieram com a
  planilha inteira sem sequência, e só uma ficou no meio (entre 10% e 30%).
- **Regra (`logica/gaiola.ts`):** por planilha (AT), os pacotes com código e sem sequência nem
  número de parada, fora os entregues. Com mais de 30% assim, é a planilha que veio sem sequência, e
  não avisa. O pacote com número de parada, mesmo sem sequência, não avisa.
- **Na tela (`AvisoGaiola.tsx`):** aviso vermelho no cartão de montar a rota e no alto dos avisos
  da rota montada. "Ver" mostra o código, o bairro e o endereço. "Copiar para os analistas" leva o
  código e o bairro. "Já peguei" esconde o aviso para aqueles pacotes, e um pacote sem número de uma
  planilha lida depois volta a avisar. Com o aviso aberto, os botões de montar descem para a borda
  de baixo em 412×915.
- **Testado:**
  - 11 testes de unidade (`gaiola.test.ts`) e 5 e2e (`gaiola.spec.ts`, em 412×915, com a
    rota-c, que tem um pacote sem número, e a rota-d, que não tem).
  - Sabotagens: 10 na regra e 6 na tela, cada uma quebrou o seu teste.
  - Bateria: tipos, 662 testes de unidade e 342 e2e.
  - **Não testado** num celular de verdade. O "sem número = fora da gaiola" foi visto em 2 rotas
    de um dia (12 de 12 pacotes).
- **Para depois:** com o romaneio lido (branch `conferir-romaneio`), dizer em que gaiola o bairro
  de cada um aparece fora do lugar.

## Topo que conta o dia (15/11, foto do dono na rota: "0 de 15 entregas" com 67 pacotes entregues): publicado em 15/11 (#19, versão `mwicfxnm`)

- **Causa:** o topo contava só as paradas da ordem da rota, e montar a rota só leva as que faltam.
  Refeita no meio do dia, o que foi feito antes sumia da contagem e da barra. No código, é o único
  caminho para zero feitas com entregas feitas.
- **Conserto (`TelaRota.tsx`):** o topo conta as paradas do dia no celular, feitas sobre todas.
- **Testado:** e2e novo em `rota.spec.ts` (duas entregas na rota-a e Refazer): sem o conserto, "0 de
  8 entregas"; com ele, "2 de 10". Bateria: tipos, 614 de unidade e 323 de e2e. **Não testado** num celular de verdade.

## Rua errada e o Waze (15/11, dono: "entrou na rua errada, atualiza a rota?"): contagem publicada em 16/11 (#23, versão `mwj2iqwh`), falta ler o uso no Admin

- **Hoje:** o caminho rua a rua é do Waze e do Google Maps, que refazem sozinhos; a linha verde do
  nosso mapa é desenhada na montagem e não acompanha o desvio. A ordem das paradas é nossa, e a
  entrega fora da ordem já reorganiza o resto (#18).
- **Escolha do dono: medir primeiro.** Os links de navegação passam a contar o toque no uso dos
  botões ("waze", "maps", "maps-varios"), sem endereço. Redesenhar o trecho de onde ele está até a
  próxima parada só vale se eles seguem a nossa linha, e custa pedidos ao serviço de rotas gratuito
  (não comercial, um por segundo).
- **Testado:** 1 e2e em `uso.spec.ts`; tirar a contagem de cada um dos 6 links quebrou o teste.
  Bateria: tipos, 628 de unidade e 327 de e2e.
- **Próximo:** com alguns dias de contagem, olhar no Admin ("Uso dos botões do cartão") quanto o
  Waze e o Maps são usados por entrega, e decidir.

## Pino longe do balão depois da pinça (14/11, vídeos do dono): publicado em 14/11 (#15, versão `mwh3iuya`), falta ver num Android

- **O que se via:** no zoom máximo, a pinça estica o mapa além dele e, ao soltar, o mapa volta. Os
  balões ("P13 ×5") voltavam para o lugar e os pinos ficavam onde estavam no meio da pinça, longe
  da entrega, até a próxima mexida; às vezes o mapa piscava cinza só com o balão. É o "só o balão
  P9 ×3" de 16/10, que tinha ficado sem reproduzir.
- **Causa, no Leaflet 1.9.4:** quando a volta termina na vista de antes, a animação acaba por um
  atalho (o `zoomanim` da camada de animação chama o fim antes de marcar que o zoom mudou), e o
  aviso de zoom não chega aos marcadores. Os nossos pinos não acompanham a animação
  (`markerZoomAnimation: false`, de 21/09, para o mapa pesar menos) e dependem desse aviso.
- **Conserto:** no fim de todo zoom, cada marcador é reposto no seu ponto (`Mapa.tsx`).
- **Testado:** 2 testes novos em `mapa.spec.ts`, com pinça de dedos de verdade (CDP) em 412×915,
  com o mapa solto (rota-d, três pinças seguidas) e seguindo. Sem o conserto, 80 de 80 e 9 pinos
  fora do ponto; com ele, nenhum, três vezes cada. Bateria: tipos, 599 de unidade e 319 de e2e.
  **Não testado** num Android de verdade.
- **"Separar totalmente":** o "#11+2" do vídeo eram 3 pacotes da mesma casa (P4): o pino é um só
  de propósito, e o Separar existe para quando não são. Na rota do dono de 14/11, só 2 pares de
  endereços diferentes ficam a menos de 12 m: aumentar o zoom máximo além do 19, com o mapa
  borrado, não se justifica agora.

## Link do cliente sem posição (12/11, Luan): publicado do #8 ao #11, 032 rodada; #12 em revisão

- **Estado (12/11, noite):**
  - Publicados, cada um conferido na execução do publicar, no `versao.json` e com o
    `colar-link.spec.ts` contra o endereço publicado: #8, o aviso novo (`mwdxigwe`); #9, com a rota
    aberta o Compartilhar nunca cria parada (`mwdyc6ot`); #10, sem entrega por fazer nada vira
    parada e linha só com link nunca vira parada; #11, o arquivo da 032 (`mwe6t21g`).
  - **032 rodada pelo dono** no SQL Editor e conferida por ele: o link do conjunto, que dava erro,
    voltou com a posição. A extensão de produção **segue** o salto do link curto (status 200 com um
    Location): o registro de 28/10, abaixo, estava errado. A função lê o primeiro destino nos dois
    casos.
  - **#12 aberto:** a localização compartilhada sem rota fica guardada e vira a pergunta "É de qual
    entrega?" quando a rota entra (dono: "o link se perdeu" ao carregar a planilha).
- **Medido no celular do dono (12/11):**
  - O WhatsApp do Android não deixa copiar nem compartilhar a mensagem de localização, só
    encaminhar para outra conversa. Tocar nela abre o Maps direto.
  - O Maps, ao abrir uma localização, oferece o lugar do Google que estiver naquele ponto (no
    endereço do dono há uma loja cadastrada). Escolhido o lugar, o Compartilhar manda o link dele, não
    o ponto do cliente, e o texto é o nome do lugar e o link curto, sem endereço e sem graus. O dono
    corrigiu: o Maps não troca sozinho.
  - Uma "localização atual" mandada pelo dono a ele mesmo, aberta nos dois aparelhos (12/11): no PC,
    o link do WhatsApp traz os graus do ponto (`q=`) e o app lê. No celular, o Compartilhar do Maps
    deu um link curto que leva, num salto, ao endereço mais perto do ponto, já com `!3d…!4d…`, e o
    app lê. A posição é a do endereço, a 10 m do ponto do PC. Aberto daqui como o banco abre, não
    pelo banco.
  - No WhatsApp, o cliente pode mandar a localização atual ou escolher um "local próximo". O
    conjunto e o bar dos links de hoje são lugares do Google: escolhidos pelo cliente na lista do
    WhatsApp ou por quem abriu no Maps; não confirmado qual.
  - A posição que o Google tem do lugar não é a porta: 15 m e 128 m das marcas de GPS de entrega. A
    entrega do conjunto ficou verificada pelo "Entreguei aqui" do Luan, na marca dele.
- **Ainda aberto:** tocar e segurar no pino vermelho do Maps mostra os números? Se mostrar, é o
  caminho do ponto exato no celular; o Compartilhar dá o endereço mais perto.

- **O que aconteceu:** duas localizações que clientes mandaram pelo WhatsApp. Ele abriu no Maps,
  compartilhou, colou o link curto, e veio "Não consegui tirar a posição desse link do Maps". Os
  links longos dos mesmos lugares, que o dono mandou depois, a leitura do app entende.
  A pedido do dono, as duas portas foram gravadas como correção do admin em 12/11 (5533 e 5534),
  e o `posicoes_com` devolveu as duas como confirmadas.
- **Medido (12/11):** os quatro links curtos de rota que estavam nas conversas, abertos um salto
  só, como o banco abre. Os dois de comércio levam a `!3d…!4d…` e o app lê. Os dois de endereço de
  casa levam só o endereço e o código do lugar no Google; seguindo até a página final, também não
  há posição, só um centro de mapa genérico, o mesmo nos dois. O banco não tem de onde tirar.
- **Não medido na hora:** os links curtos do Luan, e o texto inteiro que o Compartilhar do Maps
  manda para uma localização recebida no WhatsApp. Medido depois, no celular do dono: nome do lugar
  e link curto (ver "Estado", acima).
- **Feito na branch:** o aviso do link curto sem posição passa a ensinar o mesmo caminho do longo
  sem posição (texto aprovado pelo dono). Os dois testes do aviso falharam com o texto antigo e
  passam com o novo; o do cartão da próxima também confere que o endereço da parada não muda.
  578 de unidade, 310 ponta a ponta, tipos.
- **Para depois:** o "toque aqui no mapa" do aviso só serve na faixa do Arrumar o pino. Quando o
  aviso sai do cartão da próxima ou do Compartilhar, não há mapa armado para tocar. Já era assim.
- **Outro defeito, parada nova pelo Compartilhar (mesma rota, 14:33):** apareceu uma parada que a
  planilha do dia (102 pacotes) não tem, com outro número e outro bairro da mesma rua de uma
  entrega dele, pino "Rua certa, número aproximado". O provável: ele compartilhou do Maps a
  localização do cliente, o Maps mandou junto o nome que dá ao ponto, e com endereço no texto o
  app segue o caminho de sempre: endereço que não bate com nenhuma parada vira parada nova. Sem
  endereço, o app já pergunta "É de qual entrega?". Não comprovado: o app não registra o
  Compartilhar nem marca a parada criada assim.
  - **Consertado na branch `compartilhar-sem-parada-nova`** (publicado no #9). Dono:
    "aparecendo outro pino quando só queria arrumar uma localização". Com a rota aberta, um texto
    com um endereço só e link do mapa (ou a posição) é localização: o endereço da entrega leva o
    pino dela direto, mesma rua e número; outro endereço abre "É de qual entrega?"; link sem posição
    dá o aviso. Nunca parada nova. Sem rota aberta, e lista de endereços, segue como era. Quem
    acrescentava entrega pelo Compartilhar do Maps com a rota aberta passa a usar o Adicionar (o
    dono aceitou a troca). 4 testes ponta a ponta e 9 de unidade; os três casos falharam antes do
    conserto ("1 parada(s) nova(s)"), e cinco sabotagens quebraram cada uma o seu teste.
    Não medido: o texto exato que o Compartilhar do Maps manda; o teste usa endereço e link curto
    em linhas separadas.
- **WhatsApp direto para o app:** `geo` está na lista de esquemas que um app da web pode pedir
  para abrir, mas não achei confirmação de que o Chrome do Android registra o app instalado para
  isso. Medir num celular antes de construir.

## Endereço sem número com referência (14/11, rota da Shopee do dono): publicado em 14/11 (#16, versão `mwh3iuya`)

- **O caso:** dos 55 endereços da rota, 53 verificaram; os 2 que não verificaram são os sem número
  ("próximo ao…", "em frente ao…"). Sem número e sem "S/N", não havia chave: o "Entreguei aqui"
  dizia "a porta vale só para hoje", nada subia, e a rota seguinte trazia o pino da planilha. O
  dono: "não posso perder a posição".
- **Medido no histórico (14/11, só leitura, scripts na pasta privada):** 10.174 entregas feitas, 30
  sem chave; 19 sem número, todas com CEP e com referência. São 13 endereços; 3 voltaram em outro
  dia (9 pacotes), cada um com mais de um motorista, e o pino caiu no mesmo lugar (2 a até 30 m, 1
  a até 100 m). Nenhum sinal de dois clientes com o mesmo texto em lugares diferentes.
- **Regra (`chaveLugar`):** sem número nem S/N, a referência (o complemento, sem bairro e cidade)
  vai no lugar do número: `CEP|sn <referência>`, ou `r|rua|sn <referência>|bairro|cidade`. Sem
  referência, continua sem chave: a rua inteira viraria uma porta só. O espaço depois do "sn" não
  deixa a chave parecer uma separada do S/N do mesmo CEP (`chave|complemento`). Chave nova onde
  não havia: nada gravado muda. O Admin lê "CEP …, S/N, <referência>" (`textoDaChave`).
- **Testado:** 4 de unidade novos na chave, e 2 antigos (a casa do condomínio e o "Nr") passaram a
  afirmar a referência, nunca a porta 3; 1 da leitura da chave no Admin; 1 e2e: o "Entreguei aqui"
  manda a passagem com a chave nova e, na rota seguinte, o pino chega onde ele entregou. Dois e2e
  antigos trocaram "Casa Azul" por uma linha sem referência, para continuar provando o aviso de
  quem fica sem chave. Sabotagens: sem a regra, 5 de unidade (3 novos e os 2 ajustados) e o e2e
  falham; com chave para todo sem número, 4 falham, entre eles o novo "sem referência continua sem
  chave"; com "|" no lugar do espaço, 4 falham. Bateria: tipos, 604 de unidade e 318 de e2e.
- **Não medido:** a linha sem número da leitura de print ou gravação do Meli não sobe pacote, e
  ficou fora da conta. A ferramenta `npm run portas` recebe o número já separado e não grava porta
  de endereço sem número.
- **Depois de publicar:** a da rodovia (#41) deixou em `lugares` a posição marcada na entrega, a
  25 m do pino da planilha; gravar como marcação do admin com a chave nova precisa do sim do dono.
  A da travessa (#16) não deixou nada na nuvem: só se a rota entregue ainda estiver num celular.

## Migrações nos arquivos de rodar tudo (13/11, plano aprovado pelo dono): publicado em 13/11 (#14, versão `mwefyx9o`)

- **Medido:** a 011 está inteira no `000_rodar_tudo.sql`, igual ao arquivo, mas sem a linha de
  marca: ficou dentro da seção da 010. Nada a rodar no Supabase por isso. A 016 no `000` não tinha
  a primeira linha do comentário. Da 006 em diante, o resto é igual ao arquivo nos dois
  combinados. Da 001 à 005 os combinados trazem a versão reescrita para rodar de novo, igual nos
  dois. A 031 antes da 030 é a ordem em que rodaram (09/11), não erro.
- **Feito:** a marca da 011 e a linha da 016 no `000`, só comentário. `app/src/logica/migracoes.test.ts`,
  7 testes: cada migração uma vez em cada combinado (a 001 e a 002 fora do `000`, que nasceu em
  20/09 com o que faltava rodar), a mesma ordem nos dois, a ordem dos números fora os pares
  explicados, a seção igual ao arquivo da 006 em diante em cada combinado, e as reescritas iguais
  nos dois. Sem a correção falharam 3; cada um dos 7 falhou em uma sabotagem. 596 de unidade, 317
  de ponta a ponta, tipos, build.
- **Migração nova daqui em diante:** no fim dos dois combinados, com a linha
  `-- ===== 0NN_nome.sql =====` antes. Fora da ordem dos números (a 029, quando entrar), o par vai
  para `FORA_DA_ORDEM` no teste, com o motivo.
- **Para depois:** provar num Postgres local que o `000` roda duas vezes seguidas sem erro, junto
  com a suíte de permissões.

## Pino entregue por cima das que faltam (10/11, vídeo do Luan): branch `pino-pendente-por-cima` enviada, PR esperando merge

- **Era:** num condomínio (11 pacotes no mesmo ponto), ele deu baixa numa entrega fora de ordem (a
  #5, com a #1 por fazer). O pino dela, entregue, saía por último na ordem da rota e ficava em cima
  do pino das que faltavam. Todo toque abria a entregue, com ou sem o seguir; aproximar não separa
  dois pinos no mesmo lugar. Áudio: "dar prioridade a quem não deu baixa na hora de apertar em cima".
- **Agora:** entregue e adiada são desenhadas por baixo das que faltam (`Mapa.tsx`, `POR_BAIXO`).
  Continuam tocáveis onde não há outro pino em cima.
- **Teste:** condomínio de 4 entregas, rota montada, baixa na última da ordem, toque no ponto com o
  mouse (quem está por cima recebe): falhou antes (abria o Apto entregue), passa depois. Tipos; 578
  de unidade; build; 310 de ponta a ponta. A troca da camada num pino que já existe e muda de estado
  (`setZIndexOffset`) não tem teste próprio: não achei um caminho em que a mesma pilha mude de
  estado em cima de outra. Não testado num celular de verdade.
- **Passada no navegador (fora da suíte):** 412×915, toque de dedo, `rota-d.xlsx` mais 6 aptos
  fictícios no mesmo ponto, sem GPS e com GPS no condomínio e o seguir ligado. Nas duas: o toque no
  ponto abre só as que faltam; entregue sozinha ainda abre com Desfazer; a entregue escondida embaixo
  se alcança pela Lista, em "N entregue(s)"; Desfazer devolve ela ao pino; "Escolher pinos para o
  Maps" escolhe o das que faltam.
- **Efeito colateral conhecido:** o "S" e o "F" (camada 0) agora ficam por cima de uma entregue no
  mesmo ponto. Só importa se a saída ou a chegada cair exatamente numa entrega; não testado.
- **Falta:** merge e publicar, com o dono.

## O "Esperando você" do Admin (08/11, print do dono: "tem 1 pra conferir, mas não consigo clicar pra ver"): na branch `admin-organizado`, nada enviado

- **Era:** o cartão "Esperando você" somava decisões, paradas sem local e rotas para conferir, e a linha embaixo contava só as decisões: "1" no cartão e "Nada esperando você" na linha. O cartão não levava a lugar nenhum, e a rota para conferir só tinha "Apagar rota".
- **Agora:** o cartão e a linha contam o mesmo e dizem as partes. O número leva ao bloco das pendências, e cada parte abre e rola até a sua seção. A rota para conferir ganhou "Ver no mapa" (pinos laranja, com a conta e o endereço) e diz o que o nome do arquivo tem, se há hoje uma rota com o mesmo nome de arquivo na conta correspondente, e que a comparação é só pelo nome. Com o primeiro nome de dois motoristas, diz que não dá para saber de qual é e não procura. "Precisa de você" vazio e "Marcadas pelos motoristas" começam fechados.
- **Fonte em erro:** o painel do dia ou "Em conferência" que não carregou não vira zero. O cartão mostra "N+" ou "?", e o resumo diz o que não foi contado. A leitura das rotas em erro deixava a tela em "Contando…" para sempre; consertado.
- **Testes:** 18 de ponta a ponta novos, em 412×915 e 1280×900, e 5 de unidade, com cada parte sabotada. Bateria: 566 de unidade e 312 de ponta a ponta. Revisão visual pelas capturas, com fundo de mapa cinza; não testado num celular de verdade.
- **Fora, para outra rodada:**
  - o selo do "Mais" conta só decisões e marcações em conferência (no print, 0 com o cartão em 1);
  - com o painel do dia em erro, os outros três números do dia ficam em "…".

## Pino comercial (07/11, Luan; dono: "tem que ser compartilhado"): publicado em 08/11, falta ver a marca de um motorista no celular de outro

- **Medido antes:** as 91 planilhas de 18/09 a 07/11 têm as mesmas 10 colunas da Shopee e nenhuma
  diz comércio ou horário. Pista no texto do endereço (loja, sala, mercado...) em 5,7% dos endereços,
  sem conferir quantas são comércio de verdade: não serve para marcar sozinho.
- **O que entra:**
  - botão "Comercial" no alto de cada endereço do cartão do pino, com a marca guardada no celular;
  - pino quadrado, mantendo a cor da área e os outros estados;
  - a marca vai para a nuvem, que a 031 guarda por endereço e motorista: cada um tira a sua e o
    admin tira todas;
  - o "comercial" que o leitor do Meli acha só muda o pino naquele celular.
- **Fila:** guarda o último desejo por endereço, à parte da fila do motorista. Sem a tabela no
  servidor (031 não rodada, ou desligada), a marca espera, e a entrega e a passagem saem.
- **Troca de conta e respostas atrasadas** (revisão de 07/11):
  - o envio do comercial confere a sessão antes de cada pedido e depois de cada espera. Com a sessão
    trocada, o pedido que já saiu termina, mas a resposta não mexe na fila, e o resto não sai por
    aquele cliente;
  - a sessão é a entrada, não só a conta: o `session_id` do token (muda a cada entrada, não muda
    quando o token é renovado; conferido no Supabase local) e uma contagem de entradas e saídas do
    app. Assim o cliente de A não volta a valer em A → B → A nem quando A sai e entra de novo;
  - o pedido leva o token da sessão que o criou;
  - a consulta das marcas descarta a resposta se a conta trocou ou o estado inteiro foi trocado
    (outra conta, "Resetar a rota", desfazer o reset);
  - o endereço tocado durante a consulta fica como ele deixou, por uma revisão por endereço.
- **Desligar sem apagar:** bloco no fim da 031, que leva a tabela e a função para o esquema
  `desligado`, fora da API. O app vê "tabela ausente" e guarda os toques. Rodar a 031 de novo religa,
  com as marcas. Só um `revoke` não serve: o servidor responde "permissão negada", e o app descarta o
  toque como recusado (medido no Supabase local). A remoção definitiva é outro bloco, destrutivo,
  sem execução autorizada. Que a API não mostra o esquema `desligado` foi conferido só no Supabase
  local; no projeto de verdade, conferir as "Exposed schemas" antes de desligar.
- **As duas tabelas ao mesmo tempo** (`public.comerciais` e `desligado.comerciais`): a 031 para com
  erro antes de mudar qualquer coisa, sem juntar nem escolher. Testado no Supabase local pelo SQL
  Editor (uma consulta só) e pelo psql com `ON_ERROR_STOP`: tabelas, dados, regras, permissões e
  função iguais depois. Sem `ON_ERROR_STOP` o psql segue depois do erro e roda o resto, que recria as
  mesmas regras e a mesma função.
- **Horário:** segundo o Luan (07/11), a Shopee não mostra horário de funcionamento, e eles não
  precisam desse detalhe. A marca é só ligada ou desligada: sem campo de horário e sem ordenar a rota
  por horário.
- **Testes:**
  - 20 de unidade e 13 de ponta a ponta;
  - permissões da 031 no Supabase local com contas fictícias (22 casos);
  - desligar e religar no Supabase local (18 passos);
  - as duas tabelas ao mesmo tempo, em três formas de rodar a 031;
  - o app de verdade contra o Supabase local, com duas contas, passando pelo desligar e religar
    (13 passos);
  - sabotagens no código e no banco. O token fixo da sessão não tem teste que o distinga: a troca de
    conta teria de cair entre a conferência e a saída do pedido.
- **Limite:** as marcas dos outros chegam quando a rota é carregada, como o "cliente xarope"; não
  atualizam sozinhas durante o dia.
- **Publicado em 08/11 (PR #4).** A 031 foi aplicada no SQL Editor em 08/11 e conferida: a tabela e
  a função existem, e nada ficou no esquema `desligado`.
- **Conferido no ar (08/11), com a conta do admin:** marcar no app grava a marca no servidor, a
  consulta das marcas responde "marcada por mim, por nenhum outro", e desmarcar a apaga. Logo
  depois, chegou a primeira marca de um motorista.
- **Falta:** ver a marca de um motorista aparecer no celular de outro, quando ele carregar a rota.
  Perguntar com o carro parado se apareceu um pino quadrado ou "Marcado por outro motorista".
- **Fora:** reordenar a rota pelos comerciais.

## "Nr" antes do número da porta (08/11): na branch `chave-nr`, nada enviado

- **Era:** um endereço escrito com "Nr" antes do número ("…, Nr 0, …") ficava sem o número lido e sem chave do lugar, e a porta marcada valia só para o dia. Pela leitura do código, sem chave nada vai para a nuvem (correção, passagem) nem para a memória do celular. O que aconteceu com a marcação do dia anterior não foi conferido no banco.
- **Agora:** o "Nr" é lido só como último recurso, no pedaço logo depois da rua, quando nada antes achou número. Onde a regra antiga já achava um número, nada muda ("Rua Q7 120, Nr 5" continua a porta 120), porque essa chave pode estar gravada. O 0 continua número; "nº", "n" e S/N não mudaram; a letra depois do número cai como sempre caiu ("Nr 15A" é a porta 15, igual a "15A"). `ferramentas/chave-rua.mjs` não muda, porque recebe o número já separado.
- **Medido nas planilhas guardadas fora do repositório** (79 planilhas, 7.251 entregas, regra antiga × nova): 2 chaves vazias passaram a existir; nenhuma chave preenchida mudou ou sumiu; 19 entregas continuam sem chave, todas sem número da porta.
- **Testes:** 8 de unidade novos e o de equivalência com `chave-rua.mjs` estendido, com dados inventados; cada parte sabotada. Bateria: 569 de unidade e 276 de ponta a ponta.
- **Limites:**
  - pacotes já salvos continuam sem chave; só as rotas carregadas depois da publicação ganham a chave nova;
  - `npm run rechavear` não se aplica: ele refaz a chave da rua, não a do lugar;
  - com unidade no nome da rua ("Rua X Casa 3, Nr 5"), continua sem número, como era;
  - não testado num celular de verdade.
- **Falta:** revisão, commit, push, PR e publicação, cada um com autorização. Depois de publicado, marcar a porta uma vez para ela ficar guardada.

## Dia e hora do servidor, e porta verificada em disputa (07/11, pedido do dono): 030 aplicada na produção em 09/11; o Admin, na branch `integridade-portas`, não enviado

A partir da `main` (`2fa2f71`). Independente da 029: não mexe em `observacoes_desfazer` nem em
`retirar_passagens`.

- **Gravar (030):** o motorista escreve só as colunas que o app manda nas correções, passagens,
  lugares e reclamações. `criado_em`, `dia`, `motorista_id`, `pendente`, `recusada` e `disputa`
  ficam com o padrão do banco e o gatilho; quem manda uma delas recebe 42501. O app de hoje não
  manda nenhuma. Depois de gravado, o motorista já não alterava nada (sem UPDATE), como antes.
- **Disputa (030):** marcação ou passagem nova de quem não administra, a mais de 30 m da porta
  verificada daquele endereço, nasce pendente e em disputa, de qualquer conta. A até 30 m, apoia
  como antes (pode mexer a porta dentro desses 30 m: limite conhecido). Porta nova sem nada
  verificado continua como era.
- **Admin:** a disputa aparece em "Em conferência" com o selo "em disputa", sem "Aprovar"; tem
  "Definir esta posição como porta" (grava a marcação de quem administra no ponto dela) e "Apagar".
  `decidir_marcas` recusa aprovar enquanto a marca estiver a mais de 30 m da porta verificada.
  A disputa com marcação aparece sempre; a só de passagem, só quando mudaria a porta, como antes.
- **Verificado local (07/11):** Postgres descartável com o banco inteiro e contas fictícias, os 14
  casos da proposta antes e depois; as mesmas chamadas do app por um PostgREST v12.2.12 local,
  antes e depois (inclusive o upsert que ignora repetida); três sabotagens (permissão da tabela
  devolvida, disputa tirada do gatilho, recusa tirada da `decidir_marcas`), cada uma volta o caso
  dela. O banco inteiro novo, a 030 rodada duas vezes e a `main` com o `000_rodar_tudo.sql` novo
  dão o mesmo resultado. Tipos; 540 de unidade; build; 252 de ponta a ponta com a nuvem simulada.
  O Admin, sabotado, quebra o teste dele.
- **Selo "em disputa" invisível (07/11), consertado:** o `.tag` tem letra branca e o fundo vem de
  quem usa; o da disputa saiu sem fundo e sumia na tela. Visto no Admin com o Supabase local e dados
  fictícios, em 412×915; o teste conferia só o texto. Agora o fundo é vermelho (`#dc2626`), e o
  teste confere a cor do fundo e da letra: falhou antes do conserto (fundo transparente) e passa
  depois. Repetido no Supabase local: o selo aparece, vermelho com letra branca, nos dois itens em
  disputa. Tipos; 540 de unidade; build; 252 de ponta a ponta.
- **Medição pelo backup (07/11), concluída, estimativa retrospectiva:** o backup diário de 07/11
  (00:00 UTC) num Postgres descartável local, sem ler a produção; janela de 10/10 a 06/11 (4
  semanas antes do backup, 25 dias com marcas). Para cada marca de quem não administra, a porta
  daquele momento foi refeita com as linhas gravadas antes dela, pela regra da `posicoes_com`.
  Das 5.133 marcas (2.417 correções e 2.716 passagens), 120 teriam nascido em disputa (40
  correções e 80 passagens), e só 10 mudariam a porta pela regra de antes: é o que a 030 barra.
  Na fila do Admin, 27 itens novos no período; 57 passagens deixariam de contar para a âncora do
  CEP e o nome das ruas. Das 40 correções em disputa, 28 terminaram com a porta definida pelo
  admin no ponto delas, e 4 confirmadas só pela própria conta. **Limites:** linhas apagadas não
  estão no backup; pendente, recusada, ativo, papel e conferência são os de hoje, não os da época;
  a disputa não se propaga às portas seguintes. Não é contagem exata. Os dados copiados e o banco
  descartável foram apagados; os agregados ficaram fora do repositório.
- **Admin no Supabase local (07/11):** banco do `6cd0a16` com a 030, contas e dados fictícios, o
  build desta branch no navegador em 412×915, com os pedidos desviados para o local e nenhum para
  a produção. A disputa aparece sem "Aprovar"; a entregue no pino em disputa fica fora do "Aprovar
  as N entregues no pino" (as outras duas aprovadas, ela continua pendente); aprovar pela função é
  recusado (P0001) e a porta não se move; "Definir esta posição como porta" grava a marcação de
  quem administra e leva a porta até lá, e depois disso aprovar passa; "Apagar" tira a marcação,
  guarda a passagem como recusada e a porta fica. Foi aí que se viu o selo invisível, consertado
  acima (`f7ee372`) e conferido de novo no mesmo ambiente.
- **Produção (09/11):** o dono rodou a 030 no SQL Editor. Conferido no catálogo
  (`information_schema.column_privileges`, `authenticated`, INSERT): 19 colunas nas quatro tabelas,
  exatamente as que o app manda; nenhuma de `dia`, `criado_em`, `motorista_id`, `pendente`,
  `recusada` ou `disputa`.
- **Não validado na produção, por decisão do dono (09/11):** a recusa pela API (42501) e a disputa
  (nascer pendente e em disputa, recusar a aprovação). As duas foram provadas só no Supabase local
  (07/11). O `test:nuvem` não rodou: ele cria e apaga contas na produção, e um caso dele tenta gravar
  numa rota real esperando a recusa. Trabalho à parte: isolar esse caso entre duas contas de teste,
  pôr `uso_dos_botoes`, `reclamacoes` e `comerciais` na limpeza do `nuvem.spec`, e o caso da disputa
  contra a produção.
- **Admin publicado, até sair esta branch (lido no código, não visto na tela):** aprovar uma disputa
  sozinha mostra o erro do banco; "Aprovar as N entregues no pino", com uma disputa no meio, é
  recusado inteiro e nenhuma é aprovada (o lote das escolhidas só apaga). Saída: apagar, ou "Procurar um endereço" e
  "Marcar como admin". No Admin desta branch a disputa fica numa lista à parte, que nenhum lote
  aprova (`Admin.tsx`, `g.disputas`).
- **Fusão com a `main` (09/11, `b035a88`):** 031 antes da 030 nos dois arquivos de rodar tudo, a
  ordem em que rodaram na produção. Tipos; 578 de unidade; build; 309 de ponta a ponta com a nuvem
  simulada.
- **Falta:** push e PR, e depois publicar, cada um com autorização.
- **Fora desta branch:** o lugar com nome da mesma conta em dias de verdade ainda confirma sozinho
  (`lugares_conhecidos` conta motorista e dia) e não tem disputa. Contar contas diferentes em vez de
  passagens muda portas já gravadas e pede medição. O horário declarado da entrega offline, se um
  dia precisar, vai numa coluna só informativa. A leitura da produção das linhas com `dia`
  diferente do dia do `criado_em` pede autorização própria. A 029, quando entrar, vai depois da 030
  no fim dos dois arquivos de rodar tudo; as duas não dependem da ordem.

## O mapa seguindo o motorista (05/11, dono: "o mapa não está sempre seguindo o ponto"): publicado em 06/11, falta o teste com o carro andando

- **O que mudou** (`9188d17`, `app/src/logica/seguir.ts`): o mapa ia atrás só depois de 30 m, e
  entre um salto e outro o ponto saía do meio. Agora segue a cada leitura boa do GPS, a partir de
  5 m, com margem de até 50 m (era 300 m), sem animação. Uma leitura que exigiria mais de
  180 km/h desde a anterior é tratada como salto do GPS e espera a seguinte confirmar. São números
  de partida, para ajustar no celular.
- **Teste de meia-noite** (`e4a7d13`): no GitHub, o primeiro envio falhou às 00:12 de Aracaju num
  teste que não tinha mudado (`portas.spec.ts`), e nada foi publicado. A passagem falsa era de uma
  hora antes da entrega, o que o app nunca faz, e caía no dia anterior. Reproduzido às 00:12 e
  conferido às 12:12; o teste agora roda sempre às 00:12, com a passagem depois da entrega.
- **Publicado em 06/11 às 00:26, versão `mw4ex9qx`.** No GitHub, "testar" e "publicar" passaram.
  Ninguém na rua às 00:24 (`npm run na-rua`). Contra o site publicado, com a nuvem simulada: 12 de
  12, entre eles os três novos (poucos metros, salto do GPS, margem de 50 m), que falham com o
  código de antes.
- **Arrastar e pinçar não desligam mais** (`7695112`, dono, 06/11: "qualquer mexida ainda para de
  seguir"). Reproduzido com toques de verdade: o arrasto com um dedo, e a pinça cujo primeiro dedo
  anda uns 40 px antes de o segundo chegar (com uns 14 px, não desligava). Com o seguir ligado, o
  mapa obedece à mão enquanto houver dedo na tela, sem o GPS puxar, e volta para ele ao soltar o
  último, na distância da pinça; sem o deslize depois de soltar. A mira liga e desliga (decisão do
  dono); desligado, o mapa fica onde ficou. Com o cartão do pino aberto, tocar na mira acesa agora
  desliga, em vez de centralizar. Substitui o "voltar sozinho depois de 10 s" que estava previsto:
  o dono preferiu voltar na hora.
- **Publicado em 06/11 às 01:11, versão `mw4gjz6h`**, junto do registro anterior (`3bb1253`).
  "Testar" e "publicar" passaram; ninguém na rua às 01:10. Contra o site, 13 de 13 do seguir,
  com os de dedo.
- **Limitação:** para não brigar com a animação de zoom do fim da pinça, a volta ao soltar
  consulta `_animatingZoom`, campo interno do Leaflet. Se uma versão nova do Leaflet mudar esse
  campo, a volta pode disputar com essa animação, sem erro nenhum. Sem teste para isso, nem para
  o deslize desligado.
- **Validado em parte pelo dono no celular (06/11), na versão `mw4gjz6h`:** arrastar, pinçar e
  tocar na mira. Com o seguir ligado, arrastar e pinçar não desligam mais, e ao soltar o mapa
  volta para ele; a mira liga e desliga o seguir; desligado, o mapa fica onde ficou. Não foi
  testado com o carro andando.
- **Falta:** o seguir contínuo com o carro andando: o ponto no meio, sem saltos, sem tremer
  parado. Perguntar ao Pedro ou ao Luan depois da próxima rota. Ajuste fino (se a volta imediata
  incomodar, ou houver tremor parado) só depois desse retorno, e começa na pasta de trabalho
  `rota-entregas-mapa-seguir`, que fica até lá.

- **O mapa parado com o cartão do pino aberto (07/11, Pedro: "não está seguindo a localização
  dele"):** publicado em 07/11 (PR #2). O print
  tinha o cartão "Neste pino" aberto, a 51 entregue e a mira acesa; reproduzido em 412×915: o
  cartão aberto pausa o seguir, e depois de "Entregue" ele continua aberto. A mira dizia que
  seguia, e o toque nela desligava o seguir. Aprovado pelo dono e feito: com o cartão aberto a
  mira apaga; afastando 50 m de onde abriu, o cartão fecha e o mapa volta a segui-lo (só com o
  seguir ligado, e não com o toque no mapa armado); parado na porta, fica; um toque na mira fecha
  e volta a seguir. O mesmo na lista puxada (a mira apaga, o toque volta ao mapa seguindo) e nos
  modos de tocar no mapa (escolher pinos, circular, o lugar da entrega: a mira apaga, o toque leva
  o mapa até ele sem largar o modo, e saindo o mapa segue). Mapa e mira leem a mesma pausa
  (`pausaDoSeguir`). Os 50 m são de partida, e leitura com margem acima de 50 m não conta.
- **Achados sem conserto (07/11):** com o GPS com margem acima de 50 m o mapa espera e a mira fica
  acesa (o círculo da margem aparece acima de 25 m); um dedo cujo soltar e cancelar se percam
  deixaria o mapa parado até recarregar (mecanismo possível, nunca visto); com o toque no mapa
  armado, saindo dali, o mapa espera e o aviso continua na tela. Sem dado de que aconteçam na rua.
- **Falta:** validar na rua o cartão que fecha sozinho e a mira, com o Pedro.

## O nome das ruas que cruzam o caminho (06/11, dono, print do Google: "Tv. Edson Cardoso", "R. I", "R. J"): medido, em investigação, nada construído

- **O pedido:** reconhecer as ruas por onde ele vai passando, não só as viradas, "sem atrapalhar
  as paradas". Regra combinada: o pino e o rótulo dele têm prioridade; se o nome bater neles, o
  nome não aparece.
- **Amostra** (30/10 a 05/11; sem rota em 02/11 e 05/11): Pedro 04/11 (cidade, 108 entregas),
  Luan 03/11 (cidade, 130) e Pedro 03/11 (zona de expansão, 47). A do Luan de 04/11 ficou de
  fora por ocupar 19,8 km.
- **Como:** banco só lido. Quatro chamadas ao Overpass, cada uma só com o retângulo da área da
  rota; uma delas deu 502 (servidor lotado) e foi repetida uma vez. É o que aconteceu nessa
  coleta, não uma taxa de falha do serviço. Sem OSRM, para nenhum ponto de entrega sair do
  computador.
- **Tudo abaixo é estimativa exploratória:** o trajeto foi reconstruído (o caminho mais curto
  pelas ruas do OSM entre as entregas, na ordem em que foram feitas, sem mão única nem conversão
  proibida), não é o percurso real, que o app não guarda. Os cruzamentos e as colisões foram
  calculados sobre esse trajeto.
- **Ruas que cruzam ou se ligam ao trajeto, sem acessos e vias de serviço (148).** "Preenchido" é
  nome que não é genérico; "genérico" é "Rua B", "Rua 10", "Travessa C"; "vazio" é sem nome no
  mapa. Cada linha soma o total.
  - Cidade, 105: 91 preenchidos (87%), 3 genéricos, 11 vazios.
  - Expansão, 43: 14 preenchidos (33%), 20 genéricos, 9 vazios. Nenhuma cruza: 39 saem de um lado
    só da via, em T (é o que o mapa tem ali, conferido no grau de cada cruzamento).
  - Preenchido não quer dizer certo: numa amostra, o OSM e a prefeitura divergem na grafia
    (Sales e Salles, Resende e Rezende).
- **Rua da entrega, por lugar (177):**
  - a rua do mapa mais perto do pino tem o nome da planilha: 119 (67%);
  - o nome existe a até 60 m, mas outra rua está mais perto, que é o risco de pôr o nome na rua
    errada: 17 (10%);
  - nenhuma rua com esse nome a até 60 m: 34 (19%);
  - só a prefeitura tem o nome, e é a mais perto: 5 (3%);
  - endereço sem nome de rua legível: 2 (1%).
- **Colisão com os pinos, dos 128 nomes não vazios.** Caixas de 12 px a 30 px do cruzamento, de
  um lado ou do outro, sem rotação; pino 30×30 com o rótulo acima. Vale para esses tamanhos e
  posições, não garante que nunca haja sobreposição, e não conta o cartão nem a mira.
  - Com todos os pinos (o app desenha os entregues, apagados): aparecem 23% no zoom 16 e 45% no 17.
  - Só com os que ainda faltam quando ele passa: 33% no zoom 16 e 56% no 17.
  - Na rota densa do Luan (90 lugares em 1,1 km), no zoom 16, aparecem 2 ou 3 de 53.
- **Tamanho:** o Overpass devolveu de 26 a 67 KB comprimidos por rota; o que o app precisaria
  (nome e ponto de cada cruzamento) dá menos de 1 KB comprimido por rota. Não é o obstáculo.
- **Excluído das conclusões:** a concordância com a prefeitura. A nossa base só guarda as ruas
  da prefeitura que o OSM não tem (`ferramentas/prefeitura.mjs`, linhas 1 a 5), então "mesmo nome"
  dá 0 por construção. Medir de verdade pediria o cadastro inteiro da prefeitura, que não foi
  buscado.
- **Conclusão:**
  - Os obstáculos são a utilidade dos nomes disponíveis e o espaço para mostrá-los sem esconder
    as paradas, não o tamanho dos dados.
  - Na cidade há mais nome, mas as rotas densas deixam pouco espaço.
  - Na expansão há espaço em alguns trechos, mas pouco nome bom, justamente onde a orientação
    faz mais falta (como no Robalo, em 17/10).
- **Aguardando** o Pedro e o Luan: em qual trecho concreto o nome de uma rua que cruza ou se liga
  ao caminho ajudaria? Sem novas consultas externas nem implementação até lá.

## Bibliotecas, verificadas por motorista e parada sem local (03/11, pedido do dono: "vamos fazer todos"): publicado em 07/11 (PR #3)

Feito em 03/11 na `organizacao-roteiros`; copiado em 06/11 para esta branch, a partir da `main`
(`b7367b6`), para revisar e publicar por assunto. Cada cópia tem as mesmas linhas acrescentadas e
removidas que o original (conferido par a par). Nada aqui depende de migração.

- **Bibliotecas** (`5dacb6f`): só dentro da faixa (supabase-js, react, react-dom, vite,
  @types/node) e o `source-map-js` por `npm audit fix`. O que vai para o celular: 0 alertas. Ficam
  três alertas, só nas ferramentas de teste: `@vitest/mocker`, `tinypool` e o `vitest` que depende
  deles. A solução proposta é atualizar para o vitest 5, em rodada separada. Nenhuma versão grande
  mudou.
- **Verificadas por motorista no Admin** (`509f558`, item 2 dos comandos): "Portas verificadas por
  motorista", acima das rotas de 14 dias, com a mesma conta do "Portas verificadas" de cada rota.
  "Quem está na rua" já estava em "Rotas de hoje".
- **Parada sem local** (`2c35f3a`): bloco "Sem local" na Lista, com Entregue, Marcar no mapa e
  Estou aqui; o aviso ganhou "Ver"; a entregue vai para "N entregue(s)" e se desfaz de lá. O cartão
  do fim dizia "Todas as entregas da rota foram feitas!" com uma sem local por entregar.
- **Testes:** cada conserto foi sabotado em 03/11, na `organizacao-roteiros`, e cada sabotagem
  quebrou um teste; não foram refeitas aqui. Nesta branch, sozinha em cima da `main`, em 06/11, no
  `2c35f3a`, com o `package-lock.json` dela instalado: tipos; 535 de unidade; build; 255 de ponta a
  ponta com a nuvem simulada.

## Ferramentas e proteção (03/11, pedido do dono: "vamos fazer todos"): publicado em 06/11 (PR #1)

Feito em 03/11 (e o teste de produção do Admin em 29/10) na `organizacao-roteiros`; copiado em 06/11
para esta branch, a partir da `main` (`b7367b6`), para revisar e publicar por assunto. Cada cópia tem
as mesmas linhas acrescentadas e removidas que o original (conferido par a par). Nada aqui muda o
app dos motoristas nem depende de migração.

- **Teste de produção do Admin** (`23342bd`): a lista de lugares do Admin vem uma linha por
  motorista desde 19/10, e o `compartilhadas.spec.ts` agora segue o endereço pelo grupo do motorista
  e pelo "Precisa de você". Rodado contra a produção em 29/10: 8 de 8.
- **As rotinas de publicar e de migração** (`460c7b2`, `96c524e`): `/publicar` e `/migracao`, que só
  quem usa chama, com o alcance do envio e o dono esperado da função escritos.
- **Trava de segredos** (`d68ad0d`): a linha da chave de serviço sem valor, seguida de outra, não
  é mais lida como chave; a com valor continua barrada (na mesma linha, qualquer coisa depois do
  sinal de igual ainda conta como valor).
- **Proteção do arquivo de chaves no Claude Code** (`8dbf662`): as regras de `.claude/settings.json`
  bloqueiam as ferramentas de ler e editar do Claude Code nesse arquivo e nas variantes dele, e o
  hook `ferramentas/sem-env.mjs` recusa os comandos de terminal (Bash e PowerShell) que o citam pelo
  nome. Cobre só essas ferramentas e esses formatos de comando: não pega o que chega nele por
  variável, glob ou script, nem um programa que o leia por dentro (as ferramentas do `npm run` leem).
  Texto que cite o nome (mensagem de commit, este arquivo) vai por arquivo ou pelo editor.
- **Ferramentas** (`044e84d`): `npm run na-rua` (o passo 3 do `/publicar`) e
  `npm run verificados -- <dias>`. Só leem; endereço de cliente só com `--exemplos`. Os outros 60
  scripts do rascunho eram de uma vez só e ficaram fora.
- **Backup pelo navegador** (item 3 dos comandos): **medido, não construir.** O do computador roda
  sozinho todo dia (15 guardados, só faltou 23/10; o de 03/11 às 00:00 UTC, 4 MB) e leva as 11
  contas com e-mail, que o navegador não lê. Pelas regras, o admin leria todas as linhas das 10
  tabelas; a contagem pelo navegador não foi feita, porque pede uma sessão de admin na produção.
  Voltar a isso se o computador deixar de ligar.
- **César e Jefferson:** quase não usam o app agora (dono, 03/11). Conferir se voltarem a usar.
- **Testes:** cada conserto foi sabotado em 03/11, na `organizacao-roteiros`, e cada sabotagem
  quebrou um teste; não foram refeitas aqui. Nesta branch, sozinha em cima da `main`, em 06/11, no
  `044e84d`: tipos; 536 de unidade; build; 251 de ponta a ponta com a nuvem simulada.

## Porta pelo link do cliente (28/10, Luan): Curva do Rio, 96

- **O que houve:** o dono mandou, às 10:08, o link do Maps de uma entrega do Luan do dia
  (`49005338|96`, 2 pacotes não entregues). A planilha punha o pino a 681 m do link. O Luan
  arrumou às 09:17 (4235) num ponto a 506 m do link, e o dono aprovou às 10:04 (4241, admin) o
  mesmo ponto. A rua não está no OpenStreetMap nem na base de ruas: o link é a melhor referência.
- **Feito às 10:10:** a marcação de admin da chave foi trocada, como faz o `portas.mjs`: saiu a
  4241 e entrou a 4244 no ponto do link (-11.034105, -37.104927). Só essa chave; o `portas.mjs`
  gravaria também uma chave `r|…` com bairro inventado, por isso foi direto. A 4235 do Luan fica.
  A nuvem responde confirmada, admin, a 0 m do link. O app do Luan oferece "Atualizar" ao voltar
  para a tela.
- **Cópia das correções da chave antes da troca:**
  `OneDrive/backups/rota-entregas/consertos/curva-do-rio-96-2026-10-28.json`.
- **Pedido do dono:** "uma forma mais rápida de arrumar assim". Hoje o link colado só vale pelo
  Editar, dentro de Conferir endereços (16 toques no Editar de todos os motoristas desde 14/10,
  contra 1.696 no "Entreguei aqui" do balão). O link de "Compartilhar" do Maps no celular
  (`maps.app.goo.gl`) não traz a coordenada.
- **Conferido depois:** o Luan entregou os 2 pacotes às 10:19, e as marcações dele na entrega
  ficaram a 6 e 9 m do ponto do link; a passagem (±4 m) também a 9 m.
- **Publicado em 28/10 (`d86319c`, versão `mvs77w22`, 11:17): o link e a localização levam o
  pino.** O dono lembrou que a localização chega como mensagem de localização do WhatsApp.
  - **Envio:** às 11:16 de Aracaju, hora do node, com o `9eb49cd` e o `36072a5`. A autorização do
    dono foi para subir já, com o Luan na rua (57 de 109, última entrega às 11:07). A versão nova
    não interrompe a rota: avisa e espera ele tocar em Atualizar.
  - **Conferido:** "testar" e "publicar" passaram, e os 8 testes de `colar-link` passaram contra
    o endereço publicado, com a nuvem simulada.
  - **Na revisão antes de subir** (`d86319c`): pela faixa do Arrumar, o pino andava com o modo
    "toque no mapa" ainda armado. Agora desarma antes, como o toque no mapa.
  - **Falta:** ver no celular o que o WhatsApp oferece para compartilhar uma localização, e os
    toques de "colar-link" e "local-recebido" no Admin nos próximos dias.
  - **"Colar link do mapa":** no cartão da próxima, ao lado do "Pino errado? Estou aqui" e com a
    mesma regra (não em porta verificada), e na faixa do "Arrumar o pino". Lê o que ele copiou;
    sem permissão ou sem link copiado, pede para colar. Mais de 3 km do pino pergunta antes, por
    causa de um link velho esquecido na área de transferência. Usa o mesmo `corrigirPosicao` do
    toque no mapa, com Desfazer.
  - **No Admin:** o mesmo botão na faixa do "Marcar como admin", que grava a porta de todos
    depois da mesma pergunta do toque.
  - **Localização recebida pelo Compartilhar do celular:** com a rota na mão, texto sem endereço e
    com posição abre "Local recebido. É de qual entrega?". As que faltam aparecem da mais perto
    para a mais longe, com a distância, e as sem pino no fim; a escolhida vai para o local. Antes
    viraria parada nova. Com endereço junto, segue o caminho de sempre.
  - **O link curto** diz que não traz a posição e como pegar os números no Maps; não vira parada.
  - **Testes:** 4 de unidade e 8 ponta a ponta (`colar-link.spec.ts`). As sabotagens estão em
    `sabotar-colar.mjs`, no diretório de rascunho da sessão. A ordem por distância só passou a ser
    guardada quando o teste trocou a primeira entrega da planilha pela última.
  - **Não sei ainda** o que o WhatsApp do Android entrega no Compartilhar de uma localização. Pode
    não oferecer, e no Maps o Compartilhar dá o link curto. O caminho que funciona com certeza: no
    Maps, tocar nos números do local, que copia, e "Colar link do mapa". Conferir no celular
    depois de publicar e, se o link curto for o caminho comum, medir antes de fazer um resolvedor
    no servidor.
- **O teste do dono no celular (28/10, 12:57 e 13:00): o link curto é o caminho comum.** O app
  aparece no Compartilhar do Maps. O que chega é o nome do lugar e um link `maps.app.goo.gl`, sem
  posição. Sem rota aberta, o nome e o link viraram duas paradas "Não encontrado"; esse caminho
  antigo continua igual. Com a planilha aberta, veio o aviso "Esse link não traz a posição". O
  dono pediu: "tem que usar os dois, a versão curta e a longa".
- **Medido daqui, com o link do teste:** o primeiro salto do link curto leva à página do lugar com
  a posição exata (`!3d…!4d…`). Seguindo até o fim, a página traz a mesma posição uma vez, e também
  um centro de mapa (`center=` da imagem) a 9 km do lugar. Por isso o banco só aceita o `!3d…!4d…`.
- **Feito local, não publicado: o banco abre o link curto (027).** Função `abrir_link_do_mapa`
  com a extensão `http`. Só aceita o link curto do Maps, e só de motorista ativo ou da chave de
  serviço. Devolve o destino do salto ou o pedaço `!3d…!4d…` da página. O app manda o link limpo
  e lê a posição com a mesma regra do longo. O longo continua sem precisar de rede. Sem sinal, o
  aviso diz isso; se o banco não tirar a posição, o aviso pede para tocar no mapa. Testes: 2 de
  unidade e 6 ponta a ponta novos ou trocados, 8 sabotagens (L1–L8), cada uma quebrando o seu.
  - **027 rodada pelo dono em 28/10 e conferida daqui** (`conferir-027.mjs`, rascunho da sessão,
    só leitura). Com a chave de serviço, o link do teste abriu em 0,9 s, na posição medida antes.
    A extensão do Supabase não segue o salto: devolve o destino dele. O banco recusou um link
    qualquer, um link curto com `../` no caminho e o link com `?g_st` (o app manda sem). Sem login,
    a função responde 401, sem permissão.
  - **Publicado em 28/10 (`2d41a1a`, versão `mvsc32h3`, 13:33).** Enviado às 13:32 de Aracaju,
    hora do node, com o `ec9a2ef`. O dono disse que o Luan tinha terminado; o banco mostrava 105 de
    109, última às 13:29. "testar" e "publicar" passaram, e os 12 testes de `colar-link` passaram
    contra o endereço publicado, com a nuvem simulada.
  - **Conferido no celular do dono (13:42):** o Compartilhar do Maps, com o nome do lugar e o link
    curto, abriu "Local recebido. É de qual entrega?" com as da planilha de teste mais perto no
    topo (13 m). Nada foi gravado pelo teste: as duas correções de admin das 13:40 (4312, 4313)
    estão a 0 m das do Luan nas mesmas chaves, o jeito de uma aprovação, e nenhuma depois das 13:41.
  - **Não sei ainda** o que o link curto de um ponto solto, sem lugar, devolve.

## Entregas do mesmo número, lugares diferentes (29/10, Pedro): "Separar as entregas", feito local

- **O que o dono mandou** (prints das 17:52 e 18:02): dois números da rota do Pedro, no 17 de
  Março, em que o cartão juntava entregas de complementos diferentes ("#37+1", "#12+1") e ele não
  conseguia separar. "Alguns são a mesma pessoa e outros não."
- **O que o banco mostra:** a Shopee pôs na mesma parada 9 pacotes do "João Batista Costa, 101",
  com cinco complementos (blocos e ruas projetadas). A planilha já fazia uma entrega por
  complemento (e os 5 sem complemento numa só), mas todas dividiam a porta `49003232|101`. O
  Pedro gravou 47 correções nessa chave hoje, das 16:48 às 18:45: cada pino que ele arrumava, ou
  cada Entreguei aqui, levava as outras para lá, e o aviso "Endereços verificados na nuvem para 2
  entregas: o pino vai para lá" era isso. A nuvem responde hoje a porta da chave verificada no
  lugar onde ele entregou os 5 sem complemento (a 2 m), por uma passagem no pino: está certa para
  quem vem sem complemento. No "José Rodrigues Sobrinho, 89" a porta verificada é a do bloco D.
- **Por que não separava:** o "Separar" de 26/10 só existe para os pacotes que a planilha juntou
  numa entrega (mesmo texto). Entregas de complementos diferentes eram só agrupadas pelo número no
  cartão, com um Entreguei aqui para todas, e nada as separava.
- **Feito local, não publicado:**
  - No cartão (o da próxima e o do pino), as entregas do mesmo número têm "Separar as N
    entregas". Cada uma fica com o seu pino e a porta do seu complemento, e com o seu Entreguei
    aqui na linha, como as separadas de 26/10. Os pacotes da mesma pessoa continuam numa entrega.
    O aviso tem Desfazer, que volta a dividir a porta se nenhuma foi entregue.
  - Ao ler a planilha, a entrega cujo complemento já tem porta na nuvem chega separada, como as
    de pacotes juntos: separada uma vez, a próxima planilha chega separada.
  - Testes: 5 de unidade e 3 ponta a ponta, com a planilha nova `rota-f` (nomes inventados). Os
    dois testes antigos da separação sozinha passaram a conferir a frase nova do resumo.

## Porta que não fica verificada depois da rota inteira (29/10, pergunta do dono): medido, nada a mudar

- **Medido** (`medir-verificados.mjs`, rascunho da sessão, só leitura), endereços entregues com
  chave, rotas de motorista de 28 e 29/10: Luan 82 de 84 e 22 de 22; Pedro 64 de 67; César 8 de 17.
- **César:** os 9 que faltam esperam a aprovação do dono, porque o César é motorista novo em
  conferência. Aprovar no Admin os deixa verificados.
- **Os do fim da rota:** a passagem de cada entrega espera os 10 minutos do Desfazer antes de
  subir, guardada no celular. As duas últimas do Pedro (18:49 e 18:53) estavam só com a correção;
  a das 18:49 subiu às 18:59 e ficou verificada, a outra sobe no prazo, ou quando ele abrir o app.
- **Entreguei longe do pino** (3 casos: Luan a 34 e 43 m, Pedro a 488 m): o "Entreguei" sem o
  "aqui" grava só a passagem, e uma passagem a mais de 30 m do pino não diz quem está certo, o
  pino ou o GPS. A segunda entrega no mesmo lugar verifica. Com "Entreguei aqui", a correção e a
  passagem caem no mesmo ponto e verificam. Não mexer na régua de 30 m: verificar um pino a 43 m
  da porta esconderia o Arrumar dele.
- **16 dias (15 a 29/10), a pedido do dono ("verifica as outras rotas também"):** Pedro e Luan
  fecham quase todas as rotas com 100%; o que sobra é 1 a 3 endereços longe do pino. O resto está
  em dois motoristas:
  - **César** (em conferência desde 15/10): 14 correções e 117 passagens esperando aprovação, 4
    recusadas. Em 16/10, 45 dos 59 endereços do César esperavam por isso.
  - **Jefferson** (16, 18 e 23/10): em 16/10, só 5 de 26 verificados. 14 tinham a entrega longe
    do pino, e 7 não deixaram marca nenhuma do lugar: as entregas são marcadas longe da porta, ou
    sem GPS bom.
- **Feito local, não publicado: o porquê no Admin, num toque** (pedido do dono: "algo pra ver isso
  de uma forma fácil, click, na minha tela de admin"). Nas "Rotas de hoje", o número de
  Verificados abre a lista dos endereços entregues sem porta verificada, agrupados pelo motivo e
  com o que fazer: esperando você aprovar, entregues há pouco, longe do pino (com a distância),
  só o pino arrumado, sem marca, marcas que não batem, separadas pelo complemento, recusadas, sem
  chave. Nas rotas dos últimos 14 dias, o botão "Portas verificadas" faz o mesmo. A regra fica em
  `logica/verificacao.ts`, com 8 testes de unidade, e 1 ponta a ponta no Admin.

- **Publicado em 29/10 (`5eecb78`, versão `mvu490ck`, 19:29), junto com o "Separar as entregas"
  (`14cdcbc`) e o `1721728`.** Enviado às 19:28 de Aracaju, hora do node, com o Pedro na rua
  (89 de 92, última às 19:02), pela autorização do dono: "pode publicar, ele atualiza e já testa
  lá". "testar" e "publicar" passaram, e os 9 testes das três mudanças (separar do mesmo número,
  o porquê no Admin, o link curto) passaram contra o endereço publicado, com a nuvem simulada.
  - **Falta:** o Pedro separar no celular um número com complementos diferentes; o dono abrir o
    porquê no Admin com uma rota de verdade.
  - **O dono abriu o Admin às 19:58:** "104 de 109, quais faltaram?". Faltavam 3 do César,
    entregues a 86 m, 176 m e 1 km do pino, e 2 do Pedro: um entregue a 488 m do pino e um
    ainda por entregar. A versão publicada diria "Esperando você aprovar" nos 3 do César,
    porque estão pendentes, enquanto o "Em conferência" dizia 0: ele só mostra o que aprovar
    muda, e aprovar uma entrega longe do pino não verifica. **Consertado, não publicado:**
    "Esperando você aprovar" só quando aprovar verifica (a entrega no pino, ou duas marcas a até
    30 m); senão vale o motivo de verdade, aqui a distância. E um motivo novo para as marcas que
    bastariam e a nuvem não conta (motorista desativado). 10 testes de unidade; 18 sabotagens.
    **Publicado em 29/10 (`2e749d0`, versão `mvu5pe5l`, 20:10)**, enviado às 20:09 com o
    `01636c4`, pela autorização do dono ("pode"); o Pedro parado desde 19:02 (89 de 92), os
    outros terminados. "testar" e "publicar" passaram, e o teste do porquê no Admin passou contra
    o endereço publicado.
  - **Pedido seguinte do dono:** "normalmente o Luan sempre me pergunta: esses dois pinos não
    verificaram por quê?". Os dois dele em 28/10 foram "Entreguei" a 34 e 43 m do pino.
    **Feito local, não publicado ("pode colocar pra eles também"):** no celular, o cartão de fim
    de rota e o "N entregue(s)" da lista têm "Por que algum pino não verificou?". O toque
    pergunta à nuvem pelas portas das entregas feitas e pelas marcas do próprio motorista desde o
    dia da primeira entrega, e mostra a mesma lista do Admin, com os textos falando com o motorista. A
    chave é a da parada (a separada vai pelo complemento). Sem sinal, diz isso e deixa tentar de
    novo. O toque é contado ("portas-ver"). Testes: 2 ponta a ponta; 7 sabotagens.
    **Publicado em 29/10 (`1b27e0a`, versão `mvu70sae`, 20:47)**, enviado às 20:46 com o
    `40e7b97`, pela autorização do dono ("pode subir"); as rotas do dia paradas (Pedro 89 de 92
    desde 19:02). "testar" e "publicar" passaram, e os 3 testes do porquê (2 no celular, 1 no
    Admin) passaram contra o endereço publicado. **Falta:** um motorista tocar no botão com uma
    rota de verdade, e ver o "portas-ver" no uso dos botões.

## Comandos do sistema na tela de Admin (29/10, pedido do dono): para revisar juntos

"Vamos rever depois todos os comandos possíveis do nosso sistema e ver formas de deixar eles na
tela admin." Primeira separação, para a conversa:

- **Já no Admin:** aprovar a conferência; apagar rota de teste; procurar endereço e marcar a
  porta de admin (faz o que o `npm run portas` faz, um por vez); nomear ruas e criar rua que
  falta; uso dos botões; criar a conta de motorista; e agora as portas verificadas de cada rota.
- **Dá para levar (só leitura, e a conta de admin já lê esses dados):** as medições que faço por
  script a cada pedido. São quem está na rua agora, as pendências de conferência por motorista,
  os verificados por motorista em N dias e o teste do link curto do Maps.
- **Precisa medir antes:** o `npm run backup` pelo navegador. Ele usa a chave de serviço; com a
  conta de admin, as regras de acesso podem deixar linhas de fora sem erro.
- **Fica no terminal:** as cargas de dados (`ruas`, `cnefe`, `prefeitura`, `bairros`,
  `nomes-no-mapa`, `rechavear`). Elas gravam na produção com a chave de serviço e levam minutos.
  O mesmo vale para o `restaurar`, os testes e o `build`.
- **Os scripts de medição desta conversa se perderam:** o diretório de rascunho da sessão foi
  limpo na troca do dia. O que for usado de novo deve ir para o Admin ou para `ferramentas/`.
- **Primeiro passo, feito local (29/10, "pode fazer"): senha nova e papel na lista de motoristas.**
  - **O que muda:** "Senha nova" (só conta de motorista) e "Tornar administrador" / "Voltar a
    motorista" (não na própria conta), cada um perguntando antes. A senha aparece uma vez, com
    "Copiar para o WhatsApp", como a da conta nova. O aviso "no computador: `npm run motoristas
    -- senha`" saiu da tela.
  - **Banco (028):** como a criação de conta (019), funções que só quem administra chama, porque
    a chave de serviço não pode ir para o app. Mesmas travas do terminal (o último admin ativo não
    é rebaixado; virar admin ativa a conta) e mais uma: ninguém muda o próprio papel por aqui.
    Como no terminal, quem já estava dentro do app continua dentro.
  - **Testes:** 2 ponta a ponta com a nuvem simulada (8 sabotagens), e o `test:nuvem` estendido:
    na conta criada pela tela, a senha velha deixa de entrar e a nova entra, o papel vai e volta,
    motorista não chama as funções, e o admin não muda o próprio papel.
  - **028 rodada pelo dono em 29/10** e conferida: com a chave de serviço, as duas funções
    respondem "apenas quem administra"; sem login, "permission denied".
  - **`test:nuvem`, autorizado pelo dono ("pode"): 8 de 8 às 21:5x**, sem conta de teste
    sobrando. Na primeira rodada, 7 de 8: o teste antigo do Admin (`compartilhadas.spec.ts`)
    contava o endereço marcado por dois motoristas uma vez só, e desde 19/10 a lista vem uma linha
    por motorista. Estava quebrado desde então (a última rodada inteira tinha sido em 15/10). O
    teste agora segue o endereço pelo grupo do motorista e pelo "Precisa de você".
  - **Publicado em 29/10 (`52ccc58`, versão `mvuam2fe`, 22:27).** O primeiro envio foi barrado
    pela trava de permissões do Claude Code (publicar em produção); o dono liberou ("pode fazer
    revisar e subir"), e foi enviado às 22:26, hora do node, só até o `52ccc58`, com o `6be5cd9`
    e o `2c6ded9`; nenhuma rota na rua. "testar" e "publicar" passaram, e os 3 testes do Admin
    (senha nova, papel, o porquê) passaram contra o endereço publicado.

## Mesmo endereço, lugares diferentes (26/10, Pedro e Luan): "Separar" publicado em 26/10 (`f0bbc6b`, `mvpezugf`), falta a validação

- **Decisão do dono (26/10):** "independente de vir junto da Shopee, ele tem que ter a liberdade de
  marcar um por um separadamente". Feito assim, esperando revisão e publicação:
  - A leitura da planilha guarda o texto de cada linha que juntou numa parada (`itens`).
  - No cartão da próxima e no do pino, a parada com mais de um pacote mostra "Os N pacotes desta
    parada" (o número de cada um e o complemento) e "Separar os N pacotes". Cada pacote vira uma
    entrega, no mesmo ponto e logo depois na sequência; a primeira fica com o id. O aviso tem
    Desfazer, que junta de novo se nenhuma foi entregue.
  - Separada, a entrega tem o seu "Entreguei aqui" na linha, e a porta dela vai com o complemento
    na chave (`chaveDaParada`: a chave de sempre + o complemento sem bairro, cidade e o "na" da
    frente). A que ninguém separou continua com a chave de sempre, e nada gravado muda. Ao separar,
    o app pergunta à nuvem pelas portas desses complementos, e a já marcada vai para lá sozinha.
  - "Levar as outras deste endereço junto?", numa separada, oferece só as de mesmo complemento.
  - Medido antes: separar sozinho pelo complemento quebraria os prédios (abaixo); por isso é ele
    quem separa.

### O teste do dono no ar (26/10, depois da publicação): dois defeitos, consertados, não publicados

- **O que o print mostrou:** separadas as cinco do "Chico Mendes, 67", o cartão só oferecia o ✓
  de cada uma, e o mapa continuava com um pino só. E o aviso "Marque cada uma na porta dela"
  soou como pedido de marcar no mapa.
- **Por quê:** a porta geral do "67" estava verificada (a mercearia, do Pedro), e as cinco
  herdaram o "verificado"; para porta verificada o app esconde o Arrumar e o Entreguei aqui. E
  as cinco ficavam no mesmo ponto, que o mapa desenha como um pino.
- **Conserto (pedido do dono: "ao clicar já separar os pinos e poder arrumar de um por um"):**
  - A separada com complemento deixa a porta herdada (verificada, lembrada ou arrumada) e fica
    "Na porta da vizinha de mesmo número — confira na porta" (`vizinha`). A sem complemento é a
    chave geral, e continua com ela.
  - No mapa, separada que falta tem o seu pino, não entra na pilha de ninguém nem recebe, e as
    que dividem o ponto abrem em leque em volta dele (30 px, crescendo com quantas forem), com
    um traço até o ponto de verdade. Só o desenho anda: a posição gravada não muda.
  - O aviso diz "cada uma com o seu pino. Toque no pino de uma para arrumar só ela", e o
    complemento na lista abre o cartão só daquela entrega, com o Arrumar o pino.
  - Testes: 3 de unidade nos pinos e 1 na separação; 2 ponta a ponta (o print do dono, com a
    porta geral verificada na nuvem; e o leque: os quatro pinos em lugares diferentes da tela, a
    posição gravada de cada uma igual à de antes, e o toque num pino abrindo o cartão só dela).
    Dez sabotagens desta parte quebram o teste certo; a da separada entrando na pilha de outra
    passava, até o teste dos pinos ganhar entregas comuns no mesmo ponto.
- **Candidato a publicação (o commit que traz esta nota):** autorizado pelo dono para subir
  assim que os testes passassem ("testa o que for preciso, mas vai subir assim que terminar de
  testar"). Evidências: 216 ponta a ponta, 502 de unidade e a checagem de tipos passando; as 25
  sabotagens do "Separar" quebrando o teste certo (a do separar sem gravar na hora não tinha
  rodado na rodada anterior, porque o texto em volta mudou; refeita, quebra).
  - Volta: para o `f0bbc6b`/`mvpezugf` (o "Separar" sem o leque, com o defeito do "verificado"
    herdado) ou para o `918d045`/`mvh6s726` (sem o "Separar"), conforme o estado do repositório,
    pelo plano abaixo. Esta parte não grava nada novo na nuvem: o leque é só desenho, e a porta
    herdada que vira "confira na porta" é estado do aparelho.
- **Publicado em 26/10, `919db27`:** enviado às 13:17 de Aracaju (hora do node), com o
  `7c616e3` (o registro do meio-dia) antes dele. GitHub: "testar" e "publicar" passaram. No ar:
  versão `mvpgo65n` (26/10, 13:18), com o aviso novo, o complemento que abre o cartão e a porta
  herdada como "confira na porta".
  - **Desvio:** o Luan tinha carregado às 13:13 uma rota de 85 pacotes, sem nenhuma entrega
    ainda; podia estar saindo. Publicado assim mesmo, pelo pedido do dono ("eles querem a
    atualização na rua já"): a rota dele foi lida na versão que já separa, e a versão nova não
    perde nada, no máximo recarrega o app quando ele volta para a tela.
  - **Falta:** a validação no celular do dono, agora também com o leque (separar, ver os pinos
    em volta do ponto, tocar num e arrumar só ele); a limpeza da rota e das marcações de teste;
    o aviso aos motoristas.

### Separar sozinha e a trava de 3 km (26/10, tarde): publicado em 27/10 (`0883309`, `mvq3nxzu`)

- **O que o dono viu:** relida a planilha, a parada do "Chico Mendes, 67" chegou junta de novo,
  e a correção do Pedro só servia depois de separar outra vez ("se está verificado, já deveria
  estar separadas"; "o que adiantou ele corrigir o pino?").
- **Separar sozinha** (`7225106`): ao ler a planilha, o app pergunta à nuvem pelas chaves com
  complemento de cada parada juntada; qualquer resposta (verificada, sugestão ou a do próprio
  motorista) separa a parada antes das portas. Chave com complemento só existe porque alguém
  separou aquele endereço. A primeira regra era só verificada, mas o pino que o Pedro arrumou no
  mapa, sem entregar ali, chega nos outros como sugestão, e a parada seguiria juntando. A chave
  geral verificada não separa nada; condomínio não é afetado (ninguém separa apartamento).
- **O que achou o padrão do dia** (leitura do banco, 26/10): às 14:10–14:15 o Pedro pôs em dia,
  na base, 30 pacotes da rota da manhã, e o "Entreguei aqui" gravou a 18 km, com GPS de ±4 m, a
  porta confirmada da "mercearia nova opção" (67) e da "por trás do condomínio" (50). O resto
  do dia sem defeito: nenhuma passagem com o pacote sem entrega no banco, nenhuma chave de hoje
  longe das entregas de outros dias, as correções do Luan de 240 a 540 m sobre pino da planilha.
- **Trava de 3 km** (`f0260fa`), contrato da revisão: mais de 3 km do pino que ele seguia, o
  "Entreguei aqui" entrega e não grava nem altera porta, passagem ou verificação, e diz a
  distância; o Entreguei com GPS deixa de mandar a passagem. Exatamente 3 km ainda vale; dentro
  disso, nada muda; sem GPS, nada mudava e agora tem teste. 3 km é o piso de sanidade do app, e
  deixa passar a correção de 1,4 km da mercearia, que estava certa.
  - **Desvio do contrato** (`8410831`): a trava vale para pino que o app trata como bom
    (planilha, arrumado, lembrado, verificado, porta da vizinha), não para o que ele mesmo põe em
    dúvida (longe das outras, aproximado, só pelo bairro, não achado, ruim, número que não
    bate). A bateria completa pegou: dois testes antigos consertam com o "Entreguei aqui" a
    "Rua D, 49" que a planilha pôs a 12 km, e a trava bloqueava esse conserto, que é o motorista
    na porta certa. Os pinos do Pedro em 26/10 eram dos bons, então os toques a 18 km continuam
    barrados.
  - **O aviso e o "Estou aqui"** (`e4b840e`, pedido do dono): barrado, o aviso diz a distância
    e como arrumar de onde ele está ("toque no pino e em Arrumar o pino", que funciona de
    qualquer lugar; no cartão da próxima não há Arrumar). O "Pino errado? Estou aqui" também
    levava o pino para o GPS, e da base levaria para a base: tem a mesma trava e o mesmo aviso.
  - As correções certas do Pedro em 26/10 (o condomínio e a geral do 50) foram feitas com o
    "Arrumar o pino" no mapa, que a trava não toca. Agora com teste: arrumar no mapa uma
    separada grava a porta dela pelo complemento e não mexe nas outras.
- **Candidato a publicação (o commit que traz esta nota, sobre `7225106`, `f0260fa`, `8410831` e
  `e4b840e`):**
  - No ar: `919db27`, versão `mvpgo65n` (26/10, 13:18).
  - Evidências (26/10, noite): tipos; 225 ponta a ponta e 505 de unidade passando; 41
    sabotagens do "Separar", da separação sozinha e da trava, cada uma quebrando o teste certo.
    No caminho, a bateria completa pegou a trava barrando o conserto de pino em dúvida (ajustado
    no `8410831`), e duas sabotagens passavam até ganharem teste próprio (o limite exato de
    3 km e o "Arrumar o pino" no mapa numa separada).
  - Dados: o conserto da Chico Mendes, pré-requisito da separação sozinha, já foi feito (acima).
    Na nuvem, o "67" tem hoje porta de admin para os dois complementos (mercearia, 4111; condomínio,
    4033): a próxima planilha com ele chega separada, cada uma na sua porta.
  - Volta: para o `919db27`/`mvpgo65n` (separar à mão, com o leque) ou um revert equivalente,
    conforme o repositório. Nada novo é gravado na nuvem por estas mudanças: a separação sozinha
    só lê, e a trava deixa de gravar; voltar não pede conserto de dados.
  - Validação depois de publicar: a do roteiro abaixo, mais ler uma planilha com um endereço
    já separado (o "Chico Mendes, 67" quando vier) e ver que chega separada; e, longe de
    qualquer entrega, o "Estou aqui" num pino bom dizendo a distância sem mexer nele.
- **Publicado: `0883309`**, enviado às 23:54 de 26/10, hora de Aracaju pelo node, com autorização
  do dono ("pode subir"). Com ele subiram o `b232616` (o registro do `919db27`) e do `7225106`
  ao `e4b840e`.
  - **Antes de enviar:** as 4 rotas de motorista do dia estavam completas (Pedro 66/66 e 96/96,
    Luan 61/61 e 85/85), e a última entrega tinha sido às 17:30.
  - **GitHub:** "testar" e "publicar" passaram. No ar: a versão `mvq3nxzu` (27/10, 00:02).
  - **Conferido no endereço publicado (27/10, 00:08)**, sem gravar nada: a planilha da manhã do
    Pedro de 26/10, lida como motorista. Foi a nuvem simulada dos testes, com as portas e a base
    de ruas lidas da produção; a rota e os pacotes que a leitura manda foram barrados. Leu em 3 s,
    com o aviso "1 parada(s) de pacotes juntos separada(s)". O "67" chegou em 5 entregas:
    - as duas da mercearia na porta do admin (4111), a 0 m;
    - as duas do condomínio na porta delas (4033), a 1,5 km dali;
    - a sem complemento na porta geral do 67, que é o mesmo ponto da mercearia.
    As três do mesmo ponto abrem em leque. Os prints ficaram no diretório de rascunho da sessão.
  - **O que faltava** (a validação, o "Estou aqui" longe de um pino bom, a limpeza dos dados de
    teste e o aviso aos motoristas) está nos itens abaixo.
  - **Os testes no endereço publicado (27/10, por volta de 00:30):** com `APP_URL` no GitHub
    Pages e a nuvem simulada, sem gravar na produção. Passaram 53 de 53, de `separar`,
    `porta-longe` e `mapa`:
    - a separação sozinha, com porta verificada e com sugestão;
    - o leque e o cartão de cada uma;
    - separar sem sinal e reabrir;
    - Desfazer;
    - a porta por complemento, e a sem complemento na porta geral;
    - Resetar e reler;
    - o "Entreguei aqui" e o "Estou aqui" a mais de 3 km sem porta nem passagem, e o Entreguei
      sem GPS.
  - **Aviso aos motoristas:** dado pelo próprio dono na noite de 26/10. Mostrou os três pinos
    da mercearia juntos, que é o normal (mesma porta), e as duas do condomínio na porta que o
    Pedro marcou. Pediu que testem na rua.
    - Em vez do celular do dono, a validação fica para o uso dos motoristas em 27/10. Conferir
      depois, no banco, os toques de "Separar", as paradas separadas sozinhas e se algum
      "Entreguei aqui" foi barrado pela trava.
    - Correção de um texto de revisão para não ir aos motoristas: o "Estou aqui" longe não
      entrega nada, só deixa o pino onde está. Quem entrega sem mexer na porta é o "Entreguei
      aqui" longe.
  - **Dados de teste (levantados em 27/10, só lendo):**
    - quatro rotas na conta de admin de 26/10, cópias de planilhas antigas do Luan: 114 pacotes às
      14:00 (a de 24/10), 66 às 14:00 (19/10), 92 às 18:00 (21/10) e 79 às 18:04 (23/10). Só a de
      79 tem entregas, duas às 18:06 na `49004390|468`;
    - as correções de admin 4107 a 4110, às 18:05–18:06 na mesma `49004390|468`. Ficam a 0–25 m
      da porta que o Luan marcou em 23/10 (3749) e da de admin 3753; a porta não muda com nem sem
      elas;
    - nenhuma passagem nem lugar da conta de admin desde 26/10;
    - as outras correções de admin desde 26/10 são de verdade e ficam: as portas marcadas a
      pedido do dono (4008, 4009, 4011, 4033, 4034, 4111) e as aprovações das correções dos
      motoristas (4044, 4045, 4064 a 4069, 4090, 4105, 4106), cada uma a 0 m da marca do
      motorista.
  - **As quatro rotas de teste foram apagadas** às 00:42 de 27/10, hora de Aracaju, com
    autorização do dono só para elas.
    - **Rotas:** `48e31fc4-7d3a-4dbf-9285-c2b4d1d6c3f2`, `13dc3f85-4673-40ec-8f0b-62edb779e6b7`,
      `d36716d6-0e95-45df-8be4-558071dccc2b` e `efe5b15c-d8cd-4537-a88d-8bd379771182`. Os 351
      pacotes delas foram junto, pelo `on delete cascade`.
    - **Por que direto no banco:** o Admin não conseguia apagar. O "Apagar" de lá só aparece para
      rotas do dia de hoje sem nenhuma entrega.
    - **Método:** antes de apagar, cada rota foi conferida igual à cópia, com a mesma conta e o
      mesmo número de pacotes. O filtro levou o id e a conta de admin. Nenhum motorista tinha rota
      aberta em 27/10.
    - **Contagem antes → depois:**

      | | antes | depois |
      |---|---|---|
      | rotas | 154 | 150 |
      | pacotes | 14.626 | 14.275 |
      | correções | 3.804 | 3.804 |
      | passagens | 3.886 | 3.886 |
      | lugares | 1.277 | 1.277 |

    - **Conferências:**
      - não ficou pacote nenhum das quatro rotas;
      - as duas entregas de teste das 18:06 sumiram;
      - as duas entregas reais do Luan na `49004390|468`, da rota dele de 23/10, continuam;
      - as correções 4107 a 4110 continuam;
      - a cópia segue legível, com 4 rotas e 351 pacotes.
    - **Cópia:** `OneDrive/backups/rota-entregas/consertos/rotas-de-teste-admin-2026-10-26.json`.
  - **As correções 4107 a 4110 ficam**, por decisão do dono. Estão a 0–25 m da porta certa, não
    mudam a porta e não confundem o motorista; apagar seria limpeza cosmética, com escrita no
    banco sem ganho.
  - **Fechamento:** a liberação não tem mais pendência de dados, de registro nem de publicação.
    Fica só a conferência do uso na rua em 27/10, como está no aviso acima.
- **Conserto dos dados, pré-requisito da separação sozinha** (sem ele, a mercearia e o 50 do
  condomínio chegariam separados com o pino a 18 km). Autorizado pelo dono para o conjunto exato,
  feito às 18:13 de 26/10:
  - apagadas `correcoes` 4022 e 4023 e `observacoes` 5639 (chave `…|67|areia branca|aracaju|mercearia
    nova opcao`), e `correcoes` 4014, 4015 e 4016 e `observacoes` 5632 (chave `…|50|areia
    branca|aracaju|por tras do condominio`);
  - gravada a marcação de admin `correcoes` 4111 na chave da mercearia, em -11.06524,
    -37.136334: a entrega do Pedro às 09:06, ±4 m, a 5 m do ponto do dono;
  - relido depois: mercearia só com a 4111; a do 50 vazia (volta à porta geral do 50); a geral
    do 67 com 3970, 3981 e 5579 intactas; a geral do 50 intacta; os 9 pacotes das chaves gerais
    entregues;
  - cópia dos registros apagados: `OneDrive/backups/rota-entregas/consertos/chico-mendes-2026-10-26.json`.
- **Complemento do conserto: apagada a `observacoes` 5636** às 00:20 de 27/10, hora de Aracaju,
  com autorização do dono só para ela.
  - **O que era:** passagem do Pedro, 26/10 às 14:23:56, gravada da base (-10.918952,
    -37.069245, ±4 m) na chave `…|67|areia branca|aracaju|por tras do condominio portal`. Ficava a
    18,2 km da porta 4033.
  - **Por que saiu:** não mudava pino nenhum, porque a porta de admin vence e ela estava longe
    demais para contar. Mas o `nomear_ruas` usa o `rua_chave` das passagens e podia chamar de
    "Chico Mendes" um trecho perto da base. Era o único registro do Pedro em 26/10 a menos de 500 m
    daquele ponto.
  - **Cópia:** `OneDrive/backups/rota-entregas/consertos/observacao-5636-2026-10-26.json`.
  - **Como foi apagada:** o registro foi conferido igual à cópia antes de apagar, e o filtro levou
    id, chave, motorista e coordenadas.
  - **Antes e depois:** 226 registros nas chaves da Chico Mendes e do Pedro em 26/10. Depois,
    225: só a 5636 sumiu, nenhum mudou, nenhum novo.
  - **Reconsulta da chave:** a porta continua a 4033 (confirmada, admin, -11.073285, -37.125546),
    e nenhuma passagem sobrou nela.
  - **Os pontos certos do Pedro na Chico Mendes continuam todos lá:**
    - as seis correções do condomínio (4012 a 4021), a 0–43 m da porta;
    - a das 09:06 na geral do 67 (3981), com a passagem 5579, no ponto da mercearia;
    - as do 50, do 46 e do 275 de 26/10;
    - as de 28/09, 14/10 e 16/10.
    Cada uma está a 0–108 m da porta que os motoristas recebem.

### Ficha da versão do "Separar" (para a autorização)

- **Commits:** `b46c602` (anotação do caso) e `d05c85c` (o app). O commit seguinte só acrescenta
  testes e esta ficha, e vai **sem** a marca de não publicar: o GitHub decide pelo commit do
  topo do envio, e com a marca nele nada seria publicado. O código do app publicado é o do
  `d05c85c`.
- **No ar hoje:** `918d045`, versão `mvh6s726`, publicada em 20/10 às 18:19 de Aracaju. Tudo
  depois dele foi anotação, sem publicação.
- **Evidências:** 212 testes ponta a ponta e 498 de unidade passando, e a checagem de tipos
  (26/10). Do "Separar": 4 de unidade e 5 ponta a ponta em 412×915, com a planilha `rota-e`
  (a mesma rodovia com nomes inventados): separar e marcar uma; recarregar logo depois de
  separar e depois de marcar (texto, pacote, entrega e porta de cada uma ficam); separar sem
  sinal e reabrir; desfazer antes de entregar (junta) e depois (desfaz só a entrega); arrumar uma
  separada leva junto só a de mesmo complemento; a porta já marcada para um complemento chega
  ao separar. Quinze sabotagens, uma por proteção, quebram o teste certo; a da gravação sem
  sinal passava com rede (a consulta à nuvem gravava de novo e escondia), e por isso existe o
  teste sem sinal.
- **Limites, conscientes:**
  - Rota lida antes da atualização não ganha "Separar" (não guardou o texto de cada pacote); não
    perde nada, e não precisa ser apagada nem lida de novo.
  - Complemento vazio usa a chave geral do endereço; complemento repetido divide a porta ("Na
    mercearia" é a "Mercearia").
  - Separar renumera as paradas seguintes da rota.
  - O "Endereços verificados" do Admin conta pela chave geral do pacote: porta confirmada só
    pelo complemento não aparece lá.
- **Risco aceito:** uma entrega sem complemento pode receber a porta geral do endereço, hoje a
  mercearia no "Chico Mendes, 67" (marcada pelo Pedro). A correção definitiva depende da
  ferramenta de portas do Admin, fora deste escopo.
- **Fora do escopo:** a ferramenta de portas gravar pelo complemento (pede a mesma regra em
  `ferramentas/chave-rua.mjs`, com o teste que compara as duas) e mexer no pino geral do
  "Chico Mendes, 67". Tarefa separada, sem bloquear esta.
- **Plano de volta:**
  - Gatilho: motorista sem conseguir entregar ou marcar, pacote sumindo ao separar ou
    desfazer, ou pino indo para lugar errado depois de separar.
  - Passos: voltar publicando o `918d045`/`mvh6s726`, ou um revert equivalente do `d05c85c`,
    conforme o estado do repositório no momento (com outros commits depois dele, o revert pode
    pedir ajuste). Publicar como sempre, fora da rota.
  - Dados: nada precisa ser apagado. A versão anterior abre a rota já separada (as entregas
    separadas são paradas comuns, com o seu texto e o seu pacote; o campo novo é ignorado).
    As portas gravadas pelo complemento ficam no banco como chaves que ninguém consulta, e o pino
    dessas entregas volta ao da chave geral na próxima consulta à nuvem.
  - Conferir a volta: `versao.json` no ar com a versão nova da volta; no celular, "Versão do
    app" em Mais; uma rota separada abrindo e entregando.
- **Validação depois de publicar** (na conta do dono, com a planilha `rota-e`, que grava rota,
  pacotes e portas de teste no banco de verdade): conferir a versão no celular; ler a planilha;
  ver os dois cartões; separar e desfazer; separar de novo, entregar uma e ver as outras
  pendentes; recarregar e conferir; "Resetar a rota" (em Mais), ler a planilha de novo, separar e
  ver a porta pelo complemento (no mesmo dia sem resetar, os pacotes já estão no aparelho e não
  entram de novo). No fim, apagar a rota pelo Admin, e eu listo as marcações de teste para apagar.
- **Aviso para os motoristas:** "Agora você pode separar os pacotes de uma mesma parada e
  confirmar cada entrega individualmente. A novidade vale para planilhas importadas depois da
  atualização. Não precisa apagar nem reimportar uma rota em andamento."
- **Autorização:** do dono, em 26/10, para o `f0bbc6b` (com `b46c602` e `d05c85c`), com a
  condição da revisão de esperar o fim da tarde. Às 12:30 o dono dispensou a espera ("não precisa
  esperar, pode subir"; "eles querem a atualização na rua já").
- **Publicação, 26/10:**
  - Enviado às 12:30 de Aracaju, hora conferida pelo node. Antes, o banco mostrava as duas rotas
    do dia completas (Pedro 66/66, Luan 61/61), a última entrega 97 min antes, e o topo era o
    `f0bbc6b` sem nada alterado.
  - GitHub: "testar" e "publicar" passaram no `f0bbc6b`. No ar: versão `mvpezugf` (26/10, 12:31),
    e o código publicado tem o "Separar os N pacotes", o "Entreguei aqui" por entrega separada e o
    aviso da porta guardada pelo complemento.
  - **Desvio:** publicado ao meio-dia, não no fim da tarde que a revisão pôs como condição, por
    decisão do dono, com ninguém na rua.
  - **Falta:** a validação no celular do dono pelo roteiro acima; apagar a rota e as marcações de
    teste depois dela; o aviso aos motoristas (o dono manda).

- **O caso.** "Rodovia Ecologista Chico Mendes, 67", CEP 49007-000, Areia Branca: na rota do dia,
  5 pacotes de clientes diferentes. Dois "mercearia nova opção", dois "por trás do condomínio
  portal" e um sem complemento, com 1,4 km entre a mercearia e o condomínio (pontos dados pelo
  dono). A Shopee pôs os 5 na mesma parada e no mesmo ponto (a 33 m do condomínio).
- **Por que o app não deixa separar.** Na leitura da planilha, linhas com a mesma rua, número e
  CEP viram uma parada (`adicionarDaPlanilha`); do complemento só contam apto, bloco, casa, sala,
  lote e quadra (`complementoChave`). Uma parada, um pino: "Entregue" marca os 5 e "Arrumar o
  pino" move os 5. Na nuvem é uma porta só: o CEP termina em 000, então a chave é a da rua
  (`chaveLugar`), e todo "Chico Mendes, 67" divide a posição.
- **O que ficou gravado.** O Pedro marcou os 5 de uma vez às 09:06, na mercearia, e o pino da
  chave foi para lá; a Shopee registra o do condomínio entregue às 08:55. A rota do Luan tem os
  mesmos 5 pacotes (cópia da mesma planilha), por fazer.
- **Medido no backup de 26/10:** juntar está certo quase sempre. De 2.034 paradas com 2 ou mais
  pacotes da mesma chave, 781 têm complementos diferentes, e são o mesmo prédio escrito de outro
  jeito ("cond maui" / "condominio maui") ou apartamentos diferentes: separar pelo complemento
  quebraria os prédios. O caso é o do CEP genérico com o mesmo número para lugares longe. Nem
  restrito à chave da rua (CEP genérico ou sem CEP) dá para decidir sozinho: de 103 paradas
  juntadas, 51 têm complementos diferentes, quase todas condomínios da orla com apartamento.
- **A proposta de antes** previa a chave com complemento só para a chave da rua. Com a decisão do
  dono, vale para toda parada separada, qualquer que seja a chave: o motorista separar já diz que
  ali são lugares diferentes. A nuvem aceita qualquer chave de 3 a 300 letras: sem migração.

## Backup: as quatro tabelas que faltavam (21/10, pergunta do dono): backup conferido, restauração não

**Estado: backup das quatro tabelas conferido; restauração completa ainda não validada.**

- **O que faltava.** A lista de tabelas do backup é de 20/09 e não acompanhou o banco: `lugares`
  (010), `reclamacoes` (018), `uso_dos_botoes` (016) e `buscas_de_lista` (026) nunca foram salvas,
  embora o README dissesse "todas as tabelas". A que importa é `lugares`: 1.094 posições guardadas
  pelo nome do lugar (condomínio, loja), que se perderiam junto com o Supabase. Aprovado pelo dono
  e pela revisão em 21/10: as quatro, no mesmo destino e com a mesma guarda das outras.
- **A leitura mudou para todas as tabelas.** Cada página começa depois da última linha lida
  (pela chave da tabela), não num número de linha. A `uso_dos_botoes` não tem `id` (a chave são
  quatro colunas), e o `order=id` de antes faria o backup da noite parar inteiro nela. E contar
  linhas repete ou pula quando alguém grava no meio da leitura. A ordem é sempre por uma chave
  única com todas as partes no ponto de partida da página: o `id` (chave primária) em nove
  tabelas, e as quatro colunas da chave primária na `uso_dos_botoes`.
- **O que isso não garante** (revisão de 21/10): o backup não é uma fotografia do banco num
  instante. Linha gravada durante a leitura com chave antes do ponto já lido fica para o backup
  seguinte; uma que mude de chave no meio (nenhuma tabela troca chave hoje) pode sair duas vezes
  ou nenhuma; e entre uma tabela e outra o banco anda: um pacote de rota criada depois de lidas as
  rotas iria sem a rota dele, e a restauração recusaria esse pacote. Fotografia única pede uma
  transação só (`repeatable read`) lendo tudo, o que o PostgREST não dá entre pedidos. O backup
  roda às 21h, fora da rota; não está sendo mudado por isso.
- **Ensaio local** (Postgres e PostgREST descartáveis, limite de 1.000 linhas como o Supabase; nada
  disso no repositório): as três formas de chave (quatro colunas, `id` numérico, `id` uuid), valores
  com vírgula, parêntese, aspas, barra, ponto, acento e o vazio, páginas de 1.000, de 7 e de 1, e a
  ordem de texto simples e a linguística (ICU). Sempre a mesma sequência que o banco. Nos casos
  ensaiados de gravação no meio da leitura (linhas novas antes e depois do ponto lido, uma apagada
  à frente): nenhuma repetida, nenhuma das que já estavam faltando; contar linhas, no mesmo caso,
  repetiu 20 e 9. Sem as aspas nos valores do filtro, a leitura quebra nos
  valores com vírgula.
- **Conferido na produção, só lendo, às 18:10 de 21/10:** o backup numa pasta temporária, as 11
  tabelas com o número de linhas igual ao do resumo e ao do banco antes e depois, soma de
  verificação certa, nenhuma chave repetida. A pasta foi apagada depois.
- **A tarefa das 21h** roda o código desta pasta, então passa a usar este a partir da noite em
  que ele estiver aqui. Para voltar ao de antes: `git revert` deste commit; os backups antigos
  continuam na pasta.
- **A restauração está preparada, não comprovada.** Ela devolve as quatro tabelas ligando cada
  linha à conta recriada, sem o `id` gerado de lugares e reclamações, compara linha a linha e no
  fim apaga tudo do projeto de teste. As quatro saem antes das contas, porque três delas apontam
  para o perfil sem apagar junto. Falta o ensaio num projeto de teste do Supabase (o dono cria, roda
  o `banco-inteiro.sql`, põe as chaves no `.env`), e nele conferir que a limpeza deixou o projeto
  vazio, não só que ela rodou.
- **As senhas não têm backup** (o Supabase não exporta): a restauração recria as contas com senha
  nova.

## Revisão de arquitetura e produto (20/10, pedido do dono): para conversar, nada decidido

Lido o app inteiro, o banco e as ferramentas. Nada mudou no código. Os achados, por prioridade:

- **Serviços públicos sem garantia:** o mapa vem de `tile.openstreetmap.org`, a rota do servidor de
  demonstração do OSRM e a busca do Nominatim. A rota com mais de 100 pontos sai em linha reta
  inteira (`servicos/ruas.ts`).
- **Regras de acesso chamam `eh_admin()`, `eh_ativo()` e `auth.uid()` sem `(select …)`** nas 23
  políticas: o Postgres pode avaliar por linha. É a hipótese mais forte para o Admin lento; falta o
  `EXPLAIN ANALYZE`, só lendo.
- **A identidade da porta (`chaveLugar`)** tem duas formas (CEP e número, ou rua, número, bairro e
  cidade), depende do bairro que a busca respondeu, e o par CEP e número pode colidir entre ruas.
  Não medido. Proposta: apelidos da mesma porta.
- **Fila offline com perdas caladas:** recusa do servidor descarta; o corte de 3.000; a rota sem
  `at_id` reenviada nasce duplicada (o id é sorteado a cada tentativa). Entra na auditoria de entregar.
- **A posição é uma máquina de estados implícita:** 16 valores de `Precisao`, regras que mexem na
  parada em sequência, em três entradas (planilha, abrir o app, busca). Proposta: um resolvedor só.
- **Compatibilidade com estado antigo** (`voltarDoBairro`, para rotas lidas antes de 09/10): com o
  reset diário, provavelmente morta. Medir e tirar.
- **`texto.ts` com 1.079 linhas** misturando chave, leitura de print, Meli e comanda; a chave
  continua em dois lugares (`texto.ts` e `chave-rua.mjs`).
- **Um aviso só na tela** (84 chamadas de `status`): a origem de vários "um aviso apaga o outro".
- **Trabalho pesado na tela:** a otimização pode levar até 3 s por área no fio principal.
- **"Sair" desconecta todos os aparelhos** (`signOut` global); `criar_motorista` escreve direto nas
  tabelas internas do login do Supabase.
- **Sem registro de erro do celular**; endereço de cliente guardado sem prazo; `test:nuvem` escreve
  em produção; este arquivo virou diário (1.900 linhas); o dono é o único que roda migração, cria
  conta e confere motorista novo.

## Regras de acesso (024): rodada e medida na produção em 20/10; a busca de rua pede índice

Primeiro passo do plano da revisão de arquitetura, aprovado pela revisão como preparação: nada
rodado na produção.

- **O que muda:** `supabase/024_regras_avaliadas_uma_vez.sql` põe `eh_admin()`, `eh_ativo()` e
  `auth.uid()` dentro de `(select …)` nas 23 regras, com `alter policy`: mesmos nomes, comandos,
  papéis e a mesma conta. O fim do arquivo traz, comentada, cada regra como era, para voltar.
  Entrou também no fim do `000_rodar_tudo.sql` e do `banco-inteiro.sql`.
- **Nenhuma regra muda, conferido num Postgres 17 local** com o `banco-inteiro.sql`: o retrato do que
  admin, dois motoristas e um desativado veem em 9 tabelas e de 19 tentativas de gravar, apagar e
  mudar, cada um (112 linhas), saiu igual antes e depois, até na soma de verificação das linhas.
  Três sabotagens (o desativado vendo as marcações dele, o admin criando pacote na rota dos outros,
  o motorista vendo todos os perfis) mudam o retrato. O `banco-inteiro.sql` novo, de um banco vazio,
  e o `000_rodar_tudo.sql` sobre o de antes rodam sem erro e deixam 0 regras com função solta.
- **Sinal local, com dados inventados no tamanho da produção** (500 rotas, 30 mil pacotes, 4 mil
  marcações, 15 mil trechos de rua), três rodadas antes e três depois, como o admin: contagem das
  rotas de 14 dias de 108 a 144 ms para 16 a 17 ms; pacotes do dia de 7 a 11 para 2 a 3; marcações
  da semana de 12 a 14 para 2; busca de rua, a do celular de todo motorista, de 8 a 10 para 0,5. O
  plano mostra o filtro `eh_admin() OR (eh_ativo() AND …)` em cada uma das 8.040 linhas de pacote.
  Não é o número da produção: lá entram rede, o servidor do plano grátis e o PostgREST.
- **Medição de antes, na produção (20/10, rodada pelo dono no SQL Editor, como o admin):**
  PostgreSQL 17.6; rotas 134, pacotes 12.660, correcoes 3.096, observacoes 3.148, ruas 23.982,
  perfis 11; regras com função solta: 23.

  | consulta | tempo | o que conferiu |
  |---|---|---|
  | contagem das rotas de 14 dias (a chamada do Admin) | 177 ms | 76 rotas |
  | a mesma, por dentro | 109 ms | 6.995 pacotes, `eh_admin()` em cada |
  | rotas de 14 dias com o motorista | 2 ms | 76 |
  | pacotes do painel do dia | 1,5 ms | 62 |
  | marcações da semana | 43 ms | 950 |
  | busca de rua por parte do nome | 814 ms | 23.982 trechos para achar 72, `eh_ativo()` antes do nome em cada |

  - Confirma a hipótese: o plano mostra a função avaliada linha a linha. Na base de ruas a regra
    vem antes do filtro do nome (a regra de acesso sempre roda primeiro), e é a busca do celular de
    todo motorista: `servicos/base.ts` faz a busca por parte do nome quando a rua não sai pelo nome
    exato, e mais duas (bairro e conjunto, por expressão regular) por endereço com bairro ou
    condomínio. É ali que deve estar o ganho maior, não no Admin.
  - O Admin: os 177 ms são uma parte pequena dos 2,1 s que a contagem levava medida pelo app em
    19/10; o resto é rede e ida e volta. A 024 deve ajudar pouco ali.
- **Rodada pelo dono em 20/10, e medida de novo logo depois, com a mesma consulta:** regras com
  função solta 0.

  | consulta | antes | depois |
  |---|---|---|
  | contagem das rotas de 14 dias (a chamada do Admin) | 177 ms | 77 ms |
  | a mesma, por dentro | 109 ms | 15 ms |
  | marcações da semana | 43 ms | 3,6 ms |
  | rotas de 14 dias com o motorista | 2,0 ms | 1,6 ms |
  | pacotes do painel do dia | 1,5 ms | 0,8 ms |
  | busca de rua por parte do nome | 814 ms | 566 ms |

  - O critério foi cumprido: 23 para 0, e a contagem e a busca caíram de forma medida.
  - A busca de rua caiu menos que o esperado. A regra agora é calculada uma vez (de 25.705 para
    1.724 acessos à memória do banco), mas a consulta continua lendo os 23.982 trechos com
    `ilike '%palavra%'`, e é esse filtro que custa os 566 ms. Não é mais a regra de acesso: é a
    falta de um índice para busca por parte do nome (trigramas, `pg_trgm`).
  - **Corrigido em 20/10, com as medições da 025:** os 566 ms não eram o custo da busca. O mesmo
    plano, com os mesmos 1.724 acessos, levou 381, 36 e 332 ms em três rodadas; a busca que não
    acha, com a mesma leitura inteira, ficou em 22 a 25 ms nas três. Escrevi antes que a primeira
    busca pesada de cada rodada saía a mais lenta; a terceira rodada desmentiu (a de 332 ms não foi
    a primeira). A causa não sei; o palpite é a máquina compartilhada do plano grátis. Cache frio não é: em
    nenhuma das medições houve leitura de disco (`shared read`), todas as páginas já estavam na
    memória do banco. O que não varia são os
    acessos, e a queda da 024 está neles: contagem das rotas de 8.152 para 1.084, por dentro de
    8.005 para 937, marcações da semana de 1.341 para 46, busca de rua de 25.705 para 1.724.
    Comparar pelos acessos. Tempo, só dentro da mesma rodada, e nem assim uma amostra só basta:
    uma consulta pode sair 10 vezes mais lenta sozinha; para valer, repetir cada uma.
  - **Só o índice não basta (conferido num Postgres 17 local em 20/10):** com a regra de acesso, o
    Postgres só usa índice para comparação marcada como segura para rodar antes da regra
    (`leakproof`). O `=` é; `ilike` e `~*` não são. Com 24 mil trechos inventados e o índice de
    trigramas em `nome_chave`, a busca como `postgres` usa o índice (0,7 ms), e como o app
    (`authenticated`) continua lendo a tabela inteira (18 a 36 ms). Medir como `postgres` mostraria
    um ganho que o celular não tem. Funciona por dentro de uma função do banco (`security definer`,
    como `posicoes` e `lugares_conhecidos`) que confere `eh_ativo()` ela mesma: 1 ms, e o desativado
    não recebe nada. Isso pede mudar o `servicos/base.ts`, e portanto publicar.
  - **Também conferido local:** `create index concurrently` falha quando vai junto com outras
    instruções numa ida só (viram uma transação, e tudo é desfeito), e não faz falta aqui: o
    motorista só lê `ruas`, e o índice comum bloqueia só a gravação, por 0,2 s. Repor 20 mil trechos
    (o que o `prefeitura -- gravar` faz) passa de 0,3 s para 0,8 s com um índice, 1,4 s com três.
  - Feito em 20/10, na seção seguinte: as três buscas da base de ruas medidas como o app, e a 025
    com os índices e as funções rodada entre duas medições. Falta o app chamar as funções.
  - No Admin, o banco já não é o gargalo: as consultas dele somam menos de 100 ms. A demora que o
    app media (a contagem em 2,1 s em 19/10) está na rede e nas idas e voltas, e é outra frente.

## Buscas da base de ruas (025): rodada e medida na produção em 20/10; o app ainda não chama as funções

Passos 2 e 3 do plano, aprovados pela revisão. O dono rodou a medição, a 025 e a medição de novo.
O app não mudou: continua buscando direto na tabela.

- **Na produção, a medição de depois** (as duas formas na mesma rodada, como o app; tempo e acessos
  à memória do banco):

  | busca | hoje, direto na tabela | pela função da 025 |
  |---|---|---|
  | rua por parte do nome, acha (72) | 36 ms, 1.724 | 1,0 ms, 63 |
  | rua por parte do nome, não acha | 25 ms, 1.724 | 0,4 ms, 11 |
  | é bairro?, acha | 7,2 ms, 2.366 | 0,6 ms, 32 |
  | é bairro?, não acha | 12,8 ms, 4.632 | 0,7 ms, 133 |
  | conjunto parecido, "acha" | 4,0 ms, 562 | 0,4 ms, 25 |
  | conjunto parecido, não acha | 3,4 ms, 562 | 0,4 ms, 23 |

  - Por dentro de cada função, o plano usa o índice de trigramas dela. Direto na tabela, como o app
    faz hoje, a rua lê os 23.982 trechos, o bairro passa por 9.444 a 17.923 pelo índice comum (que
    só serve de lista), e o conjunto lê os 2.687 que têm conjunto.
  - O mesmo número de linhas nos dois caminhos em todas (72 e 72, e assim por diante). A
    equivalência linha a linha foi provada no ensaio local.
  - **O termo de conjunto "que acha" não achou nada na produção** (nenhum conjunto com "augusto" em
    Aracaju na base), então o caso que acha do conjunto ficou sem medir lá. A medição ganhou um
    caso com o termo tirado da própria base (a palavra mais comprida do conjunto mais comum de
    Aracaju, com os acentos do `comAcento`). Rodado na produção em 20/10, o termo saiu "vivendas":
    direto na tabela 68 linhas, 562 acessos, 4,1 ms; pela função 68 linhas, 63 acessos, 0,7 ms, com
    o índice de conjunto no plano. A lacuna fechou.
  - Os três pares ficaram: as três buscas liam a tabela inteira ou quase, e pela função passam a ler
    de 11 a 133. O ganho de tempo é pequeno em número: de 3 a 36 ms para menos de 1 ms por busca, com
    a ida e volta do celular, de 100 a 300 ms, por cima. Os índices somam 1,8 MB (de 4,2 para 6,0).
  - A variação da produção aparece aqui: a mesma busca de rua direto na tabela levou 381 ms na
    medição de antes, 36 ms na de depois e 332 ms na do conjunto.

- **A medição:** `supabase/medir_buscas_da_base.sql`, só leitura, para rodar antes e depois da 025.
  As buscas do `servicos/base.ts` como o app manda (rua por parte do nome; é bairro?; conjunto
  parecido; e a busca pela chave, de todo endereço, de controle), cada uma com um termo que acha e
  um que não acha, como o app (`authenticated`). Diz também se o `pg_trgm` está instalado, a
  ordenação do banco e os índices de `ruas`. Quando as funções da 025 existem, mede a chamada delas
  como o app e o plano de dentro de cada uma (o corpo preparado com plano genérico, como o dono:
  é assim que uma função `security definer` de linguagem sql roda).
- **A 025:** `supabase/025_buscas_da_base.sql` cria o `pg_trgm` no esquema `extensions`,
  três índices de trigramas (`nome_chave`, `bairro`, `conjunto`) e três funções que fazem as três
  buscas: `ruas_por_parte_do_nome`, `bairro_na_base` e `conjuntos_na_base`. São `security definer`
  com `search_path` vazio, todo nome com o esquema, `eh_ativo()` conferido dentro, só
  `authenticated` executa; as mesmas colunas, filtro e limite da busca de hoje. Sem `concurrently`.
  Entrou no fim do `000_rodar_tudo.sql` e do `banco-inteiro.sql`.
- **Ensaio local** (Postgres 17, `banco-inteiro.sql` publicado, 23.982 trechos inventados, como o
  app), com as mesmas consultas do arquivo de medição:

  | busca | hoje, direto na tabela | pela função da 025 |
  |---|---|---|
  | rua por parte do nome, acha | 15 ms, 1.852 acessos | 0,7 ms, 102 |
  | rua por parte do nome, não acha | 19 ms, 2.000 | 0,3 ms, 14 |
  | é bairro?, acha | 0,2 ms, 3 | 0,6 ms, 35 |
  | é bairro?, não acha | 10 ms, 2.000 | 1,3 ms, 625 |
  | conjunto parecido, acha | 1,8 ms, 208 | 2,6 ms, 281 |
  | conjunto parecido, não acha | 6 ms, 2.007 | 0,4 ms, 26 |

  - O índice ganha em todo "não acha" e na rua; no bairro e no conjunto que acham, a busca de hoje
    para no primeiro que serve e a função chega a ser um pouco mais lenta. Na produção o bairro que
    acha também ganhou: lá o índice comum passa por 9.444 bairros em ordem antes de chegar a Jardins.
  - **Equivalência:** 63 comparações (admin, motorista, desativado, sem perfil), as mesmas linhas
    nos dois caminhos; desativado e sem perfil não recebem nada, o anônimo é recusado nos dois.
    Cinco sabotagens quebram a comparação: sem `eh_ativo()`, `=` na cidade, `~` no lugar de `~*`,
    sem o revoke do `anon` (o ensaio dá execução ao `anon` por padrão, como o Supabase) e outro
    limite. A primeira rodada das sabotagens passou com a base vazia, por um erro na semente; o
    ensaio agora para sem os 23.982 trechos, e a comparação acusa se o motorista não acha nada.
  - **`security invoker`, como a revisão preferia:** o mesmo resultado, mas lê a tabela inteira
    (cerca de 2.000 acessos, 31 a 58 ms), porque roda com a regra na frente. Por isso `definer`.
  - O `banco-inteiro.sql` novo monta de um banco vazio; o `000_rodar_tudo.sql` roda duas vezes
    sobre o banco de antes; a 025 roda de novo sem erro.
- **Achado à parte, de antes da 025:** o `000_rodar_tudo.sql` não roda num banco que já tem trechos
  da prefeitura. A trava de `fonte` da 013 volta antes de a 014 aceitar `prefeitura` e recusa as
  linhas. Num projeto novo não acontece; na produção, quem roda é cada migração sozinha.
- **Próximo, sem pressa:** o `servicos/base.ts` chamar as três funções no lugar das buscas direto
  na tabela (três lugares), com a nuvem simulada dos testes respondendo a elas, publicado à parte.
  O motorista quase não deve sentir: são dezenas de milissegundos por endereço. A demora de um
  minuto para localizar a lista está em outro lugar: os endereços vão um depois do outro e o
  Nominatim espera 1,1 s entre chamadas. Quanto custa cada fonte é a telemetria (passo 3), que é a
  frente que mais vale agora.

## O minuto de localizar a lista (20/10): o registro que existe não responde, falta telemetria

Antes de construir telemetria, a revisão aprovou olhar o que já está gravado: `pacotes.fonte`, a
origem da posição de cada pacote, que o app manda ao fim da busca e ao fazer a rota.

- **Contado pelo dono em 20/10**, nas 42 rotas com entrega dos últimos 14 dias (1.934 portas, cada
  porta contada uma vez por rota): censo 510; nossa base 1; Nominatim, "não achou", CEP e memória do
  aparelho 0; mudadas pelo motorista 39; sem origem nenhuma 221, em 5 rotas inteiras (rotas que
  nunca chegaram a registrar). As outras 1.163 têm origens que a consulta não separou: errei a
  lista e deixei de fora `planilha`, `outro motorista`, `minha correcao`, `vizinha` e `bairro`.
  Separadas numa segunda consulta: planilha 693 (36%), censo 510 (26%), minha correção 252 (13%),
  sem registro 221 (11%), outro motorista 203 (10%), marcada pelo motorista no dia 39 (2%),
  centro do bairro 15, nossa base 1.
- **Essa conta só vê rota de planilha, por construção.** Só a planilha cria rota e pacotes na
  nuvem (`operacoesDaPlanilha`, chamada só no `importarPlanilhas`); a lista lida de print ou
  gravação, ou colada, não vira pacote (anotado em 02/10, em "A busca de Todos os endereços"). E a
  lista que leva um minuto é justamente essa, em que toda parada chega sem posição. Na rota de
  planilha a busca quase não pesa: 16 das 1.934 portas saíram dela. O resto veio da própria
  planilha, da porta do censo, das portas de entregas já feitas e do motorista.
  - As 5 rotas sem registro nenhum: o registro sai no fim da busca dos pendentes, que nem começa
    quando toda parada da planilha já tem posição, e ao fazer a rota no app. Rota de planilha
    completa que não foi feita no app fica sem registro. Hipótese, não conferida.
- **O registro não diz quanto a busca custou, e não vai dizer.** Ele guarda a origem final, e a
  final esconde o caminho:
  - a parada da planilha já vem com posição e nem passa pela busca;
  - as portas que já tiveram entrega (`outro motorista`, `minha correcao`) só são pedidas à nuvem
    depois da busca inteira (`acoes/enderecos.ts`, fim do `buscarPendentes`), e passam por cima do
    que a busca achou;
  - o censo e as correções do motorista também passam por cima depois.

  Uma porta que esperou o Nominatim e depois recebeu a porta conhecida aparece como "outro
  motorista". O zero do Nominatim diz só que nenhuma posição final veio dele.
- **Hipótese para a telemetria medir, não construir ainda:** a parada pendente cuja porta a nuvem
  já conhece passa pela busca inteira, com as esperas do Nominatim, para ser trocada no fim. Pedir
  as portas conhecidas antes da busca pularia essas. Há um motivo para a ordem de hoje: a linha sem
  CEP e sem bairro só tem chave depois que a busca acha o bairro. Mas a que tem CEP ou bairro já tem
  chave antes.
- **Próximo:** a telemetria do passo 3, por busca de lista, sem endereço nenhum: de onde veio a
  lista (planilha, print, gravação, colada), quantas pendentes, o tempo total, chamadas e tempo de
  cada fonte (a espera do Nominatim à parte), em qual fonte cada uma terminou, e quantas tinham
  porta já conhecida na nuvem. Numa tabela própria, que não dependa de rota nem de pacote: senão
  ela também só veria a planilha.

## Telemetria da busca de lista (026): o app grava desde 20/10 (`d3532d2`); coletar antes de mexer na busca

Passo 3 do plano. Desenho aprovado pela revisão em 20/10, com os ajustes abaixo. O dono rodou a 026
em 20/10, e a conferência saiu como a do ensaio: tabela com a regra de acesso ligada, as regras
`buscas_gravar` (INSERT) e `buscas_ver` (SELECT), `authenticated` só com INSERT e SELECT, nenhuma
permissão para o anônimo, e o gatilho. O app ainda não grava.

- **A tabela:** `supabase/026_buscas_de_lista.sql` cria `buscas_de_lista`, uma linha por vez que o
  app busca as pendentes de uma lista. Só números com limite e a origem da lista numa lista
  fechada (planilha, print, gravação, colada, mista, de novo); nenhum endereço, CEP, rua, bairro,
  condomínio, coordenada, texto da lista ou campo livre. Tempo total, e chamadas e tempo de cada
  fonte (Nominatim com a espera da vez à parte, CEP, censo, banco), em qual fonte cada pendente
  terminou (a soma fecha com as pendentes), e as pendentes com porta já conhecida na nuvem: quanto
  tempo e quantas chamadas ao Nominatim custaram, e em quantas a busca achou outro lugar a 30 m
  ou mais. Entrou no fim do `000_rodar_tudo.sql` e do `banco-inteiro.sql`.
- **Quem pode:** o motorista ativo grava e lê só os dele, quem administra lê todos, ninguém muda
  nem apaga, o anônimo nada. Some sozinho depois de 90 dias; no máximo 50 por motorista por dia, o
  resto ignorado sem erro. As duas coisas num gatilho, porque a regra de acesso não conta o que o
  motorista não pode ler e o banco não tem agendador.
- **Onde saiu do desenho da revisão, e por quê:**
  - o motorista lê os dele, não só o admin: com a regra de acesso, o "se já existe, ignora" do
    Postgres só vale para quem enxerga a linha que já existe, e sem isso o reenvio da fila era
    recusado (o ensaio pegou);
  - o id vem do app, sem valor padrão, para o reenvio bater no mesmo registro;
  - sem "terminou na planilha", que a pendente nunca é; com base, CEP e "outras", para a soma
    fechar;
  - a hora do aparelho junto com a do banco, porque a fila pode entregar horas depois;
  - 50 por dia, não 20: o limite é contra um defeito em laço, e o dia ruim, de várias buscas, é o
    que mais interessa medir.
- **A porta conhecida, conferido no código:** quando a nuvem traz a porta verificada, ou arrumada
  pelo próprio motorista, ela sempre passa por cima do que a busca achou, e o achado fica em
  Conferir como "Posição de antes" (`logica/compartilhadas.ts`). A busca hoje não corrige a porta
  conhecida; pular a busca tiraria essa alternativa. Por isso a coluna das que a busca pôs longe.
- **Ensaio local** (Postgres 17, `banco-inteiro.sql` publicado, admin, dois motoristas, desativado,
  sem perfil e anônimo, com as permissões que o Supabase dá por padrão a tabela e função novas):
  57 linhas de retrato iguais ao esperado (gravar o seu, em nome de outro, reenviar, ler, mudar,
  apagar, origem inventada, contagem negativa, sem id; o limite em 50; o de 91 dias some, o de 89
  fica). Seis sabotagens quebram o retrato: gravar em nome de outro, desativado gravando,
  motorista lendo os dos outros, sem limite, sem validade, sem o revoke. O `banco-inteiro.sql` novo
  monta de um banco vazio, o `000_rodar_tudo.sql` roda duas vezes sobre o de antes, a 026 roda de
  novo sem perder nada.
  - Um engano meu, pego antes de valer: a primeira conferência das permissões rodou no banco da
    última sabotagem (a sem o revoke) e mostrou o anônimo com tudo. Refeita com a 026 de verdade:
    `authenticated` só grava e lê, o anônimo nada.
- **Publicada em 20/10 às 15:34 de Aracaju** (`d3532d2`, versão `mvh0w5de`), com a autorização do
  dono: no GitHub, "testar" e "publicar" passaram, e o código no ar grava na `buscas_de_lista` e na
  fila própria. A revisão pediu fora da janela de rota, e eu li a hora errada: o terminal do
  computador do dono não tem o fuso de Aracaju e deu 18:33, que era a hora de Greenwich. Foi no meio
  da tarde. Quem tinha entrega pendente não foi interrompido (a versão nova só avisa e espera
  "Atualizar"); quem não tinha recebeu a nova sozinho. Para a próxima: a hora de Aracaju sai do
  node (`toLocaleString` com `America/Maceio`), não do `date` do Git Bash.
- **Conferido no ar em 20/10:** o dono colou um endereço na conta dele e a linha chegou: origem
  `colada`, 1 pendente, 2,3 s, 0,6 s de Nominatim. Essa linha é do admin, de teste: ao ler os dias
  dos motoristas, deixar de fora o `motorista_id` do admin.
- **Premissa das consultas de acompanhamento:** elas tiram a linha de teste pelo papel (`join
  perfis`, `papel <> 'admin'`), porque a conta do dono é admin. Um teste feito com conta de
  motorista entraria na conta como uso real.
- **Primeira olhada, 20/10 às 22:51:** nenhuma linha de motorista, e é o esperado: a última rota de
  planilha de qualquer motorista foi às 09:52, antes da versão com a telemetria (15:34).
  **Corrigido em 21/10:** escrevi aqui que toda rota criada depois disso teria de ter uma busca, e
  está errado. O registro só nasce quando a lista fica com parada sem posição depois de lida
  (`buscarPendentes` sai antes do medidor quando não há pendente): planilha com a posição de todas
  as linhas não busca nada e não grava nada. Rota sem busca só é suspeita quando houve busca de
  verdade (o "Localizando…" na tela, ou pacote da rota posicionado pela busca), e as rotas só
  enxergam planilha (print, gravação e colada não criam rota).
- **A mudança no app** (aval da revisão):
  - `logica/telemetria.ts`: o medidor, que os serviços avisam a cada ida ao Nominatim (com a vez
    na fila à parte), ao ViaCEP, ao censo e ao banco, e por parada; e o registro, montado campo a
    campo só com números. A busca de lista (`buscarPendentes`) liga o medidor, anota onde cada
    pendente estava antes das portas da nuvem, e no fim guarda o registro.
  - **Fila própria** (`CHAVES.buscas`, até 30), não a do motorista: lá o registro disputaria a vez
    com entrega, desfazer e passagem, e o corte das 3.000 (que tira as mais antigas, sejam o que
    forem) podia levar uma entrega no lugar dele. Ela só anda com a do motorista vazia, uma de cada
    vez, e o que ele fizer no meio passa na frente da próxima. Recusada, sai calada; sem rede, fica.
  - O id nasce com o registro (`crypto.randomUUID`), fica gravado no aparelho e vai igual em todo
    reenvio; o banco ignora o repetido (`on_conflict=id`, `ignore-duplicates`).
  - **O id de quem buscou vai junto.** Trocar de conta não limpa nada guardado no aparelho: sem
    isso, o registro de um iria no nome do outro. Com ele, a regra da 026 recusa. A mesma troca de
    conta vale para a fila do motorista (entrega e passagem guardadas saem na sessão de quem entrar
    depois): fica para a auditoria da fila, o passo 2.
  - A origem vem de quem chama a busca: planilha (com print junto, mista), print ou gravação pelo
    tipo do arquivo lido, colada (o que ele digitou ou mudou depois de lido), compartilhada pela
    mistura, e "de novo" no botão de Conferir e nos nomes corrigidos ao abrir.
- **Onde saiu do contrato que a revisão escreveu:** os nomes e as categorias são os da 026 já
  rodada, não os do texto da revisão (renomear pediria outra migração); "tempo de outras coisas"
  não tem coluna, porque é o total menos as partes, numa busca que vai uma parada por vez; e a
  recusa não fica registrada no aparelho, porque ninguém lê o armazenamento do celular. O teste
  confere que a recusa não quebra a busca nem deixa aviso.
- **Testes:** 15 novos de unidade (a soma fecha, só as colunas da 026 lidas do próprio arquivo, só
  números, limites, origem fora da lista, a porta conhecida a 30 m, o medidor com relógio falso, a
  fila depois do trabalho dele, o que ele faz no meio passando na frente, sem rede com o mesmo id
  depois de reabrir, recusa calada, fila dele cheia intocada, sem duplicar) e 3 de ponta a ponta
  (a lista colada até o pedido que chega, com `on_conflict` e sem texto da lista; sem rede, o mesmo
  id depois de reabrir; recusado pelo banco sem atrapalhar). Doze sabotagens, cada uma desfeita
  e conferida: as oito de unidade e as quatro de ponta a ponta quebram o teste certo.
- **Próximo:** coletar alguns dias sem mexer na busca, e então responder com os registros: quantas
  listas demoram, quanto do tempo é o Nominatim (chamada e espera), quantas pendentes com porta
  conhecida passam pela busca inteira e quantas chamadas ao Nominatim custaram, em quantas a busca
  achou outro lugar, e o peso do censo, do ViaCEP e do banco. Só com esses números decidir entre
  pedir a porta conhecida antes, cortar chamadas ao Nominatim, buscar mais de uma parada por vez,
  ou outra causa. A troca de conta na fila do motorista fica no topo da auditoria (passo 2).

## Auditoria da fila do motorista (20/10): primeira rodada, só reprodução, nada consertado

Passo 2 do plano, aprovado pela revisão em 20/10: primeiro reproduzir cada risco com teste, sem
mexer no código do app, e decidir os consertos depois, um por vez. Os testes são retratos de como é
hoje, defeito incluído (nomes começando com "hoje:"), em `testes/e2e/auditoria-fila.spec.ts` e no
fim de "fila da nuvem" em `app/src/logica/fluxo.test.ts`. Quando um conserto mudar o comportamento,
o retrato muda junto, de propósito. Cada um quebra quando o comportamento retratado muda: seis
sabotagens, uma por retrato, desfeitas e conferidas.

| Risco | Como é hoje | Perde dado? | Teste |
|---|---|---|---|
| Troca de conta (consertado, publicado em 20/10: abaixo) | A sai, B entra no mesmo aparelho: a fila de A sai na sessão de B. A rota da planilha de A é criada como de B, a correção de pino de A entra no nome de B, e a rota de A continua na tela de B. | Sim: o trabalho de A fica no nome de B; e a entrega de A pode sumir (abaixo) | ponta a ponta |
| Corte das 3.000 | O item 3.001 tira o mais antigo, calado. Se for a rota da planilha, as entregas dela saem da fila sem ir a lugar nenhum (sem a rota criada, não há para onde mandar). | Sim, mas raro: algo como 20 dias sem enviar | unidade |
| Memória do aparelho cheia | O estado, a fila e as seguradas não gravam, e nada avisa. A tela mostra "Entregue."; ao reabrir o app, a entrega não está lá e não foi para a nuvem. | Sim | unidade e ponta a ponta |
| GPS ruim no "Entregue" da Lista | Com margem acima de 40 m: a entrega vale e chega à nuvem, nada avisa do GPS, e a passagem é descartada. Com 6 m (controle), a passagem fica segurada para depois do prazo de desfazer. | A passagem, não a entrega: a porta não ganha confirmação por essa entrega | ponta a ponta |

- **A entrega que some na troca de conta.** Se a rota de A já existia na nuvem (enviada antes de
  ele sair), a entrega dele vai com a sessão de B para a rota de A. O banco responde "ok, 0
  linhas", como o retrato de acesso da 024 já mostrava ("m2 marca entregue na rota de m1: ok, 0
  linha(s)"), e o app conta como enviada: sai da fila, e a entrega não fica em lugar nenhum. O
  mesmo acontece com a fila de um motorista desativado ("inativo marca entregue: ok, 0 linha(s)").
  Esta variante está provada pelo banco e pelo código (`marcarEntregue` não olha quantas linhas
  mudou), não por um teste do app, porque a nuvem simulada não tem as regras de acesso.
- **De passagem, sem mexer:** o "Sair" do app desconecta a conta de todos os aparelhos (o pedido sai
  com `scope=global`). Se isso é o que se quer, é decisão de produto.
- **O que esta rodada não cobriu:** as portas seguradas (passagem e lugar esperando os 10 minutos
  do desfazer) também saem na sessão de quem estiver quando vencem; está no código, não num teste.
  Depois do conserto, coberto por teste (20/10, pedido da revisão; só teste, o app não mudou): A
  entrega, a passagem fica segurada, A sai e B entra. Vencendo com B entrado, o temporizador da
  porta dispara e B não manda nada nem vê nada de A; A volta e a passagem sai na sessão dele.
  Voltando antes de vencer, ela continua segurada e sai com A quando vence. Duas sabotagens quebram
  os dois testes: as seguradas ficando com o aparelho em vez da conta (a passagem de A sai na
  sessão de B), e a volta sem devolver o dia.
- **A frequência real de cada um não sei.** O GPS ruim deve ser o mais comum: eles entregam quase
  sempre pela Lista (relato de 14/10). A troca de conta depende de alguém entrar com outra conta
  num aparelho que tinha fila; a memória cheia, de quanto o aparelho guarda (a memória de portas
  cresce com o tempo).
- **Conserto da troca de conta, publicado em 20/10 às 18:19 de Aracaju** (`918d045`, versão
  `mvh6s726`; no GitHub, "testar" e "publicar" passaram, e o código no ar tem o dono do dia, o
  "Sair" só deste aparelho e o aviso dos envios). Contrato aprovado pelo dono e pela revisão: cada
  conta tem o seu dia no aparelho, e o "Sair" desconecta só este aparelho:
  - As chaves de sempre guardam só o dia de quem está usando, e `rota-entregas-dono` diz de quem é.
    Quando outra conta entra, o dia de quem estava vai para o lado, com o id da conta no nome da
    chave (`chave@conta`), e o de quem entrou volta, se ele já usou o aparelho
    (`logica/guarda.ts`, `trocarDeConta`). Vai junto tudo que não é a sessão: rota, entregas,
    memória de portas, fila, portas seguradas, vínculo com as rotas da nuvem, contador de botões e
    telemetria. Chave por chave, para ocupar o dobro só enquanto copia; se a memória encher no
    meio, nada se perde, o dono não muda, a sessão nova sai com aviso, e a próxima vez termina.
  - **Regra de transição, só desta versão:** o que já estava guardado sem dono fica com a conta
    que estiver entrada quando a versão nova abrir; sem ninguém entrado, com a primeira que entrar.
    Depois disso não existe dia sem dono.
  - **A fila só anda quando o dono do dia é quem está na sessão** (`clienteNuvem`). Sem isso, entre
    a sessão de B ficar pronta e o dia trocar de dono, o envio automático mandava a fila de A no
    nome de B; um teste segura o perfil de B e dispara o envio nesse meio, e quebra sem a regra.
  - O "Sair" sai só deste aparelho (`scope: 'local'`) e diz quantos envios ficam: "Ainda há N
    envio(s) para a nuvem. Eles ficam guardados neste celular e saem quando você entrar de novo."
    O aviso para conta desativada ("não saem enquanto ela estiver desativada") só fica verdadeiro
    depois do conserto do "ok, 0 linhas": hoje, desativada, a entrega sai da fila e some.
  - Os testes da troca: B começa limpo e não manda nada de A; A volta, acha o seu dia e a fila dele
    sai na sessão dele; a telemetria de A espera A; a janela da entrada de B; as duas aberturas da
    transição (com e sem conta entrada); seis de unidade da troca. Sete sabotagens, uma por peça
    (sem pôr de lado, sem a regra do dono, Sair de todos, Sair sem a conta, telemetria fora do
    dia, sem a transição, entrar sem assumir o dia), quebram o teste certo.
- **Pendências de produto, sem fazer agora:** quanto tempo o dia de uma conta que não volta fica no
  aparelho, e o que fazer se muitas contas usarem o mesmo (hoje fica para sempre, sem apagar nada);
  e "sair de todos os aparelhos" pelo Admin, que precisa de uma função no servidor com a chave de
  serviço (desativar a conta já bloqueia os dados pelas regras de acesso).
- **Próximo:** observar um ciclo de uso (troca de conta sem perder trabalho, A sincronizando ao
  voltar, o "Sair" sem derrubar outro aparelho, a telemetria chegando); depois o "ok, 0 linhas" (a
  entrega que o banco aceita sem gravar fica na fila, com aviso), o corte das 3.000, a memória
  cheia e o GPS ruim, um por vez.

## Admin como painel (19/10, pedido do dono): partes 1 e 2 publicadas em 19/10, falta o menu lateral

- **Parte 2, feita:**
  - **Mesmo ponto, ruas diferentes:** em "Em conferência", o aviso sai quando 3 ou mais
    endereços de 2 ou mais ruas foram marcados a até 15 m um do outro, em até 30 min, pelo mesmo
    motorista. A posição vem das marcações e passagens pendentes, não da lista: lá é a porta que
    ficaria, que pode ser a de outro. Vários da mesma rua no mesmo ponto são prédio ou condomínio
    e não avisam (a medição de 15/10 já mostrava isso).
  - **Paradas de hoje sem local:** as por fazer sem pino, uma por endereço, com "Marcar como
    admin"; a sem chave diz por quê. O celular do motorista recebe a porta quando ele volta ao app.
  - **Rotas para conferir:** sem nenhuma entrega, com planilha de outro dia, de outro motorista
    (só na conta de motorista) ou repetida. Saem dos números e da tabela, e têm "Apagar rota".
    Medido em 30 dias: 61 de 133 rotas sem entrega, quase todas planilhas abertas na conta do dono;
    a regra pegou 9, todas plausíveis. Hoje, das 11 rotas, 6 vão para lá.
  - **Mapa do dia:** o mapa do Admin abre no dia, uma cor por rota, ✓ na entregue e a inicial do
    motorista em cinza na por fazer. Não é ao vivo.
  - O cartão "Esperando você" soma decisões, paradas sem local e rotas para conferir, e diz quantas
    de cada.
- **Depois de ver a parte 1 no ar (dono, 19/10):**
  - "minhas rotas só é pra ficar marcado quando eu marcar algum pino na rota (entreguei aqui), de
    resto é somente eu testando": a rota da conta de quem administra só entra no painel se ele
    gravou marcação num endereço dela depois de abri-la. Sem isso some do painel inteiro, até de
    "Rotas para conferir". Nos dados de hoje, das 6 rotas da conta dele só a de 19/09 do Pedro
    fica, porque ele marcou nela às 14:11; vai para conferir, por ser de outro dia;
  - "Marcadas pelos motoristas" virou uma linha por motorista (endereços, novos, última, "Ver
    todas no mapa"), com a lista dele de 20 em 20. Eram 342 cartões numa semana;
  - o Admin lia só as 500 marcações mais novas, uns 3 dias em outubro: agora lê a semana inteira
    em partes, mais as 500 mais novas para as antigas.
- **Revisão completa (dono, 19/10), consertado e publicado:**
  - **cartão com a chave no lugar do nome:** medido na semana, 47 de 693 endereços ficavam sem nome,
    quase todos de rota lida de vídeo ou print, que não sobe pacote; 45 têm o nome na passagem.
    Agora busca na passagem, depois nos pacotes em pedaços menores, um por um se forem até 30, e por
    fim mostra a chave escrita como endereço ("CEP 49000-100, nº 4");
  - o "Atualizar" não refazia o mapa do dia;
  - parada sem local que o motorista já marcou no celular aparecia: o pacote guarda o pino de
    quando a rota foi montada. Agora sai da lista se a nuvem já tem posição para ela;
  - os "novos" de um motorista contavam a marcação de outro no mesmo endereço;
  - o mapa do dia usa a cor do motorista, a mesma do resto do Admin, e não muda a cada recarga;
  - a ordem das marcações misturadas passou a comparar datas, não texto;
  - **achado pelo GitHub:** dia sem nenhuma posição abria o mapa do dia vazio a cada carga, e o
    "Nada com posição para mostrar" apagava o aviso de quem tinha acabado de agir. Aqui o teste
    passava por sorte de tempo; lá falhou e a publicação de `f3a75bf` não saiu. Agora o mapa do
    dia só abre sozinho com o que mostrar, e um teste grava todos os avisos para pegar isso sempre.
- **Conferido no ar (19/10, 3389b45), entrando na conta de admin com autorização do dono, só
  olhando:**
  - 638 cartões de marcação, nenhum com a chave crua; nenhum cartão com marcações fora da ordem de
    data;
  - o "Atualizar" redesenhou o mapa do dia (154 pinos antes e depois), e as cores voltaram iguais
    ao abrir de novo;
  - os "novos" por motorista batem com o banco (Luan 29 de 309, Pedro 35 de 306, César 2 de 17,
    Jefferson 0 de 6);
  - sem caso real hoje para conferir: parada sem local que o motorista já resolveu (0 sem pino) e
    endereço marcado por dois motoristas na semana (0). Esses ficam só com os testes.
- **Tempo de abertura, medido com a conta real e a nuvem real, alternando 3 vezes:** antes do
  painel (`95ee4f3`) 2,8 s até as decisões e 3,2 s até tudo, com 25 consultas; agora 4,3 s e 4,6 s,
  com 54. As mais lentas: `contagem_das_rotas` (2,1 s), `cobertura` (1,9 s, da base de ruas) e as
  buscas de pacotes (1,4 s cada). O caminho das decisões é a leitura das marcações da semana, os
  pedaços de posição e nome, e a busca dos nomes que faltam.
- **Por que mais lento, hipótese e não medida:** com a chave de serviço, sem disputa e sem as regras
  de acesso, o caminho das decisões custa uns 1,7 s; no navegador do admin, 4,3 s. A disputa entre
  as consultas e o custo das regras de acesso para o admin são hipóteses que a investigação sustenta,
  não uma divisão medida desses 2,6 s. Pedir as páginas da semana em paralelo não ajudou (0,81 s
  juntas contra 0,35 + 0,30 em sequência): descartado.
- **Desempenho, feito local (20/10), aprovado pela revisão, sem publicar e sem mudar regra de
  acesso:**
  - as decisões não esperam os nomes: o que ficou sem nome sai escrito pela chave, em cinza, e o
    nome chega depois (`completarNomes`). A falha na busca dos nomes não derruba as decisões nem
    mostra aviso, e o nome nos pacotes dentro da leitura principal também deixou de ser fatal;
  - "as 500 mais novas" não se buscam de novo quando a semana já tem 500 ou mais (com 500 ou mais
    na semana, elas estão todas dentro dela); com menos, só as mais velhas que faltam, em ordem fixa
    por horário e id;
  - a base de ruas só conta quando a seção abre, com "contando…", erro e "Tentar de novo";
  - o painel do dia sai da lista de rotas, sem esperar a contagem delas;
  - cada carga tem a sua vez: a resposta de uma carga anterior não mexe na atual. O Admin não tem
    troca de dia nem filtro: esse caso não se aplica.
- **Mudança de comportamento, não só de tempo (no mesmo commit):** uma ação no meio de uma carga
  (Encerrar conferência, Aprovar, Apagar) agora recarrega o Admin; antes, o pedido de recarga era
  ignorado e a tela ficava com o estado de antes da ação até o próximo Atualizar.
- **Testado:** 10 testes de tela novos (nomes depois e falhando, resposta antiga dos nomes e das
  marcações, painel com a contagem atrasada, base de ruas, e o corte das 500 com menos de 500,
  exatamente 500, mais de 500 e horário empatado). A nuvem falsa passou a filtrar por data e a
  ordenar, como o servidor. Onze sabotagens, cada uma quebra um teste; a da base de ruas só depois
  de o teste contar os pedidos ele mesmo. Bateria inteira: 195 e2e e 469 de unidade, e os do Admin
  também no fuso UTC do GitHub. Dois testes que dependiam da hora do dia (a data em UTC e a de
  Maceió) foram consertados: de dia, no GitHub, um deles falharia.
- **Equivalência com os dados reais (20/10, só lendo, o código publicado `3389b45` e o novo, pela
  mesma ligação):** 693 endereços na mesma ordem e com o mesmo conteúdo, diferença vazia; as três
  listas da triagem e os novos iguais; a lista de 14 dias igual (75 rotas); o painel de 19/10 igual
  (158 de 265 entregues, 98 de 154 verificados, 3 rotas para conferir). 47 cartões saem antes com o
  endereço provisório e terminam com o mesmo nome.
- **Primeira exibição útil, por aproximação com a chave de serviço (sem regras de acesso):**
  decisões de 1,75 s para 1,23 s (mediana de 3); números do dia de 0,53 s para 0,27 s. Evidência
  preliminar: o tempo com a conta de admin depende de autorização específica para medir.
- **Etapa local aceita pela revisão (20/10); `61a8f91` congelado, sem publicar.** Próximo passo: a
  medição autenticada, só depois de o dono confirmar a exclusão das duas sessões antigas e autorizar
  expressamente o novo login e a medição. Publicar depende de outra autorização.
- **Procedimento da medição, preparado sem autenticar (fora do git, no rascunho da sessão):**
  - as duas versões montadas de cada commit (`git archive`) e servidas na mesma origem, cada uma na
    sua pasta: um login por senha, digitado pelo dono, vale para as duas. Sem link administrativo;
  - seis aberturas alternadas, publicado primeiro. Cada rodada confere o commit da pasta, o script
    de entrada carregado e que nada recarregou;
  - service worker bloqueado nas duas, conferido em cada rodada (zero registros, página sem
    controlador); cache do navegador desligado e limpo antes de cada rodada;
  - limpeza entre rodadas com a página anterior fechada, numa página neutra da mesma origem: apaga
    do localStorage `rota-entregas-v2`, `-backup`, `-posicoes`, `-fila`, `-fila-desde`,
    `-fila-seguradas`, `-rotas-nuvem`, `-uso`, `-admin-visto`, `-instalar-adiado` e
    `-cartao-minimizado` (e anota qualquer outra), mais CacheStorage e IndexedDB; fica só
    `rota-entregas-auth`. Fila offline com alguma coisa antes de uma rodada para a medição sem apagar;
  - o que alteraria dados é barrado e anotado: POST, PATCH, PUT e DELETE em tabelas, e funções do
    banco fora das sete de leitura (todas `stable`, sem escrita no corpo). Login, renovação e
    saída passam, e leituras também;
  - mede, em cada rodada: decisões, números do dia, fim das cargas automáticas (a última resposta
    da nuvem ou o último desses desenhos na tela, o que vier depois) e pedidos à nuvem, com a
    autenticação à parte. A base de ruas à parte: no publicado, quando ficou contada dentro da
    abertura; no candidato, do clique na seção até a contagem. É trabalho adiado, não eliminado;
  - no fim, e também quando a medição para por erro ou por um Ctrl+C, o script tenta a saída com
    escopo local da sessão da medição e registra o resultado: aceita, recusada ou falhou. Se o
    processo for morto, o terminal fechar ou o computador desligar, não há tentativa nem mensagem
    final. O id da sessão aparece e é gravado no arquivo do resultado assim que o login acontece, e
    as rodadas são gravadas uma a uma; a sessão só conta como encerrada depois que o dono conferir
    no SQL;
  - ensaiado contra a nuvem falsa dos testes do app, sem falar com a nuvem de verdade: 5 testes
    passam, e 7 sabotagens (escrita liberada, POST em tabela liberado, fila ignorada, limpeza que
    não apaga, versão não conferida, saída global, service worker liberado) quebram, cada uma, um
    teste. No ensaio, com poucas marcações, o candidato mostra as decisões ~0,1 s depois do
    publicado, o que bate com o código: com menos de 500 marcações na semana, ele lê as mais velhas
    depois da semana, em sequência; o publicado lia as duas ao mesmo tempo. Nos dados reais de 20/10
    o caso não acontece (638 endereços marcados na semana, logo 500 ou mais marcações: o candidato
    nem faz essa leitura). Fica como limitação conhecida: numa semana com menos de 500 marcações,
    o candidato pode mostrar as decisões depois do publicado, e a medição desta semana não diz que
    ele é mais rápido em todos os casos. Pedir as duas leituras juntas é só hipótese para uma
    próxima mudança, não aprovada: traria de volta a leitura que a otimização evitou.
- **Medição autenticada (20/10, das 01:55 às 02:00 de Aracaju), autorizada pelo dono:** login por
  senha feito por ele na janela do roteiro, seis aberturas alternadas, a mesma conta e máquina.
  Tempos em ms; as diferenças saem das medianas em ms.

  | rodada | versão | decisões | números do dia | fim das cargas | leituras | base de ruas |
  |---|---|---|---|---|---|---|
  | 1 | 3389b45 | 2778 | 1197 | 2778 | 26 | contada 1867 depois de abrir |
  | 2 | 61a8f91 | 2580 | 1429 | 3230 | 24 | 301 do clique |
  | 3 | 3389b45 | 2365 | 1084 | 2365 | 26 | contada 680 depois de abrir |
  | 4 | 61a8f91 | 1511 | 643 | 2183 | 24 | 289 do clique |
  | 5 | 3389b45 | 2538 | 1053 | 2538 | 26 | contada 686 depois de abrir |
  | 6 | 61a8f91 | 2144 | 658 | 5946 | 24 | 287 do clique |
  | mediana | 3389b45 | 2538 | 1084 | 2538 | 26 | 686, dentro da abertura |
  | mediana | 61a8f91 | 2144 | 658 | 3230 | 24 (+1 ao abrir a seção) | 289 do clique |

  - proteções: as seis rodadas conferiram o commit e os scripts da própria pasta; nenhum service
    worker; fila vazia antes de todas; a limpeza só achou `rota-entregas-admin-visto` para apagar;
    nenhuma escrita barrada (nenhuma tentada); nenhum erro de JavaScript; nenhuma renovação de login
    durante as aberturas;
  - leituras iguais nas duas, menos duas: o candidato não pediu "as 500 mais novas" (a semana tem
    mais de 1.000 marcações, duas páginas) e deixou a base de ruas para quando a seção abre;
  - decisões 394 ms antes e números do dia 426 ms antes, nas medianas; fim das cargas 692 ms
    **depois**, porque os nomes agora chegam numa etapa depois das decisões. Três rodadas de cada
    dão um sinal favorável para a primeira exibição útil, não garantia em todo acesso: o candidato
    foi de 1511 a 2580 nas decisões, o publicado de 2365 a 2778. Não é "o Admin inteiro ficou mais
    rápido";
  - a rodada 6 terminou as cargas em 5946 por uma resposta lenta de causa desconhecida: o roteiro
    não guarda o tempo de cada pedido. Fica no registro sem explicação;
  - a base de ruas não entra no fim das cargas do candidato: é trabalho adiado (289 ao abrir a
    seção), não eliminado;
  - não comparável com os 4,3 s de 19/10: outra hora, outro endereço, cache desligado aqui;
  - saída: o pedido de saída com escopo local voltou 204, e a chamada seguinte ao serviço de login
    com o mesmo token voltou 403. É a recusa daquela chamada, não prova de que o token deixou de
    valer em todos os serviços; o login foi apagado do navegador. Conferência: o dono rodou no SQL
    a consulta da sessão da medição pelo id (passado a ele, fora do git) e liberou a publicação; o
    resultado em si não foi colado.
- **Decisão do dono (20/10):** manter o candidato `61a8f91` e publicá-lo exatamente como testado,
  sem nova mudança de código, depois de confirmar no SQL que a sessão da medição não existe mais.
  A busca das duas leituras em paralelo continua só hipótese, não aprovada. Depois de publicar: o
  commit publicado, e a conferência no Admin feita pelo dono na sessão dele de sempre (estados de
  carregamento, nomes finais, contagens, Atualizar e base de ruas sob demanda).
- **Publicado em 20/10 às 02:12 de Aracaju: `61a8f91`, exatamente o testado.** Antes de enviar,
  aqui: guarda de segredos, tipos, 469 de unidade, build e 195 e2e. A primeira bateria e2e teve 1
  falha no teste instável do mapa já anotado ("de perto, o nome da planilha…", desta vez na espera
  de "de longe, sem nomes"); sozinho passou 6 de 6, e a bateria inteira de novo passou 195 de 195.
  No GitHub, "Testar e publicar" passou nos dois passos. O Admin no ar tem os textos que só o
  candidato tem ("Contando a base de ruas…").
- **Conferência do dono no Admin publicado (20/10, 02:20, versão `mvg88h2q`):** abriu sem erro; 638
  marcadas nos últimos 7 dias (Luan 309, Pedro 306, César 17), 75 rotas de 14 dias e 55 marcações
  mais antigas, os mesmos números da equivalência; números do dia zerados porque às 02:20 ainda não
  havia rota; a lista do Luan com os nomes completos, nenhum em cinza; "Ver no mapa" e "Ver todas no
  mapa" certos; a base de ruas contou ao abrir (6238 ruas com nome, 3147 entregas na porta em 2707
  endereços); o Atualizar, clicado várias vezes, voltou sempre igual. **Conferência completa.**
  Visto de passagem, de antes: num dia sem nenhuma
  posição o mapa do Admin fica onde estava (a América do Sul inteira ao abrir); centralizar em
  Aracaju seria mudança nova.
- **Não rodado:** os testes `@nuvem`, que escrevem no banco de produção.
- **Fica como está:** o selo do botão Mais conta só as decisões; o cartão "Esperando você" soma
  também as paradas sem local e as rotas para conferir.
- **Sessões da conferência de 19/10, apagadas em 20/10:** duas sessões entraram pela conta de
  admin por link (`otp`, user_agent `node`), em 19/10/2026 às 23:11:07 e 23:13:15, horário de
  Aracaju (02:11:07 e 02:13:15 UTC de 20/10); todas as outras entraram por senha. Em 20/10 o dono
  conferiu as duas pelo id e pela conta (exatamente duas linhas, as esperadas) e apagou só elas, com
  o comando restrito aos dois ids e à conta: o `RETURNING` devolveu exatamente as duas, e a consulta
  de depois pelos dois ids voltou só "Success", sem linha nenhuma. O total de sessões da conta
  apareceu como 5, sem dizer se antes ou depois da exclusão (conferência auxiliar). A validade dos
  tokens de acesso já emitidos não foi verificada: depende do `exp` de cada um.
- **Visto nos dados reais de hoje:** a planilha do Pedro aberta na conta do dono tem 3 entregues
  (o "Sem N", às 17:24, antes do conserto, sem nada gravado) e aparece como rota parada. Cuidado:
  com o conserto no ar, "Entreguei aqui" de teste na conta do admin grava porta de admin.
- **Testado:** unidade e e2e; dezessete sabotagens, cada uma quebra um teste. Bateria inteira: 184
  e2e e 469 de unidade, mais o `@ui` e o `@leitor`.

- **O pedido:** uma tela só para ver e arrumar todo tipo de problema, como um painel de frota. O
  dono usa o Admin mais no computador, e no celular só na rua.
- **Parte 1, feita:**
  - quatro números do dia no alto: rotas hoje (com quantos motoristas na rua), entregues hoje,
    endereços verificados nas rotas de hoje e esperando você;
  - "Rotas de hoje": motorista, entregues, verificados, hora da última entrega e situação. A
    parada vem primeiro: sem entregar há 60 min ou mais, com pacotes por fazer;
  - no computador o Admin fica largo e o mapa estreito ao lado; com o painel a partir de uns 820 px,
    o que espera decisão e as rotas de hoje ficam lado a lado. O Admin ganhou a margem das outras
    telas;
  - os cortes de 1.000 linhas: rotas de 14 dias e uso dos botões buscados em partes, e a contagem
    das rotas perguntada em pedaços de 500.
- **Testado:** unidade da regra (`painel.ts`) e e2e do painel e da leitura acima de 1.000. A nuvem
  falsa dos testes passou a cortar em 1.000 linhas e a respeitar o `range`, como o servidor.
  Sabotados as partes, os pedaços, o filtro de hoje e a contagem de endereços: cada um quebra.
  Bateria inteira: 177 e2e e 457 de unidade.
- **Próximas partes:** os problemas novos na lista (várias portas do mesmo ponto, parada sem
  local, rota parada, rota que não é do dia) e o mapa do dia; depois o menu lateral.

## Muitos usuários em vários lugares (19/10, pergunta do dono), analisado, nada feito

- **Hoje:** 11 contas, uns 6 motoristas por dia, 43 rotas e 4 mil pacotes por semana. Supabase no
  plano grátis (dono, 19/10): 500 MB, sem backup automático (o nosso `npm run backup` cobre).
- **De onde veio a posição na última semana:** planilha 25%, porta verificada na nuvem 29%, censo
  11%, Nominatim nenhuma; 35% sem registro.
- **O que quebra primeiro:**
  - o Admin corta em 1.000 linhas calado: "uso dos botões" (30 dias) passa disso em poucas semanas
    no ritmo de hoje; a lista de rotas (14 dias), com uns 70 motoristas por dia;
  - o mapa vem de `tile.openstreetmap.org`, que proíbe uso pesado por app e pode bloquear;
  - a rota vem do servidor de demonstração do OSRM, sem garantia (o app já cai para linha reta);
  - a conferência e a criação de contas dependem do dono.
- **Proposto, esperando o dono:** consertar os dois cortes do Admin; passar para o Pro antes de
  crescer; mapa e rota próprios antes de uns 20 motoristas por dia ou de outra cidade; organização,
  admin por região e convite para várias empresas.

## Rua Manoel Correia Farias 260 não encontrada (19/10, vídeo do Meli do dono)

- O cartão fechado do Meli veio sem CEP e sem bairro. O nome não está no censo de 2022 (loteamento
  novo em Madre Paulina, São Cristóvão), e no OpenStreetMap a rua existe sem nome (way 1000013976,
  no Mais Viver Condomínio Clube Índico). Sem nada para aproximar, ficou sem pino, de propósito.
- **Lacuna:** sem CEP nem bairro, a porta que alguém marcar não ganha chave e vale só para o dia.
  Proposto, não feito: pegar o bairro do censo no ponto marcado. A coordenada do Google não entra:
  os termos deles proíbem.

## Revisão geral (19/10, pedido do dono)

- **Testes:** 452 de unidade, 175 e2e, e o `@ui` e o `@leitor` com 4 passando e 1 pulado (o das
  fotos, que só roda com `ROTA_REAL`). O `@nuvem` ficou de fora: escreve no banco de produção.
- **Dependências:** as que vão para o celular (`npm audit --omit=dev`) estão sem vulnerabilidade.
  Nas de teste há 4: `tinypool` e `@vitest/mocker`, que só saem trocando o vitest de versão maior, e
  `source-map-js`, que sai com `npm audit fix`. Rodam aqui e no GitHub, nunca no aparelho. Não
  mexido: trocar a ferramenta de teste é tarefa à parte, com a bateria inteira antes e depois.
- **ABERTO.md:** seis itens publicados ainda diziam "commit local", e o parágrafo repetido de
  "Falha viva" (item 12) saiu.
- **Continua pendente e pequeno:** o falso positivo da trava de segredos (item 11).

## Fotografar e o leitor de comanda (19/10): publicados em 19/10 (`918fa00`), falta o celular e comandas novas

Pedido do dono: abrir a câmera por fora, fotografar e voltar para achar a foto dá trabalho demais.
A revisão aprovou só a etapa 1, local, sem publicar.

**Publicado em 19/10 (`918fa00`), por decisão do dono, antes do teste no celular e das comandas
novas** (a revisão pedia os dois antes). A revisão antes de subir achou nos testes de comanda
valores copiados das fotos reais (localizador, ID do pedido, código de coleta, porta com
complemento, data de um pedido); trocados por inventados em `918fa00`, e as 13 sabotagens do
leitor continuam quebrando. O app subiu igual ao candidato `cfe4c9c`; só testes e comentários
mudaram. Primeiro a conferir no celular, já no endereço publicado: em "Ler a planilha", a planilha
recebida pelo WhatsApp aparece e entra. Se não aparecer, desfazer `32cd4e0` e subir; enquanto
isso, "Ler a gravação da tela" e o Compartilhar ainda aceitam planilha.

**Teste instável do nome da rua no mapa, resolvido em 20/10:** `mapa.spec.ts`, "de perto, o nome
da planilha vai em cima da rua…", falhava de vez em quando (1 ou 2 em 40, com 8 testes ao mesmo
tempo), ora na posição do nome (206 px, ou um nome que tinha acabado de ser trocado), ora com o
nome "longe das entregas" aparecendo. A causa é a interação entre o movimento que o teste manda
fazer e o zoom animado do Leaflet, não um defeito comprovado da biblioteca: no zoom animado ele já
diz o centro e o zoom novos, mas só termina quando a transição acaba (250 ms); mandado para longe no
mesmo zoom antes disso, ele vai, e no fim da transição volta para onde o zoom ia, redesenhando os
nomes. O `verNoMapa` conferia o centro e seguia, e o mapa voltava depois. Agora ele espera o zoom acabar
antes e depois de mover (a classe `leaflet-zoom-anim`), sem mexer no app. Teste novo: "o verNoMapa no
meio de um zoom animado deixa o mapa onde pediu"; sem a espera, falha (o mapa volta 0,039°). Depois:
80 de 80 sob a mesma carga, bateria inteira 196 e os tipos, tudo rodado aqui: o envio vai marcado
para não publicar, e o GitHub não roda os testes nele. No app, é um risco possível e não reproduzido
no uso real: um pulo sem animação logo depois de um zoom animado poderia fazer o mapa voltar.
Ninguém relatou isso na rua, e não há autorização para espera ou contorno no código do app.

- **Feito, publicado em 19/10 (`918fa00`):** botão "Fotografar" na entrada de arquivos. Abre a câmera
  de trás (`capture="environment"`, só imagem, uma por vez) e manda a foto para o mesmo
  `lerPrints` dos prints, que soma ao que já está escrito na lista. Cancelar não dispara leitura e
  não mexe na lista. "Mandar prints ou vídeo" e "Ler a planilha" continuam iguais, sem câmera.
  Testes em `fotografar.spec.ts`, cada um quebrado de propósito (sem o `capture`, sem a guarda do
  cancelar, lendo sem a lista de antes, limpando a lista ao abrir a câmera).
- **Fora da etapa 1:** câmera contínua, captura automática, leitor novo e mudança em como a comanda
  é interpretada. Esta última veio depois, aprovada à parte (abaixo).
- **Falta, antes de dar por feito:** testar num celular de verdade. Olhar também se o Android fecha
  a aba enquanto a câmera está aberta: a lista digitada só existe na tela, e voltaria vazia. Medir
  antes de guardar rascunho.
- **Comandas, medido em 19/10 (só local, fotos e resultado fora do git):** 9 comandas reais do
  dono, 4 Goomer e 5 iFood, uma por vez pelo Fotografar, leitor de sempre. Porta certa e só ela: 2
  de 9. Porta certa com sobra: 2. Porta errada: 3. Sem endereço: 2. Mas o leitor leu a porta certa
  em pelo menos uma das 3 passadas em 7 de 9: o que perde é o interpretador. As causas:
  - "Entrega para às 21:25" passa como endereço (4 fotos, 5 linhas);
  - o começo do bloco depende de ler "ID do pedido" inteiro, e com o "I" cortado pula o endereço;
  - a rua do restaurante, no cabeçalho, vira parada;
  - as passadas diferentes viram linhas diferentes, quando uma comanda é uma entrega;
  - escolher entre passadas não tem regra segura: duas concordaram no número errado numa foto;
  - o número do pedido entra na frente e sai lido errado (13 virou 3, 79 virou 19);
  - o CEP quebrado em duas linhas fica cortado.

  As 2 fotos que nenhuma passada leu (letra clara, foto inclinada com sombra) só outra foto
  resolve. Leitura de 6 a 12 s por foto neste computador. Consertando as quatro primeiras e
  deixando sair um endereço por comanda, estas mesmas fotos dariam até 6 de 9. A conta é por
  construção, porque as regras foram feitas olhando estas fotos; para avaliar, precisa de fotos
  novas.
- **Conserto do interpretador (19/10, publicado em `918fa00`):** o dono e a revisão aprovaram
  as quatro causas, o CEP partido e tirar o número do pedido da frente (só na comanda; lista do
  Meli e os outros formatos ficam como estão).
  - "Entrega para" nunca é endereço, nem com letra na frente ("R Entrega para às 20:05").
  - O título ("ENTREGA", "Pedido #…", com o "#" lido como "H") ou o CNPJ separam o cabeçalho do
    restaurante; sem eles, o rótulo do cliente com letra comida ("D do pedido", "lefone").
  - Uma comanda dá no máximo um endereço. A porta (rua e número) só vale vinda de uma leitura no
    molde "Rua Tal, 120,". Duas leituras no molde que discordam, ou nenhuma no molde, não entram:
    o aviso mostra o que foi lido e pede para escrever ou fotografar de novo. Sem maioria.
  - Apartamento lido diferente sai do texto, com aviso para conferir no papel.
  - Duas comandas na mesma foto: aviso, nada entra.
  - O CEP partido volta inteiro só com os três números na linha logo abaixo.
  - Bairro e referência continuam com a regra antiga (a leitura mais repetida, depois a mais
    comprida).

  Nas mesmas 9 fotos, pelo app de verdade, antes e depois:

  | | antes | depois |
  |---|---|---|
  | Porta certa, só ela | 2 | 5 |
  | Porta certa com sobra | 2 | 0 |
  | Porta errada | 3 | 0 |
  | Só sobra | 2 | 0 |
  | Para conferir, com o lido no aviso | 0 | 3 |
  | Aviso de não achou | 0 | 1 |

  **Como registrar (revisão, 19/10):** nas nove fotos usadas para desenvolver as regras, cinco
  deram o endereço certo sem linha extra, quatro foram para conferência ou nova foto, e nenhuma deu
  rua ou número de porta errados. É resultado de desenvolvimento, não taxa geral de segurança. A
  piora é deliberada: na foto em que duas passadas leram o número errado, a certa ganhava por ser a
  leitura mais comprida, critério inadequado; agora a divergência aparece.

  Ficaram iguais antes e depois, linha por linha e com o mesmo texto do leitor nos dois lados: um
  print real, uma lista inventada em print e em PDF, e os 3 vídeos do Meli. Nos vídeos são duas
  contagens diferentes: o importador devolve 68, 62 e 74 linhas; a referência manual de 18/10 tem
  67, 61 e 72 entregas únicas. A igualdade só mostra que o conserto não mudou essas saídas, não que
  a importação dos vídeos esteja certa. Texto colado não passa pelo interpretador.
- **Avisos (19/10, pedido da revisão):** a porta não confirmada diz "Não deu para confirmar o
  endereço. Confira as leituras abaixo ou fotografe novamente.", com cada leitura numa linha, em vez
  do "Não consegui ler" (o texto foi lido; o que falhou foi a confirmação). O apartamento que saiu
  vem antes do "lido": "O endereço entrou sem o apartamento: as leituras deram ap 203 e ap 103.
  Confira no papel antes de entregar." Os dois ficam 20 s. Pelo Compartilhar, que entra direto sem a
  lista, a porta não confirmada mostrava "Compartilhe a planilha"; agora mostra o mesmo aviso, e o
  do apartamento é o último, depois do "Rota pronta".
- **Fotografar de novo uma comanda já lida, medido local em 19/10:** a lista mostra a mesma linha
  duas vezes; a segunda leitura diz só "1 endereço(s) lido(s)", e o "Adicionar" diz "2
  adicionada(s)" e cria duas entregas, pela regra de 15/10 (repetido lido é outro cartão). Visível
  só pela linha dobrada; nenhum aviso aponta. A regra de 15/10 não muda agora.
- **Falta conferir, agora já publicado** (`cfe4c9c` é o que está no ar, com os testes de `918fa00`):
  1. No celular, com o build de `cfe4c9c`, anotando aparelho e navegador. Primeiro: em "Ler a
     planilha", uma planilha real recebida pelo WhatsApp tem de aparecer, ser escolhida e entrar
     certa. Depois, a tabela: cancelar preserva o que estava escrito; o "Fotografar" soma abaixo do
     texto; voltar da câmera não perde a lista; os avisos se entendem; a pessoa percebe que
     fotografar duas vezes cria duas entregas; print e gravação continuam escolhíveis pelo botão
     deles.
  2. Comandas novas (5 a 10), com a referência anotada antes de ler e as regras sem ajuste durante o
     lote, contando por app (iFood, Goomer) e por resultado: endereço certo, endereço errado,
     complemento incompleto e aviso. Foto nova que motivar ajuste vira caso de desenvolvimento e
     deixa de valer como prova daquela versão.
- **Versão (conferido em 19/10):** de `308ce79` para `ab6ee58`, o `texto.ts` mudou só o texto dos
  avisos. Depois vieram `32cd4e0` (o seletor de "Ler a planilha") e `cfe4c9c` (o nome do botão da
  gravação), os dois só na tela de carregar. As regras que escolhem o endereço são as mesmas desde
  `308ce79`. **O candidato a publicar agora é `cfe4c9c`**: a conferência final dos botões usa o
  build dele, e as comandas novas também podem usá-lo.
- **Botão da gravação renomeado (`cfe4c9c`, pedido do dono):** "Mandar prints ou vídeo da lista"
  virou "Ler a gravação da tela", com "A lista do Meli rolando devagar. Também lê prints." embaixo.
  Só texto. O dono já grava a tela do próprio celular, que é o melhor jeito; filmar com outro
  celular não foi recomendado.
- **Conferido local no candidato `cfe4c9c` (19/10, nuvem falsa, pelos botões da tela):**
  - planilhas reais da pasta, pelo "Ler a planilha": **67 testadas, 66 aceitas e 1 recusada**, igual
    nas duas versões. As 66 aceitas deram as mesmas paradas no código antigo e no candidato, campo
    por campo (texto, número, bairro, pacotes, unidades, cidade, comercial): 4.629 ao todo. A
    recusada, `ROMANEIO 09_10 LSE03.xlsx`, não entra em nenhuma das duas ("não achei a coluna de
    endereço"): é um romaneio, não a planilha do app de entregas, e a limitação é anterior ao
    candidato. O antigo entrou pelo seletor compartilhado e o candidato pelo novo. No computador o
    navegador deu às 67 o tipo de `.xlsx`; o Android pode dar outro, e é isso que o celular mede;
  - os 3 vídeos do Meli (68, 62 e 74 linhas), o print e as 9 comandas, pelos botões "Ler a gravação
    da tela" e "Fotografar": iguais à rodada de `308ce79`. Leitura dos vídeos: 154 a 215 s.
- **Vídeo do Meli, investigação à parte (não segura a publicação):** todas as medições do vídeo
  usaram cópias que vieram pelo WhatsApp (386 a 576 px de largura; as três da pasta têm 480 ×
  1070). Lida no próprio celular, a gravação é a original. Falta medir quanto isso melhora: uma
  gravação original (mandada como Documento ou pelo Drive) e a cópia dela pelo WhatsApp, parada por
  parada, e o tempo de leitura no celular. Não há mudança aprovada no leitor de vídeo nem nas
  janelas do Meli.
- **"Ler a planilha" com seletor próprio (`32cd4e0`, publicado em `918fa00`):** dividia o seletor com
  "Mandar prints ou vídeo", que aceita imagem e vídeo, e no Android do dono abria um menu com
  Câmera, Câmera Filmadora e Arquivos. Agora pede só os formatos que o leitor de planilha reconhece
  (`.xlsx`, `.xls`, `.ods`, `.csv` e os tipos MIME deles). É um pedido ao navegador, não garantia
  do menu que aparece. "Mandar prints ou vídeo" e "Fotografar" não mudaram. Aceita só se, no
  celular: a planilha real recebida pelo WhatsApp aparecer e puder ser escolhida, e for importada
  certa; cancelar o seletor deixar a lista; "Mandar prints ou vídeo" ainda pegar um print e uma
  gravação de tela; e "Fotografar" seguir funcionando. Se o filtro esconder a planilha real, a
  mudança não está pronta, e não se aumenta a lista de tipos às cegas.
- **No celular até agora (19/10, Android com a câmera da Samsung, build de `ab6ee58`):**
  "Fotografar" abriu direto a câmera de trás, sem menu. Voltar da câmera várias vezes voltou à
  mesma tela, sem recarga visível, mas com a lista vazia: isso ainda não mostra a lista
  preservada. Uma foto que não era comanda deu o aviso geral "Não achei endereços". Neste aparelho,
  o seletor que aceita imagem e vídeo abre o menu com Câmera, Câmera Filmadora e Arquivos (é o
  comportamento deste aparelho, não regra de todo Android).
- **Teste no celular, a preencher** (com quem tem o aparelho; foto de tela serve para ver os
  avisos, mas fica separada do acerto em comanda de papel):

  | Item | O que anotar | Resultado |
  |---|---|---|
  | Captura | que tela abre de fato, e qual câmera | |
  | Cancelar | se o texto que já estava ficou igual | |
  | Somar | se o endereço fotografado entra abaixo do que estava | |
  | Repetir a foto | se a pessoa percebe que vão entrar duas entregas | |
  | Volta da câmera | se a página recarrega ou perde a lista | |
  | Avisos | se "não deu para confirmar" e "entrou sem o apartamento" se entendem | |

  A linha dobrada é visível, mas isso não quer dizer que se perceba: é isso que o item "Repetir a
  foto" mede.
- **Comandas novas, a anotar:** contagem crua por resultado e por app (iFood, Goomer). Lote pequeno:
  não é garantia geral de acerto.
- **Escanear com a câmera ao vivo** (pedido do dono em 19/10), a moldura e a captura automática:
  fora, por decisão da revisão.

## Janelas, cores e comercial nas gravações do Meli (18 e 19/10), medido, não construir ainda

- **O pedido (dono):** pinos nas cores do Meli, com os horários, e os comerciais avisados.
- **Medido nos três vídeos da pasta** (200 entregas, referência à mão congelada antes da leitura;
  relatório local, fora do git):
  - o Meli agrupa em "ÁREA N | início a fim"; a cor e a forma do número seguem a área, iguais nos
    três (1 quadrado verde, 2 círculo roxo, 3 escudo amarelo, 4 hexágono azul, 5 losango rosa);
  - fora da primeira área, a entrega comum vem trancada ("Habilita às" = início da área); a
    comercial vem aberta antes da área, e o horário da loja pode não caber na janela (uma fecha
    às 12:00 numa área das 13:50). As janelas das áreas se sobrepõem nos três vídeos;
  - o fluxo atual apaga a janela de propósito (`limparRuido`), põe o número da parada em 30, 39 e
    32 das linhas, e só marca comercial no "horário comercial" (3 de 12, 6 de 10, 0 de 7);
  - um extrator de teste local, com o mesmo leitor, achou 60 de 66, 55 de 61 e 63 de 69
    entregas com número; nelas, a janela e o "Habilita às" saíram certos, e só 3 casos foram
    ligados à entrega errada por número do selo mal lido, todos no vídeo de 11/10 (os de 11/10 e
    14/10 são a avaliação independente; o de 07/10 serviu para ajustar a leitura do selo). Por
    observação, de 3% a 6% levaram a informação de outra entrega nos três vídeos; nos de 07/10 e
    14/10 a maioria dos quadros corrigiu. A cor sai do cabeçalho da área, sem precisar do pixel,
    como comportamento observado nesta amostra. Os 4 cartões fora da conta (200 − 196) são os
    pacotes divididos.
- **Áreas e horários hoje:** só "entregar até"; nenhum horário mínimo; a rota faz uma área
  inteira antes da seguinte, e a próxima parada não olha horário.
- **Decisão (19/10, revisão): investigação concluída, não implementar agora.** A associação ainda
  erra, e as janelas sobrepostas com comerciais liberadas antes da área não deixam adotar "uma
  janela vira uma área, e a rota termina uma antes da próxima".
- **Câmera dentro do app (19/10, pedido do dono):** botão "Fotografar" publicado em 19/10
  (seção própria), medido com 9 comandas reais; faltam comandas novas.

## O nome da rua no mapa (17/10): só a camada da prefeitura, publicada em 18/10, falta o celular

- **O pedido:** o dono comparou o nosso mapa com o Google no Robalo ("consegue ver a diferença?
  conseguimos completar o mapa com as ruas que temos?").
- **O traçado o OpenStreetMap já tem; o que falta é o nome.** Numa caixa de 1,8 km em volta da
  Albertina Bezerra Ribeiro, das 76 ruas da prefeitura só 3 se afastam de uma rua do OSM (a
  Estrada Aguachuma, um pedaço da Rua A do Canto do Mar e um da Inácio Barbosa). Mas a Albertina
  Bezerra Ribeiro, no OSM, é "Rua B": é isso que o nosso mapa mostra. Ali, 32 ruas têm no OSM
  outro nome que o da prefeitura, 11 não têm nome e 31 têm o mesmo.
- **Na cidade, nas 2.830 portas entregues com nome de rua** (a 60 m da porta, pela chave da
  rua):
  - 1.858 (66%): o mapa já mostra o nome da planilha;
  - 298 (10%), em 102 ruas: o mapa mostra outro nome ou nenhum, e a nossa base tem o da planilha
    (160 pela prefeitura, 135 pelas ruas desenhadas das entregas, 3 por nome dado pelos
    motoristas). Mais ou menos metade é grafia ("Wanderley" e "Wandeley"); a outra é nome sem
    nada a ver ("Ariano Suassuna" é "Rua W", "Travessa Isaura" é "Rua F");
  - 674 (24%): ninguém tem aquele nome perto, e mostrar a base não ajudaria.
- **Ressalva:** as ruas das entregas nasceram dessas mesmas passagens, então contam a favor por
  construção. O que elas medem é o que já sabemos, não o que o motorista acharia da primeira vez.
- **Feito em 17/10, publicado em 18/10.** O dono mandou seguir, com a revisão: separar
  o nome do traço, pôr cada nome no trecho certo, só de perto e sem amontoar, e testar no Robalo.
  - A 023 põe a coluna `ruas.no_mapa`, e `npm run nomes-no-mapa -- gravar` compara cada trecho
    da prefeitura com o mapa inteiro: com_nome 75, sem_nome 3.617, fora 40. No computador, porque
    pelo ponto guardado as rodovias, que vão a 7 km dele, ficavam de fora. As ruas desenhadas das
    entregas não entram: o traçado delas sai dos pontos das portas.
  - No celular, só as ruas das entregas do dia, e só o trecho a até 300 m de uma entrega daquela
    rua. De zoom 16 para cima, o nome como vem na planilha, ao longo da rua, sem encostar em outro;
    o trecho que o mapa não tem é desenhado como rua.
  - Testado em unidade (12) e na tela (1), com quatro sabotagens.
- **No Robalo, com dados reais, resolve pouco.** A prefeitura só tem 150 m da Albertina Bezerra
  Ribeiro, a ponta oeste junto da rodovia: é só ali que o nome aparece. O resto da rua, uns
  530 m, é outra "Rua B" do mapa, e é nele que ficam as entregas. Das 10 portas que o Luan
  entregou ali em 17/10, metade fica a até 24 m dessa Rua B; a outra, a 40–116 m, em ramais ("rua
  sem saída", "Rua B 2", "Rua B 5"). Também: no zoom 17 o nome é mais comprido que o trecho, e
  avança por cima da rodovia.
- **O nome no trecho curto, consertado (17/10, publicado em 18/10).** Os pedaços seguidos da mesma rua
  se emendam, só ponta com ponta e nunca por uma ramificação. O nome só entra se couber no traçado,
  inteiro ou com as abreviações de sempre (R., Av., Profa., Dep.), e se a rua for reta debaixo dele.
- **O nome pelas portas entregues: investigação encerrada (17/10), não é pendência.** Medido só
  lendo a nuvem; a medição mostrou que não compensa agora, e a regra não será afrouxada para
  caber. Relatório local,
  com dados reais, fora do git. Porta conta como evidência com GPS até ±20 m, a até 15 m da via e
  com folga de 8 m para a seguinte: 1.993 de 2.762; 579 ambíguas. A regra nunca lê o nome do mapa.
  - Contra o nome do mapa, por via: a regra A (2 portas, 80%) erra 23 de 237 (10%); a B (3 portas,
    100%, 2 dias ou motoristas), 2 de 57. O erro que importa é a planilha com a rua principal e a
    porta em outra (condomínio de esquina, casa de travessa com endereço na rodovia).
  - Nas vias sem nome ou com nome provisório, a A aceitaria 32: 14 com o mesmo nome do mapa, pelo
    menos 3 provavelmente erradas ("Rua E" virando "Rodovia dos Náufragos"), 15 plausíveis sem
    conferir. A B, 3.
  - Ganho medido em outro dia: 7 das 980 portas cuja rua o mapa não mostra (1%). Em 28 dias,
    quase toda rua de loteamento foi entregue num dia só.
  - Albertina: as 10 portas caem em 5 vias do mapa; a A daria o nome só a uma (2 portas).
- **Conferência visual da camada da prefeitura (17/10)**, com a planilha do Luan de 17/10 e o mapa
  de verdade: 4 ruas dela têm trecho da prefeitura. No zoom 16 nenhum nome cabe; no 17, um; no 18,
  os quatro, com as pontas do nome a até 5 px do traçado. A Albertina não passa
  por cima da rodovia nem entra no ramo. Limitação: o pino e o balão da entrega podem tapar parte
  do nome, que fica por baixo deles de propósito.
- **Limitação a dizer junto:** é um complemento pelo cadastro da prefeitura, não a solução do
  Robalo. A Albertina continua sem nome nos trechos que a prefeitura não cobre.
- **Carga só da prefeitura (revisão de 17/10).** Os 8 trechos 'motorista' (6 nomes, todos de uma
  rodada da `nomear_ruas` em 21/09) não foram confirmados por ninguém: a função dá a um trecho sem
  nome do mapa o nome mais frequente das entregas a até 40 m. É dedução pelas portas, e ficou de
  fora, na ferramenta e na busca do celular. Simulado: 3.724 trechos, 74 com_nome, 3.610 sem_nome,
  40 fora; 15 pedidos de até 300; só atualiza, não insere nem apaga.
- **Liberação em três passos, cada um com confirmação própria do dono** (aprovado o caminho, não
  a execução):
  1. a 023: só acrescenta a coluna `no_mapa` (vazia), a regra dos três valores e um índice.
     **Rodada pelo dono em 17/10**; conferido só lendo: a coluna existe e está vazia nos 23.982
     trechos. Simulação depois dela: as mesmas contagens;
  2. depois dela, simular de novo, conferir as contagens e gravar. **Gravado em 17/10**, com a
     autorização do dono, os 15 lotes sem falha. Conferido só lendo: prefeitura 74, 3.610 e 40,
     nenhuma sem valor; OSM, motorista e entregas todos vazios;
  3. depois da gravação, rodar a busca real que o celular faz, com as ruas do Luan de 17/10, e só
     então publicar. Se ela falhar ou trouxer algo diferente, para ali. **Busca feita**, com a
     chave de serviço e a mesma sequência de filtros do celular: 21 ruas, 1 pedido, 4 trechos
     da prefeitura, as mesmas 4 ruas da conferência visual (Noela Weres de Vasconcelos,
     Albertina, Synval de Souza Franco, Travessa Sacramento). Não foi feita com a sessão de um
     motorista. **Publicado em 18/10 (`73d8afc`, versão "18/10, 10:25")**, com a confirmação do
     dono; testar e publicar sem falha.
  4. Falta a conferência no celular, com login de motorista ativo e uma planilha do Robalo: a
     versão no menu Mais; os quatro nomes no zoom 18, sem erro de permissão; a Albertina sem
     passar da rodovia nem ganhar nome fora do trecho da prefeitura; mapa e rota funcionando.
     Nome em trecho errado, outra origem aparecendo ou falha no mapa: parar e avisar antes de
     qualquer escrita (desligar pelo `update ... set no_mapa = null`, se preciso).

  Desligar a camada é diferente de desfazer a estrutura. Desligar, sem publicar de novo: `update
  public.ruas set no_mapa = null where no_mapa is not null;` (ou de uma rua, pelo `nome_chave`); os
  celulares param na próxima busca, o que já está aberto mantém até recarregar. Desfazer a 023:
  tirar o índice, a regra e a coluna; há teste de tela de que o app segue igual sem a coluna, só
  sem os nomes e sem aviso. **`npm run prefeitura -- gravar` apaga e repõe os trechos da
  prefeitura, que voltam sem `no_mapa`: rodar `npm run nomes-no-mapa -- gravar` depois.**
- **Albertina, à mão:** um mapa com os 5 trechos numerados e a entrega da "Rua B1" marcada, para o
  Luan dizer quais são a Albertina e se a B1 é outra rua (imagem local, fora do git). Só os que ele
  confirmar entram numa correção manual, com a origem anotada; não vira regra para outro
  loteamento.
- Usar o mapa ou os dados do Google não dá: os termos deles proíbem.

## Rota do Luan de 16/10: o pino do 1630 que sumia, publicado em 16/10 (`7c10796`)

Próximo: ver com o Luan se, entregando "aqui" numa porta com uma ADS de outro endereço perto, o
pino fica na porta.


- **Onde procurar:** planilha `16-10-2026 Luan Mateus Santos Silva.xlsx` (120 pacotes, 24 paradas).
  Os três do 1630 da Avenida Franklin de Campos Sobral, Condomínio Mercure, CEP 49027-000, são as
  sequências 57, 59 e 62, dentro da parada 12, que junta o 1580, o 1623 e o 1630. O CEP termina em
  000, então a chave é pela rua, e a 62 tem chave própria, porque a rua veio com "Condominio
  MERCURI" no nome.
- **O que a nuvem tem dele ali:**
  - entregues às 11:37:47 e 11:37:53, com marcação na porta em −10,939817, −37,062853;
  - mais cinco marcações no mesmo ponto às 11:39:40 a 11:39:49, ele tocando de novo sem ver o pino;
  - as passagens do 1630 chegaram às 12:12, no pino, junto com as do 1623, quando o celular voltou
    a mandar a fila. O desfazer não as tirou.
- **"Ele finalizou e ainda há endereços sem verificar" (dono, 16/10), respondido, nada a mudar.**
  - Dos 40 endereços da rota, 38 voltam verificados: 32 pelas entregas do próprio Luan, 6 pela
    marcação do admin.
  - Os dois de fora são o Sílvio Teixeira 10 (sequências 9 a 12) e o Franklin de Campos Sobral 1620,
    Cond. Atlântico Sul (45 a 47). Foram marcados com "Entreguei" às 12:12, depois da rota, os dois
    do mesmo ponto, a 4 km dos pinos. Passagem longe do pino, sozinha, não decide a porta, e é isso
    que se quer. Durante a rota, nenhuma marcação dele chegou a menos de 68 m desses dois pinos:
    não há sinal de que o pino estava certo.
  - O dono lembrou a regra: "Entreguei" simples no lugar certo já verifica. Ela vale e funcionou
    hoje: o 1283 da Sílvio Teixeira e o 1580 e o 1623 da Franklin de Campos Sobral (22 pacotes)
    ficaram verificados só com "Entreguei" a até 30 m do pino.
  - Conferido com a própria `posicoes_com` da nuvem: 38 verificados, e os dois sem nada.
  - "Entregue é verificado" não entra sem decisão do dono. Verificaria o pino que a rota tinha,
    estando certo ou não. Na mesma rota, 6 portas ficavam a 39 a 124 m do pino, e foi o
    "Entreguei aqui" dele que as acertou.
  - Esse ponto também gravou o lugar "Cond.AtlânticoSul", mas como sugestão. O celular só usa lugar
    verificado. Na âncora do CEP 49025-100, a passagem mexe o raio de 817 para 818 m, com 61
    marcas.
- **O defeito, reproduzido com a planilha dele em 412×915.** A pilha de pinos nascia da primeira
  entrega na ordem da planilha, mas o pino era desenhado na primeira pela ordem da rota.
  - A ADS do "1623, Cond Aquarius 101 B" vem primeiro na planilha, e a Shopee a pôs na porta do
    Mercure.
  - Entregues "aqui", os dois do 1630 entraram na pilha dos entregues do 1623 por essa ADS. O pino
    foi desenhado 40 m acima, no primeiro do 1623 pela rota.
  - Desfazendo, voltava; entregando de novo, sumia.
  - Agora a pilha nasce da primeira pela rota, e a medida e o desenho usam o mesmo ponto. O teste
    novo de `pinos.test.ts` quebra com o código antigo.
- **Não reproduzido:** o segundo print, das 11:39, com todos os pinos sumidos e só o balão "P9 ×3".
  É o sinal do Leaflet no meio de uma animação de zoom: com `markerZoomAnimation: false`, os pinos
  ficam escondidos e os balões, não. Se voltar a acontecer, anotar se mexer no zoom ou recarregar
  traz os pinos de volta.

## Motorista novo em conferência (15/10): publicado, aguardando a rua

- **O pedido:** no dia em que entraram dois motoristas novos, um marcou duas portas no lugar
  errado, e uma já apareceu verificada para todos; o dono apagou. O que vale para todos sai de um
  motorista só por três caminhos:
  - o "Entreguei aqui", que grava a marcação e a passagem no mesmo ponto, perto do pino ou longe;
  - a entrega a até 30 m do pino;
  - duas entregas no mesmo ponto em dias diferentes.

  O primeiro foi o caminho das 33 portas de 04/10. Pedido do dono: conferir tudo o que o novo
  entrega no período, "se entregou, é lá que vale".
- **Medido:** do que o novo apagado deixou não sobra rastro, e o que ficou dele (5 passagens
  marcadas de casa, a 3,5 km) não verifica nada sozinho. Nas primeiras semanas de quem entrou
  depois da 017, o que mudaria a porta para os outros:
  - Leudy: 44 endereços, 6 só por entrega no pino;
  - Jefferson: 34, 18 só no pino.

  Uns 5 por dia para o admin olhar.
- **O que a 022 faz:**
  - conta nova nasce em conferência (`perfis.conferir`), e as de 15/10 entram com o que já
    gravaram;
  - marcação, passagem e lugar com nome nascem pendentes. O banco decide pelo perfil, não pelo que
    o celular manda;
  - o pendente não entra na `posicoes`, nos lugares com nome, na âncora do CEP nem nas ruas
    desenhadas ou nomeadas pelas entregas. No celular dele a memória do aparelho continua
    lembrando;
  - no Admin, "Em conferência" lista só o que mudaria a porta para os outros, com a distância do
    pino da rota dele. O que vai longe vem primeiro, e as entregues no pino são aprovadas num
    toque;
  - aprovar faz valer como a de qualquer motorista, não como a do admin. Apagar tira a marcação e
    o lugar, e guarda a passagem como recusada;
  - em Motoristas: "Encerrar conferência" ou "Pôr em conferência". Encerrar não solta o que ficou
    esperando.
- **Testado:** num Postgres local com o `banco-inteiro.sql` e o `000_rodar_tudo.sql` por cima, e
  em unidade e e2e com a nuvem simulada. Sabotados a separação do pino, a ordem, o filtro do
  pendente na lista comum e o número do selo: os testes quebraram. O teste `@nuvem` novo
  passou depois da 022. A primeira rodada falhou nele porque o teste da rua deixa a conta de teste
  como admin, e marcação de admin não fica pendente: a afirmação pegou o par que valia. As contas
  de teste fazem o motorista antigo e saem da conferência, senão o teste do CEP e o da rua deixam
  de passar.
- **Achado no caminho:** o `compartilhadas.spec` não rodava. A conta "Teste A", de 26/09, não saía
  do banco porque a limpeza não apagava a contagem dos botões (016), e a criação das contas
  falhava. Depois da 021 as contas dele também nasciam desativadas. Consertado: limpa todas as
  tabelas do perfil e ativa as contas. Ele voltou a passar, e é ele que confere a sugestão e a
  verificação entre dois motoristas com a `posicoes` da 022.
- **A Etelvino Alves de Lima 830 do César** foi confirmada pelo dono de propósito: ele marcou no
  lugar certo.
- **Não coberto:** o item 10 (trava de marcação em lote) continua valendo para quem já saiu da
  conferência.
- **Rota do César de 19/10, conferida só lendo a nuvem:**
  - As 5 passagens das 12:43 e 12:44 saíram do mesmo ponto, a menos de 1 m umas das outras: Arthur
    Carvalho 155, 66 e 152, e Antônio Dória da Silva 60 e 78. Ele marcou cinco endereços de duas
    ruas parado num lugar só.
  - O 152 e o 155 foram aprovados. O ponto fica a 26 m do 184, verificado pelo Pedro na mesma rua,
    então é plausível.
  - O 60 e o 78 ficam a 318 e 339 m dos pinos, em outra rua: não aprovar. O 60 já está verificado
    pelo Pedro no pino.
  - Dos 121 pacotes, 14 foram marcados entregues, e nada chegou depois das 12:58.

## "Sem N" fica sem chave, e o aviso culpa o CEP (19/10): publicado em 19/10 (`4de6bb4`)

- **Pedro, 19/10:** na Travessa João Ribeiro de Almeida, "Sem N", com CEP 49005-413 e bairro, o
  "Entreguei aqui" disse "Sem CEP nem bairro, a porta vale só para hoje". O CEP e o bairro estão
  lá. Falta o número: o `SEM_NUMERO` aceita "S/N", "SN" e "S.N", mas não "Sem N", e sem número não
  há chave. Nada dessa porta subiu.
- **Medido na nuvem:** 51 de 12.244 pacotes estão sem chave. "Sem N" são 6, todos esse endereço: 3
  na rota do Pedro e 3 na cópia da planilha dele aberta na conta do Luan. Há ainda "Sem" e "Não"
  sozinhos no lugar do número.
- **As chaves S/N que já existem:** 8 endereços, 15 pacotes, 5 verificados. Nenhuma juntou casas
  diferentes: cada chave tem um texto só. É o risco a olhar, porque a chave com CEP é "CEP|sn", e
  duas casas sem número no mesmo CEP dividiriam o pino.
- **Feito, pedido do dono** ("por que não salvar para todos"):
  - "Sem N", "sem nº", "sem número" e "sem numeração" valem como S/N, e "Rua Sem Nome" continua sendo
    nome de rua;
  - o aviso diz "Sem número da porta" quando é o número que falta, no Marcar no mapa, no Escolher
    da lista e no "Entreguei aqui";
  - chave nova onde não havia nenhuma: nada gravado muda, e não precisa de `rechavear`.
- **Testado:** unidade e e2e. Sabotados a regra, a sobra do "Sem" no nome da rua e os dois avisos:
  cada um quebra um teste. A bateria inteira passou (172 e2e, 452 de unidade).
- **A porta do Pedro de 19/10, recuperada do print dele:** nada subiu, mas o print das 10:18 casa
  com o OpenStreetMap (escala 1,76 px do print por px de peça, z18). A conferência foi por dois
  pontos que a nuvem conhece: a marca dele no 33 às 10:17 cai na ponta do outro pino verde, e o
  pino da planilha do 11 cai na ponta do pino 13. A porta fica a 360 m do pino da planilha e a 50 m
  do 33. A coordenada fica só no script, fora do git: o repositório é público.
- **Gravado em 19/10, com o dono vendo o ponto no mapa e autorizando:**
  - marcação 3347 e passagem 4765 no nome do Pedro, como o celular dele teria mandado (±4 m, fora
    do pino);
  - a `posicoes_com` devolve a chave `49005413|sn` como confirmada;
  - para apagar, se o ponto se mostrar errado, basta tirar essas duas linhas.

## Pino não verificado vazado (19/10, pedido do dono): feito local, falta subir

- **O que é:** no mapa da rota, o pino de parada não verificada é branco por dentro, com a cor da
  área na borda e no número. O verificado continua cheio. A borda vermelha ou laranja de dúvida
  continua por cima, e o entregue volta a ser cheio e apagado, como antes.
- **Pilha:** de longe, pinos vizinhos se juntam num só, e a pilha fica vazada se tiver alguma não
  verificada por fazer.
- **Onde não vale:** em "Circular grupos no mapa" e em "Escolher pinos para o Maps" o pino fica
  cheio, porque ali a cor é a resposta da tela. Foi um teste antigo do circular que mostrou isso.
- **Armadilha achada:** a classe `vazio` já existia (`.vazio`, das telas vazias) e esticava o pino
  para 30×54. A classe ficou `nao-verificado`, e o teste compara o tamanho do vazado com o do
  cheio.
- **Testado:** e2e com verificado, não verificado e entregue, mais o número na cor da área. Sabotados
  a regra, a verificação, a entrega, a cor do número e o choque de classe: cada um quebra. Bateria
  inteira: 175 e2e e 452 de unidade.

## "50/51 verificados" no cartão de montar (19/10, ideia do Luan): publicado em 19/10 (`ad7f24a`)

- **O que é:** o cartão de montar mostra quantas paradas já chegam com a porta verificada, na linha
  do "A rota sai de onde você está.", à direita. É verde quando há alguma e cinza no zero. Conta as
  paradas com `precisao === 'confirmado'`, a mesma marca do grupo "com endereço verificado" da
  Conferir, e sobre o mesmo total do título.
- **Por que nessa linha:** numa linha própria, o "Escolher pinos para o Maps" saía da tela em
  412×915 (a base do link ia de 912 para 941 px). Na linha do título, o crédito do mapa ("Leaflet |
  © OpenStreetMap") cobria a contagem.
- **Testado:** e2e da contagem e e2e do link dentro da tela com a planilha de 80. Sabotados a
  contagem e o layout: os dois quebram. Bateria inteira: 174 e2e e 452 de unidade.
- **Ver com o Luan:** se o número ajuda antes de sair, e se ele quer o mesmo na lista da rota.

## Perguntas do Luan sobre a rota de 06/10 (15/10), respondidas, nada a mudar

- **"Entreguei" simples no lugar certo e não verificado**, Oswaldo Garavini 60: ele entregou o 48 e
  o 60 do mesmo ponto, com 4 s de diferença, a 15 m do pino do 48 e a 31 m do pino do 60. Passou
  dos 30 m e não verificou. Verificar ali levaria a porta do 60 para a do 48.
- **Paulo Rocha Novaes "R.O33"**: sem número que o app leia, o endereço não tem chave, e nada
  dessa entrega sobe. Medido nas planilhas guardadas: 17 de 5.201 pacotes (0,3%) ficam sem chave,
  4 deles este. Recusado: não vale uma regra.
- **Na rota de 06/10 dele, 38 passagens chegaram, 27 no pino.**
- **"Cadê o Maps com várias paradas"**: continuava na Lista ("Abrir as próximas N no Google Maps"
  e "No Google Maps, por trecho"), que só existe depois de "Montar a rota". Até 02/10 ficava no
  cartão da próxima, e a tela nova o levou para a lista para o cartão ficar baixo.
- **Publicados em 16/10 (`07e27e1`), aguardando a rua:** o Maps no cartão do pino e a escolha dos
  pinos, abaixo, com as correções da revisão. Próximo: abrir no Android, com nove pontos
  distintos, e ver se chegam todos, na ordem, até o último.
- **O Maps no cartão do pino (16/10), pedido do dono.** Fica entre o Waze e o Depois. Com rota, vai
  até aquele pino e segue a ordem da rota; sem rota, ou fora dela, só até o pino. O trecho não
  passa de 9 pontos, porque o Maps vai até a letra I. O ajuste "Paradas por trecho" aceitava 25 e
  agora para em 9, nos trechos da lista também. Na porta verificada, Entreguei, Waze, Maps e Depois
  ficam numa fileira só. O dono pediu para diminuir os botões, mas medido em 360 e 412 px eles
  cabem do tamanho de sempre, então ficaram assim. Não está no cartão da próxima, que tem o
  "Google Maps" de um destino só. Olhar na rua: se o Maps abre todos os pontos no celular deles.
- **Escolher os pinos para o Maps (16/10), pedido do dono, no mapa.** "Escolher pinos para o Maps"
  liga o modo:
  - fica no alto da Lista, no cartão da próxima (junto do "Google Maps", abaixo da dobra) e no de
    montar a rota;
  - cada toque num pino marca ou desmarca, e o pino mostra a letra que terá no Maps, de A a I, na
    ordem dos toques;
  - o cartão mostra "N de 9", "Abrir no Maps" e os escolhidos. O voltar ou o X saem, e a escolha
    some;
  - pino entregue não entra, e o décimo avisa que o app manda até 9;
  - conta no "Uso dos botões" do Admin.

  Olhar na rua: se acham a entrada e se usam.
- **Revisão de 16/10, antes de publicar as duas acima:**
  - **Pino juntado pelo zoom.** O mapa afastado junta num pino entregas de lugares diferentes, e a
    escolha mandava só a primeira. Agora cada lugar do pino (a mais de 10 m um do outro) é um
    destino, na ordem da rota. O pino mostra quantos tem ("A+2"), e tocar num pino com escolhidos
    tira todos. Se não cabe inteiro nos nove, nada entra, e o aviso pede para aproximar. Contador,
    letras, lista e link saem da mesma lista: a que tira entregue e parada que sumiu.
  - **O teto de nove é do app.** Ele foi adotado pelo teste do dono no celular, não é limite
    garantido do Maps. A documentação fala em nove pontos intermediários, e em só três quando o
    link abre no navegador do celular. O aviso diz "o limite que o app manda ao Maps".
  - **Testado em simulação:**
    - com 9 pontos, o link leva 8 intermediários e o destino, na ordem;
    - o ponto final só entra no trecho que chega ao fim da rota;
    - a escolha com pino juntado, de perto e de longe, na `rota-d.xlsx`, em 412×915.
  - **Não testado no aparelho:** se o Maps do Android abre os nove, na ordem, até o último. Abrir
    com nove pontos distintos no celular de um deles; se abrir no navegador em vez do aplicativo,
    podem passar só três intermediários.
  - **Conferência, segurança:** o teste da nuvem chama a `posicoes_com` direto com a sessão de um
    motorista, e o banco recusa; o motorista também não vê as `marcas_em_conferencia`. Cada teste
    da nuvem passou a fixar o papel da conta de que precisa. Conferido também pelo dono no SQL
    Editor (16/10), com `has_function_privilege`: `anon` e `authenticated` sem execução na
    `posicoes_com`, e `authenticated` com execução na `posicoes`.
- **Endereços sem chave, classificados (16/10), frente separada, sem regra.** Dos 13 textos
  distintos nas planilhas:
  - 4 têm o número e o app não extrai: "n:07" no complemento, "Cinco" por extenso, "O4" com a
    letra O no lugar do zero, e "Número 100" no complemento;
  - 2 são ambíguos: "R.O33" e "Lt 17" (lote);
  - 5 não têm número: "Não", ".", "Sem", "Falco", "D:n";
  - 2 têm o apartamento no lugar do número do prédio: "304ap", "Ap204".

## Próximos passos, nesta ordem (12/10)

1. **Auditoria de entregar e desfazer**, numa conversa nova. Começa por dois achados de leitura do
   código, ainda não reproduzidos:
   - **a gravação no celular que falha passa calada.** `salvarEstado` devolve false (memória do
     navegador cheia, por exemplo) e `loja.mudou` ignora: a tela mostraria "Entregue" sem ter
     gravado. O mesmo vale para a fila e para as seguradas (`g.gravar` sem olhar a resposta);
   - **a fila corta em 3.000 itens** (`slice(-FILA_MAX)`) e descarta os mais antigos sem avisar,
     entregas e correções incluídas. Só chega lá quem fica muitos dias sem enviar (deslogado, por
     exemplo). Definir o que fazer no limite, não só parar de descartar.
   Cada um com a sua reprodução e o seu teste.
2. **Desfazer retira a passagem** (decisão A, abaixo em "Desfazer a entrega"). O motorista não pode
   apagar passagem no banco (`observacoes` não tem permissão de apagar): precisa de migração, e
   estreita, que tire só a passagem daquela marcação. A confirmação é calculada na consulta
   (`posicoes`), mas conferir quando o celular volta a consultar depois do desfazer.
3. **Resumo da leitura com o total do Meli.** O topo da lista diz "Seu percurso tem N paradas" e "N
   unidades no veículo", e o leitor já lê: o total em 11/10, 07/10 e 26/09 (as gravações que começam
   no topo), as unidades em 5 das 6. O app sabe quantas linhas leu, não quantas estão certas: em
   11/10 seriam 62 linhas para 61 paradas (uma faltando e duas a mais se compensam), em 07/10, 64
   para 67. Mostrar como diferença para o total, nunca como "faltam N". Unidades: comparar só quando
   cada cartão trouxe a sua.
4. **Várias entregas na mesma porta** (paradas 43 a 47 de 07/10). Quantas vezes uma mesma leitura
   viu a porta preserva os cartões; o total do topo só aponta a diferença, não decide onde
   acrescentar. Teste central: oito cartões da mesma porta continuam oito entregas, e reler os
   mesmos cartões em outro quadro não multiplica.
5. **Diagnóstico curto no Admin** ("teve problema nesta rota?"), com motivos fechados.

Olhados em 12/10 e deixados de fora: PostGIS (as contas de lugar já rodam no banco; o limite de
1.000 linhas pega os scripts de medição, não o app), bloquear vídeo pela memória do aparelho (o pico
de 763 MB caiu para 410 MB em 20/09, sem travamento relatado), índice espacial do censo (o problema
da Barra é a decisão, não a velocidade) e cancelar o pedido de rota mais cedo (o prazo de 12 s já
existe; cair na linha reta antes pioraria a rota em rede lenta que funciona).

## Rota do Meli do dono, 14/10: leitura e Editar publicados, aguardando a rua; entregas sem causa fechada

**Estado (15/10): publicado na `main` (`60e555d`), aguardando a primeira validação em campo.** A
frente só fecha quando houver:
- uma leitura de gravação de verdade, feita no celular, conferida parada por parada, sem duplicação
  nova e sem perda nova;
- o Editar conferido com um link sem posição;
- as pendências abaixo registradas sem virar regressão.

Uma gravação mandada como Documento é o melhor caso para comparar com as cópias do WhatsApp. A
branch `leitura-editar-1410` ficou no GitHub, igual ao que foi publicado.

**Medido: os erros de leitura de 14/10.** O vídeo que chegou pelo WhatsApp tem 480 px de largura; o
celular leu a gravação original. Lido pelo app no computador, contra um gabarito dos 48 quadros
(fora do git), das 72 paradas: 67 certas, 4 erradas, 1 faltando e 4 linhas a mais. 3 paradas
ficaram com o número errado no crachá (82, 67, 62). Cada erro e onde nasceu:
- **3753 lido "3/53 8" e "3/0538"** (a 12, duas linhas). A leitura de apoio (psm 3) do mesmo quadro
  leu "#12 ... 3753" nos dois quadros, e `juntarLeituras` só usava o apoio quando a principal tinha
  um endereço ou menos.
- **"814" em 4 quadros e "8114" em 1** (a 25, uma linha a mais). As duas têm a etiqueta #25, que é
  única; a junção exige o mesmo número da porta.
- **"Hermes Fontes Õ 2022" e "Manoel Dias da costo (E) 430"**: o botão azul do mapa, por cima do
  fim da linha, num quadro; no seguinte, a linha limpa. Empatadas em 1 quadro cada, ficava a mais
  comprida, que é a suja.
- **"Rua Quirino SN" virou três linhas** (a 7): a cortada pela borda, a sem crachá e a com #7.
  SN não tem número, e as regras de juntar quadros pediam número.
- **A 48 e a 49, as duas "Rua Padre Nestor Sampaio 115"**, viraram uma: duas linhas iguais na mesma
  leitura caíam na mesma chave antes da regra das duas paradas na mesma porta.
- **"2611" lido "26", "261" e "26111"**: fica "26111", o mais comprido.
- **Crachás**: "82" numa rota de 72; "62" num quadro e "2" no outro; "67" nos dois.

No celular (pelos textos das passagens): "260 & 8" virou uma parada a mais (o selo lido "& 8",
como "3501 &8"), e o 3753 saiu "3/03 8".

**Feito: as quatro regras de leitura (14 e 15/10).** Cada uma está no seu commit, com teste que
falha sem ela. Todas foram comparadas parada por parada nas sete gravações e nos dois conjuntos de
quadros lidos como print (07/10 e 11/10), e cada mudança foi conferida no gabarito ou nos quadros.
Todas as amostras são cópias do WhatsApp (386 a 576 px); a gravação original continua sem medir.
- **Cartões iguais na mesma porta** (`26a82c1`). Quantas vezes uma leitura viu a linha é quantas
  paradas ela é; leituras e quadros diferentes não se somam.
  - Cada cartão sai como a leitura que mais o viu trouxe. Copiar a melhor leitura em todos punha o
    condomínio e a unidade de um cartão nos outros.
  - Os números de parada de outras leituras só vão para cartões idênticos, e só se não sobram.
  - Voltaram 4 paradas em 07/10 (no vídeo e nos prints, estes com os números 44 a 46) e a 49 de
    14/10.
- **O "Adicionar", decisão do dono de 15/10** (`45f10df`). Só o repetido que a leitura de print ou
  vídeo viu vira mais de uma parada, e só até quantas vezes ela viu. Colado ou digitado duas vezes,
  e linha repetida de .txt ou de PDF com texto, continua uma parada só. Ler a mesma gravação de novo
  não acrescenta. Coberto por um teste de ponta a ponta com leitor falso.
- **Leitura limpa no empate** (`fad6302`). Mudou:
  - Hermes Fontes e Manoel Dias da Costa, em 14/10;
  - "2082(3)" para "2082", em 19/09;
  - "745 S&S" para "745" nos prints de 07/10, com o número 7 certo.
- **SN como porta** (`4d2d4dd`), só com o mesmo complemento ou com um começando o outro. O cartão
  fechado não some no aberto. Só 14/10 mudou: saíram as duas linhas a mais da Quirino SN.
- **Porta da leitura de apoio, do mesmo cartão** (`9c42038`), com uma trava a mais que no
  protótipo: não pode ser uma linha que a mesma leitura já trouxe. Mudou:
  - o 3753, em 14/10;
  - o 2176, em 26/09;
  - "37/90" para 3790 nos prints de 11/10, com o número 45 certo.
- **Nos nove conjuntos:** nenhuma parada perdida e nenhuma linha a mais nova. Nenhum texto, unidade
  ou número de parada passou de um cartão para outro.
- **14/10 com as quatro, medido só nesta cópia do WhatsApp:** 71 das 72 certas e duas linhas a mais
  ("8114" e "3/0538"); falta a 2611. Não é ganho garantido em outra gravação e não valida a
  interação com regras futuras.

**Feito: o Editar** (`c109826`). Ele pede o endereço novo ou um link com a posição. O link do
"Compartilhar" do Maps no celular (maps.app.goo.gl) não traz coordenada, e o texto colado virava o
endereço; o do computador traz. Agora:
- link sem coordenada não troca nada e avisa "Seu endereço não foi alterado";
- OK sem mudar nada não busca de novo (a busca passava por cima da porta verificada).

O que o colar em Endereços faz com link sem coordenada não foi conferido.

**Recusado ou pendente na leitura:**
- **Mesma etiqueta, mesma parada.** A etiqueta sozinha não basta para escolher a porta: no 54/504 de
  26/09 juntou a mesma parada e ficou com o número errado. Pendente, sem promessa de que outro
  desempate a torne segura.
- **Número da parada acima do total do topo.** Em 07/10 o topo dizia 67 e há as paradas 68 e 69: o
  total não é teto. Fica fora até entender a diferença.
- **Número da parada em desacordo entre quadros:** tirou 5 certos para 3 errados. Recusada.
- **O censo para desempatar a porta** (2611): não medido.
- **O apoio como proposto no começo** (só rua, CEP e complemento): recusado, porque trocava pela
  linha de outro cartão.

**Achados no caminho, confirmados e não mexidos:**
- **A chave do endereço não olha o nome do condomínio.** Duas SN da mesma rua e do mesmo CEP, em
  condomínios diferentes, viram uma linha. Já era assim antes.
- **O cartão fechado some quando o aberto da mesma porta traz o CEP.** A regra do cartão cortado
  pela borda tira a linha sem CEP e sem complemento, mesmo quando a mesma leitura viu as duas. Quatro
  fechados e um aberto com CEP saem como uma parada, antes e depois destas mudanças. Em 07/10 não
  aconteceu só porque o CEP do aberto saiu cortado.

**Medido: as entregas, pela nuvem.** As 72 paradas se dividem assim:
- **43 com "Entreguei aqui"**, em 44 marcações: no celular a 8 foi lida duas vezes, "260" e
  "260 & 8", e marcada duas vezes.
- **2 em porta já verificada**, que não tem o botão "aqui", de propósito.
- **11 com "Entreguei" simples** e GPS bom (±4 a 10 m), sem marcar a porta. Três delas (Quirino
  1100, duas, e Quirino SN) foram marcadas da porta do Poesia, a 1 km, depois de ele arrumar os
  pinos à mão: a passagem ficou no lugar errado, e sozinha ela não confirma nada.
- **16 sem rastro.**

A nuvem não diz se uma parada foi concluída. Rota lida de vídeo não sobe pacotes, e o banco guarda
uma passagem por lugar, motorista e dia: a 48 e a 49, e talvez a 85A e a 85B, deixam uma só. Sem
rastro pode ser:
- não entregue;
- entregue sem pino;
- sem CEP nem bairro (sem chave);
- GPS acima de 40 m;
- ainda na fila do celular.

**Relato do dono sobre as que não deram (14/10).** Quase o tempo todo pela Lista, para ganhar
tempo. Em algumas, o "Entreguei" deu o aviso de GPS impreciso, e ele bloqueou a tela e seguiu; em
outras não deu erro, mas o 4G oscilava (na Quirino, principalmente).

**Suspeita de UX, não reproduzida.** No "Entreguei" da Lista, a posição com GPS ruim é descartada
sem aviso. Investigar na auditoria de entregar e desfazer. Pode explicar algumas das 16, não todas:
outras podem ser entregas que não aconteceram, pendências no celular ou paradas sem pino. O que
o código mostra:
- **O aviso de GPS impreciso só sai do "Entreguei aqui"** (cartão da próxima e balão do pino). Ali a
  entrega fica marcada e nada vai para a nuvem, nem a passagem.
- **A Lista só tem o "Entreguei" simples.** Ele não avisa nada do GPS: com margem acima de 40 m, a
  passagem é descartada calada.
- **Rota lida de vídeo não sobe a entrega para a nuvem**, só a passagem e a porta. O que fica na fila
  espera rede e é reenviado quando o app abre; até 15/10 nada atrasado tinha chegado.

Os botões de entrega não mudaram.

**Pendente: parada sem pino.** Dá para arrumar, em Conferir, com Estou aqui, Marcar no mapa e
Editar. Não dá para marcar como entregue em lugar nenhum, e o aviso da rota ("N parada(s) sem
local") não leva até ela. Os botões de entrega não foram mexidos: só depois de reproduzir.

## Porta verificada que chega com a rota já montada (13/10), para olhar na rua

- **O problema:** as portas da nuvem só chegavam ao ler planilha, buscar ou entrar na conta. Em
  13/10 o dono arrumou no computador, às 12:57, o Vista Bela, que a planilha pôs a 4 km. O Luan
  tinha carregado a rota às 12:15 e ia lá sem saber.
- **O que mudou, ideia do Pedro:** o app pergunta à nuvem ao abrir e ao voltar para a tela, no
  máximo uma vez por minuto e só com sinal, como faz com a versão nova.
  - **Entra sem perguntar:** o que não mexe em pino, como a porta verificada onde o pino já está
    ou a sugestão de outro motorista.
  - **Espera o toque:** o que leva o pino para outro lugar mostra a barra "Endereço verificado na
    nuvem para N entregas" com Atualizar. Ao tocar, os pinos vão e a ordem da rota fica,
    desatualizada, até ele refazer. Entregue e arrumada à mão neste aparelho ficam de fora.
- **Olhar na rua:** se a barra aparece e é tocada, e se uma por minuto pesa nos dados móveis (é uma
  consulta pequena, só das pendentes).

## Rota do Luan de 13/10: Augusto Franco 4141 e Visconde de Maracaju 800, medidos

- **Augusto Franco 4141, Condomínio Poesia (CEP 49047-040).**
  - **O erro:** a planilha pôs o 4141 no ponto do 3553, na mesma parada (Stop 2). O "número não
    bate" marcou os dois de vermelho, e nenhum se mexeu. A porta do censo do 3553 está a 58 m do
    ponto, então o errado é o 4141. O Poesia Art Home fica a uns 390 m.
  - **Por que o censo não salvou:** com CEP, o caminho aceita a porta até 20 números longe. A mais
    perto é a 4101, a 40 números. O conserto de 11/10 (bf2013c) valeu só para endereço sem CEP.
  - **Nenhuma porta conhecida:** ninguém marcou o 4141 na nuvem, em chave nenhuma.
  - **Porta gravada em 13/10:** pelo `npm run portas`, como admin, no ponto do Poesia Art Home
    copiado do Google, nas chaves com CEP e pela rua. Fica a 39 m da porta 4101 do censo. Os
    celulares a recebem na próxima planilha, busca ou entrada na conta.
- **Medido nas 1.232 portas conhecidas com posição da planilha:**
  - **Aceitar até 100 números também com CEP:** a planilha ficou mais perto da porta em 53 casos e
    o censo em 3. Fica como está.
  - **Com "número não bate" no mesmo ponto:** 2 casos, a planilha certa nos dois.
- **Visconde de Maracaju 800, Condomínio Vista Bela (CEP 49070-070, Cidade Nova).**
  - **A discordância:** a planilha pôs em Pereira Lobo. O censo tem a avenida, nesse CEP e em
    Cidade Nova, uns 4 km ao norte, sem o 800 (848 e 856).
  - **Medido:** com a planilha a mais de 1 km de toda porta do próprio CEP, ela estava certa em 31
    de 32 casos. Não mover. Saber onde fica vai depender da entrega.
- **Defeito achado e consertado:**
  - **O que acontecia:** um link do Google aberto a partir da página da avenida traz dois pares
    `!3d!4d`, e o app pegava o primeiro, que é o da avenida. O link do Poesia levava o pino 1,8 km
    para longe.
  - **O conserto:** agora o app e o `npm run portas` pegam o último par, que é o do lugar. Um teste
    confere que os dois leem o mesmo ponto do mesmo link.
- Possível, não decidido: no "número não bate", não pintar de vermelho o número que a porta do
  censo confirma no ponto (o 3553), só o outro.

## Mesmo endereço em dois lugares da planilha (13/10), medido, não decidido

- Rota do Pedro de 13/10: Parque Alameda Real, Av. Jornalista Juarez Conrado Dantas 1125,
  CEP 49039-083.
  - **Os dois pacotes:** a parada 31 e um ADS. A planilha pôs a parada 31 na avenida e o ADS dentro
    do condomínio, a 740 m um do outro: dois pinos, os dois verdes, "Posição da planilha".
  - **Por que nada arbitrou:** o censo não tem o 1125 nesse CEP (vai até o 1000), e não havia porta
    conhecida.
  - **O que o Pedro fez:** arrumou o pino às 08:01 e entregou os dois juntos às 08:30, no lugar do
    ADS. A correção e a passagem caíram a 2 m uma da outra, então daqui em diante essa porta é
    verificada.
- Medido em 95 rotas (9.096 pacotes da Shopee):
  - **Quantas vezes:** 1.246 vezes a mesma rota trouxe 2 ou mais pacotes com o mesmo CEP e número.
    Só 11 estavam a mais de 150 m uns dos outros, 6 delas com um ADS.
  - **Quem estava certo, onde a porta é conhecida:** o ADS em 1 caso (este), o pacote com Stop em
    nenhum, nenhum dos dois em 2. Os outros 7 eram entre paradas normais.
  - **A maioria também não decide.** Dos 8 casos distintos com uma porta que diz algo (outros 2
    tinham a porta a 7–9 km de todos os pontos, e 1 era a mesma planilha carregada duas vezes):
    - o monte com mais pacotes acertou 3 vezes e o com menos acertou 2;
    - nenhum dos dois estava certo em 2;
    - o de hoje era 1 contra 1.
  - **Conclusão:** não há lado que se possa preferir.
- No mesmo dia: Morada Feliz, 1001. O ADS ficou a 230 a 270 m dos outros 7 pacotes do mesmo número,
  e a entrega mostrou que os 7 estavam certos (a 3 m) e o ADS não.
- Possível, não decidido:
  - quando o mesmo CEP e número caem a mais de 150 m e nada arbitra, pintar de laranja com a outra
    posição como opção;
  - ao arrumar um, levar junto os de mesmo CEP e número sem o limite de 300 m.

## Revisão de segurança (12/10)

- Conferido e já certo: RLS em todas as tabelas, toda função `security definer` com `search_path`
  fixo, nenhum SQL montado com texto, nada de HTML cru no React, e o `npm audit` do que vai para o
  celular dá 0. O teste da nuvem já tenta forjar rota no nome do admin, se promover a admin e criar
  conta sendo motorista.
- Feito:
  - o leitor de texto (Tesseract) tem versão fixa (5.1.1) e o resumo do arquivo (SRI). Se o arquivo
    no CDN for outro, ele não roda. Ao abrir o app com sinal, o celular baixa o leitor no endereço
    novo, para não perder a leitura sem sinal;
  - o balão do pino passa pelo `esc`;
  - as ações do GitHub ficam presas ao commit. Atualizar é à mão: trocar o commit e o comentário;
  - **021_conta_nasce_desativada.sql, rodada em 12/10.** A conta criada fora da aba Admin nasce
    desativada. "Allow new users to sign up" está desligado (conferido em 12/10 na configuração
    pública do login), mas era a única coisa segurando, e um projeto novo vem com essa opção ligada.
    Testada num Postgres local com o `banco-inteiro.sql` inteiro. O teste da nuvem foi ajustado
    para isso e só passa depois da 021.
- Deixado de fora:
  - o vitest tem 4 alertas, 2 "críticos". É a ferramenta de teste e não vai para o celular; o
    conserto pede o vitest 5, uma versão principal nova;
  - o pdf.js vem por `import()`, que não aceita o resumo do arquivo. Fica a versão exata, 4.8.69,
    posterior à CVE-2024-4367;
  - o `sw.js` guarda a resposta do CDN sem olhar `r.ok`: um erro do CDN na primeira leitura ficaria
    guardado no lugar do leitor. Visto lendo o código, não reproduzido.

## Condomínio com muitas entregas no cartão do pino (12/10), para olhar na rua

- O cartão juntava os números das entregas do mesmo endereço numa faixa só ("#62+#63+…", 23 no
  print de 12/10), que não quebra linha: espremia o endereço numa coluna de uma letra por linha e
  jogava os botões para baixo da tela. E dizia "23 pacotes" para 23 entregas que eram 42 pacotes.
- Agora o selo é como o do pino no mapa ("#62+22"), o endereço comum aparece uma vez, a linha de
  baixo diz "23 entregas · 42 pacotes", os botões dizem "as 23", e "As 23 entregas deste endereço"
  lista cada uma com o que é só dela (apartamento, bloco), os pacotes e um botão para entregar só
  aquela. Fechada quando são mais de 3. A mesma lista vai no cartão da próxima quando ela é um
  condomínio.
- Olhar na rua: se o que sobra de cada entrega é mesmo o apartamento (no teste é; numa planilha que
  escreve o complemento de jeitos diferentes pode sobrar mais coisa), e se alguém usa a lista.

## Admin mais rápido (11/10)

O Admin esperava as três partes para mostrar qualquer coisa, e a mais lenta era contar os pacotes
das rotas de 14 dias, baixando os 6 mil para contar. Agora cada parte entra quando chega, os
pedaços vão ao mesmo tempo, e a contagem é uma função do banco. Medido daqui, só lendo, mediana
de 5: tudo na tela de 3,3 s para 0,9 s. A 020 foi rodada em 11/10: as 65 rotas de 14 dias, 6.489
pacotes, batem uma a uma com a contagem baixando, numa ida de 260 ms. Sem ela o app ainda conta
baixando, então um banco montado do zero sem a 020 não quebra.

## Leitor da gravação do Meli, rota de 11/10 (61 paradas)

Lida pelo app, contada contra um gabarito tirado dos quadros (fora do git): **de 49 para 58
paradas, de 14 para 3 linhas a mais**. A de 07/10 ficou igual (59 de 62).
- **O nome lido torto em um quadro** ("Avenida Presidente Toncrefi) Neves", "Capitão José Vochoo
  af)") virava uma parada a mais, "Não encontrado". Agora o leitor troca, em cada quadro, o nome
  que não existe no censo pela rua do censo de nome mais parecido, com folga sobre a segunda, a
  porta com esse número e o mesmo CEP, se veio. Medido em 320 nomes fora do censo (planilhas e
  vídeos): corrige 17, nenhum errado. Sem as travas, "Rua 39" virava "Rua 3" e "Jorge Arruda"
  virava "Jorge Aruba", a 600 m. Fica de fora: o nome lido torto que por acaso é outra rua de
  verdade sem a porta com o número.
- A mesma correção vale na busca: quando nada acha a rua, ela tenta o nome do censo (endereço
  colado, digitado, editado). Ao abrir, a "Não encontrado" que o censo sabe corrigir é buscada de
  novo — a rota lida antes da correção se conserta sozinha. O texto da parada fica como veio; o
  achado diz que o nome foi corrigido.
- **O selo de "verificado" grudado no número** ("5018", "218", "1878"; 8 paradas de 61). Sai pela
  posição de cada letra (`logica/ocr.ts`): mais largo que um algarismo (0,75 a 1,00 da altura da
  linha, contra 0,65) e depois de um vão grande. Com teto de 1,2, para "II 105" não perder o 105.
- "Rua Projetada 3 262" ficava com a porta 3, e as duas portas da Projetada 3 viravam uma parada.
- "Itajaí O5": o zero da frente lido como letra.
- O cabeçalho "ÁREA 3 | 14:15 a 17:40" virava fim do nome da rua sem número.

- **Duas paradas na mesma porta (12/10).** A 48 e a 49 (condomínio e 9 unidades, bairro e 1
  unidade, cada uma com a sua etiqueta) viravam uma, com o texto de uma e a etiqueta da outra.
  Agora duas linhas da mesma porta que a mesma leitura da imagem viu não se juntam; vindas de
  leituras diferentes, seguem os critérios de sempre (a #36 e a #30 de um print, o 6 lido como 0,
  continuam uma parada). O nome torto passou a ser corrigido em cada leitura, antes de juntar.
  Pelo app, nos seis vídeos e em 73 quadros lidos como print: voltam a 48/49, as duas lojas da
  mesma porta de 26/09 (que tinham perdido o número da parada) e o "APTO 1601" de 21/09, que se
  juntava ao "ap 1002" do mesmo prédio; nenhuma parada dobrou, nenhuma outra linha mudou. A regra
  antiga do selo grudado ("21518" e "2151") saiu: só disparava entre cartões diferentes.

Placar de 11/10 agora, no vídeo: 59 certas, a 20 na lista sem número, a 9 ausente. Antes eram 58:
a linha que sobrava da 48/49 tinha o texto e as unidades da 48 e a etiqueta da 49, e a entrega da
49 (bairro, 1 unidade) sumia. Lidos como print, os mesmos quadros dão as 61, com 8 linhas a mais,
as mesmas de antes da mudança. Fica de fora:
- **A 9, "11" num cartão bloqueado, cinza, sem selo**: lido "1" numa leitura (dois "1" colados num
  símbolo só, quase tão largo quanto alto) e "n" na outra. Não dá para recuperar o número com essas
  leituras, e a parada some na junção (o "1" passa por número cortado do 19 da parada 10). Mantê-la
  na lista sem número é outra decisão, não feita.
- **A 20, "13 ✓" lido "BS"**: fica na lista sem número e vai pela rua e o CEP. O "B" tem a largura
  de dois algarismos, mas "13" e "18" viram "B" do mesmo jeito; não se inventa a porta.
- **Várias entregas com o mesmo texto na mesma porta** ainda viram uma ou duas linhas: Augusto
  Franco 2000 de 07/10, paradas 43 a 47 no mesmo condomínio. O gabarito de 07/10 conta portas, não
  paradas, e não mostrava isso.
- Uma leitura sem etiqueta que nunca apareceu junto com a outra parada da mesma porta vai para a
  primeira delas na ordem. Não aconteceu nas gravações.
- O nome corrigido sai como o censo escreve, sem acento.

## Sem CEP, número depois da última porta do censo (11/10), para olhar na rua

"Avenida Augusto Franco 4141" (Poesia Art Home), cartão bloqueado do Meli: só rua e número. O
censo para no 4120, a 21 números, e o limite era 20; a base de ruas, que não sabe o número, pôs o
pino no trecho mais perto do meio da rota, a 900 m. Agora, sem CEP e sem bairro, a rua de vários
bairros aceita a porta do censo até 100 números longe (laranja, "o IBGE tem o nº X"). Medido nas
planilhas, ruas de vários bairros sem nome genérico: de 21 a 100 números, 13 mais perto do pino
do Meli e 4 mais longe; de 101 a 200 empata, acima perde. A porta do mesmo lado (par/ímpar) foi
pior, ficou de fora. Aqui o pino vai para a 4120, a ~230 m; a 4101, do mesmo lado, fica a 80 m.

## Vizinha de mesmo número em outra rua (11/10), para olhar na rua

"Rua Via Férrea 260" e "Rua Quirino 260", paradas 17 e 18 do Meli, no mesmo condomínio
(Residencial Alameda dos Pássaros): a segunda ficou a 700 m, "número aproximado" na Avenida
Quirino. A Via Férrea não está no censo, na base nem no mapa aberto; o censo tem "Avenida Quirino
260", mas a 550 m do condomínio, numa área industrial — a regra "mesmo nome com outro tipo" só
apareceu em 2 endereços das planilhas e aqui erraria, e ficou de fora.
- Medido nas planilhas: de 75 pares de paradas seguidas com o mesmo número em ruas diferentes, 69
  ficam a menos de 50 m no mapa do Meli e nenhum a mais de 300 m.
- Regra: quando uma tem porta firme (planilha, censo, achada no número, marcada, lembrada ou
  verificada) e a outra só um palpite (número aproximado, bairro, não encontrada, planilha de
  poucas casas decimais), o palpite vai para a porta da outra, laranja, "na porta da vizinha de
  mesmo número". Só as seguidas na sequência do Meli; ADS não conta. Roda em toda reavaliação de
  posição (`marcarIsoladas`): ao marcar ou entregar "aqui" numa das duas, a outra vai junto.
- O pino da planilha com "número não bate" não é palpite: nas 2 vezes em que a regra o moveria
  (condomínios, 25/09 e 27/09) ele estava mais perto da entrega (21 e 14 m) que a porta da
  vizinha (24 e 32 m). Sem ele, a regra não mexe em nenhuma das 3.425 paradas das planilhas
  guardadas: é para rota lida de vídeo, print ou texto, onde a busca chuta o número.
- Se as duas são palpite, nada muda até alguém marcar ou entregar "aqui" numa delas.

## Duas paradas do Pedro de 11/10

- **"Perto do condomínio Stanza"** contava como morar no condomínio, e o censo não mexia: a
  planilha a 742 m, a porta do censo a 6 m de onde ele entregou. A palavra de condomínio depois
  de "perto", "próx.", "em frente", "ao lado" agora é referência. Nas planilhas guardadas mudam 19
  de 2.150 lugares, todos referência; das 2 entregues que mudam o pino, o censo acertou as 2.
- **"Recanto dos Cajueiros, 24, Rua M atrás do GBarbosa, Santa Maria"**: a planilha pôs na Rua M
  do Aruana, a 1,9 km; o censo tem Rua M em 10 bairros. Medido e recusado: "a planilha caiu em
  outro bairro do censo" acontece em 248 lugares, quase sempre nome popular contra o do censo (São
  Conrado e Orlando Dantas, Atalaia e Coroa do Meio), e procurar a rua no bairro escrito piorou 19 e
  melhorou 10. Feito o estreito: a rua do endereço não existe no censo, o complemento diz a rua, e
  ela tem o número exato no bairro escrito. Em 1.894 lugares só este muda: de 1.904 m para 13 m.
- As duas já ficaram verificadas pelo "Entreguei aqui" dele, e o censo não mexe no que o motorista
  arrumou (marcado na mão, lembrado ou verificado).

## "Endereço verificado" que o Pedro não via (10/10), para olhar na rua

- Na planilha dele de 10/10, 13 endereços (39 pacotes) já estavam verificados pelas entregas dele,
  e o celular aplicou: "confirmado". Mas o aviso de carregar só contava os verificados "por outros
  motoristas", e dizia "com a posição que você já tinha corrigido" (a memória do celular); no
  cartão, "Endereço verificado." ficava embaixo dos botões, só rolando.
- Agora o aviso conta a verificada dele também, sem repetir como corrigida, e o cartão mostra
  "Endereço verificado" em verde logo abaixo do endereço. Ver com ele se nota na rua.
- Sobrou: 4 endereços entregues por ele uma vez só, longe do pino (ou duas, a mais de 30 m uma da
  outra), não verificam; e uma linha veio com outro CEP para o mesmo endereço (chave diferente).

## Rota marcada de uma vez, longe das portas (04/10), apagada

O Edilson não terminou a rota de 03/10 (Atalaia) e entregou parte no dia seguinte. Na manhã de
04/10 carregou a rota no app (10h27) e marcou as 42 entregas em 5 minutos, a 2,7 s uma da outra,
de um ponto só, a 8 km das portas: é todo o histórico dele no banco. O botão grande do cartão é "Entreguei aqui", que grava a porta no GPS:
35 correções e 42 passagens nesse ponto, e 33 endereços ficaram verificados ali (correção mais
passagem do mesmo motorista já verificam, 017). Alguns são endereços que voltam nas rotas do
Pedro. No resto do banco é o normal: de 1.263 endereços verificados, os outros 8 que dependem de
marcação em lote são ruas cheias, com a porta mudando a cada marcação. Falta:
- apagadas em 09/10 as 42 passagens e 35 correções dele (o dono rodou no SQL Editor); os 33
  endereços deixaram de sair verificados;
- sem pressa, a pedido dele: uma trava no celular para portas de endereços diferentes, cujos
  pinos estavam longe uns dos outros, gravadas no mesmo ponto em poucos minutos.

## Mapear com os celulares deles (09/10), medido, não construir ainda

- **Rastrear só de andar** não dá com o app como está: com o Waze na frente, o navegador para de
  dar o GPS à página, e é o Waze que fica na frente a maior parte do tempo. Daria com um app de
  Android próprio, ou um gravador de trajeto instalado nos celulares, mas o trajeto diz por onde
  passaram, não qual número é qual casa. Serviria para desenhar no OpenStreetMap as ruas que
  faltam nos loteamentos novos (melhora a rota, não o pino).
- **Faltam ruas no mapa?** Das 1.675 portas entregues, a mediana fica a 3 m de uma rua do
  OpenStreetMap, e só 15 (1%) a mais de 40 m. Na zona sul de Aracaju quase nenhuma: Atalaia 1 de
  167, Aruana 1 de 153, Aeroporto, Farolândia e Coroa do Meio nenhuma. Gravar trajeto lá não
  acrescenta rua; o que erra o pino é qual número é qual casa.
- **Numeração aprendida das entregas**: para uma porta entregue, a posição estimada pelo número,
  entre a porta entregue logo abaixo e a logo acima na mesma rua (vão até 300 números). Dá para
  estimar 473 das 1.650 portas, mediana 19 m. Onde o censo tem a porta (343), ele é melhor
  (10 m; a estimada piora 54 e melhora 28). Onde não tem (130), a estimada fica em 70 m de
  mediana, 92 a até 150 m e 17 a mais de 500 m; falta comparar com a planilha nessas. Na Barra só
  há 59 portas entregues, e dá para estimar 1 a 6: medir de novo quando houver umas 300.

## Regras que não servem para todo tipo de rota (09/10), levantamento

A rota da Leudy (Zona de Expansão da Barra, 17 km de rodovia) mostrou duas regras pensadas para
Aracaju urbana errando em série. O dono pediu para achar todas. Feito até aqui:
- **Longe das outras entregas** marcava um grupo inteiro (15 no Jatobá, a 13 km do resto), e o
  app levava 14 para um "bairro" do mapa a 13 km delas. Agora quem tem 2 vizinhas a 2 km não é
  marcada. Nas 2.224 paradas guardadas só esse grupo muda; as 3 sozinhas continuam. Ao abrir, a
  rota lida antes volta do bairro para a planilha.
- **Número não bate** fica fora de rodovia: o portão do condomínio tem o número dela (4 de 4
  entregues no ponto certo). Em **avenida** acertou 1 de 9 (8 eram portão de condomínio): decidir.

- **Pino marcado durante a busca**: um teste que falhou uma vez mostrou que a resposta atrasada do
  mapa apagava a porta que o motorista marcou enquanto a lista colada ainda era buscada (sem CEP,
  como o cartão fechado do Meli, nem a memória devolvia). A resposta agora só grava se a parada
  ainda está esperando a busca.

- **Longe das outras do mesmo bairro**: duas ADS do Jatobá vieram com um ponto do centro da Barra,
  a 12,8 km das outras 15 do bairro, e nenhuma regra via (perto do meio da rota, censo sem o CEP).
  A mais de 5 km do meio de 3 ou mais do mesmo bairro, com elas juntas, vai para o meio delas,
  vermelha. Entre 2 e 5 km a planilha acertou 8 de 9; acima, só sobram essas e a do Robalo.

## Ler melhor a Barra dos Coqueiros (09/10), proposto

Nas 173 linhas da Barra guardadas (Jeferson 05/10, Leudy 09/10):
- **O censo cobre a Barra pelo nome, não pelo CEP.** São 7.839 portas e os bairros da Zona de
  Expansão (Jatobá, Olhos d'Água, Capuã, Luar da Barra...), mas só 37 linhas acham a porta pelo
  CEP. Não é o CEP geral: só 1 das 173 linhas traz 49140-000 (o Google é que o dá). Conferir a
  posição da planilha pela rua + número + bairro no censo, como já se faz no endereço sem
  coordenada. Medir antes contra as entregas da Barra.
- **O ponto padrão do centro**: em -10,9079, -37,0267 (a rotatória de 05/10) a Shopee pôs 8 ADS de
  7 bairros, entregues de 319 m a 3,9 km dali. A regra do ponto repetido pega quando é idêntico; as
  duas da Leudy eram 400 m ao lado.
- **O bairro escrito de muitos jeitos**: 9 grafias de Olhos d'Água num só condomínio. Toda regra
  que compara bairro sofre (ponto repetido conta "bairros diferentes" que são o mesmo). Unificar
  pelos 31 nomes de bairro do censo da Barra.

Medido em 09/10, nos 87 lugares da Barra das planilhas guardadas, 47 com GPS de entrega:
- **A planilha da Barra erra muito**: só 8 das 47 estavam a até 150 m de onde se entregou; 26 a
  mais de 500 m.
- **Mapa de ruas com nome (satellites.pro, ruas-brasil.openalfa) não traz nada novo**: os dois
  mostram o OpenStreetMap, e a Barra já está na nossa base de ruas desde 20/09 (375 nomes; o OSM
  tem 406 hoje, rodar `npm run ruas -- "Barra dos Coqueiros"` de novo). O OSM da Barra não tem
  número de porta: diz a rua, não onde nela. Levar a planilha fora da rua para o ponto mais perto
  da rua de mesmo nome: em 8 casos, melhorou 4 e piorou 3 (uma "Rua I" de outro lugar, a 26 km).
  Recusado como está.
- **Censo pela rua + número + bairro**: responde em 32 das 47; melhora 15 e piora 6, três delas
  tirando do lugar uma planilha que estava a menos de 80 m. Com a trava de "fora de toda porta da
  rua" sobram 7 a 10 movidas, que ainda pioram 2 a 4: o ganho estava na planilha na rua certa e
  no trecho errado, que é onde a numeração do loteamento e a do censo também discordam. Juntar
  mais entregas da Barra antes de decidir.
- **A memória de entregas quase não ajuda lá ainda**: só 1 das 172 linhas era de endereço já
  entregue em outro dia. As entregas de lá juntam o dado sozinhas (GPS na porta); rodar de novo a
  medição do censo pela rua quando houver umas 150 entregas da Barra.

Falta passar o resto, cada regra contra as entregas, separado por tipo de rota (Aracaju urbana,
Zona de Expansão e rodovia, condomínio, Mercado Livre sem coordenada, outra cidade):
- coordenada com poucas casas decimais ("aproximada");
- ponto repetido para 3 bairros ou mais;
- levar ao bairro pelo mapa: mesmo para a parada sozinha, o centro do bairro que o mapa dá para
  "Zona de Expansão (Jatobá)" estava a 13 km; falta uma trava de distância do ponto original;
- censo: refino, fora e em cima da rua, longe do CEP (a Zona de Expansão não tem porta exata);
- juntar pacotes do mesmo endereço, e a cidade pela faixa do CEP.

## Rua de nome genérico longe das portas do próprio CEP (08/10 e 09/10), para olhar na rua

- A planilha do Pedro pôs uma "Rua B" do Industrial noutra Rua B, perto do aeroporto, a 11,8 km; a
  do Luan pôs uma ADS da "Rua E" a 435 m da porta, noutra rua. Nos dois o app não disse nada: a
  conferência pelo censo pulava rua de nome genérico inteira, até pelo CEP.
- Agora vai para a porta do censo quando: rua de nome genérico, planilha a mais de 100 m de toda
  porta do CEP, e o censo com o número exato do CEP, na rua de mesmo nome e no bairro que a
  planilha diz (no campo ou no texto). Fica laranja, e vermelha quando cai longe da rota.
- Medido contra o GPS das entregas, de 18/09 a 09/10: longe do próprio CEP, em geral quem erra é o
  CEP (21 de 27 a mais de 1 km foram entregues no ponto da planilha). Por isso a regra só vale
  para nome genérico e pede o bairro. Com 100 m ela mexe em 13 paradas; das 7 já entregues, nas 7
  a entrega foi mais perto da porta do censo (a Rua E do Luan, a 4 m dela). Começou em 500 m, e a
  Rua E mostrou que era alto.
- **"Rua E" não batia com nada no `mesmaRua`**: o "e" é palavra vazia, e a rua fica sem nome. A
  regra do CEP usa uma comparação própria, em que a letra é o começo do nome do censo ("Travessa
  E" não é a "Travessa Trinta e Um de Março").
- Olhar se aparece alguma levada para a porta errada: a planilha fica como opção em Conferir.

## O `mesmaRua` e a Rua E nos outros usos (09/10): medido, não mudar

Só "Rua E" e "Travessa E" ficam sem nome: 19 de 3.900 linhas de planilha, nenhuma nas 4 gravações.
- Censo pela rua (`geo.ts` discordaDaPorta e refinoPeloCenso, `ibge.ts` portasDaRuaNoIbge): nome
  vazio é rua genérica, e a genérica sai antes. Não muda nada.
- Ponto genérico da planilha (`geo.ts`, 3 bairros no mesmo ponto): nenhuma Rua E nesse caso.
- Leitor (`juntarLeituras`, `juntarQuadros`): nenhuma Rua E nas gravações; sem evidência.
- Busca no mapa (`geocodificacao.ts` validar): hoje toda Rua E do mapa sai "ruim" (vermelho). Com
  a comparação nova as 15 seriam aceitas, e das 13 com entrega 6 estavam a mais de 600 m (o
  Aruana tem várias Rua E). O vermelho, nascido do defeito, protege. Não aplicar.

## O mapa erra a rua de nome genérico (09/10), medir no caminho inteiro

Consultado como o app faz para endereço sem coordenada (texto livre, sem o CEP), o mapa devolveu
rua de mesmo nome para 117 de 130 ruas genéricas com entrega (Rua A, B, Dois...), e 52 estavam a
mais de 500 m da entrega: outra Rua C do mesmo bairro. O app aceita como "rua certa". Só pesa no
endereço sem coordenada (Meli, colado), e depois que o censo não achou o número pelo CEP. Falta
medir dentro do `geoOSM` de verdade, com o CEP e a âncora dele, antes de decidir.

## Planilha em cima da rua, longe do número (09/10), para olhar na rua

- A regra de 01/10 (de 10 casos) deixava a planilha quando ela estava em cima da rua, a mais de
  80 m da porta do censo. Medida de novo contra as entregas: censo certo em 13, planilha em 6,
  nenhum em 1 (fora da rua, onde já ia para o censo: 21 a 7). A distância não separa. O dono
  decidiu mudar: vai para a porta do censo, laranja, e o aviso diz "em outro trecho da mesma rua".
- A porta verificada continua vencendo o censo. Na planilha do Pedro de 09/10 foram 3: a ADS que
  ele mesmo arrumou à mão para a porta do censo, e duas que o censo erra mas que já tinham entrega
  verificada no pino (e voltam para ela).
- Em commit próprio, para desfazer sem levar a Rua E junto. Medir as próximas entregas desse caso:
  as levadas ficam com fonte IBGE, e a posição da planilha nos candidatos.

## Só o que falta, nas duas listas (07/10)

- **Conferir endereços, sem busca:** "Para conferir" no topo, "Falta entregar" embaixo, e os
  verificados e os entregues recolhidos no fim. A busca continua achando todos, entregues
  também, por causa do B.O. O "Só os para conferir" e o "N para conferir" do menu não mudaram.
- **Lista da rota:** a entrega feita sai do bloco mesmo com o endereço pela metade, e fica só no
  "N entregue(s)" do fim, onde estão o Desfazer e o Cliente xarope.
- Olhar na rua se alguém sente falta de ver a feita no lugar dela da sequência.

## Leitor da gravação da lista do Meli (07/10)

Rota do Mercado Livre de 67 paradas (62 portas), gravada e lida pelo app. O 67 do celular bateu
com o do Meli por coincidência: o leitor achou 53 portas, inventou 12 linhas, e deu número de
parada certo a 6 e errado a 4. Com o texto cru do leitor gravado e um gabarito tirado dos quadros
(os dois fora do git), depois do conserto: **59 portas, 5 linhas a mais, 26 números certos e 2
errados**. Nas gravações de 19/09, 22/09 e 26/09 nada piorou: saíram 3 linhas de lixo e entraram
números pela etiqueta.

- Rua que começa com "da", "do" ou "de" não parecia endereço: sumiam todas as de uma estrada.
- Os ícones da barra de baixo do Meli viravam número de rua no cartão cortado pela borda.
- Rua com dígito no nome ("Rua Q7") não separava o número da porta.
- 85A e 85B eram a mesma porta que a 85, e a com letra era jogada fora. A chave do endereço agora
  tem a letra; medido em 3.269 linhas de planilha, isso separa 2 endereços.
- A mesma porta lida com uma palavra a mais em outro quadro virava duas paradas.
- O número de porta do cartão de cima virava número da parada de baixo.
- Cartão inteiro só com a rua (o Meli manda assim) entra sem número.
- O número da parada vem da etiqueta do pacote ("#AZ-24", "#V-11", qualquer prefixo), e ganha do
  escudo quando os dois brigam. Pacote dividido ("##AZ-25.1") sem o ponto fica sem número.

Ainda erra, sem conserto bom à vista:
- o selo de verificado grudado no número da porta: sai pela posição das letras desde 11/10, mas
  aqui a imagem tratada lê "32/78", com uma barra no meio, e esse continua;
- algarismo romano no nome da rua ("II 105" sai "11105");
- duas leituras do mesmo cartão com um dígito diferente viram duas paradas;
- o escudo do cartão bloqueado ("Habilita as") lido errado quando não há etiqueta;
- várias paradas na mesma porta viram uma: o cartão bloqueado não diz quantos pacotes.

Para medir de novo: espiar o Tesseract num teste do Playwright no Edge (o Chromium dele não abre
o vídeo do WhatsApp), gravar o texto cru de cada quadro, e reproduzir offline com
`extrairEnderecos`, `juntarLeituras` e `juntarQuadros`, que dão a mesma lista que o app.

Uma parada de São Cristóvão, de rua com nome de uma letra, caiu numa rua de mesmo nome da Barra
dos Coqueiros. Falta ver por que a busca saiu da cidade do CEP.

## Waze no cartão do pino (06/10)

- "Cadê o botão do Waze?", Luan com o cartão do pino aberto: só o cartão da próxima tinha. Agora
  cada endereço do pino tem o seu, ao lado do Depois. Tocar no pino é o jeito que ele escolhe o
  destino, e é para lá que o Waze vai. O Waze não conta no Uso dos botões, nem o do cartão da
  próxima.

## Planilha de outra cidade (05/10), para olhar na rua

- **O censo e a busca usam a cidade de cada entrega**: a da linha da planilha, senão a da faixa
  do CEP (490xx Aracaju, 4914x Barra, conferidas em 2.837 linhas sem divergência), senão a do
  app. Antes, com Aracaju guardado de ontem, a planilha toda da Barra do Jeferson foi conferida
  no censo de Aracaju: nenhuma porta achada, contra 9 com a cidade certa.
- **Ponto da planilha repetido para 3 bairros ou mais não é porta.** A do Jeferson pôs 8 linhas
  de 7 bairros na rotatória da Barra. Vai, nesta ordem, para a porta do censo (mesma rua), a rua
  pela busca (nunca nome genérico como "Rua I"), o meio das outras entregas do bairro, ou o
  centro do bairro pelo mapa. Medido na planilha dele com a internet: as 7 saíram do ponto
  (4 porta, 2 rua, 1 bairro). O que nada achar fica vermelho, "não é a porta".
- A `chave do lugar` (sem CEP) ainda usa a cidade do app, não a da linha: mexer nela é a armadilha
  do CLAUDE.md. Só pega linha sem CEP de outra cidade; não apareceu nas planilhas.
- O link do Google Maps de um endereço que o dono mandou não traz as coordenadas sem abrir o
  mapa: a comparação com o ponto que o app escolheu é feita à mão.

## Desfazer a entrega (05/10), para olhar na rua

- **A porta de uma entrega espera 10 min antes de ir para a nuvem** (`ESPERA_DA_PORTA`). Antes,
  "Entreguei aqui" na parada errada seguido de Desfazer deixava o endereço verificado no lugar
  errado para todos: a passagem saía sempre "no pino" e nenhum desfazer a tirava. Agora passagem e
  lugar ficam numa chave à parte da fila, gravada, e qualquer desfazer da entrega (aviso ou lista)
  tira a da parada. O "no pino" compara com o pino de antes do "aqui" mexer nele.
- Todo desfazer da entrega, do aviso ou da lista, também volta a porta que o "aqui" marcou: pino,
  memória e correção. O "antes" fica gravado na parada (`portaAntes`), e vale com o app reaberto.
  Se o pino foi mexido de novo depois do "aqui", o desfazer não passa por cima. Esse caso de
  guarda não tem teste: entrega feita não oferece Arrumar, só a Conferir chega nela.
- "Entreguei", "Entreguei as N" e "Depois" ganharam Desfazer no aviso. O do Depois devolve ao
  mesmo lugar da sequência, sem refazer a rota. A entrega dá um pulso curto (35 ms); o de 200 ms
  continua sendo "próxima a pé".
- **Decidido em 12/10, ainda não feito: desfazer depois dos 10 min também tira a passagem.** Hoje
  o desfazer pela lista, depois que a porta já subiu, volta o pino e a correção, mas a passagem
  fica na nuvem e soma com outra para verificar a porta. A regra decidida: desfazer a entrega
  retira a prova de lugar que aquela marcação produziu, antes ou depois do envio. Outras passagens
  independentes do mesmo endereço continuam valendo. Sem rede, a retirada fica na fila; um reenvio
  antigo não pode trazer de volta a passagem desfeita. Fica para a auditoria de entregar e
  desfazer: conferir o caminho inteiro e dizer se precisa de migração (se precisar, o SQL vai
  pronto para o dono rodar).

## Tela nova (02/10 e 03/10), para olhar na rua

As quatro abas viraram o mapa da Rota como tela, com o cartão da próxima embaixo, e o resto no
menu Mais. Cada tela e cada cartão aberto é um passo do voltar do celular; na Rota, o primeiro
voltar avisa e o segundo sai. O que só a rua mostra:

- **O voltar no app instalado.** Testado no Chrome; no app instalado, o segundo voltar é do
  próprio Android (o app fica na primeira entrada do histórico e deixa o celular fechar). Confirmar
  no celular do Luan que ele sai com dois toques, e não com um nem com três.
- **O mapa é a maior parte da tela (03/10, print do Pedro).** No celular dele (384×760) o cartão
  da próxima tinha 52% e o mapa 39%. Agora o cartão vai até 32% (mínimo 240 px, o endereço de duas
  linhas com os botões) e o mapa fica com 59%; o tamanho que o Pedro mostrou como bom. Em cima dos
  botões ficam só o endereço e o "confira na porta"; os avisos da rota, os links e o "Aqui perto"
  vêm depois e rolam. Endereço de quatro linhas num celular baixo corta o Depois: se acontecer,
  tirar o CEP do endereço mostrado (os testes acham a próxima pelo texto inteiro, mudar junto).
- **Minimizar o cartão (03/10).** A seta do canto reduz o cartão a uma linha com a próxima, e o mapa
  fica com 83%. Fica escolhido no celular, porque o Android fecha o app quando ele vai ao Waze.
  Conta como "minimizar" no Uso dos botões: ver se alguém usa.
- **"Para conferir" saiu de cima do mapa (03/10).** Virou o número no botão Mais, somado ao do
  admin, e uma linha no topo do menu. Olhar se alguém deixa de conferir por não ver mais o aviso.
- **O mapa anda junto com ele (02/10, mudado em 03/10).** Ele fica no meio, de perto (zoom 17, o do
  "onde estou" de antes), e o mapa vai junto a cada 30 m. Mostrar ele e a próxima juntos, como no
  02/10, afastava até a cidade inteira com a entrega longe: o Pedro sentiu falta do zoom. Pinçar e
  o + e − só mudam a distância, em volta dele; arrastar para, e a mira azul liga de novo. Na rua,
  olhar se o passo de 30 m incomoda numa moto e se alguém fica sem saber que parou de seguir (a
  mira apagada é o único sinal). O ponto de saída não tem mais botão: é onde ele estiver.

  **Relato do dono, 15/10: o mapa não fica seguindo.** Ele tem de tocar na mira para o mapa voltar
  a acompanhar, e sente atraso na posição. Ele trabalha quase todo pela Lista.
  - **Consertado e publicado em 15/10** (`f08736e`, aguardando a rua). Para fechar: abrir uma parada
    pela Lista, fechar o cartão e o mapa voltar a acompanhar sem tocar na mira. O atraso do
    reenquadramento é outra coisa e não conta para isso.
    - Tocar numa parada da Lista chamava `focar`, que desligava o seguir de vez (decisão de 02/10,
      "Ver no mapa desliga"). Fechado o cartão, o mapa ficava na parada até a mira. Agora o cartão
      aberto só pausa, e ao fechar o mapa volta para ele. Vale também para o "Aqui perto", o Ver
      no mapa da Conferir, o Editar e escolher um local.
    - Testado de ponta a ponta, cada teste sabotado:
      - duas paradas seguidas pela Lista;
      - o Ver no mapa e o Editar (cancelado, e com link) pela Conferir, voltando à Rota;
      - o arrasto com o cartão aberto continua desligando, e fechar o cartão não religa.
    - Só conferido no código: o "Aqui perto" passa pelo mesmo `focar`. Ir ao Waze não mexe no
      seguir, e depois de muito tempo fora o app recarrega já seguindo.
  - **Não mexido, para olhar na rua:** o arrasto continua desligando o seguir até a mira, como no
    Google Maps. Se ele ainda sentir falta, a saída é voltar sozinho depois de alguns segundos sem
    tocar, como no Waze. A margem do GPS acima de 300 m pausa sem aviso, e volta sozinha.
  - **O atraso** pode ser o passo de 30 m: a 30 km/h, o mapa pula a cada 3 ou 4 segundos. A bolinha
    anda a cada posição do GPS; só o mapa espera. Não medido.
- **O mapa fica montado depois de aberto**, e só se esconde nas outras telas. Ir à Conferir e
  voltar não baixa nada de novo. O preço é a memória do Leaflet ficar ocupada o dia todo, o que
  num celular fraco pode pesar: olhar se algum reclama de o app fechar sozinho.

## Falha viva

- **O bairro da chave vem de quem respondeu a busca, e pode mudar de um dia para o outro.** Na
  gravação de 26/09, a mesma avenida voltou "Grageru" em quatro números e "Jardins" no outro. E
  não é só o Nominatim: o `escolherTrecho` da nossa base escolhe o trecho mais perto do **meio da
  rota do dia**, então numa avenida que cruza dois bairros o bairro pode trocar conforme a rota.
  O `memoria.aplicar` já aguenta isso: sem acerto exato ele procura pela rua e pelo número, aceita
  só se houver uma marcação, só se o nome da rua identificar alguma coisa (nem "Rua A" nem "sem
  denominação") e só se ela cair a menos de 3 km do que a busca respondeu hoje. A trava de 3 km
  foi medida dos dois lados: deixa passar 99,88% das portas certas, e **não pega 0,55%** das
  portas cujo nome e número se repetem em dois lugares de 200 m a 3 km (era 1,09% antes de
  descartar os nomes genéricos; o que sobra é quase todo "Acesso 8", "Acesso 25"). Cair nessa
  faixa ainda exige que o motorista tenha marcado aquela mesma rua e número em outro lugar antes.
  Vale apertar antes de levar esta regra para a nuvem, onde um erro chega a todos de uma vez: o
  critério medido seria aceitar só nome cujos trechos são contíguos. Mas o
  `posicoes` da nuvem ainda casa por **chave exata** — a marcação de um motorista pode não chegar
  no outro por esse caminho, e basta a linha de um vir com CEP e a do outro sem. É a mesma
  identidade que já está no celular, com a mesma trava, e é menor que o cache. Cache do Nominatim
  ajuda no que é a mesma consulta, não em consultas de texto diferente.
- **A chave do lugar não normaliza abreviação.** `chaveLugar` usa `ruaCompleta`, que troca só o
  tipo da via ("av" → "avenida") e deixa o resto como veio: "Av. Dep. Sílvio Teixeira 184" e
  "Avenida Deputado Sílvio Teixeira 184" viram chaves diferentes, e a porta marcada numa não acha
  a outra. O `chaveRua` já resolve isso (as duas dão "silvio teixeira"). Consertar aqui muda o
  formato de chave que já está gravado em `correcoes`, `observacoes` e `pacotes` — é a mesma
  tarefa que o `rechavear`, com ferramenta e migração, não um remendo solto. Enquanto isso, o
  `npm run portas` grava a porta nas duas grafias (`grafiasDaRua`), que é remendo declarado.
- **Entrega sem CEP em rua que o censo não cobre cai num ponto só, junto com as outras da mesma
  rua.** Tela do Luan em 26/09: 184, 200, 260, 536 e 600 da Sílvio Teixeira no mesmo pino — quase
  meio quilômetro de avenida num ponto. A nossa base de ruas responde "a rua" e devolve sempre o
  mesmo ponto: o vértice do trecho mais perto do meio da rota. Interpolar pelo censo foi medido e
  **não dá**: aquela avenida tem 12 portas no arquivo, e elas não sobem ao longo dela (a 10 e a
  1345 ficam a 93 m uma da outra; a 735 fica a 670 m das duas). Enquanto isso, quem resolve é o
  motorista: marcando na porta uma vez, a posição fica guardada e vai para os outros.
  Candidato ainda não medido: `pontoDoTrecho` mira no meio da rota, então duas ruas que se cruzam
  ali devolvem a MESMA coordenada — foi o que juntou a Oviêdo Teixeira com a Sílvio Teixeira no
  cruzamento. Usar o meio do trecho escolhido separaria as duas, mas só depois de medir o tamanho
  dos trechos que a nossa base guarda.
- **Nome de rua lido errado não tem segunda chance.** Gravação de 26/09, três paradas que não
  chegaram perto: "Avenida Marieta **site** 904" (o censo tem "AVENIDA MARIETA LEITE", a **2**
  letras de distância), "Rua Rafael Pereira Rodrigues **ÁRFA** 5" (o censo tem a rua, a 5 de
  distância, com lixo grudado no fim) e "Alameda Vereador Lucilo da Costa Pinto SN" (essa não
  está no censo nem no OpenStreetMap — não há o que achar). Quando a chave exata falha, o censo
  não tenta mais nada, e o `cabeNoNome` da nossa base exige que **toda** palavra pedida esteja no
  nome achado, então "site" e "arfa" derrubam a busca.

  Aceitar nome quase igual foi medido nos 2.808 nomes de rua de Aracaju. A régua tem de excluir
  as ruas numeradas de conjunto, que diferem por um dígito:

  | regra | pares de ruas de verdade que passariam a se confundir |
  |---|---|
  | distância ≤ 2 | 1.492 |
  | ≤ 2, nome com 12+ letras | 129 |
  | ≤ 2, 12+ letras, **mesmos números** | 50 |
  | ≤ 2, 14+ letras, mesmos números | **34** |

  Com 34 pares em 1.744 nomes, a regra fecha exigindo que o parecido seja **único**: perto de dois
  nomes, não escolhe. O que sobra é o "cicero soares dantas ~ cicero soares santos" da vida, e a
  tela já sabe avisar ("no mapa: outro nome"). Não construído — decisão de mandar entrega para
  outra rua não se toma no detalhe.
- **O número da parada do Meli quase não é lido.** Ele é o que o dono usa para falar com o Meli e
  achar o pacote, e o texto cru do leitor (gravação de 26/09) mostra por que ele some: o crachá é
  um escudo colorido com o número dentro, e o Tesseract devolve `'(32)'` num quadro, `'Rs)'` no
  outro e **nada** no da Marieta Leite 51 — que na tela é o 45:

  ```
  '8 Habilita as 11:45 h'          <- o cadeado lido como digito
  '   Avenida Marieta Leite 51'    <- o 45 nao aparece: so espacos
  ```

  A parte que **inventava** número está consertada (a tarja do horário não deixa mais dígito para
  a linha de baixo). Hoje saem **15 números em 62 linhas**, e alguns errados — um `67` que não
  existe, um `3` e um `5` repetidos.

  **Ler a coluna dos crachás foi testado e recusado.** Segunda passada do leitor só na faixa da
  esquerda, ampliada 3×, binarizada, com os caracteres restritos a dígitos:

  | quadro | crachás na tela | o que saiu |
  |---|---|---|
  | t=48, escudos amarelos | 40, 41, 38, 39, 44 | `40 41 38 44` — 4 de 5 |
  | t=36, escudos amarelos | 45, 46, 47, 29, 33 | `3 145 29 133` — 2 aproveitáveis |
  | t=66, losangos rosa | 61, 62, 63, 64, 66 | `5` — nenhum |

  Quatro limiares de contraste testados (100, 140, 180 e sem binarizar); nenhum salva os losangos.
  Uns 40% de acerto, e crachá lido errado é pior que não lido, porque esse número entra na
  ordenação da rota (`montagem.ts`). Voltar a isso só com segmentação por forma, que é visão
  computacional dentro de um app que tem de rodar sem sinal.

  **O caminho barato depende de uma resposta do dono:** se a lista do Meli puder ser exibida na
  ordem da sequência, com os números 1, 2, 3… na ordem em que aparecem, então a **posição na
  leitura já é o número** — o app lê os quadros em ordem de tempo e preserva a ordem da lista, e o
  acerto vira 100% sem OCR nenhum. Se a numeração continuar embaralhada (no vídeo de 26/09 os
  crachás vinham 45, 46, 47, 29, 33, e iam até 66 para 58 paradas), não há caminho barato.

## Fechado com medição

- **Revisão de precisão de 02/10, contra 418 portas marcadas na entrega** (planilhas de 18/09 a
  02/10, com o código do app). Antes, a mediana era 12 m e 47 endereços ficavam a mais de 50 m.
  - Entrou: casa com a planilha a até 80 m da porta do censo vai para a porta do censo. Mediana
    de 12 para 9 m, 80% de 27 para 21 m e 90% de 63 para 51 m. Das 192 paradas que viram
    "Número encontrado", a mediana é 6 m e só uma passa de 50 m.
  - Recusado, por medir pior: usar a casa vizinha do censo (número ao lado); achar o número pela
    rua quando o censo não tem o CEP (mediana de 434 m nos casos que mudaria); estranhar a planilha
    longe das portas do CEP no censo (nesses, quem erra é o CEP do censo); e o censo sempre, no
    lugar da planilha (um erro grande a mais).
  - Medido e pequeno: porta marcada que a nuvem não entrega por a chave sair diferente (CEP num dia
    e no outro não, abreviação). São 2 em 912 endereços.
  - O que sobra acima de 100 m (22) é quase todo endereço cujo CEP o censo não tem. Isso é 30% dos
    endereços. Ali só a porta marcada pelos motoristas conserta, e ela já vem: 63% das entregas
    desde 28/09 viraram porta marcada (Pedro chega a 82%, Leudy fica em 45%).

- **O nome do conjunto juntava casas de ruas diferentes num pino só.** Pedro, 29/09: duas casas
  do "Conjunto Orlando Dantas", a 106 m, desenhadas no mesmo ponto. Ele arrumava uma, e o mapa a
  punha de volta na outra. Nas planilhas de 20 a 29/09 (1353 endereços), a regra do nome fazia
  69 junções. Nove saíram porque a regra de "perto de / próximo a" nunca tinha rodado: o `\b` dela
  estava gravado como backspace. Outras 25 saíram porque agora o nome só junta com o mesmo número.
  As 35 que ficaram são todas o mesmo prédio. A única junção certa que se perdeu é a entrada dos
  fundos de um edifício, que tem outro número e fica a 109 m, e ela é mesmo outra porta.
- **O censo recusava a porta em rua de um bairro só** — e era a maior perda do dia. Medido na
  gravação de 26/09 (58 paradas do Meli, Jardins e Grageru): com internet, 18 paradas na porta,
  36 só na rua e 9 em lugar nenhum. O `ruaDoIbge` só respondia quando o nome da rua se repetia em
  mais de um bairro, apostando que a nossa base de ruas resolvia o resto — e ela resolve, mas
  responde a rua, não a porta, e sem sinal não responde nada. Agora ele responde também para rua
  de um bairro só, com o número exato. Junto com isso, o tipo da via deixou de ser absoluto: o
  Meli manda "Rua Antônio de Pádua Araújo" e o IBGE tem "Alameda", com as quatro portas da
  entrega. Depois: **45 na porta, 13 na rua, 4 em lugar nenhum** — e as quatro são fantasmas de
  leitura, não paradas. Sem sinal: **18 de 63 → 44**.
- **Duas entregas de endereços diferentes no mesmo pino não davam para separar.** Caso do Luan em
  26/09: o restaurante e a casa do lado, no mesmo ponto. O balão tinha um "Arrumar aqui" só, que
  mexia calado na primeira da pilha, e a pergunta de "virarem uma parada só" voltava a cada
  tentativa, porque a zero metro a vizinha está sempre colada. Agora cada entrega tem o seu botão,
  com o número dela, e quem já está no mesmo pino não recebe convite para juntar.
- **A janela de entrega colava no nome da rua.** Cartão fechado do Meli põe "10:15h a 13:20h" na
  mesma altura do endereço e o leitor junta os dois: a chave da rua virava "vereador lucilo costa
  pinto sn 10 15h a 13 20h". Tirar a janela sozinho piorava: sem número e sem CEP a parada saía da
  lista inteira, e parada que some é pior que parada com pino errado — ninguém procura o que não
  sabe que existe. "S/N" agora passa no filtro com a rua só. Essa parada continua sem pino, porque
  nem o censo nem o OpenStreetMap têm essa alameda; a diferença é que agora ela aparece, e o pino
  que ele puser fica guardado e vai para os outros motoristas.

- **A leitura da lista do Mercado Livre** não era "lê quase nada": lia quase tudo e perdia na
  montagem do endereço. Medido contra a gravação de 22/09 (rota em 33 de 38, 5 paradas na tela):
  saíam 4 paradas certas, 1 fantasma e 1 faltando. Hoje saem as 5, com CEP, e as 7 unidades batem
  com o cabeçalho do próprio app. As três perdas estão travadas em teste com o formato exato que
  o Meli produz.
- A `Rua 25` da Jabotiana **não** era essa falha: o censo já acertava a porta antes da mudança.

## Esperando medição

A instrumentação dos botões subiu em `34aa1b4` e começa a contar assim que os motoristas usarem.
O painel fica no **Admin > Uso dos botões do cartão**. Com uma semana de rota do Luan:

- **O botão principal do cartão deveria variar com a confiança da posição** — parada confirmada
  não precisa de "Marcar no mapa" na frente; parada fraca precisa. Depende de saber quais botões
  são realmente usados.
- **A busca de "Todos os endereços" (02/10, para B.O.)** conta como `busca`, uma vez por tela
  aberta, e o "Procurar nos dias anteriores" como `busca-antiga`. A de hoje é no celular; a dos
  dias anteriores vai à nuvem, que guarda todo pacote de planilha desde 19/09 (o motorista vê os
  dele, quem administra vê todos, com o nome). Só acha o que veio de planilha: endereço colado ou
  lido de print não vira pacote na nuvem. A hora da entrega só existe se ele marcou "Entreguei"
  (Pedro 100%, Luan 93%, Leudy 94% até 02/10), e o ponto da porta em 92% das marcadas. A peneira
  do banco é `ilike` sem índice: com 4.500 pacotes responde rápido; passando de umas 100 mil
  linhas, vale um índice de trigrama (migração).
- **"Estou aqui" talvez pertença só à Rota**, não à Conferir: é ação de porta. Na tela nova ele
  está nas duas (na Rota, como "Pino errado? Estou aqui"). Se o uso na Conferir for baixo, sai de lá.
- **O contador `ver` mudou de sentido em 02/10.** Até ali era o "Ver" da Conferir, que abria o
  cartão; agora abrir o cartão é tocar nele (não conta), e `ver` é o "Ver no mapa". Comparar
  semanas só a partir de 02/10.
- **"Entreguei aqui" (`balao-aqui`)** era do balão do pino. Desde 02/10 é o botão grande do
  cartão da próxima e o do cartão do pino, os dois no mesmo contador; `balao-entreguei` é o
  "Entreguei" do cartão do pino. Se o da porta ganhar, o "Pino errado? Estou aqui" do cartão da
  próxima vira redundante na Rota.
- **Endereço verificado com uma entrega só (017, 28/09).** A trava é o GPS da entrega cair a até
  30 m do pino (`no_pino`). Acompanhar no Admin se aparecem endereços verificados no lugar
  errado; se sim, o próximo aperto é exigir de novo duas entregas, e o pedido deles perde o sentido.
- **Passagens perdidas com o mapa da Rota aberto (consertado em 28/09).** A passagem pedia um GPS
  novo, e com o mapa seguindo o motorista esse pedido podia ficar sem resposta: a entrega saía
  sem passagem, calada. Achado no teste, não medido em produção. Para medir: o "N entregas marcadas
  na porta" do Admin > Nossa base de ruas tem de passar a crescer junto com as entregas do dia.
- **Uma porta confirmada agora custa um toque de um motorista só.** A regra da `posicoes` não
  mudou (correção + passagem no mesmo ponto já confirmava), mas antes eram dois toques em lugares
  diferentes e quase ninguém fazia os dois. Acompanhar no Admin se aparecem portas confirmadas
  erradas. Se aparecerem, o aperto é exigir passagem de **outro** motorista, e aí a porta volta
  a esperar um segundo motorista passar por lá.
- **Pino levado da planilha para a porta do censo (01/10).** Isso acontece quando a planilha põe o
  pino a mais de 80 m do número e a mais de 60 m de qualquer porta da rua no censo. Os dois
  limites saíram de 10 casos: 6 consertados e 1 que piora (planilha certa, censo errado a 150 m).
  Ficam de fora a rua de nome genérico e o condomínio de casas ou blocos. Repassado em 24
  planilhas reais (1572 paradas): 22 levadas. Contra a porta marcada na entrega, 5 melhoram e
  nenhuma piora. Contra o GPS do ✓, 7 melhoram e 2 pioram.
  Os pacotes levados ficam com `precisao = 'censo'` no banco. Daqui a uma semana, comparar a
  posição deles com a porta onde foram entregues: se piorar mais de 1 em 7, apertar os limites.
  Também vale olhar quantas vezes o motorista volta para a posição da planilha na Conferir.
- **O censo também pode resolver o "número não bate com a posição".** Na planilha do Luan de
  01/10 foram 8: duas portas de números distantes no mesmo ponto, e uma delas está errada. Hoje
  o app só pinta de vermelho. A mesma regra (porta do censo + as portas da rua) diria qual das
  duas mudar. Precisa medir antes, como foi feito com esta.

## Ideias, não compromissos

- **"↺ Voltar para a posição de antes" no cartão da Conferir** (proposto em 29/09). Hoje o
  desfazer de uma correção só vive 10 s na barra de aviso; depois, o motorista que arrumou o pino
  errado tem de arrumar de novo, e a correção errada continua na nuvem até o dono apagar no Admin.
  Guardar a posição de antes na parada, durante o dia, e voltar tirando a correção da nuvem.

- **A porta confirmada chega no outro motorista quando ele carrega a rota**, não no meio do dia.
  A consulta (`consultarCompartilhadas`) roda ao buscar os endereços e ao entrar na conta. Se os
  dois tiverem o mesmo endereço no mesmo dia, quem já carregou não recebe. Não medido quanto
  isso acontece. Pedido de 28/09 era "se tiver o mesmo endereço novamente", que é outro dia.

- **Interpolar entre as portas que os motoristas marcaram** — e **não** entre as do censo. Medido
  contra cinco portas de verdade da Avenida Deputado Sílvio Teixeira, tiradas do Google Maps pelo
  dono (184, 200, 260, 536, 600, cobrindo 297 m de avenida). Deixa-um-de-fora:

  | | erro |
  |---|---|
  | pino de hoje (um ponto para a avenida toda) | 693 a 975 m |
  | interpolando pelas portas do **censo** | 516 m |
  | interpolando pelas portas **marcadas** | **16 a 57 m** |

  As pontas da rua (a menor e a maior marcada) não têm vizinha dos dois lados e continuam com o
  pino de hoje. A medição anterior, que usava o censo como fonte **e** como gabarito, dizia que
  interpolar valia em geral; contra porta de verdade ela não se sustenta, porque a numeração do
  censo naquela avenida não tem relação com a rua. O que vale é a porta marcada.

  Para isso valer **para os outros motoristas** falta o caminho na nuvem: hoje a marcação viaja
  por endereço (o `posicoes` casa chave exata), então marcar 184 e 260 conserta essas duas e não
  ajuda a 200 no celular do Luan. Precisa de um RPC que devolva as portas conhecidas de uma rua —
  a `observacoes` já guarda `rua_chave`, `lat` e `lng`. Migração que o dono roda.
- **Google como reforço, não como troca.** A chave e a tela dela saíram em 02/10 (ideia do Pedro):
  com ela, `geocodificar` ia só ao Google e desligava o censo e a nossa base. Se um dia voltar, tem de ser só
  para o que sobrou "aproximado". E os termos do Google não deixam guardar a coordenada deles —
  então serviria para o pino do dia, nunca para a base de portas.

- **Aviso que toca no celular do dono, com o app fechado.** Desde 28/09 o número "esperando
  você" fica na aba ⚙️ Admin, conferido ao abrir o app e ao voltar para ele
  (`verPendenciasDoAdmin`). Porta confirmada que um motorista tenta mudar entra ali como "tentou
  mudar uma porta confirmada por N motoristas", e para os outros a de antes continua valendo.
  Mas com o app fechado ele não fica sabendo. Notificação de verdade (push) pede chave VAPID, a
  inscrição do celular dele guardada no banco e uma função no Supabase que dispare quando entra
  uma correção em porta confirmada. É projeto próprio, com migração que ele roda.
- **Um lugar só do admin**, para o que hoje precisa de terminal ou não aparece em tela nenhuma.
  O Admin já lista as rotas de 14 dias com entregues/pacotes, ativa e desativa motorista, mostra
  as correções e o uso dos botões. Falta:
  - **Criar conta de entregador: feito em 03/10, e a `019_criar_motorista.sql` está aplicada**
    (conferido em 12/10: a função existe no banco e recusa a chave pública). Em
    Admin > Motoristas, cola o e-mail e sai a senha, com a mensagem pronta para o WhatsApp. A
    conta nasce dentro do banco, numa função que só admin chama, escrevendo em `auth.users` e
    `auth.identities` como o cadastro do Supabase faz. Não é o caminho oficial (esse pede a chave
    de serviço): se um dia o Supabase mudar essas tabelas, quem pega é o teste @nuvem "o admin cria
    a conta pela tela", que entra com a senha de verdade. Trocar senha continua no terminal.
  - **"Teve problema nesta rota?"** O dado já está gravado desde `011_registro.sql`:
    `rotas.sem_ruas` diz se a sequência saiu em linha reta e por quê, e `pacotes.fonte` /
    `precisao` dizem de onde veio cada posição. A tela do Admin não mostra nenhum dos três —
    é trabalho de tela, não de banco.

- `ruas.nome_chave2` (apelido vindo do OpenStreetMap) ainda tem chave no formato velho: o texto do
  apelido não é guardado, então só se acerta no próximo `npm run ruas`. Não dá resposta errada —
  nenhuma busca produz mais aquela forma, ela só deixa de casar.
- **"Criar rua que falta no mapa", primeiro uso (03/10).** Criou 16 ruas; as 16 batem com a chave
  que o celular calcula e voltam na consulta do `ruaNaBase`. De fora ficaram uma de 2 km (chave
  juntando trechos) e duas com as duas portas no mesmo ponto. Das 146 entregas já feitas nessas
  ruas, 134 tinham o pino a menos de 100 m da linha: o ganho é para número novo que o censo não tem.
  Cinco das 16 são a mesma rua do mapa escrita com abreviação ou erro ("Queroz", "Prfa Maria P",
  "de A. Lima"), com a linha a 3–55 m dela — não atrapalha, e o próximo endereço escrito igual acha
  direto. O `criar_ruas_das_entregas` olha só `nome_chave` para saber se o mapa já tem a rua, não
  `nome_chave2`: por isso "Rua C1" (o mapa tem "Rua C Um", a 122 m) e "Exator Ernesto José
  Francisco" ("Embaixador", a 24 m) entraram. Medido sem estrago — o `escolherTrecho` desempata
  pelo bairro — então ficou como está. O botão não roda sozinho.
- Coluna com o código IBGE da cidade nas tabelas.
- Zona/polígono de entrega.
- PostGIS, quando a base de ruas crescer a ponto de a consulta doer.

## Decidido — não reabrir sem motivo novo

- **O mapa não gira com a direção do motorista.** Foi pedido, foi conversado e foi descartado
  por ele mesmo depois de usar: o Leaflet não gira, e o único caminho seria um plugin de CDN
  remendando o núcleo dele, num app que precisa funcionar sem sinal. A bolinha com a seta do
  rumo responde a mesma pergunta.

- **A linha crua da planilha não vai para o Supabase** (pode levar nome, telefone, CPF). Decidido
  em `38b3e0b`, hoje com teste guardando.
- **A rota nunca se refaz sozinha.** Reordenar troca a próxima parada debaixo de quem já está com
  o pacote na mão, e gasta rede sem pedir.
- **Medidos e recusados:** CEPs do cepaberto, cartaz de 2005, polígonos de bairro como arquivo do
  app, e o conserto do `marcarIsoladas` para rota mista cidade+zona rural.
- **A Zona de Expansão está coberta**: 5.716 endereços no censo, âncoras de 1,7 a 3,4 km, e o
  `RAIO_REGIAO` de 100 km não rejeita nada de lá. Há teste travando isso.
