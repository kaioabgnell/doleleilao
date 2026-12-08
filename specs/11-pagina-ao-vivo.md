# 11 — Página Ao vivo e destaques

Planejamento de 05/12/2026, fechado em sessão de perguntas e respostas com o cliente. Decisões: **D-67 a D-72** e **T-44 a T-46** em [10-decisoes.md](10-decisoes.md#página-ao-vivo-e-destaques-05122026). Entregas: [08-roadmap.md](08-roadmap.md#página-ao-vivo-e-destaques--23-semanas).

## O que é

Uma página da plataforma em **`doleleilao.com.br/aovivo`** que junta os leilões de todas as lojas: o que está **ao vivo agora**, os **próximos leilões** e os **leiloeiros**. Quem compra entra, busca um produto ou um leilão, escolhe e é levado para a página do leilão (ou do produto) na loja do leiloeiro, onde se cadastra e dá lances como hoje.

O leiloeiro pode **patrocinar um leilão** (planos Diamante, Ouro e Prata) para aparecer com mais destaque. O plano é **cobrado no cartão cadastrado** quando é gravado (D-73), pela Stripe (D-77); se o cartão for recusado, dá para pagar com Pix, e o plano só vale depois de pago. Os estornos voltam pela Stripe.

A página **não é um marketplace de vários vendedores numa loja** (fora do escopo, [01](01-visao-produto.md#fora-de-escopo-da-v1)): cada leilão continua sendo de uma loja só, e a compra acontece na loja.

| | |
|---|---|
| Endereço | `/aovivo` (com `/ao-vivo` → 301). Mesmo app Next.js, sem subdomínio (D-67) |
| Público | Quem quer comprar em leilão. Não tem login: as contas continuam por loja (D-11) |
| Nome na tela | "Leilões ao vivo" |
| No código | contexto `Discovery` (API) e rotas `app/aovivo/` (site) |

## Requisitos

IDs estáveis, como em [02-requisitos.md](02-requisitos.md). **CA** = critério de aceite.

### V. Página Ao vivo

| ID | Requisito | CA principais |
|---|---|---|
| RF-V01 | Página pública em **`/aovivo`**. `/ao-vivo` responde 301 para ela | `aovivo` e `ao-vivo` entram em `StoreSlug::RESERVED` (API) e em `SITE_ROUTES` (`apps/web/src/proxy.ts`). Antes do deploy, conferir no banco de produção que nenhuma loja usa esses endereços, nem em redirecionamento |
| RF-V02 | **Quem aparece:** lojas no ar (leiloeiro `active` com modelo escolhido) com "Mostrar minha página" ligado e **pelo menos 1 leilão** agendado, ao vivo ou encerrado. **Leilões:** só **agendados e ao vivo** que estejam visíveis na loja | Rascunho, cancelado, encerrado, loja suspensa, loja sem modelo ou com o interruptor desligado **nunca** aparecem em nenhuma lista, busca ou contagem (teste de isolamento) |
| RF-V03 | **Configurações → Página Ao vivo** (`/painel/configuracoes/aovivo`) com dois interruptores: **"Mostrar minha página em Leilões ao vivo"** (ligado por padrão) e **"Mostrar minha cidade"** (desligado por padrão) | Desligar tira a loja da página em até 30 s. "Mostrar minha cidade" só liga com o CEP cadastrado em "Dados da empresa" (T-36) e mostra só cidade/UF, nunca a rua. Com leilão **patrocinado** agendado ou ao vivo, "Mostrar minha página" não desliga e diz por quê |
| RF-V04 | **Seções no celular, nesta ordem:** (0) **abertura para quem compra** (só em `/aovivo`, D-74): selo com um número real da agenda, título, o celular de quem dá lance em movimento e os 4 passos de "Como participar"; (1) topo fixo com a busca e os filtros (a marca leva ao começo de `/aovivo`; o site institucional fica no logo do rodapé); (2) **Anúncios patrocinados**; (3) **Ao vivo agora**; (4) **Procurados por você**; (5) **Próximos leilões**; (6) **Leiloeiros**; (7) chamada para quem vende; (8) rodapé | Ver o [rascunho da tela](#tela-no-celular). Seção sem conteúdo some (exceto "Ao vivo agora", que mostra o próximo horário). No computador a ordem é a mesma |
| RF-V05 | **Card do leilão** com: capa, nome da loja (logo + nome + selo verificado), nome do leilão, data e hora **ou** "Ao vivo · item 3 de 10", número de itens e o selo do plano | Capa: a do lote ou, sem ela, a 1ª foto do 1º item (como na loja). Duas formas com os mesmos dados: **card** (vertical, capa 4:3, nos carrosséis) e **linha** (capa quadrada à esquerda, na lista de próximos) |
| RF-V06 | **Leiloeiro:** selo **Verificado**, **leilões realizados**, **itens arrematados**, **"na Dole Leilão desde"** (mês/ano) e, se ligado, a cidade | Regras em [Selo e histórico](#selo-verificado-e-histórico) |
| RF-V07 | **Busca no topo** por itens, leilões e leiloeiros, com **sugestões a partir de 2 letras**, agrupadas em Itens, Leilões e Leiloeiros (até 3 de cada) | Encontra: títulos dos itens de leilões agendados e ao vivo, nomes desses leilões e nomes dos leiloeiros listados. **Não** encontra produtos do catálogo fora de leilão. Ao tocar no campo vazio, mostra as **5 buscas recentes** (no aparelho). Enter leva a `/aovivo/busca?q=` |
| RF-V08 | **Resultados da busca** (`/aovivo/busca?q=`) em três grupos: Itens, Leilões e Leiloeiros | Diamante primeiro (rótulo "Patrocinado"), depois Ouro, depois o resto. Item leva à **página do produto** na loja (que já tem "Participar do leilão", T-40); leilão leva à página do leilão; leiloeiro leva à loja. Sem resultado: "Nada encontrado para "…"" + filtros e próximos leilões |
| RF-V09 | **Filtros em chips** que rolam de lado, com contagem: "Ao vivo (3)", "Hoje (5)", "Esta semana (12)" e as **categorias da plataforma** com pelo menos 1 leilão | Cada chip é um link de verdade (funciona sem JavaScript). Categoria abre `/aovivo/{categoria}`; os outros filtram a página (`?quando=ao-vivo|hoje|semana`) |
| RF-V10 | **Categoria do lote:** em "Dados do lote", o campo opcional **"Categoria na página Ao vivo"** com a lista fixa de 12 (ver [Categorias](#categorias-da-plataforma)) | Sem escolha, o lote fica em "Outros". Diferente das categorias da loja, que continuam livres |
| RF-V11 | **Procurados por você:** os últimos leilões e itens que a pessoa abriu, guardados **só no aparelho** | Entram os cliques em cards do `/aovivo` **e** as páginas de produto e de leilão abertas em qualquer loja. Até 20, o mais recente primeiro, sem repetir. Só aparecem os que ainda estão agendados ou ao vivo. Botão "Limpar". Nada vai para o servidor além da consulta de quais ainda estão ativos (T-45) |
| RF-V12 | **Atualização sem tempo real** | Página montada no servidor com cache de 30 s. Com a aba visível, "Ao vivo agora" e os contadores se atualizam a cada 60 s. A contagem regressiva ("Começa em 2 h 15 min") é calculada no aparelho. O lance atual **não** aparece nos cards. Nenhuma conexão WebSocket (o Pusher gratuito tem 100 conexões no total, D-64) |
| RF-V13 | **Clique no card:** abre a loja **na mesma aba**, com a página pré-carregada | O voltar do aparelho devolve a pessoa ao mesmo ponto do `/aovivo`. O clique é contado (patrocinado ou orgânico) por um aviso leve ao servidor, sem UTM no endereço (T-46) |
| RF-V14 | **Lista de leiloeiros** (`/aovivo/leiloeiros`) | Ordem: quem está ao vivo, depois quem tem leilão marcado (pelo mais próximo), depois por leilões realizados. 24 por vez + "Ver mais". O patrocínio **não** muda essa ordem |
| RF-V15 | **Cliques no painel:** a página do lote mostra "X cliques vindos da página Ao vivo" (patrocinados e orgânicos) e o link "Ver na página Ao vivo" | Contagem de 1 por visitante e leilão a cada 30 min. Impressões (quantas vezes o card apareceu) **não** são contadas |
| RF-V16 | **Entradas para a página:** link "Leilões ao vivo" no menu e no rodapé do site institucional e uma faixa curta na home ("Tem leilão acontecendo agora") | As lojas **não** ganham link para o `/aovivo` além do "desenvolvido por" que já existe (D-01, D-06). O número de leilões da faixa é buscado depois do `load`, como o botão "Ir para o painel" (D-51), sem pesar no site (D-62) |
| RF-V17 | **SEO** | Ver [SEO](#seo) |
| RF-V18 | **Estados vazios** | Nada agendado: "Ainda não tem leilão marcado" + leiloeiros + chamada para quem vende. Sem ao vivo: "Nenhum leilão ao vivo agora. O próximo começa sáb, 19/12 às 19:00" com link para ele. Categoria vazia por endereço direto: aviso + link para `/aovivo` (`noindex`) |
| RF-V19 | **Loja modelo TickSpark** fora da página | O script de `infra/loja-modelo/` deixa "Mostrar minha página" desligado |

### S. Patrocínio (destaque do leilão)

| ID | Requisito | CA principais |
|---|---|---|
| RF-S01 | **Planos na tabela `sponsorship_plans`** (Diamante, Ouro, Prata): nome, preço, parcelas, textos do modal, "recomendado", ativo e limite de vagas | Mudar preço ou texto é **editar a linha no banco**, sem deploy e sem tela. O painel e o modal sempre leem da API. Plano inativo some do modal |
| RF-S02 | No cadastro do lote, a seção **"Patrocinar leilão"** entre "Leilão ao vivo" e "Taxa do leilão", com um interruptor. Ligar abre o modal | Com "Mostrar minha página" desligado, o interruptor fica bloqueado com o aviso e o link para Configurações → Página Ao vivo |
| RF-S03 | **Modal "Patrocinar leilão"** (componente `Modal` de `dialog.tsx`) com os 3 planos lado a lado (no celular, empilhados com o Diamante primeiro) | Cada plano: nome, ícone, preço (sem parcelamento por enquanto, 07/12/2026), lista curta de benefícios e "Entenda os benefícios" que abre e fecha. O **Diamante** vem escolhido, com a etiqueta "Recomendado" em cobre. Rodapé: o valor que será debitado e em qual cartão ("Mastercard final 4444"), quando ("quando você salvar o lote", ou "agora" no lote ao vivo), o que volta para o cartão ao trocar de plano e as regras de estorno. Botões "Escolher {plano}" (ao vivo, "Pagar R$ X") e "Agora não". **Sem cartão**, o botão vira "Escolher {plano} e cadastrar cartão" e abre o modal do cartão (os mesmos campos de Configurações → Pagamento); salvo o cartão, o plano fica escolhido Textos em [Planos](#planos-de-destaque) |
| RF-S04 | Depois de escolher, a seção mostra o **plano escolhido** com "Trocar plano" e "Remover" | O patrocínio é gravado (e debitado) junto com o "Salvar" do lote (o site chama a rota do patrocínio logo depois de salvar o lote). Antes de salvar, a seção diz quanto será debitado e em qual cartão; depois, "Pago: R$ X no cartão …" |
| RF-S05 | **Quando dá para mudar** (regras em [Ciclo do patrocínio](#ciclo-do-patrocínio)) | Rascunho e agendado: escolher, trocar e remover à vontade. Ao vivo: só escolher (se não tinha) ou **subir** de plano. Encerrado e cancelado: travado |
| RF-S06 | **Vale na hora:** o destaque aparece na página Ao vivo em até 30 s depois de salvo (lote agendado ou ao vivo) e some quando o leilão termina | Lote em rascunho guarda o plano e passa a aparecer quando for agendado. Lote desagendado sai da página e mantém o plano |
| RF-S07 | **Benefícios na página** | Diamante: carrossel "Anúncios patrocinados" (exclusivo), primeiro em "Ao vivo agora" e no seu dia em "Próximos", topo da busca com "Patrocinado", selo "Destaque" e card maior. Ouro: logo depois dos Diamante nas listas e na busca, selo "Destaque". Prata: selo "Destaque" e card realçado, sem mudar de posição. Regras em [Ordenação](#ordenação) |
| RF-S08 | **Débito na hora, no cartão cadastrado** (D-73), em `sponsorship_payments`, separado do débito do lote (que fica só com as taxas) | O preço é o do plano **na hora em que foi salvo** (congelado). Antes de começar: trocar estorna o anterior e cobra o novo inteiro; remover, cancelar ou excluir o rascunho estorna. Ao vivo: sem estorno, subir cobra só a diferença. Sem cartão: 422 em `payment_card` e o site abre o cadastro do cartão. Cobrança real (D-77): banco pede confirmação → 202 e o site faz o 3DS e reenvia; recusado → 422 com `payment_id`, e o site oferece Pix (202 com o QR, plano ativado quando o Pix é pago). Com taxa em aberto, 422 em `payment_overdue` (D-78) |
| RF-S09 | **Vagas:** limite opcional por plano (`max_active`, vazio = sem limite) | Contam os lotes agendados e ao vivo com o plano. Lotado, o plano aparece como "Esgotado" no modal e a API recusa (422). Começa **sem limite**, com o carrossel em rodízio |
| RF-S10 | **Transparência do anúncio** | O carrossel e o topo da busca levam o rótulo "Patrocinado". Tocar no selo "Destaque" mostra "Leilão em destaque: o leiloeiro pagou para aparecer primeiro" |

## Tela no celular

Rascunho em 360 px. Cores e fontes em [Visual](#visual).

```
┌────────────────────────────────────┐
│ ◆ [ Buscar produto ou leilão    🔍 ]│  topo fixo; ao rolar fica só a busca
│ (● Ao vivo 3)(Hoje 5)(Semana 12)(Re…│  chips: rolam de lado
├────────────────────────────────────┤
│ Anúncios patrocinados              │  só Diamante; some se não houver
│ ┌──────────────────────────┐┌──────│  card a 85% da largura + espiada
│ │        capa 4:3          ││      │
│ │ Patrocinado    ● Ao vivo ││      │
│ └──────────────────────────┘└──────│
│  (◎) Relógios do Zé ✔              │
│  Noite dos Automáticos             │
│  Sáb, 19/12 · 19:00 · 10 itens     │
│  [Destaque]                        │
├═════ faixa grafite ════════════════┤
│ ● Ao vivo agora          Ver todos │  ponto lime pulsando
│ [card][card][espi…                 │
├────────────────────────────────────┤
│ Procurados por você        Limpar  │  só com histórico no aparelho
│ [mini][mini][mini][mi…             │
├────────────────────────────────────┤
│ Próximos leilões                   │
│ Hoje                               │
│ ┌──────┐ Noite dos Automáticos     │  "linha": capa quadrada 96 px
│ │ capa │ (◎) Relógios do Zé ✔      │
│ └──────┘ 19:00 · 10 itens [Destaque]│
│ Amanhã                             │
│ ┌──────┐ …                         │
│        [ Ver mais leilões ]        │  20 por vez
├────────────────────────────────────┤
│ Leiloeiros                Ver todos │
│ [perfil][perfil][espi…             │
├────────────────────────────────────┤
│ Tem algo parado?                   │
│ Crie sua página de leilões grátis →│
├────────────────────────────────────┤
│ rodapé                             │
└────────────────────────────────────┘
```

**Perfil do leiloeiro** (carrossel e `/aovivo/leiloeiros`): logo de 56 px (ou a logo de texto, D-10), nome, selo "✔ Verificado", "12 leilões · 340 arrematados", "Desde nov/2026 · Curitiba/PR" e, embaixo, "● Ao vivo agora" ou "Próximo: sáb, 19h". Leva à loja.

**No computador** (a partir de 1.024 px, largura máxima de 1.280 px): mesma ordem; a busca vai para o centro do topo; os carrosséis viram grades de 4 ou 5 colunas com setas (como os banners, T-43); "Próximos leilões" vira grade de cards.

**Mini card** ("Procurados por você"): capa 1:1 de 120 px, título em 2 linhas e a data ou "Ao vivo".

## Planos de destaque

Valores iniciais (seed da migração). Ficam em `sponsorship_plans` e mudam no banco (RF-S01). A parcela é o preço dividido pelas parcelas, **arredondada para cima** no centavo, só para exibir: a cobrança é sempre o valor cheio, o parcelamento ainda não existe (P-10).

| | Diamante (`diamond`) | Ouro (`gold`) | Prata (`silver`) |
|---|---|---|---|
| Preço por lote | **R$ 99,90** | **R$ 59,90** | **R$ 29,90** |
| Recomendado | sim | não | não |
| Vagas (`max_active`) | sem limite | sem limite | sem limite |
| Ícone | diamante | troféu | estrela |

Para comparar: na OLX, os planos com o mesmo nome custam de R$ 20,99 a R$ 33,99 por 7 dias (pesquisa de 05/12/2026). Aqui o destaque vale por lote, até o fim do leilão.

**Textos do modal** (colunas `summary` e `details` da tabela):

- **Diamante**
  - Resumo: "Vaga em Anúncios patrocinados, no topo da página" · "Primeiro em Ao vivo agora e no dia do seu leilão" · "Topo da busca, com o rótulo Patrocinado" · "Selo Destaque e card maior"
  - Entenda os benefícios:
    - **Anúncios patrocinados:** "Seu leilão entra no carrossel do topo da página, o primeiro que as pessoas veem. Só leilões Diamante aparecem nele."
    - **Primeiro da lista:** "Na lista de leilões ao vivo e na agenda do dia do seu leilão, ele aparece antes dos outros."
    - **Topo da busca:** "Quando alguém busca um item do seu leilão, ele aparece primeiro, com o rótulo Patrocinado."
    - **Selo Destaque:** "Um selo no card mostra que o seu leilão está em destaque, e o card fica maior."
- **Ouro**
  - Resumo: "Logo depois dos Diamante em Ao vivo agora e na agenda" · "Na frente dos leilões sem destaque na busca" · "Selo Destaque"
  - Entenda os benefícios: **Mais perto do topo** ("Na lista de leilões ao vivo e na agenda do dia, seu leilão aparece logo depois dos Diamante.") · **Na frente na busca** ("Quando alguém busca um item do seu leilão, ele aparece antes dos leilões sem destaque.") · **Selo Destaque** ("Um selo no card mostra que o seu leilão está em destaque.")
- **Prata**
  - Resumo: "Selo Destaque" · "Card realçado na lista"
  - Entenda os benefícios: **Selo Destaque** ("Um selo no card mostra que o seu leilão está em destaque.") · **Card realçado** ("O card do seu leilão ganha uma borda e um fundo que chamam a atenção na lista.")

## Regras

Ficam no domínio do contexto `Discovery` (PHP puro, com TDD), menos as categorias, que são do núcleo compartilhado.

### Selo verificado e histórico

- **Verificado** (`AuctioneerReputation::isVerified()`): e-mail do dono confirmado **e** pelo menos **1 arrematação que não seja desistência** (`awards.status != withdrawn`, D-57). Se a única arrematação virar desistência, o selo some até a próxima venda. Como a loja só fica no ar com o e-mail confirmado (RF-A04), na prática o selo chega com o primeiro item vendido.
- **Leilões realizados:** lotes **encerrados**, contando os escondidos da loja (D-46). Lotes excluídos não contam (não existem mais).
- **Itens arrematados:** arrematações que não sejam desistência.
- **Desde:** mês e ano do cadastro do leiloeiro.
- **Cidade:** cidade/UF do endereço de envio (T-36), só com "Mostrar minha cidade" ligado.

### Categorias da plataforma

Lista fixa (`MarketCategory`, em `Shared/Domain`, porque o cadastro do lote e o `Discovery` usam), com o endereço usado em `/aovivo/{categoria}`:

| Chave | Nome | Chave | Nome |
|---|---|---|---|
| `relogios` | Relógios | `veiculos-pecas` | Veículos e peças |
| `celulares-eletronicos` | Celulares e eletrônicos | `colecionaveis` | Colecionáveis |
| `roupas-calcados` | Roupas e calçados | `arte-antiguidades` | Arte e antiguidades |
| `joias` | Joias e bijuterias | `esportes` | Esportes |
| `casa-decoracao` | Casa e decoração | `brinquedos-games` | Brinquedos e games |
| `ferramentas` | Ferramentas | `outros` | Outros |

### Ordenação

`ListingRank` decide a ordem. O nível do plano: Diamante > Ouro > (Prata = sem destaque).

| Lista | Ordem |
|---|---|
| Anúncios patrocinados | Só Diamante agendados e ao vivo. **Rodízio:** embaralhado com a semente `floor(agora / 30 s)`, a mesma do cache, para todos verem a mesma ordem naquele intervalo. Até 12 |
| Ao vivo agora | Nível do plano, depois o horário de início |
| Próximos leilões | Agrupados pelo **dia** (horário de Brasília). Dentro do dia: nível do plano, depois o horário |
| Busca | Nível do plano (Diamante leva "Patrocinado"), depois relevância (título que **começa** com o termo antes do que **contém**), depois o horário |
| Leiloeiros | RF-V14 (o plano não conta) |

### Ciclo do patrocínio

`SponsorshipPolicy` decide, pelo status do lote:

| Status do lote | Escolher | Trocar para cima | Trocar para baixo | Remover | Aparece na página |
|---|---|---|---|---|---|
| Rascunho | sim | sim | sim | sim | não (passa a aparecer ao agendar) |
| Agendado | sim | sim | sim | sim | sim |
| Ao vivo | sim | sim | **não** | **não** | sim |
| Encerrado, cancelado | não | não | não | não | não |

Outras regras:
- "Mostrar minha página" desligado bloqueia **escolher** (RF-S02). E, com patrocínio agendado ou ao vivo, o interruptor não desliga (RF-V03).
- Plano esgotado (`max_active`) recusa escolher e subir para ele.
- O preço fica **congelado** no momento em que é salvo (`auction_sponsorships.price_cents`). Trocar de plano congela o preço do plano novo.
- Desagendar mantém o plano (e o débito). Cancelar estorna. Excluir lote em rascunho apaga o plano e estorna; o débito fica, com o nome do lote.
- Débito e estorno (D-73): antes de começar, cada troca estorna o débito anterior e cobra o plano novo inteiro; ao vivo, sem estorno, subir cobra a diferença para o que já foi pago.

## Dados

Mudanças em [05-modelo-de-dados.md](05-modelo-de-dados.md). Tudo roda no MySQL 8.4 e no MariaDB 11.8 (D-64).

| Tabela | Mudança |
|---|---|
| `storefront_settings` | + `listed_in_discovery` BOOL NOT NULL DEFAULT 1 · + `show_city` BOOL NOT NULL DEFAULT 0 |
| `auctions` | + `market_category` VARCHAR(32) NULL (chave da lista; nulo = Outros) |
| `sponsorship_plans` (nova) | `key` (diamond/gold/silver, UNIQUE), `name`, `price_cents`, `installments` (3), `position`, `recommended`, `active`, `max_active` (nulo = sem limite), `summary` JSON (lista de textos), `details` JSON (`[{title, body}]`). Tabela da plataforma, sem `auctioneer_id` e **sem tela**: muda-se a linha. A migração cria os 3 planos |
| `auction_sponsorships` (nova) | `public_id`, `auctioneer_id`, `auction_id` (UNIQUE), `plan_key`, `plan_name` (cópia), `price_cents` (congelado), `installments` (cópia), `chosen_at`. Remover = apagar a linha |
| `discovery_clicks_daily` (nova) | `auction_id`, `auctioneer_id`, `date`, `source` (sponsored/organic), `clicks`. UNIQUE(`auction_id`, `date`, `source`). A desduplicação (1 por visitante e leilão a cada 30 min) fica no cache, como as visualizações de produto |
| `sponsorship_payments` (nova, D-73) | `public_id`, `auctioneer_id`, `auction_id` (nulo se o lote for apagado), `auction_name` (cópia), `plan_key`, `plan_name`, `amount`, `card_brand`, `card_last4`, `status` (charged/refunded), `charged_at`, `refunded_at`. Um débito por escolha ou subida de plano |

## Rotas e API

Mudanças em [06-api-e-tempo-real.md](06-api-e-tempo-real.md).

**Páginas (site):**

| URL | Tela | Índice no Google |
|---|---|---|
| `/aovivo` | Página Ao vivo (`?quando=ao-vivo\|hoje\|semana` filtra) | sim |
| `/aovivo/{categoria}` | Mesma página, filtrada pela categoria | sim (vazia: não) |
| `/aovivo/leiloeiros` | Todos os leiloeiros listados | sim |
| `/aovivo/busca?q=` | Resultados da busca | **não** (`noindex`) |
| `/ao-vivo` | 301 → `/aovivo` | — |
| `/painel/configuracoes/aovivo` | Interruptores da loja (RF-V03) | — |

**Público (`/api/v1`), sem login:**
```
GET  /discovery/summary                  # contadores (ao vivo, hoje, semana), categorias com contagem, próximo leilão (para o vazio)
GET  /discovery/sponsored?category=      # Diamante agendados e ao vivo, em rodízio (até 12)
GET  /discovery/auctions?status=live|upcoming&when=today|week&category=&cursor=   # 20 por página, já ordenados (ListingRank)
GET  /discovery/auctioneers?cursor=      # 24 por página (RF-V14)
GET  /discovery/search?q=                # { items, auctions, auctioneers }: até 48 itens, 24 leilões e 12 leiloeiros, sem paginação
GET  /discovery/suggest?q=               # até 3 de cada grupo; q com 2+ letras
POST /discovery/lookup                   # { refs: [{kind: auction|product, store, id}] } (até 20) → só os ainda agendados ou ao vivo (T-45)
POST /discovery/clicks                   # { auction, source: sponsored|organic } por sendBeacon; header X-Viewer-Key (T-46)
```
O card traz: `{ id, slug, name, status, starts_at, items_count, current_position, category {key, name}, sponsorship: diamond|gold|silver|null, cover {url, thumb}, store { slug, name, logo, verified, auctions_held, items_sold, member_since, city } }`. `/discovery/auctions` e `/discovery/auctioneers` respondem `{ data, total, next_cursor }` (o cursor é a posição); o "Ver mais" do site pede as páginas de novo pelo endereço (`?mais=2`). Os endpoints públicos têm cache de 30 s na API e limite de requisições por IP (busca e sugestões mais apertados).

**Leiloeiro (token `auctioneer`):**
```
GET    /auctioneer/sponsorship-plans          # planos ativos com textos, preço, parcelas e esgotado; + listed_in_discovery e card { brand_label, last4 } | null
PUT    /auctioneer/auctions/{a}/sponsorship   # { plan } — regras do Ciclo do patrocínio (422 em `plan`; sem cartão, 422 em `payment_card`); debita na hora
DELETE /auctioneer/auctions/{a}/sponsorship   # só antes de o leilão começar; estorna
GET    /auctioneer/auctions/{a}               # + sponsorship (com paid { amount_cents, card, paid_at }) e discovery { listed, clicks { sponsored, organic } }
CRUD   /auctioneer/auctions                   # + market_category ("outros" é gravado como nulo)
GET|PUT /auctioneer/storefront/discovery      # listed_in_discovery, show_city (+ city, active_sponsorships, is_public); 422 ao desligar com patrocínio ativo ou ligar a cidade sem endereço
```

**Site (BFF) ← API:** o `RevalidateStorefrontCache` passa a mandar também a tag **`aovivo`** quando muda algo que a página mostra: status ou visibilidade de lote, capa, nome, data, categoria, patrocínio, interruptores, logo e nome da loja, arrematação (selo e contagens).

## Visual

Estrutura de marketplace com a marca do site institucional (D-72), feita no Next.js com Tailwind (não é página estática como a home):

- **Fontes do site** (D-50): Host Grotesk para títulos e texto (`font-display`) e **JetBrains Mono** nos horários e na contagem regressiva (`font-code`), com algarismos de largura igual. As mesmas da tela de entrada: `lib/fonts-site.ts` (`next/font`, servidas pelo próprio site, só o subconjunto latino; antes `fonts-entrada.ts`).
- **Cores** só pelas classes que já existem (nada de hex nos componentes): fundo `dl-page`, cards `dl-card`, linhas `dl-line`, botões e links `dl-copper`, texto `dl-ink` e `dl-ink-muted`. A **faixa grafite com o lime** (`dl-stage`, `dl-on-stage`, `dl-lime`, D-53) fica **só** em "Ao vivo agora". O "Recomendado" do modal é cobre, não roxo. Se o papel do site (`#FAF9F6`) fizer falta no lugar do `dl-page`, ele entra como token novo no `design-tokens`, com `npm test`.
- **Selos:** "● Ao vivo" na cor fixa de estado (D-05), com o ponto pulsando (parado com "reduzir movimento"); "Destaque" em cobre; "✔ Verificado" com ícone e texto (nunca só a cor); "Patrocinado" em texto pequeno sobre a capa, com fundo para passar no contraste.
- **Card Diamante:** mais largo no carrossel; **Prata:** borda e fundo realçados na lista.
- Referências de comportamento, refeitas à mão com os tokens do projeto e **sem biblioteca nova** (a CLI do 21st não tem permissão): busca com sugestões agrupadas ([async autocomplete](https://21st.dev/@coss.com/components/async-autocomplete)), carrossel só com rolagem nativa e `scroll-snap` ([guia do 21st](https://21st.dev/blog/react-carousel-components)), [selo ao vivo](https://21st.dev/@f0rextasy/components/live-badge), [selo de verificado](https://21st.dev/@jitksaha/components/verified-badge), [esqueleto de card](https://21st.dev/@shadcn/components/skeleton/with-card). Organização de "ao vivo × próximos" e contagem nos filtros: [LeilõesBR](https://www.leiloesbr.com.br/); "Patrocinado" dentro da lista: [LiveAuctioneers](https://www.liveauctioneers.com/catalog/search/).
- A `design-taste-frontend` **não** dita a estrutura desta página: as regras dela (uma seção por tela, sem carrossel) são para páginas institucionais. As skills `impeccable` e `emil-design-eng` fazem a revisão de acabamento.

## Performance

**Metas** (celular, Lighthouse com 4G lento e CPU 4x): nota **≥ 95** · LCP **≤ 2,0 s** · CLS **0** · INP < 200 ms · JavaScript total ≤ 150 KB (a loja tem 139 KB) · nenhuma dependência nova.

Como:
1. **Casca na hora, seções em partes:** topo, busca e títulos são estáticos; cada seção fica num `<Suspense>` com um **esqueleto do mesmo tamanho** dos cards (o `cacheComponents` já está ligado no `next.config.ts`). Nada pula quando o conteúdo chega.
2. **Dados em cache:** `"use cache"` + `cacheLife` de 30 s + `cacheTag("aovivo")`, como as lojas fazem com `storefront:{slug}`.
3. **Fotos no tamanho certo vindas da API:** a hospedagem serve as imagens sem a otimização do Next (`images.unoptimized`), então o card usa as variantes WebP já geradas (miniatura da capa, `card` 640 dos itens). `aspect-ratio` fixo. Só a **primeira** foto visível com `fetchPriority="high"`; as outras com `loading="lazy"`.
4. **Carrosséis sem biblioteca:** rolagem nativa com `scroll-snap`; setas só no computador.
5. **Abaixo da dobra:** `content-visibility: auto` nas seções (como o site, D-62).
6. **"Procurados por você" sem pulo:** um script mínimo no `<head>` marca `data-seen` no `<html>` quando há histórico no aparelho, e o CSS reserva o espaço da seção antes de o React carregar.
7. **Um relógio só por página** para as contagens regressivas: atualiza a cada minuto e passa a cada segundo só na última hora.
8. **Atualização a cada 60 s só com a aba visível**, pedindo apenas "Ao vivo agora" e os contadores.
9. **Pré-carregamento da loja:** os cards são `<Link>` do Next para a página do leilão ou do produto na loja (mesmo app); com o `partialPrefetching` ligado, a casca da página chega antes do toque.
10. **Busca leve:** espera 250 ms depois da última tecla, cancela o pedido anterior e guarda cada termo por 60 s.
11. **"Ver mais" com 20 por vez** em vez de rolagem infinita.

## SEO

- `/aovivo`: título "Leilões ao vivo e próximos leilões | Dole Leilão", descrição, canonical e Open Graph (começa com o `share.jpg` do site; uma imagem própria pode vir depois).
- **Dados estruturados:** `ItemList` de `Event` para cada leilão agendado ou ao vivo: `name`, `startDate`, `eventStatus`, `eventAttendanceMode` = online, `location` = `VirtualLocation` com o endereço do leilão na loja, `organizer` = a loja, `image`. O endereço oficial de cada leilão continua sendo o da loja.
- `/aovivo/{categoria}` e `/aovivo/leiloeiros` com título e descrição próprios. `/aovivo/busca` com `noindex`.
- `sitemap.xml` ganha `/aovivo`, `/aovivo/leiloeiros` e as categorias com pelo menos 1 leilão.
- A política de privacidade (`/privacidade`) ganha uma linha sobre o histórico guardado no aparelho (RF-V11) e o botão "Limpar".

## Acessibilidade

- Busca como combobox (ARIA): setas navegam nas sugestões, Esc fecha, Enter busca.
- Carrosséis como região com nome ("Anúncios patrocinados"), roláveis pelo teclado, com setas rotuladas no computador.
- Contagem regressiva sem `aria-live` (não anuncia a cada segundo); "Ao vivo" é texto, não só a cor.
- Toques de pelo menos 44 px (RNF-01); foco visível; "reduzir movimento" para o ponto pulsando.

## Arquitetura

- **Contexto novo `Discovery`** (`apps/api/src/Discovery`), de suporte:
  - `Domain` (PHP puro, TDD): `SponsorshipTier`, `SponsorshipPlan`, `Sponsorship`, `SponsorshipPolicy`, `ListingRank`, `AuctioneerReputation`.
  - `Application`: `ListDiscoveryAuctions`, `SearchDiscovery`, `LookupSeen`, `ChooseSponsorship`, `RemoveSponsorship`, `RecordDiscoveryClick`.
  - Portas: `DiscoverySource` (camada anticorrupção que lê lotes, itens, lojas e arrematações, como o `AuctionSoldItems` da Cobrança), `SponsorshipRepository`, `ClickCounter`.
- **A única leitura entre lojas** do sistema (T-44): o adaptador de `DiscoverySource` usa `withoutGlobalScope('tenant')` com os filtros escritos à mão (loja ativa, com modelo, interruptor ligado, lote agendado ou ao vivo e visível), coberto por testes de isolamento. Nenhuma escrita sai do escopo da loja.
- **Cobrança (D-73):** `ChooseSponsorship` e `RemoveSponsorship` chamam a porta `SponsorshipPayments` do `Discovery`, que a `Billing` implementa com `PaySponsorship` (regra de estorno em `SponsorshipBilling`, no `Domain`). Cancelar e excluir o rascunho estornam pelo controlador do lote. `ChargeAuctionFees` fica só com as taxas.
- **Deptrac:** a camada `Discovery` entra nas regras.
- **Crescimento:** se a leitura direta ficar lenta (centenas de lotes ao mesmo tempo), troca-se por uma tabela de projeção atualizada pelos eventos de lote, e a busca por um índice de texto. As portas não mudam.

## Testes

- **TDD no domínio:** `SponsorshipPolicy` (a tabela status × ação inteira), `ListingRank` (ordem, rodízio com semente fixa), `AuctioneerReputation` (com e sem desistência).
- **Pest (API):** o que aparece e o que nunca aparece (isolamento de RF-V02), filtros e contadores, busca e sugestões, `lookup`, cliques com desduplicação, regras de patrocínio (422), interruptor bloqueado com patrocínio ativo, débito do destaque no cartão (sem cartão, troca, subida ao vivo, estornos), tag `aovivo` disparada.
- **Site:** `npm run lint` e build; no navegador, celular (390 px) e computador, com a rede lenta para ver os esqueletos; Lighthouse no celular contra as metas.

## Fora desta etapa

- Processar o pagamento do destaque e parcelar de verdade (entra com o gateway, P-10).
- Contar impressões dos cards.
- Tela da equipe Dole Leilão para planos e selos (v2, D-28).
- Seguir um leiloeiro e receber aviso quando ele entrar ao vivo, e avaliações de leiloeiros (ideias vistas no Whatnot e no eBay Live; não pedidas).
- Tempo real na página (lance atual nos cards).
