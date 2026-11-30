# Auditoria de SEO: Dole Leilão (ambiente local)

- **Data:** 30/11/2026
- **Alvo:** `http://localhost:3000` (`next dev`), domínio previsto `https://doleleilao.com.br`
- **Ferramenta:** plugin `claude-seo` 2.6.3 (`/seo audit`), 10 especialistas em paralelo mais a análise de imagens
- **Páginas analisadas:** 16 URLs (home, plataforma, loja `relojoaria-demo` com leilão, produto, categoria, termos, login e cadastro, 404s) e o código-fonte de `apps/web`

## Resumo

**Nota de saúde de SEO: 54/100**

O site tem duas frentes de busca com situações bem diferentes.

1. **Site institucional (`/`, B2B, lojistas).** Tecnicamente bem resolvido: HTML estático, LCP de 1,2 s no celular, JSON-LD válido e coerente, imagens otimizadas. Há dois problemas: o texto da oferta **vence hoje**, e o hero gera **CLS de 0,30 no desktop**.
2. **Vitrines das lojas (`/{slug}/…`, B2C, compradores).** É onde está o volume de páginas e a busca de cauda longa ("leilão Rolex Datejust"), e ainda não estão preparadas para busca. Não entram em sitemap, não têm canonical nem JSON-LD, todo leilão se chama "Leilão", 8 de 9 páginas repetem a mesma description, e o conteúdo é raso (54 a 98 palavras).

Para um produto que ainda não foi lançado, a base é boa: as páginas da loja já saem renderizadas no servidor, os redirecionamentos estão corretos, as páginas de login e cadastro da loja têm `noindex` e o robots.txt protege as áreas logadas. Quase tudo o que falta é metadado e estrutura gerados a partir de dados que a página já tem.

| Categoria | Peso | Nota | Fonte |
|---|---:|---:|---|
| SEO técnico (inclui sitemap) | 22% | 52 | technical.md (58), sitemap.md (35) |
| Qualidade de conteúdo | 23% | 46 | content.md |
| On-page (títulos, descriptions, headings, links) | 20% | 50 | content.md (54), ecommerce.md (36) |
| Dados estruturados | 10% | 40 | schema.md |
| Desempenho (CWV) | 10% | 78 | performance.md |
| Prontidão para busca por IA | 10% | 58 | geo.md (52), agentic.md (78) |
| Imagens | 5% | 78 | images.md |
| **Total ponderado** | | **54** | |

Notas que ficam fora da média, como apoio: visual e mobile **76**, SXO **46** (B2B 51, B2C 42), e-commerce das vitrines **36**.

**Tipo de negócio:** SaaS B2B na home e vitrine de leilão B2C nas lojas (multi-loja). Não é negócio local: os agentes de SEO local e mapas não rodaram.

## Os 5 problemas mais graves

1. **[Critical, prazo hoje] A oferta da home vence hoje e contradiz decisões em vigor.**
   - "Grátis até 30/11/2026" aparece em 10 lugares: `<title>`/description, OG, `offers` do JSON-LD (preço 0), hero, FAQ e `credits.html`.
   - "Sem cartão de crédito" (`index.html:99, 619`) contradiz a D-54, que torna o cartão obrigatório para agendar.
   - "Quem paga a taxa: Em breve" (`index.html:552, 602`) já está decidido e implementado (D-54).

   A partir de amanhã, o resultado de busca, o preview de link e os dados estruturados anunciam um preço que não existe mais.
2. **[High] As vitrines não estão em sitemap nenhum.**
   - `sitemap.ts` lista 3 URLs e nenhuma loja, e a home não linka nenhuma loja.
   - O Google só chega a uma loja por link externo (a bio do Instagram não conta).
   - A API não tem um endpoint que liste lojas, produtos e leilões com `updated_at`.
3. **[High] Nenhuma página da loja tem canonical, JSON-LD ou Open Graph completo.**
   - `?utm_source=`, `?q=` e `?pagina=` geram duplicatas, e a paginação emite um `?` vazio (`pagination.tsx:5`).
   - Só o produto tem `og:image`. Leilão, categoria e home da loja compartilham sem imagem no WhatsApp e no Instagram, que são o canal principal das lojas.
4. **[High] Títulos e descriptions das lojas são genéricos.**
   - Todo leilão sai com o título fixo "Leilão · {loja}" (`leilao/[leilao]/page.tsx:11`).
   - A description da loja se repete em 8 de 9 páginas (`[slug]/layout.tsx:27`).
   - O H1 da home da loja é "Produtos".
   - Quem ranqueia para "leilão Rolex" põe marca, modelo, ano e valor no título.
5. **[High] CLS de 0,30 na home no desktop.**
   - A medição deu 0,019 + 0,289 depois do load. O hero troca 62%/38% por pixels medidos (`hero.js:151`, `hero.css:86`), e os balões `.hc-tip__cen` nascem vazios e crescem de 22 para 262 px.
   - O limite "bom" do CLS é 0,1. A D-62 registrou desktop 100, então provavelmente é regressão.

## 5 ganhos rápidos

1. Trocar o texto da oferta na home e no JSON-LD por "Sem mensalidade. Taxa só sobre o item arrematado, de 2,5% a 7,5%" (D-47) e corrigir cartão e "quem paga" (D-54). É texto, sem código.
2. Título dinâmico do leilão (`generateMetadata` com o nome do leilão e a data) e description própria por leilão e categoria.
3. `alternates.canonical` por página da loja, com o slug canônico.
4. `og:url`, `og:type`, `og:site_name` e `og:image` em leilão, categoria e home da loja. Na home, `og:image` absoluto.
5. `noindex` em `/entrar` da plataforma, remover `Host:` do robots.txt e `alt` descritivo nas 3 capturas dos modelos (`index.html:504-506`).

## Achados por categoria

O detalhe, com evidência, correção e validação de cada achado, está em `findings/`.

### SEO técnico: 52 (technical.md, sitemap.md)
- **O que funciona:**
  - SSR nas lojas (título, H1 e links no HTML do servidor).
  - Redirecionamentos de um salto: `/Relojoaria-Demo` dá 301, a barra final dá 308 e `/painel` dá 307.
  - `noindex` em login e cadastro da loja, `lang="pt-BR"`, viewport e `metadataBase`.
  - Loja inexistente com 404 real via `proxy.ts`.
- **Soft 404 [Medium].** Produto, leilão e categoria inexistentes respondem **200** com a 404 padrão do Next **em inglês**. A causa é o `notFound()` depois do streaming: a página e o layout da loja usam `<Suspense>`. O Next já injeta `noindex`, então essas URLs não entram no índice, o que rebaixa o achado de High para Medium. Correção em duas camadas:
  1. `[slug]/not-found.tsx` em pt-BR, com a cara da loja.
  2. Opcional: checar a existência no `proxy.ts` antes de renderizar (a doc do Next 16 indica esse caminho).

  Tirar o `notFound()` do Suspense da página **não basta**, porque o `[slug]/layout.tsx:37` já abre outro Suspense.
- **`/llms.txt`, `/ai.txt`** e qualquer `*.txt`/`*.xml` inexistente respondem 200 com "Loja não encontrada", porque o matcher do `proxy.ts:100` pula caminhos com extensão.
- **`Cache-Control: no-store` e `Set-Cookie: dl_v`** em toda página pública da loja (`proxy.ts:92-93`, D-60). Conferir em produção: sem cache de CDN, o TTFB do Googlebot depende da API.
- **Antes do lançamento:**
  - `NEXT_PUBLIC_SITE_URL` no build.
  - Imagens hoje em `localhost:8000/storage` (definir o host público com HTTPS e cache longo).
  - Canonical da home (hoje comentado em `index.html:18`).
  - `/index.html` duplica `/`.
  - Cabeçalhos de segurança e `poweredByHeader: false`.

### Conteúdo: 46 (content.md)
- **Home: 62.** Clara para o lojista, legível (Flesch adaptado 76,7, 10,4 palavras por frase) e com FAQ útil. Perde em confiança: não há razão social, CNPJ nem contato em lugar nenhum, que é o custo da **D-48, decisão sua**. Com a cobrança começando amanhã, o jurídico deve olhar o Decreto 7.962/2013.
- **Vitrines: 32.**
  - O produto arrematado mostra só o lance inicial, sem valor final, data nem link para o leilão.
  - O leilão encerrado não lista os itens.
  - Categorias vazias aparecem no menu e são indexáveis.
- **Inconsistências de texto:**
  - "Você só paga o item que arrematar" (`first-visit.tsx:6`), enquanto o leilão mostra "+ taxa".
  - O FAQ e os termos padrão ainda exigem e-mail confirmado (D-56 mudou).
  - O cadastro do lojista pede aceite de termos sem link (`register-form.tsx:204`). Já é pendência da Fase 7.

### On-page: 50 (content.md, ecommerce.md)
- O título e a description da home são bons.
- Nas lojas: títulos genéricos, descriptions duplicadas, H1 "Produtos" na home da loja, a página do leilão sem `<main>` e com 2 `banner`, e sem links produto → leilão → categoria.

### Dados estruturados: 40 (schema.md)
- **Home:** Organization, WebSite, SoftwareApplication e FAQPage, com parse válido, `@id` coerentes e FAQ igual ao texto visível. O FAQPage é **Info**: o Google aposentou o rich result de FAQ em 07/05/2026, e o bloco pode ficar.
- **Lojas:** nenhum JSON-LD. O `schema.md` traz modelos prontos, mapeados para `PublicStorefront`, `Product`, `Auction` e `AuctionItem`, com um helper que escapa `<`.

### Desempenho: 78 (performance.md, raw/perf-lab.json)

| Página | LCP no celular* | CLS no celular | CLS no desktop |
|---|---:|---:|---:|
| Home | 1,2 s (H1) | 0,013 | **0,301** |
| Loja | 2,5 s (banner) | 0 | 0 |
| Produto | 1,9 s (foto) | 0 | 0 |
| Leilão | **7,2 s** | 0,036 | 0,001 |

\* CPU 4× mais lenta e ~1,6 Mbps.

- **Leilão:** o elemento do LCP é o aviso "O chat deste leilão ficou disponível…" (`auction-chat.tsx:59`), que só aparece depois de hidratar e buscar `/chat`. Renderizar no servidor para leilão encerrado resolve.
- **Leilão, CLS 0,036:** o fallback do Suspense tem `h-[36rem]` e o conteúdo real tem outra altura, então o rodapé some e volta.
- **Banner da loja (LCP):** sem `fetchPriority`, `width`/`height` nem `srcset`, e disputa banda com os 2 cards marcados `high`.
- **INP:** `auditorium.tsx` (1.253 linhas) re-renderiza inteiro a cada evento. O peso de JS das lojas (~860 KB) é do `next dev`; a estimativa para produção é de 150 a 250 KB comprimidos.

### Prontidão para busca por IA: 58 (geo.md, agentic.md)
- **[High] Robôs de IA recebem o `<title>` e a description fora do `<head>` nas lojas.** Medido: com o User-Agent do Googlebot ou do GPTBot, o `<title>` está no byte 34.308 e o `</head>` fecha no 2.505 (streaming metadata). Bingbot, WhatsApp e facebookexternalhit recebem tudo no `<head>`.
  - Para o Google, isso é o comportamento previsto, porque ele executa JS.
  - Para GPTBot, ClaudeBot e PerplexityBot, não. Correção: `htmlLimitedBots` em `next.config.ts` com a lista padrão mais os robôs de IA (a opção substitui a padrão).
- **robots.txt com um grupo `*` só.** Busca, treino e agentes ficam liberados sem decisão explícita.
- **Home sem um trecho que defina o produto.** Algo como "Dole Leilão é…" e uma comparação com vender por WhatsApp ou live.
- **A tabela de taxas sai colada na extração** ("Até R$ 100,007,5%"). Use `<table>` ou `<dl>`.
- **Agentes conseguem concluir os dois fluxos.** Lojista até o cadastro, comprador até entrar na loja. Os formulários têm todos os campos rotulados. Falta nome acessível nos 6 botões "Favoritar" iguais.
- **llms.txt, Markdown e WebMCP:** não valem agora.

### Imagens: 78 (images.md)
- WebP/AVIF, `srcset` e dimensões na home. Nas lojas, o `alt` é o nome do produto e as primeiras imagens têm `fetchpriority`.
- Falta `alt` nas capturas dos modelos.
- O `og:image` da home é relativo e tem 1440×900, quando o recomendado é 1200×630.

### Visual e mobile: 76 (visual.md)
- Sem overflow horizontal. H1, CTA e demo acima da dobra na home.
- O banner da loja ocupa ~55% da dobra no celular e mostra uma data que já passou ("24 de novembro").
- O leilão encerrado não tem próximo passo.
- O cabeçalho da loja no celular só tem "Entrar".

### SXO: 46 (sxo.md)
- **B2B.** Para "como fazer leilão no Instagram", 14 de 14 resultados são guias de passo a passo. Para "sistema de leilão ao vivo", 72% são diretórios (G2, Capterra). Uma home única com âncoras não disputa nenhum dos dois.
- **B2C.** As páginas de lote e de vendedor do Catawiki e do iArremate ranqueiam com marca, modelo e valor final.
- **Confiança.** É a dimensão mais baixa nas 5 personas. Os guias contra golpe alertam justamente para "pagamento direto ao vendedor" e "contato por WhatsApp", que é o fluxo do Dole. Um bloco "Quem vende" na loja ajuda.
- **Antes de criar `/blog`, `/ajuda` ou `/recursos`.** Cada prefixo precisa entrar no `SITE_ROUTES` do `proxy.ts` e no `StoreSlug::RESERVED`. Sem isso, a rota vira "loja inexistente".

## Divergências entre especialistas e como resolvi

| Tema | Divergência | Decisão |
|---|---|---|
| Soft 404 | Técnico e e-commerce: High ("mover o `notFound()` para fora do Suspense") | **Medium**. A doc do Next 16 confirma que a página leva `noindex`. O layout da loja também usa Suspense, então mover o `notFound()` não resolve. O 404 real só sai pelo `proxy.ts` |
| Sitemap e canonical | E-commerce: Critical | **High**. As páginas são rastreáveis por link e indexáveis. Falta descoberta e consolidação, não há bloqueio |
| Product + Offer | Schema: `Offer` com o lance inicial e `InStock` em leilão. E-commerce: Product sem `offers` | **Primeiro BreadcrumbList e OnlineStore** (sem risco). Product com `Offer` só depois de confirmar a política do Google para itens em leilão. Product sem `offers` gera erro no Search Console, então a escolha fica com você |
| Produto arrematado | E-commerce: `noindex,follow`. SXO: lotes vendidos com valor final ranqueiam (Catawiki) | **Manter indexado e enriquecer** (valor final, data, link para o leilão, peças parecidas), **se** mostrar o valor final for aceitável para o lojista. A decisão é sua |

## Decisões que são suas

1. **Texto da oferta a partir de 01/12.** A D-47 já define as faixas. Falta só aprovar a frase.
2. **D-48 (sem prova social e sem contatos).** Custo medido: Autoridade 20/100 no E-E-A-T, confiança é a dimensão mais baixa em todas as personas, e o Organization fica sem `sameAs`. Com a cobrança, a identificação do fornecedor deixa de ser opcional (jurídico).
3. **Produto arrematado:** indexado com valor final, ou `noindex`.
4. **Robôs de IA de treino** (GPTBot, ClaudeBot, Google-Extended): liberar ou bloquear. Os de busca e os acionados pelo usuário devem ficar liberados.
5. **Páginas novas** (guias, `/ajuda/comprar-com-seguranca`, páginas por segmento). Fazem parte do resto da Fase 7, que espera o seu aviso.

## Limitações

- **Ambiente de desenvolvimento.** As lojas vêm do `next dev`: o peso de JS, o TBT, o `Cache-Control` e o status 404/200 precisam ser conferidos em `next build && next start`. A home é estática e representa produção.
- **Sem Lighthouse.** O `npx lighthouse` foi bloqueado pelo modo automático. As métricas são de laboratório, com Playwright e throttling. Sem CrUX, Search Console, GA4 ou backlinks: o domínio não está no ar, e os agentes de backlinks, Google e drift não rodaram.
- **Navegador do plugin.** Ele bloqueia `localhost`. As renderizações e capturas foram feitas com o Chromium do próprio plugin, chamado direto, e as chamadas HTTP com `CLAUDE_SEO_LOCAL_TARGETS=localhost:3000`.
- **Dados de exemplo.** Uma loja só, um leilão encerrado e todos os produtos vendidos. Leilão ao vivo, agendado e produto disponível foram avaliados só pelo código. A categoria "Super Clones" da demo é risco de política (falsificação) se for para produção.
- **Buscas do SXO.** Foram 8 buscas, sem volume de busca, anúncios ou "As pessoas também perguntam".

## Arquivos

- `ACTION-PLAN.md`: plano priorizado, com dependências e validação.
- `findings/*.md`: detalhe por categoria (technical, sitemap, content, schema, performance, geo, agentic, sxo, ecommerce, visual, images).
- `raw/`: HTML renderizado, árvores de acessibilidade, `pages-summary.json`, `perf-lab.json`.
- `screenshots/`: desktop e celular.
- `audit-data.json`: dados estruturados para gerar o PDF.
