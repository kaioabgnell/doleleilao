# Plano de ação de SEO: Dole Leilão

Ordenado por prioridade e dependência. Cada item tem:
- **Onde:** arquivo ou área.
- **Por quê:** o primeiro princípio por trás.
- **Depende de / desbloqueia:** a ordem entre itens.
- **Validar:** como saber se falhou.
- **Indicador:** o que acompanhar sem rodar a auditoria de novo.

O detalhe de cada item está em `findings/`.

## Fase 0: hoje (30/11/2026)

### A1. Atualizar a oferta da home para o regime de 01/12 [Critical]
- **Onde:** `apps/web/public/index.html`:
  - `<title>` e description (linhas 6-7), OG (12).
  - `offers` e FAQ do JSON-LD (34-37).
  - Hero (99), card "Lançamento" (527), "Quem paga" (552), FAQ visível (601-602), CTA final (619).
  - Também `apps/web/public/credits.html` (12, 90).
- **O que mudar:**
  - "Grátis até 30/11/2026" passa a ser "Sem mensalidade. Taxa só sobre o item arrematado, de 2,5% a 7,5%" (D-47).
  - "Sem cartão de crédito" sai (D-54: o cartão é obrigatório para agendar). Pode ficar "cadastro grátis".
  - "Quem paga: Em breve" passa a ser "Você escolhe em cada leilão: assumir a taxa ou repassar ao vencedor" (D-54).
  - No JSON-LD, `offers` deixa de ter `price: 0` e passa a descrever a taxa.
- **Por quê:** amanhã o resultado de busca, o preview de link e os dados estruturados anunciariam um preço que não existe. Isso é informação enganosa para o lojista, e o Google pode ignorar ou penalizar dados estruturados que não batem com a realidade.
- **Depende de:** sua aprovação do texto.
- **Desbloqueia:** A4 e C4.
- **Validar:** `grep -n "30/11/2026\|Sem cartão" apps/web/public/*.html` não retorna nada.
- **Indicador:** nenhum.

## Fase 1: correções de alto impacto (semana 1)

### A2. Metadados por página nas lojas [High]
- **Onde:**
  - `[slug]/leilao/[leilao]/page.tsx:11` (título fixo "Leilão").
  - `[slug]/layout.tsx:27` (description repetida).
  - `[slug]/categoria/[categoria]/page.tsx`, `[slug]/leiloes/page.tsx`, `[slug]/page.tsx`.
- **O que mudar:**
  - `generateMetadata` com título próprio: "{Leilão} · {data} · {Loja}", "{Produto} em leilão · {Loja}", "{Categoria} em leilão · {Loja}".
  - Description própria por página, a partir da descrição, do lance inicial, da data e da quantidade de itens.
  - H1 da home da loja com o nome da loja, não "Produtos".
- **Por quê:** o título é o principal sinal on-page e o texto do resultado. Hoje todo leilão compete com o mesmo título.
- **Desbloqueia:** A3 (OG usa os mesmos campos).
- **Validar:** em `raw/pages-summary.json` gerado de novo, nenhum título igual entre leilões e nenhuma description repetida entre tipos de página.
- **Indicador:** no Search Console, depois do lançamento, CTR por página de leilão e produto.

### A3. Canonical e Open Graph completos nas lojas [High]
- **Onde:** o mesmo `generateMetadata` de A2, mais `components/store/pagination.tsx:5`.
- **O que mudar:**
  - `alternates.canonical` com o slug canônico, sem `utm_`, `q` nem `pagina=1`.
  - `openGraph` com `url`, `type`, `siteName` e `images` (banner/logo da loja, capa do leilão ou foto do 1º item, foto do produto).
  - Paginação sem o `?` vazio.
- **Por quê:** o tráfego das lojas vem de links no Instagram e no WhatsApp, que sempre trazem parâmetros. O canonical consolida os sinais numa URL só. O OG decide se o link aparece com imagem.
- **Depende de:** A2. `NEXT_PUBLIC_SITE_URL` correto no build.
- **Validar:**
  - `curl -s "localhost:3000/relojoaria-demo/leilao/colecao-novembro?utm_source=x" | grep canonical` mostra a URL sem parâmetro.
  - `og:image` presente nas 4 páginas.
- **Indicador:** prévia do link no WhatsApp com imagem.

### A4. CLS da home no desktop [High]
- **Onde:** `apps/web/public/assets/` (`hero.js:151`, `hero.js:271-343`, `hero.css:86`).
- **O que mudar:**
  - A altura inicial de `.hc-scene` deve ser a mesma que o JS calcula: medir antes de exibir, ou reservar a altura final no CSS.
  - Os balões `.hc-tip__cen` nascem com o texto e a altura finais, ou ficam fora do fluxo (`position: absolute`).
  - Depois, rodar `npm run site:css` (D-62).
- **Por quê:** o limite "bom" do CLS é 0,1. Com 0,30, a página fica na faixa ruim do Core Web Vitals, que é sinal de ranking e de experiência.
- **Depende de:** A1, se mexer no mesmo bloco do hero.
- **Validar:** rodar `perf.py` (scratchpad da sessão) ou o Lighthouse do Chrome. A meta é CLS < 0,1 no desktop e no celular.
- **Indicador:** relatório de Core Web Vitals do Search Console (CLS desktop, depois do lançamento).

### A5. Leilão: LCP de 7,2 s e CLS do fallback [High]
- **Onde:** `[slug]/leilao/[leilao]/auction-chat.tsx:59` e `page.tsx:20`.
- **O que mudar:**
  - No leilão encerrado, renderizar no servidor o aviso do chat e o resumo do leilão (itens, valores), sem esperar `/chat`.
  - O fallback do Suspense deve ter a mesma altura do conteúdo, ou não usar fallback de altura fixa.
- **Por quê:** o LCP fica bom até 2,5 s. Hoje o maior elemento pinta só depois da hidratação e de um fetch.
- **Validar:** LCP no celular abaixo de 2,5 s com o mesmo throttling. **Medir em `next build && next start`**.
- **Indicador:** LCP das URLs `/leilao/` no Search Console.

## Fase 2: descoberta e dados estruturados (semanas 2 e 3)

### B1. Feed público para o sitemap [High]
- **Onde:** `apps/api` (novo endpoint). Hoje `ProductResource.php:48-51` só envia datas fora do contexto público e não há listagem de lojas.
- **O que mudar:**
  - Endpoint com cursor que devolve lojas ativas (o mesmo critério do `StorefrontResolver`), leilões, produtos publicados e categorias com produto.
  - Cada item com `updated_at`.
  - Throttle ou token.
- **Por quê:** o Next não tem de onde tirar a lista de URLs nem o `lastmod`.
- **Desbloqueia:** B2.
- **Validar:** teste de feature do endpoint. Loja suspensa e produto oculto ficam de fora.

### B2. Sitemap das lojas [High]
- **Onde:** `apps/web/src/app/sitemap.ts`.
- **O que mudar:**
  - `generateSitemaps` com um sitemap por tipo (lojas, leilões, produtos, categorias) em blocos de até 45 mil URLs, mais um índice.
  - `lastmod` real, sem `changefreq`/`priority`.
  - O mesmo filtro de existência das páginas, para não listar 404.
  - Desenho completo em `findings/sitemap.md`.
- **Por quê:** a home não linka as lojas, e o link da bio do Instagram não é caminho para o Google. Sem sitemap, a descoberta depende de links externos.
- **Depende de:** B1, A3 (canonical igual à URL do sitemap) e C3 (status correto).
- **Validar:** todo `<loc>` responde 200, sem `noindex`, com canonical igual a si mesmo. Testar com um script sobre o XML.
- **Indicador:** "Páginas enviadas e indexadas" por sitemap no Search Console.

### B3. JSON-LD nas lojas, etapa segura [Medium]
- **Onde:** helper novo em `apps/web/src/lib/` (com escape de `<`) mais as páginas da loja.
- **O que mudar:**
  - BreadcrumbList em todas as páginas.
  - OnlineStore na home da loja, com `sameAs` vindo de `contact.socials`.
  - CollectionPage e ItemList em categoria e lista de leilões.
  - Modelos prontos em `findings/schema.md`.
- **Por quê:** ajuda o Google a entender a hierarquia e a entidade da loja, sem o risco de declarar preço errado.
- **Depende de:** A3 (URLs canônicas).
- **Validar:** Rich Results Test e Schema Markup Validator na URL pública (staging).
- **Indicador:** relatório "Breadcrumbs" no Search Console sem erros.

### B4. Product e Offer para itens em leilão [Medium, decisão sua]
- **O que fazer:** antes de emitir `Offer` com o lance inicial, confirmar a política do Google para itens em leilão. Product sem `offers`, `review` ou `aggregateRating` gera erro no Search Console, então emita Product completo ou nada.
- **Depende de:** B3 e da sua decisão.

### B5. `htmlLimitedBots` para robôs de IA [High para IA, Low para Google]
- **Onde:** `apps/web/next.config.ts`.
- **O que mudar:** lista padrão do Next mais GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot e Perplexity-User. A opção **substitui** a lista padrão, então ela precisa ser copiada inteira.
- **Por quê:** esses robôs não executam JS e hoje recebem o `<title>` e a description no `<body>`.
- **Validar:** `curl -A "GPTBot/1.2" .../produto/... | python3 -c` mostrando `<title>` antes de `</head>`.

### B6. Política de robôs explícita [Medium, decisão sua]
- **Onde:** `apps/web/src/app/robots.ts`.
- **O que mudar:**
  - Grupos nomeados para os robôs de busca e os acionados pelo usuário (liberar) e para os de treino (sua decisão).
  - Cada grupo repete os `disallow` privados.
  - Remover `host`.
- **Validar:** `curl localhost:3000/robots.txt`.

## Fase 3: conteúdo e confiança (mês 2)

### C1. Produto e leilão com o resultado [Medium, decisão sua sobre o valor final]
- **O que mudar:**
  - Produto arrematado mostra a data, o link para o leilão e, se você aprovar, o valor final.
  - Leilão encerrado lista os itens com o resultado.
  - Bloco "peças parecidas" na mesma loja.
- **Por quê:** é o conteúdo que ranqueia para "quanto vale X" e tira a página do conteúdo raso (54 a 98 palavras hoje).

### C2. Bloco "Quem vende" na loja [Medium]
- **O que mudar:** nome, cidade e, se o lojista quiser, razão social e CNPJ, a partir de "Dados da empresa".
- **Por quê:** é a principal objeção do comprador que vem do Google. Os guias contra golpe alertam para vendedor sem identificação.

### C3. 404 em pt-BR nas lojas e status 404 real [Medium]
- **Onde:** `[slug]/not-found.tsx` (novo) e, opcionalmente, um check no `proxy.ts`.
- **O que mudar:**
  - Página com a cara da loja e links para os leilões.
  - 404 real para produto, leilão e categoria inexistentes, inclusive `/llms.txt` e `*.txt`/`*.xml` (matcher em `proxy.ts:100`).
- **Validar:** `curl -I localhost:3000/relojoaria-demo/produto/nao-existe` dá 404 em `next start`.

### C4. Textos que ficaram para trás [Medium]
- `first-visit.tsx:6` ("Você só paga o item que arrematar" contra o "+ taxa" do leilão).
- FAQ e termos padrão sobre e-mail confirmado (D-56).
- Termos do lojista sem link no cadastro (`register-form.tsx:204`). Já é pendência da Fase 7.

### C5. Detalhes da home [Low]
- `alt` descritivo nas capturas dos modelos (`index.html:504-506`).
- Tabela de taxas em `<table>` ou `<dl>`.
- Um parágrafo "O que é o Dole Leilão" com resposta autocontida.
- `og:image` absoluto em 1200×630, com `og:url`.
- `noindex` em `/entrar`.
- Nome acessível nos botões "Favoritar" ("Favoritar Omega Speedmaster").
- `<main>` único e um `banner` só na página do leilão.

## Fase 4: páginas novas e acompanhamento (quando você avisar; resto da Fase 7)

- **Pré-requisito:** cada prefixo novo (`ajuda`, `blog`, `recursos`) entra no `SITE_ROUTES` do `proxy.ts` e no `StoreSlug::RESERVED`.
- **Candidatas, pela análise de SERP em `findings/sxo.md`:**
  - `/ajuda/comprar-com-seguranca` (B2C, confiança).
  - Guia "como fazer leilão no Instagram" (B2B: o resultado do Google é 100% guia, e nenhum fala de leilão). Precisa de revisão jurídica sobre leilão x sorteio.
  - Páginas por segmento (`/modelos/...`) e de preço (`/precos`). Os slugs já estão reservados.
- **Antes do lançamento (infra, quando você avisar):**
  - HTTPS e HSTS.
  - Host público das imagens com cache longo.
  - Canonical da home, `NEXT_PUBLIC_SITE_URL` e `/index.html` → `/`.
  - Cabeçalhos de segurança.
  - Conferir no `next start` o cache e o `Set-Cookie` das lojas.
  - Cadastrar o domínio no Search Console e enviar o sitemap.
- **Monitorar depois do lançamento:**
  - Cobertura por sitemap.
  - Core Web Vitals (LCP, INP, CLS) por grupo de URL.
  - CTR das páginas de leilão.
  - Erros de dados estruturados.
  - Baseline de drift do plugin (`/seo drift baseline https://doleleilao.com.br`).
