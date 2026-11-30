# Imagens
Nota: 78/100 (formatos e dimensões bem resolvidos; perdas em alt das capturas de conteúdo, OG da plataforma e URL das imagens da loja)

## O que funciona
- Home: todas as fotos em WebP com `srcset` (500/960/1280) e `sizes`, `width`/`height` declarados (sem CLS por imagem), `decoding="async"` e carregamento sob demanda. Maior arquivo: 148 KB (`photo-f137337566-1280.webp`).
- Home: as 42 imagens têm atributo `alt`; as fotos de ambiente são decorativas e usam `alt=""` corretamente.
- Loja: imagens de produto em AVIF/WebP via `<picture>`, `alt` com o nome do produto ("Omega Speedmaster Professional, foto 1 de 1"), `fetchpriority="high"` nas duas primeiras do grid e na foto principal do produto, `loading="lazy"` no resto.
- Produto: `og:image` e `twitter:image` próprios por produto (`-card.webp`).

## Achados

### [Medium] Capturas dos 3 modelos de loja com `alt=""`
- Evidência: `apps/web/public/index.html:504-506`, `modelo-watches.webp`, `modelo-fashion.webp`, `modelo-electronics.webp` com `alt=""`.
- Por que importa: elas são conteúdo (mostram como fica a loja do lojista), não enfeite. Sem `alt`, não entram na busca de imagens nem são descritas por leitores de tela e agentes.
- Correção: `alt="Loja modelo Relógios do Dole Leilão: vitrine com banner, categorias e produtos em leilão"` (e equivalentes para Moda e Eletrônicos).
- Como validar: `grep -n 'modelo-' apps/web/public/index.html` mostra `alt` não vazio.
- Depende de / desbloqueia: nada.

### [Medium] `og:image` da home relativo, sem `og:url` nem dimensões
- Evidência: `<meta property="og:image" content="/share.jpg">` em `apps/web/public/index.html`; sem `og:url`, `og:image:width/height/alt`. `share.jpg` tem 1440×900 (1,6:1).
- Por que importa: o protocolo Open Graph exige URL absoluta; WhatsApp, Facebook e LinkedIn podem não mostrar a imagem com URL relativa. A proporção recomendada é 1,91:1 (1200×630); 1,6:1 é cortada em cima e embaixo.
- Correção: `content="https://doleleilao.com.br/share.jpg"`, `og:url`, `og:image:width=1200`, `og:image:height=630`, `og:image:alt`; exportar `share.jpg` em 1200×630.
- Como validar: depurador de compartilhamento do Facebook/LinkedIn depois do domínio no ar.
- Depende de: domínio no ar (registrar como "antes do lançamento").

### [Medium] Páginas da loja sem `og:image` (home da loja, leilão, categoria) e plataforma (`/cadastro`) sem OG nenhum
- Evidência: `raw/pages-summary.json`: `og` vazio em `loja-home`, `loja-leilao`, `loja-categoria`, `plataforma-cadastro`.
- Por que importa: o tráfego das lojas vem de links compartilhados no Instagram e no WhatsApp. Link de leilão sem imagem e sem título próprio rende muito menos clique.
- Correção: em `generateMetadata` de `[slug]/layout.tsx` (padrão da loja: logo ou banner), `[slug]/leilao/[leilao]/page.tsx` (capa do leilão ou foto do primeiro item) e `[slug]/categoria/[categoria]/page.tsx`.
- Como validar: `curl -s localhost:3000/relojoaria-demo/leilao/colecao-novembro | grep og:image`.

### [High, antes do lançamento] Imagens da loja servidas do host da API (`localhost:8000/storage/...`)
- Evidência: todas as imagens de loja e o `og:image` do produto apontam para `http://localhost:8000/storage/lojas/<ulid>/...`.
- Por que importa: em produção esse host precisa ser público, com HTTPS, cache longo e sem bloqueio no robots. Se a API ficar num subdomínio com `Disallow` ou sem HTTPS, as imagens somem do Google Imagens e do preview de link.
- Correção: definir a URL pública do storage (ex.: `https://cdn.doleleilao.com.br` ou `https://api.doleleilao.com.br/storage`) por variável de ambiente, com `Cache-Control: public, max-age=31536000, immutable` (os nomes já são ULIDs, então podem ser imutáveis).
- Como validar: em staging, `curl -I` numa imagem mostra 200, HTTPS e cache longo; robots.txt do host das imagens não bloqueia `/storage`.

### [Low] Imagens da loja sem `width`/`height`
- Evidência: `<img>` do grid e da logo sem atributos de dimensão (`raw/loja-home.rendered.html`).
- Por que importa: hoje o CLS é 0 porque o CSS reserva o espaço (`aspect-[4/5]`, `aspect-square`). Se o CSS falhar ou mudar, há deslocamento. Atributos explícitos são uma garantia barata.
- Correção: passar `width`/`height` conhecidos pelos tamanhos gerados (`-card`, `-zoom`, `-thumb`).

### [Info] Fotos da home carregadas por `data-src` via JavaScript
- Evidência: `apps/web/public/index.html:318-320` usa `data-src`/`data-srcset`.
- Por que importa: o Googlebot renderiza JS e vê as fotos; outros rastreadores não. Como as fotos são decorativas (`alt=""`), o impacto em SEO é nulo. Só seria problema se virassem conteúdo.
