# Briefing da auditoria de SEO: Dole Leilão (local)

Data: 30/11/2026. Alvo: `http://localhost:3000` (ambiente local). Domínio de produção previsto: `https://doleleilao.com.br` (ainda não está no ar). Escreva tudo em pt-BR.

## O produto

Plataforma multi-loja de leilões online ao vivo (Next.js 16 em `apps/web`, API Laravel em `localhost:8000`).

- `/` é o **site institucional** (B2B, público = lojistas que querem montar uma loja de leilões). É uma página estática: `apps/web/public/index.html`, servida por rewrite em `apps/web/next.config.ts`. Tipo de negócio: **SaaS**.
- `/cadastro`, `/entrar`, `/privacidade`: páginas da plataforma. `/credits.html` é estática (créditos das fotos, `noindex`).
- `/{slug}` é a **vitrine de cada loja** (B2C, público = compradores, em geral seguidores do Instagram do lojista): `/{slug}`, `/{slug}/leiloes`, `/{slug}/leilao/{leilao}`, `/{slug}/produto/{produto}`, `/{slug}/categoria/{categoria}`, `/{slug}/quero-leiloar`, `/{slug}/termos`, `/{slug}/entrar`, `/{slug}/cadastro`. Código em `apps/web/src/app/[slug]/`. Loja local de exemplo: `relojoaria-demo`.
- `/painel` (leiloeiro) e `/{slug}/minha-conta` (arrematante) são áreas logadas, fora do SEO.

Glossário em `CONTEXT.md` (`Auction` = leilão/lote do dia, `AuctionItem` = item). Decisões já tomadas em `specs/10-decisoes.md`: **não proponha reabrir uma decisão como se fosse bug**. Se uma decisão tem custo de SEO, diga isso e marque "decisão do usuário" (ex.: D-48 "sem prova social e sem contatos por enquanto"; D-62 desempenho do site institucional).

## Arquivos-chave

- `apps/web/public/index.html` (home), `apps/web/public/credits.html`
- `apps/web/src/app/sitemap.ts`, `robots.ts`, `layout.tsx`, `[slug]/layout.tsx`, `[slug]/page.tsx`, `[slug]/produto/[produto]/page.tsx`, `[slug]/leilao/[leilao]/page.tsx`, `[slug]/categoria/[categoria]/page.tsx`, `[slug]/leiloes/page.tsx`
- `apps/web/src/lib/site-url.ts` (`SITE_URL`, vem de `NEXT_PUBLIC_SITE_URL`, padrão `https://doleleilao.com.br`)
- `apps/web/next.config.ts`

## Dados já coletados (use antes de buscar de novo)

Pasta `localhost-audit/` na raiz do repositório:

- `raw/pages-summary.json`: status, title, h1, meta robots, canonical, description, OG, tipos de JSON-LD, imagens sem alt, contagem de palavras, erros de console, overflow horizontal no celular, para 16 URLs.
- `raw/<nome>.rendered.html`: HTML renderizado pelo Chromium (desktop). `raw/<nome>.aria.yaml`: árvore de acessibilidade.
- `raw/perf-lab.json`: métricas de laboratório (LCP, CLS, FCP, TBT, TTFB, peso por tipo) no celular (CPU 4×, rede ~1,6 Mbps, 150 ms) e desktop, para home, loja-home, loja-leilao e loja-produto.
- `raw/home.json`: saída do `render_page.py` do plugin para a home.
- `screenshots/<nome>-{desktop,mobile}[-full].png` para home, loja-home, loja-leilao, loja-produto, loja-categoria, produto-inexistente.

Achados preliminares (confirme ou derrube): produto inexistente responde **HTTP 200** com a página 404 padrão do Next em inglês; páginas da loja sem canonical e sem JSON-LD; sitemap só tem `/`, `/cadastro`, `/privacidade`; home com CLS 0,301 no desktop; leilão com LCP 7,2 s no celular (elemento `P.flex.items-center`); a home diz "Grátis até 30/11/2026", que vence hoje.

## Limitações do ambiente (importante)

- As páginas da loja vêm do `next dev` (JS sem minificar, ~800 KB, HMR). Peso de JS e TBT da loja **não representam produção**. A home é um HTML estático e representa.
- Os scripts do plugin bloqueiam `localhost`. Para chamadas HTTP do plugin, prefixe `CLAUDE_SEO_LOCAL_TARGETS=localhost:3000`. O **navegador** do plugin (`render_page.py --mode always`, capturas) continua bloqueado em localhost: use os arquivos já coletados. Se precisar de uma renderização nova, use o Playwright do runtime do plugin direto:
  `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Application Support/claude-seo/ms-playwright" "$HOME/Library/Application Support/claude-seo/.venv/bin/python" -I seu_script.py` (scripts no scratchpad, nunca dentro do repositório).
- Não use `npx`/`pip install` nem baixe ferramentas. `curl` contra `localhost:3000` é livre.
- Sem Google Search Console, CrUX, GA4 nem backlinks: o domínio não está no ar.

## Regras

- **Auditoria somente leitura**: não altere nenhum arquivo do projeto. Escreva apenas o seu arquivo em `localhost-audit/findings/`.
- Cite evidência concreta: `arquivo:linha` ou URL + trecho do HTML.
- Severidade: Critical (bloqueia indexação ou gera penalidade), High (afeta ranking de forma relevante), Medium (oportunidade), Low (detalhe), Info.
- FAQPage: o Google aposentou o rich result de FAQ para todos os sites em 07/05/2026. Se existir, marque como Info; não recomende remover nem criar. HowTo: nunca recomendar. Core Web Vitals: use INP, nunca FID.
- Leve em conta que é local: o que só muda com o domínio no ar (HTTPS, HSTS, canonical absoluto com o domínio) é para registrar como "antes do lançamento", não como falha do código, a menos que o código esteja errado.

## Formato do arquivo de achados

```
# <Categoria>
Nota: NN/100 (uma linha com o critério)
## O que funciona
## Achados
### [Severidade] Título
- Evidência:
- Por que importa (primeiro princípio):
- Correção recomendada (arquivo e o que mudar):
- Como saber se falhou / validar:
- Depende de / desbloqueia:
```

Escreva um rascunho do arquivo logo após a primeira passada e reescreva-o completo no fim. Na resposta final, devolva em até 350 palavras: a nota, os 5 achados mais graves (uma linha cada) e qualquer coisa que não conseguiu verificar.
