# Desempenho e Core Web Vitals
Nota: 78/100 (home estática leve e rápida, mas com CLS 0,30 no desktop vindo do hero; leilão com LCP tardio por conteúdo que só existe depois da hidratação; imagens da loja sem prioridade no LCP).

Método: `raw/perf-lab.json` (Lighthouse não rodou) + medição própria com Playwright (PerformanceObserver de `layout-shift` com `sources` e de `largest-contentful-paint`), sem throttle, em 1350x940 e 412x823. Dados de laboratório, sem CrUX (domínio não está no ar). INP não é mensurável em laboratório aqui; a análise é por leitura do código.

## O que funciona
- Home: LCP é o `H1` (texto), 156 ms no desktop e 1,2 s no celular com CPU 4x e rede lenta. TBT 0 ms no desktop, 144 ms no celular. TTFB 6 ms. 31 KB de CSS, 69 KB de JS. Fontes próprias (D-62).
- O hero só desenha depois do `load` + `requestIdleCallback` (`apps/web/public/assets/site/hero.js:89-92`), então não compete com o LCP.
- Loja: `fetchPriority="high"` na primeira foto do produto/leilão (`item-gallery.tsx:98`, `product-gallery.tsx:79`) e nos 2 primeiros cards (`product-card.tsx:26`); LCP do produto 1,9 s no celular com AVIF de 45 KB; loja-home 2,5 s (limite "bom").
- Cronômetro (`components/auction/countdown.tsx`) atualiza só o próprio nó por `requestAnimationFrame`, sem re-renderizar a tela: bom para INP.
- Loja com CLS 0 (home e produto), imagens do produto com `width`/`height`.

## Achados

### [High] CLS 0,301 da home (desktop) vem do hero animado por JS depois do load. É regressão em relação à D-62
- Evidência: medi 2 deslocamentos, ambos depois do `load` (t=303 ms e t=496 ms), valor 0,019 + 0,289 = 0,308 (bate com o 0,301 do lab):
  - `DIV.hc-scene`: retângulo 80,589 1190x287 -> 80,522 1190x418 -> 80,512 1190x428. A cena nasce com `top: var(--hc-scene-top, 62%); height: var(--hc-scene-h, 38%)` (`assets/site/hero.css:86`) e `hero.js:151` (`measure()`) troca por pixels medidos (`hero.style.setProperty('--hc-scene-top', ...)`, `--hc-scene-h`). Um segundo `measure()` (resize/fontes/layout) move de novo 10 px.
  - `DIV.hc-tip__cen` (balões de fala dos leilões): saem de 69,486 22x36 e vão para 131,641 262x36, 0,464 193x48 e 1025,620 172x36. Os balões são criados vazios (`hero.js:271-274`, `<div class="hc-tip__cen"><div class="hc-tip__box"></div></div>`) e recebem o texto depois (`hero.js:343`); com `width: max-content` + `translateX(-50%)` (`hero.css:130`) a largura passa de 22 px para 262 px, e o Chromium conta isso como deslocamento. Este é o maior (0,289).
  - Celular: lab 0,013; na minha medição em 412x823 deu 0,068 (0,004 em `hc-scene` + 0,064 em 2 `hc-tip__cen`), ou seja, o mesmo mecanismo, só varia com a altura da janela e o tamanho da cena. A 0,013 do lab está bem abaixo do limite, mas o risco existe no celular também.
- Regressão? Sim, provavelmente. D-62 (`specs/10-decisoes.md:110`) registra desktop 100 no Lighthouse; com CLS 0,301 o Lighthouse desktop perde ~25 pontos (CLS pesa 25%), então o 100 não se sustenta. O desenho do hero em canvas/JS foi reescrito depois (hero.js/hero.css com `.hc-*`), sem refazer o Lighthouse. Não consegui provar a ordem dos commits (só há 1), então é inferência pelo código e pelo número.
- Por que importa: CLS > 0,25 é "ruim" e o CLS entra no 75º percentil de visitas reais. A cena é decorativa e fica abaixo do texto, mas a página inteira nota 0,30 porque os balões "saltam" uma área grande da janela (impact fraction alta).
- Correção recomendada:
  1. Em `hero.css`: reservar o espaço da cena antes do JS, com altura que não dependa da medição (`min-height`/`aspect-ratio` ou `--hc-scene-top/--hc-scene-h` calculados em CSS com `clamp()`/`vh`). Hoje o padrão `62%/38%` difere do medido (287 px vs 418 px no desktop).
  2. Em `hero.js` (`hc-tip`, ~linha 271): os balões já têm tamanho medido (`tipSize`, linha 132). Crie-os com `position:absolute; visibility:hidden` e só mostre depois de preencher; ou posicione por `transform` (que não conta como deslocamento) em vez de deixar `left` + largura mudar.
  3. Aplicar `contain: layout size` (ou `contain: strict`) em `.hc-scene`, assim o que acontece dentro não é contado como deslocamento da página, e a cena não empurra nada.
- Como saber se falhou / validar: repetir o PerformanceObserver (script no scratchpad da sessão) em 1350x940 e 412x823 e esperar soma < 0,05; Lighthouse desktop/celular e atualizar a D-62.
- Depende de / desbloqueia: nada. Não mexe em `content-visibility` (já tem `contain-intrinsic-size: auto 900px` em `site.min.css`, descartado como causa) nem em `m-enter`/`mo-js` (só opacidade/scale/clip-path, que não deslocam).

### [High] LCP do leilão (7,2 s no celular lab) é um parágrafo que só existe depois de hidratar e buscar o chat
- Evidência: o elemento `P.flex.items-center` é `<p class="flex items-center gap-2 rounded-card border ...">` com a mensagem "O chat deste leilão ficou disponível por 12 horas depois do fim." (`auction-chat.tsx:59-62`, ramo `chat.loaded && access?.reason === "expired"`). O leilão de teste está encerrado. `curl` do HTML do servidor: 0 ocorrências do texto, ou seja, não vem no SSR. `loaded` só vira `true` depois de `useChat` fazer `fetch(`${base}/chat/${auctionSlug}`)` num `useEffect` (`use-chat.ts` ~linha 44-50, `auction-chat.tsx:16`). Na minha medição sem throttle: H1 pinta aos 492 ms, o `P` aos 716 ms (candidato final de LCP, 11.729 px² contra 6.496 do H1). Com CPU 4x + rede lenta + dev mode (hidratação de 800 KB de JS sem minificar) vira 7,2 s.
- Cadeia: HTML (TTFB ~150 ms, `connection()` força render dinâmico, `page.tsx:23`) -> JS de dev -> hidratação do `Auditorium` -> `useEffect` -> fetch `/chat` (outro round-trip) -> `setLoaded` -> pinta o `P`. O parágrafo é maior que o título, por isso vira LCP.
- Por que importa: o LCP real de produção será bem menor que 7,2 s (JS minificado, sem HMR), mas a estrutura "conteúdo grande depende de fetch no cliente" permanece; o LCP real = hidratação + 1 requisição. Para leilão aberto o LCP provavelmente será o cartão do item (foto), ver abaixo.
- Correção recomendada: para leilão encerrado, decidir o aviso de chat expirado no servidor (a página já tem `data.auction.status === "finished"` e `ends_at`; o prazo de 12 h é regra de domínio conhecida) e renderizar o `<p>` no SSR em `auditorium.tsx`/`auction-chat.tsx`, sem esperar `chat.loaded`; ou reservar o espaço com altura fixa (esqueleto) para não deslocar. Alternativamente, tornar o bloco menos dominante (texto menor/sem caixa) para que o LCP volte a ser o `H1`/foto, que já vêm no HTML.
- Como saber se falhou / validar: `curl` da página encerrada deve conter o texto; no Playwright, o LCP deve ser a foto/`H1` e < 2,5 s no celular com build de produção.
- Depende de / desbloqueia: precisa de `npm run build && start` para medir o valor real (não rodei build, regra do briefing).

### [Medium] CLS 0,036 no leilão: rodapé pula (0 -> 125 px) e o chat entra empurrando
- Evidência (412x823): `FOOTER.mt-8 border-t ...` 0,007 (774 -> 0,0,0,0, desaparece) e 0,032 (0,0,0,0 -> 0,698 412x125, reaparece). O fallback de Suspense é `h-[36rem] animate-pulse` (`page.tsx:20`) e a página real tem outra altura, então o rodapé do layout `[slug]` sobe/desce quando o conteúdo dinâmico entra. Lab: 0,036 (bom, < 0,1), mas é um deslocamento real.
- Por que importa: dentro do limite hoje; piora com leilão ao vivo (mais blocos: chat, destaques, barra de lance).
- Correção: `min-h` do fallback igual à altura típica do auditório no celular/desktop, ou esconder o rodapé até o conteúdo dinâmico chegar (`page.tsx:20`).
- Validar: observer de `layout-shift` na página ao vivo e encerrada.

### [Medium] Banner de abertura da loja é o LCP sem prioridade, sem tamanho e sem srcset
- Evidência: `banner-carousel.tsx:41-47`: `<img loading="eager">` (sem `fetchPriority="high"`, sem `width`/`height`, sem `srcset`/`sizes`) dentro de `<picture>` com `<source media="(min-width: 768px)">`. No HTML da loja: `<img src=".../banners/01m6yee3s4g4v1bxjxqw8kv3p2.webp" alt="Em breve" loading="eager" class="aspect-[4/5] w-full ...">`. É o LCP da loja (2,47 s celular, 468 ms desktop). O arquivo servido é WebP 1080x439, 43 KB (sem AVIF); o slot do celular é 4:5 (`image_mobile`, a API redimensiona para 1080x1350 em `BannerController.php:50`; o arquivo de teste parece ser de proporção diferente, possivelmente dado de seed, não confirmei). O espaço em si não desloca (CSS `aspect-[4/5]`), por isso CLS 0.
- Por que importa: sem `fetchpriority="high"` o navegador descobre a imagem cedo (está no HTML), mas ela compete com logo (preload) e fontes; o LCP de 2,5 s no celular lab está no limite.
- Correção: `fetchPriority={index === 0 ? "high" : undefined}` e `decoding` em `banner-carousel.tsx:41`; gerar AVIF além de WebP e usar `<source type="image/avif">` (a API já faz isso para produtos: `-zoom.avif`); `width`/`height` reais; para imagens de 1080 px no celular, oferecer também uma versão ~720 px com `srcset`/`sizes="100vw"`.
- Validar: Lighthouse "LCP request discovery" e subpartes do LCP; LCP loja-home < 2,0 s celular.

### [Medium] Cards de produto: dois `fetchPriority="high"` simultâneos disputam o LCP
- Evidência: `curl` da loja mostra `fetchPriority="high"` nos 2 primeiros cards (Macbook, iPhone), que ficam abaixo do banner. Imagens `-card.webp` de 8 KB, então o custo é pequeno, mas o `high` do banner (se aplicado) e os dois dos cards brigam.
- Correção: prioridade alta só para o que é LCP (banner no topo; produto/leilão); cards com `loading="eager"` sem `high`, ou só no 1º quando não há banner.
- Validar: ordem de requests no waterfall.

### [Medium] Home: `peeps-sprite.webp` de 132 KB baixa pelo `fetch` no começo (e é só decoração)
- Evidência: `perf-lab.json` home: `fetch` 130 KB, maior transferência (132.366 B), mais que qualquer imagem; celular: 258 KB de imagens + 130 KB de fetch. É baixado em `decodeSheet()` (`hero.js`) depois do load, então não atrasa o LCP (1,2 s no celular), mas disputa banda com `photo-f76601145-800.webp` (74 KB) e `modelo-electronics.webp` (53 KB) abaixo da dobra.
- Correção: conferir `loading="lazy"` nas imagens abaixo da dobra (as de `content-visibility:auto` só carregam perto da tela se forem lazy) e iniciar o sprite só com o hero visível (já está previsto na D-62: "só anima com o hero na tela"). Impacto baixo.
- Validar: soma de bytes antes do `load` no celular.

### [Medium] INP: riscos no auditório (única página realmente interativa da loja)
- Evidência (leitura de código, sem medir):
  - `auditorium.tsx` tem 1.253 linhas num só componente `"use client"` com `useReducer` de estado global do leilão (`auditorium-state.ts`): cada evento de lance/WebSocket recria `items` e re-renderiza o auditório inteiro (header, galeria, lista de itens, chat, barra de lance). Em leilão com muitos itens/lances por segundo, cada render é uma tarefa longa em potencial e o clique em "Dar lance" cai no meio.
  - Já está bem tratado: cronômetro fora do React (`countdown.tsx`), polling de 5 s/30 s (`auditorium.tsx:210`), `ClosingCall` a 100 ms (`closing-call.tsx:41`, só no encerramento).
  - TBT lab da loja (398-492 ms, 5 tarefas longas) é de `next dev` (React dev build 182 KB, devtools 255 KB, client 199 KB, só esses 3 arquivos = 637 KB de 863 KB). Não vale como medida de produção.
- Estimativa de produção (sem build): remove-se devtools (255 KB) e o build de dev do React; os 863 KB de JS devem cair para algo na faixa de 150 a 250 KB comprimidos (React 19 + Next client ≈ 70-90 KB gzip, mais o chunk da app de ~51 KB e o `realtime-contract`/Echo/pusher no auditório). É uma estimativa pelo código; precisa de `next build` para confirmar.
- Correção recomendada: dividir `Auditorium` em ilhas com `memo` (galeria, lista de itens, chat, barra de lance) e passar só os dados de cada uma; carregar o WebSocket/chat e `ChatPanel` com `next/dynamic` só quando o leilão está ao vivo ou o usuário abre o chat; no `reducer`, não recriar `items` quando o evento só mexe em `recentBids`.
- Validar: Chrome DevTools Performance / `web-vitals` (INP) em leilão ao vivo com build de produção, clicando "Dar lance" durante rajada de eventos; meta INP < 200 ms no 75º percentil.

### [Low] Home: dois `setTimeout` e classes de entrada ficam no `<head>` (inofensivo)
- Evidência: `index.html:24-25` adiciona `m-enter` e `mo-js` e remove/segue com `setTimeout` de 700 ms e 2,5 s. Só afetam opacidade, `scale` e `clip-path` do hero (`site.min.css`), que não geram deslocamento. O H1 aparece direto (D-62). Conclusão: não são causa do CLS.
- Correção: nenhuma necessária.

### [Info] Imagens da loja (localhost:8000)
- Formato: produto usa AVIF com fallback WebP (`<picture>`), thumbs/card em WebP (8 KB). Banner só WebP (ver achado acima). Servidor local entrega `Content-Type` correto; não verifiquei `Cache-Control`/`ETag` (a resposta de HEAD não trouxe cabeçalho de cache). Em produção, servir `/storage` por CDN com `Cache-Control: public, max-age=31536000, immutable` (nomes têm hash/ULID).
- A loja usa `<img>` simples e não `next/image` (`next.config.ts` sem `images`); por isso não há redimensionamento nem `sizes` automático; a API gera as variantes (`-card`, `-zoom`, `thumb`). Falta `srcset`/`sizes` nos cards (`product-card.tsx`) para telas de 1x/2x. Impacto baixo porque os cards já são 8 KB.

## Não consegui verificar
- Lighthouse real (bloqueado) e CrUX (domínio fora do ar); INP real; build de produção da loja.
- Se a regressão do CLS da home é posterior ao 100 da D-62 (histórico git tem 1 commit).
- Cache headers de `/storage` e dos assets da home em produção.
- Render sem sandbox: não usei o `render_page.py`; o Playwright do runtime foi lançado com o padrão (sandbox ativo, sem erro).
