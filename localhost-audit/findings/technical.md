# SEO técnico: rastreabilidade, indexabilidade, renderização e segurança
Nota: 58/100 (base sólida de SSR, redirects e robots; penalizada por soft 404 em 3 tipos de URL, ausência de canonical na loja, sitemap sem as lojas e cache `no-store` nas páginas públicas da loja)

Ambiente: `next dev` em localhost:3000. Testes feitos com `curl` e leitura do código. Sandbox do navegador não foi usado (nenhuma renderização nova).

## O que funciona
- `lang="pt-BR"` e `viewport` (`width=device-width, initial-scale=1`) corretos em todas as páginas (`apps/web/src/app/layout.tsx:13,24`).
- A loja chega renderizada no servidor: `curl /relojoaria-demo` (91 KB) já traz `<title>Relojoaria Demo · Leilões online · Dole Leilão</title>`, `<h1 id="produtos">` e links `/relojoaria-demo/produto/...`. O produto real (`/produto/macbook-pro-16gb`) traz `<h1>`, title e `og:title/description/image` no HTML bruto. Não é CSR puro.
- Loja inexistente: `/nao-existe` responde 404 de verdade (`proxy.ts:80`, rewrite com `status: 404` para `/loja-nao-encontrada`, que tem `robots: noindex`).
- Normalização de URL feita no `proxy.ts`/Next: `/Relojoaria-Demo` dá 301 para `/relojoaria-demo`; `/relojoaria-demo/` dá 308 para sem barra; `/relojoaria-demo/leiloes/` idem; slug antigo dá 301 (`proxy.ts:73-76`). `?utm_source=x` responde 200 sem redirect (esperado).
- `robots.txt` (`apps/web/src/app/robots.ts`) bloqueia `/painel`, `/api/`, `/design-system`, `/*/minha-conta`, `/*/api/`; declara `Sitemap`. `/painel` redireciona 307 para `/entrar?voltar=` sem sessão.
- Páginas de login/cadastro da loja têm `<meta name="robots" content="noindex"/>` (`/relojoaria-demo/entrar`). `credits.html` tem `noindex, follow`. Páginas 404 geradas pelo Next recebem `noindex` automaticamente.
- `metadataBase` definido (`layout.tsx:9`), então `og:image` relativo vira absoluto.
- Redirecionamentos sem cadeia: todos os testados têm um único salto.

## Achados

### [High] Produto, leilão e categoria inexistentes respondem HTTP 200 (soft 404)
- Evidência: `curl -s -o /dev/null -w '%{http_code}'` em `/relojoaria-demo/produto/nao-existe`, `/leilao/nao-existe` e `/categoria/nao-existe` dá 200 nos três (também com `-A Googlebot`). O corpo contém "This page could not be found" e `<meta name="robots" content="noindex"/>`. Só a loja inexistente dá 404.
- Causa: `apps/web/src/app/[slug]/produto/[produto]/page.tsx:27-30` envolve tudo em `<Suspense fallback=...>` e o `notFound()` está dentro de `ProductDetail` (linha 36: `if (!product || lookup.kind !== "found") notFound()`). O layout `[slug]/layout.tsx:36` também envolve o `StoreFrame` em `<Suspense>`. Com `cacheComponents: true` (`next.config.ts:6`) o Next envia primeiro o shell (cabeçalho 200 + fallback `animate-pulse`) e só depois resolve o componente suspenso. Quando `notFound()` dispara, o status já foi enviado: o Next não consegue mudar para 404 e injeta `noindex` no HTML em streaming. Mesmo padrão em `leilao/[leilao]/page.tsx:20-31` e `categoria/[categoria]/page.tsx:19-30`. Não há `loading.tsx`; o culpado é o `Suspense` explícito.
- Por que importa: o `noindex` no corpo protege de indexação, mas o Google trata como soft 404 só se rastrear; URLs com 200 consomem orçamento de rastreio, aparecem como "Soft 404" no Search Console e ferramentas que leem só o status (monitoramento, CDN, links quebrados) não veem o erro.
- Correção recomendada: `getProduct`, `getAuction` e `getProducts` já são `"use cache"` (`lib/storefront.ts:57-60`), portanto não são dinâmicos e podem ser aguardados fora do Suspense. Em `page.tsx` do produto, torne `ProductPage` async: `const { slug, produto } = await props.params; const [product, lookup] = await Promise.all([getProduct(slug, produto), getStorefront(slug)]); if (!product || lookup.kind !== "found") notFound();` antes do `return`, e deixe no `<Suspense>` apenas o que lê cookies (`getBidder()`, `getFavoriteIds()`). Repita em leilão e categoria. Complemento mais robusto: o `proxy.ts` já consulta a API por loja; poderia consultar a existência do recurso e fazer `rewrite` com `status: 404` (custo: 1 chamada extra por URL). Um `app/[slug]/not-found.tsx` em pt-BR também resolve a página padrão em inglês (não existe `not-found.tsx` em `app/` nem em `[slug]/`).
- Como saber se falhou / validar: `curl -s -o /dev/null -w '%{http_code}' .../produto/nao-existe` deve dar 404 em `next build && next start` (não só em dev). Repetir para leilão e categoria. Verificar também que a página existente continua 200.
- Depende de / desbloqueia: validar em build de produção, porque o streaming em dev difere. Desbloqueia tela 404 em pt-BR (ver Medium abaixo).

### [High] Páginas da loja sem `<link rel="canonical">`
- Evidência: `curl` em `/relojoaria-demo`, `/leiloes`, produto real: nenhum `rel="canonical"`. `grep -rn "canonical\|alternates" apps/web/src` não encontra nenhum uso. Só há `metadataBase` em `layout.tsx:9`.
- Por que importa: a mesma loja responde com `?utm_*`, `?ref=`, maiúsculas e variações de parâmetro de listagem com 200 e conteúdo idêntico (testado: `?utm_source=x` dá 200, 91 KB). Sem canonical, o Google escolhe sozinho a versão canônica e divide sinais de links (principalmente a partir do Instagram, que adiciona parâmetros).
- Correção recomendada: em `[slug]/layout.tsx` (`generateMetadata`) não definir canonical comum (herdaria para todas as páginas). Em cada `page.tsx` (`[slug]/page.tsx`, `leiloes`, `leilao/[leilao]`, `produto/[produto]`, `categoria/[categoria]`, `termos`, `quero-leiloar`) acrescentar `alternates: { canonical: "/<slug>/..." }` usando o slug canônico vindo da API (não o da URL). `metadataBase` completa para absoluto. Em `cadastro`/`privacidade`/`entrar` da plataforma idem.
- Como saber se falhou / validar: `curl -s URL | grep -o '<link rel="canonical"[^>]*>'` deve devolver o URL absoluto com o domínio de produção, sem querystring, e a URL com `?utm_source=x` deve apontar para a mesma.
- Depende de / desbloqueia: `NEXT_PUBLIC_SITE_URL` correto no build de produção (ver achado do `host`).

### [High] Páginas públicas da loja saem com `Cache-Control: no-store` e `Set-Cookie` em toda resposta
- Evidência: `curl -sI /relojoaria-demo` e `/relojoaria-demo/produto/nao-existe` retornam `Cache-Control: no-store` e `Set-Cookie: dl_v=<uuid>; Max-Age=31536000; HttpOnly` (o `proxy.ts:86-90` cria o cookie na primeira visita a qualquer página de loja; rastreadores não guardam cookie, então recebem um novo em cada requisição). A home institucional (`index.html`) responde `Cache-Control: public, max-age=0` com ETag.
- Por que importa: `no-store` + cookie impede cache em CDN e navegador (TTFB e LCP dependem de renderizar tudo a cada hit) e pode reduzir cache de página. É a causa provável do TTFB da loja medido em `raw/perf-lab.json` e custo de rastreio. Parte vem do `next dev` (em dev, o Next sempre envia `no-store`), então confirme em produção.
- Correção recomendada: em produção confirmar o cabeçalho com `next start`. Se persistir, não setar cookie em requisições de rastreadores (checar `user-agent` de bots ou gerar o cookie só no cliente/na primeira ação, como em `PresenceBeacon`) e, na CDN, ignorar `Set-Cookie` em HTML público. Decisão ligada a D-60 (visualizações por visitante): é decisão do usuário, só registrar o custo.
- Como saber se falhou / validar: `curl -sI` em produção sem cookie: esperar `Cache-Control: s-maxage=...`/`public` e ausência de `Set-Cookie` em páginas indexáveis.
- Depende de / desbloqueia: infraestrutura (CDN) na Fase 7/8, que o usuário aciona.

### [Medium] Sitemap não cobre as lojas e `host` no robots é diretiva não suportada
- Evidência: `/sitemap.xml` (439 bytes) lista apenas `/`, `/cadastro`, `/privacidade` (ver `sitemap.ts`). `robots.txt` contém `Host: http://localhost:3000` (`robots.ts:8`).
- Por que importa: o Google ignora `Host` (era do Yandex, já descontinuado); em produção, se `NEXT_PUBLIC_SITE_URL` não for definida em build, o padrão `https://doleleilao.com.br` entra no robots e no sitemap, o que é o desejado, mas se for definido errado o `Sitemap:` aponta para o domínio errado. Sem URLs de lojas/produtos/leilões, a descoberta depende só de links (as lojas vivem em perfis do Instagram).
- Correção recomendada: remover `host` de `robots.ts` (sem efeito em nenhum buscador relevante). Detalhe do sitemap das lojas fica no achado de conteúdo; do ponto de vista técnico, gerar com `generateSitemaps` por loja, só `lastmod` real e só URLs 200 e indexáveis.
- Como saber se falhou / validar: em produção, `curl https://doleleilao.com.br/robots.txt` deve ter `Sitemap: https://doleleilao.com.br/sitemap.xml`. Antes do lançamento, rodar `NEXT_PUBLIC_SITE_URL=https://doleleilao.com.br next build` e conferir.
- Depende de / desbloqueia: lançamento do domínio.

### [Medium] Canonical comentado na home institucional
- Evidência: `apps/web/public/index.html:18`: `<!-- <link rel="canonical" href="https://doleleilao.com.br/"> quando o domínio estiver no ar -->`. A home tem `index, follow`. `/` e `/index.html` respondem 200 com os mesmos 61.358 bytes (duplicação: dois URLs, um conteúdo).
- Por que importa: sem canonical, `/index.html` e `/` competem; também vale para `www`/`http` no lançamento.
- Correção recomendada: ativar o canonical no lançamento (ou já, pois é fixo e correto, sem prejuízo ao teste local) e adicionar redirecionamento de `/index.html` para `/` (em `next.config.ts` `redirects()` com `permanent: true`; cuidado com o rewrite de `/` para `/index.html` para não entrar em loop: use `has`/matcher de requisição externa ou trate na camada do servidor).
- Como saber se falhou / validar: `curl -sI /index.html` deve dar 301 para `/`, e `curl -s / | grep canonical` mostra o link.
- Depende de / desbloqueia: domínio no ar (registrar como "antes do lançamento").

### [Medium] Imagens e `og:image` apontam para `localhost:8000` (API)
- Evidência: HTML da loja contém `localhost:8000/storage/lojas/<id>/logo/....webp`, banners e fotos de produto; `og:image` do produto: `http://localhost:8000/storage/lojas/.../produtos/...-card.webp` (absoluto, vindo da API, não passa por `metadataBase`).
- Por que importa: em produção essas URLs usarão o `APP_URL` da API Laravel. Se o subdomínio da API for outro, as imagens ficam em outro host (aceitável), mas se a API tiver `APP_URL` local/HTTP o `og:image` e a imagem vão quebrar ou cair em conteúdo misto. Imagens em domínio sem relação também deixam de ser associadas à marca no Google Imagens.
- Correção recomendada: antes do lançamento, `APP_URL`/disco `public` da API com `https` e domínio estável (ex.: `https://api.doleleilao.com.br` ou `https://doleleilao.com.br/storage`); servir via CDN com `Cache-Control: public, max-age=31536000, immutable` nos arquivos com hash. Garantir que `robots.txt` do host da API não bloqueie `/storage/`.
- Como saber se falhou / validar: nenhum `localhost` em `curl -s URL | grep -c localhost`; `curl -sI <imagem>` deve dar 200 `image/webp`.
- Depende de / desbloqueia: infraestrutura de produção (Fase 8, quando o usuário avisar).

### [Medium] Página 404 padrão do Next em inglês nas rotas de produto, leilão e categoria
- Evidência: corpo traz "This page could not be found" (sem `not-found.tsx` em `app/` nem em `[slug]/`; só `loja-nao-encontrada` cobre loja inexistente). Os `<title>` ("Produto não encontrado") já estão certos.
- Por que importa: visitante vindo do Instagram com link antigo de produto vê erro em inglês, sem rota de volta à loja; o sinal de experiência é ruim.
- Correção recomendada: criar `apps/web/src/app/[slug]/not-found.tsx` em pt-BR com link para `/{slug}` e `/{slug}/leiloes` (use o tema da loja, que já está no layout).
- Como saber se falhou / validar: acessar o produto inexistente e ver a mensagem em pt-BR dentro do cabeçalho da loja.
- Depende de / desbloqueia: complementa o achado de soft 404.

### [Low] Parâmetros de rastreamento e `/loja-nao-encontrada` direto
- Evidência: `/relojoaria-demo?utm_source=x` e `/loja-nao-encontrada` respondem 200 (essa tem `noindex`; os parâmetros devem ser tratados com canonical, achado High).
- Correção: canonical resolve; `loja-nao-encontrada` já está com `noindex`, aceitável. Opcional: `Disallow: /loja-nao-encontrada` não é necessário (bloquear impediria o Google de ver o `noindex`).

### [Low] `/design-system` acessível publicamente em produção
- Evidência: `/design-system` responde 200 (62 KB) e só está em `Disallow` no robots, sem `noindex`.
- Por que importa: `Disallow` não remove URL já descoberta por link externo. Em produção deveria dar 404 ou exigir sessão.
- Correção: `notFound()` quando `process.env.NODE_ENV === "production"` em `app/design-system/page.tsx`, ou `robots: { index: false }` no metadata dessa página (e remover do Disallow para o Google ler o noindex).

### [Low] Cabeçalhos de segurança ausentes no Next (decisão de plataforma)
- Evidência: respostas só têm `X-Powered-By: Next.js`; sem `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/CSP `frame-ancestors`, `Permissions-Policy`. Não há `headers()` em `next.config.ts`.
- Por que importa: não afeta ranking direto, mas é parte de higiene e qualidade percebida. HSTS e HTTPS só existem com domínio no ar (registrar como "antes do lançamento", não falha do código).
- Correção: em `next.config.ts` adicionar `poweredByHeader: false` e `async headers()` com `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`. HSTS (`max-age=63072000; includeSubDomains`) e redirecionamento HTTP para HTTPS e `www` para apex ficam no servidor/CDN de produção. CSP exige teste com os scripts inline (`restoreSidebarScript`).
- Como validar: `curl -sI https://doleleilao.com.br | grep -i -E 'strict|nosniff|referrer'`.

### [Info] URLs `_next` e cache de estáticos
- `/_next/static/...` aparece nas páginas da loja (fontes em `Link: rel=preload`, JS). O HTML estático da home não referencia `_next` (`curl /` com `grep -c _next` dá 0 linhas relevantes, a conferir). Em produção o Next envia `immutable` nos estáticos; em dev tudo é `no-store`, então confira em `next start`.
- `X-Robots-Tag`: nenhuma resposta o envia; o controle é por meta robots (suficiente).
- `robots.ts` usa `Allow: /` e `Disallow: /*/minha-conta`: a sintaxe de curinga é aceita pelo Google e Bing.

## Não verificado
- Comportamento em build de produção (`next build && next start`): status 404 do soft-404, cabeçalhos de cache e `Set-Cookie`.
- CDN, HTTPS, HSTS, www/apex e redirecionamento HTTP: dependem do domínio.
- Headers da API (`localhost:8000`) e `robots.txt` da API.
