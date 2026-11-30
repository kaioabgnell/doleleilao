# Dados estruturados (Schema.org JSON-LD)
Nota: 40/100 (a home tem um grafo válido e coerente, mas com o `offers` perto de ficar falso e sem elegibilidade a rich result; as 9 páginas indexáveis da vitrine, onde estão os produtos, não têm JSON-LD nenhum).

Escopo: `apps/web/public/index.html:30-45`, `/privacidade` (`raw/privacidade.rendered.html`, `apps/web/src/app/privacidade/page.tsx`), `/credits.html` e as vitrines em `apps/web/src/app/[slug]/`. Data da auditoria: 30/11/2026.

## O que funciona
- Home: um único bloco `application/ld+json` com `@context` `https://schema.org` e `@graph` (Organization, WebSite, SoftwareApplication, FAQPage). O JSON faz parse sem erro (conferido com `json.loads` sobre o HTML).
- Todas as URLs são absolutas, em `https://doleleilao.com.br`, e o `@id` de Organization (`#organizacao`) e WebSite (`#site`) é referenciado por `publisher` nos outros nós. Domínio consistente com o `SITE_URL` padrão (`apps/web/src/lib/site-url.ts`) e com o canonical comentado (`index.html:19`).
- `logo` existe e é 512x512 PNG (`public/brand/dole-leilao-512.png`), acima do mínimo de 112 px do Google. `inLanguage: pt-BR` no WebSite.
- As 8 perguntas e respostas do FAQPage são idênticas, caractere a caractere, ao texto visível (`index.html:601-608`; comparei por script). Requisito de conteúdo visível cumprido.
- Nenhum tipo descontinuado (HowTo, SpecialAnnouncement etc.) em uso.
- `/privacidade`: nenhum JSON-LD, e nada quebrado.
- Validação do plugin: o único validador local é `schema_ecommerce_validate.py` (só para Product). Rodei contra o grafo da home: "FAIL, missing-product", esperado, porque a home é SaaS e não tem Product (não é defeito). Rodei contra o Product que proponho abaixo: PASS, 0 crítico, 0 alto, 3 médios (política de devolução, frete e MemberProgram, que não se aplicam a leilão sem logística na plataforma; ver achado sobre merchant listing).

## Achados

### [High] Vitrines sem nenhum JSON-LD (loja, produto, leilão, categoria, lista de leilões)
- Evidência: `raw/pages-summary.json`: `jsonld_types: []` em loja-home, loja-leiloes, loja-leilao, loja-produto, loja-categoria. `grep ld+json` em `apps/web/src/app/[slug]/**` não encontra nada; `[slug]/layout.tsx:15-23` só define `title` e `description`.
- Por que importa (primeiro princípio): é nas vitrines que está o conteúdo que o comprador pesquisa ("Omega Speedmaster", "Rolex Datejust 1985"). Sem Product, o Google só tem o HTML para entender que aquilo é um item com preço e estado (vendido ou não). O dado já chega à página pelas props, então o custo é só serializar.
- Correção recomendada: criar `apps/web/src/lib/jsonld.ts` (helper + serializador seguro, ver "Implementação") e um bloco por página, conforme a seção "Modelos propostos".
- Como saber se falhou / validar: Rich Results Test e Schema Markup Validator com a URL pública (no ar); localmente, `curl -s localhost:3000/relojoaria-demo/produto/... | grep -c ld+json` deve dar 1. Search Console, relatório de Snippets de produto.
- Depende de / desbloqueia: canonical absoluto e domínio no ar (outro achado da auditoria). Desbloqueia o snippet de produto e o breadcrumb nos resultados.

### [High] `offers` do SoftwareApplication fica falso a partir de amanhã (1º/12/2026)
- Evidência: `index.html:34`: `"offers":{"@type":"Offer","price":"0","priceCurrency":"BRL","description":"Gratuito, com todas as funcionalidades, até 30/11/2026."}`. A página mostra o plano "Lançamento R$ 0, até 30/11/2026" e "A partir de 1º/12/2026: 2,5% a 7,5% por item" (`index.html:524-545`). Hoje é 30/11/2026.
- Por que importa: dado estruturado precisa refletir o que o usuário vê. Daqui a algumas horas o JSON-LD afirma gratuidade com prazo vencido. O Google trata preço de dados estruturados divergente da página como violação das diretrizes (conteúdo enganoso), e o `description` com data vencida fica pior que a ausência dele.
- Correção recomendada: `index.html:34`. O que continua verdadeiro depois do prazo é "sem mensalidade e sem custo para criar a loja". Trocar por `"offers":{"@type":"Offer","price":"0","priceCurrency":"BRL","url":"https://doleleilao.com.br/#precos","availability":"https://schema.org/InStock","description":"Sem mensalidade e sem custo para criar a loja. Taxa de 2,5% a 7,5% só sobre o item arrematado."}`. A decisão de prazo/promoção é do usuário (D-61/D-62 e specs de preço); se a promoção for prorrogada, o texto visível e este bloco mudam juntos. Mantenha `price: "0"` só enquanto a página continuar afirmando "Mensalidade R$ 0".
- Como saber se falhou / validar: comparar `offers.description` com `#precos` a cada mudança de preço (teste simples no CI: o texto das taxas aparece nos dois lugares).
- Depende de / desbloqueia: decisão do usuário sobre o fim do período grátis.

### [Medium] SoftwareApplication não é elegível a rich result e está sem `@id`
- Evidência: `index.html:34`: sem `@id`, sem `aggregateRating`/`review`, sem `image`.
- Por que importa: o rich result de app de software do Google exige `name`, `offers.price` e uma avaliação (`aggregateRating` ou `review`). Sem avaliação o nó só serve como contexto semântico. Inventar avaliação é proibido, e D-48 já decidiu "sem prova social por enquanto" (decisão do usuário), então não é para adicionar agora.
- Correção recomendada: adicionar `"@id":"https://doleleilao.com.br/#software"` e `"image":"https://doleleilao.com.br/share.jpg"` (1440x900, existe). Opcional: `"featureList"` com os itens visíveis (auditório, lance automático, chat). Não adicionar `aggregateRating` sem avaliações reais.
- Como saber se falhou / validar: Schema Markup Validator sem avisos de `@id` ausente.
- Depende de / desbloqueia: D-48 (prova social) para a elegibilidade futura.

### [Medium] FAQ do JSON-LD com datas que vencem hoje
- Evidência: `index.html:36-37`: "Até 30/11/2026 todas as funcionalidades são gratuitas" e "Como funciona a taxa a partir de 1º/12/2026?". O texto visível é igual (`index.html:601-602`).
- Por que importa: depois de hoje a primeira resposta descreve passado como presente. É o mesmo problema de conteúdo do achado de preço, só que a página já é igual ao JSON-LD, então basta atualizar os dois juntos.
- Correção recomendada: ao decidir o novo texto de preço, editar as duas ocorrências (visível e JSON-LD) na mesma mudança.
- Como saber se falhou / validar: o script de comparação que usei (nome/texto de cada Question vs `.faq__item`) deve continuar dando 8/8.
- Depende de / desbloqueia: o achado de `offers`.

### [Info] FAQPage existe na home
- Evidência: `index.html:35-44`, 8 perguntas.
- Por que importa: o Google aposentou o rich result de FAQ para todos os sites em 07/05/2026. Não há ganho de SERP. Está válido e coerente com o texto visível; não recomendo remover nem ampliar. Eventual benefício em respostas de IA não é confirmado.
- Correção recomendada: nenhuma.
- Como saber se falhou / validar: n/a.
- Depende de / desbloqueia: n/a.

### [Medium] Organization da home enxuta (sem `sameAs`, `description`, contato) e URL do domínio fixa no HTML estático
- Evidência: `index.html:32`: só `name`, `url`, `logo`. A home é HTML estático, então `https://doleleilao.com.br` está escrito à mão em 8 lugares do bloco (não usa `SITE_URL`).
- Por que importa: `sameAs` (perfis oficiais) e `description` ajudam o Google a ligar a entidade da marca ao Instagram e a outros perfis; é recomendado, não obrigatório. Sem `sameAs` não há como ligar, e hoje o site não lista perfis nem contato (D-48 "sem contatos por enquanto": decisão do usuário, não reabrir). Quanto ao domínio: se o lançamento usar outro host (ou `www`), os `@id` e `url` ficam errados em silêncio.
- Correção recomendada: quando o perfil do Dole Leilão existir e a decisão D-48 permitir, acrescentar `"sameAs":["https://www.instagram.com/<perfil real>"]` e `"description"`. Antes do lançamento, confirmar o host final e fazer busca e troca no bloco (ou gerar o arquivo no build a partir de `NEXT_PUBLIC_SITE_URL`). Não usar placeholder.
- Como saber se falhou / validar: `grep -o 'https://doleleilao.com.br' public/index.html | wc -l` bate com o host final; depois do lançamento, `site:`/Rich Results Test mostra os mesmos `@id`.
- Depende de / desbloqueia: domínio no ar e D-48. Classificar como "antes do lançamento", não como falha do código.

### [Low] `credits.html` duplica Organization e WebSite com os mesmos `@id` da home
- Evidência: `public/credits.html:26-31`, mesmo `@id` `#organizacao` e `#site`; a página é `noindex, follow` (`credits.html:21`).
- Por que importa: sem efeito prático por ser noindex, mas duas páginas definindo a mesma entidade por cópia vira divergência no primeiro dia em que uma for editada.
- Correção recomendada: remover o bloco de `credits.html` (a página não precisa dele) ou deixá-lo e lembrar de mantê-lo igual. Baixa prioridade.
- Como saber se falhou / validar: diff entre os dois blocos.
- Depende de / desbloqueia: nada.

### [Low] `/privacidade` sem JSON-LD (aceitável)
- Evidência: `raw/privacidade.rendered.html` sem `ld+json`; `apps/web/src/app/privacidade/page.tsx`.
- Por que importa: página legal não tem rich result. Um BreadcrumbList não traz ganho (é um nível só). Não é falha.
- Correção recomendada: nenhuma obrigatória. Se quiser, `WebPage` com `datePublished`/`dateModified` a partir de `PRIVACY_POLICY_UPDATED_AT`; benefício mínimo.
- Como saber se falhou / validar: n/a.
- Depende de / desbloqueia: nada.

### [Info] Dados que o JSON-LD da loja aponta para `localhost` no ambiente local
- Evidência: a API devolve `store_url: "http://localhost:3000/relojoaria-demo"` e `logo.url`/fotos em `http://localhost:8000/storage/...` (conferido com `curl localhost:8000/api/v1/storefronts/relojoaria-demo`).
- Por que importa: no JSON-LD, não use `storefront.store_url` (depende de config da API). Monte as URLs com `SITE_URL` do Next, como `sitemap.ts` faz. As imagens vêm da API: em produção precisam estar em URL pública absoluta (HTTPS), acessível ao Googlebot (`robots.txt` não pode bloquear o host de `/storage`). "Antes do lançamento".
- Correção recomendada: usar `SITE_URL` para URLs de página; imagens como vierem, conferindo o `APP_URL`/disco público de produção.
- Como saber se falhou / validar: abrir 3 URLs de imagem do JSON-LD em produção, fora de login, sem redirecionar.
- Depende de / desbloqueia: domínio no ar.

## Modelos propostos para as vitrines

Princípios de modelagem:
1. Uma entidade principal por página; as outras entram embutidas. `@id` só resolve dentro do mesmo documento para o Google, então não referencie `#loja` de outra página: embuta `{"@type":"Organization","name","url"}` como `seller`/`organizer`.
2. URLs com `SITE_URL` + slug, nunca `store_url`. Valores em centavos viram string decimal por aritmética inteira (sem float).
3. Só emitir o que a página mostra. Nada de avaliação, frete, devolução, marca ou condição que o dado não tenha (D-48).
4. Tipos escolhidos existem em schema.org; nenhum foi inventado.

Convenções nos modelos: `base = SITE_URL`, `s` = `lookup.storefront`, `slug` = slug da URL, `cents(n)` = `` `${Math.trunc(n/100)}.${String(n%100).padStart(2,"0")}` ``.

### 1. Loja (`[slug]/page.tsx`, só a home da loja)
Nó: `OnlineStore` (subtipo de Organization em schema.org; use `Store` só se a loja tiver endereço físico visível, o que o dado atual não tem) mais `WebSite`.

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "OnlineStore",
      "@id": "{base}/{slug}#loja",
      "name": "{s.display_name}",
      "url": "{base}/{slug}",
      "logo": "{s.logo.url}",
      "email": "{s.contact.email}",
      "sameAs": ["{s.contact.socials.instagram}", "{s.contact.socials.facebook}", "{s.contact.socials.tiktok}", "{s.contact.socials.youtube}", "{s.contact.socials.website}"]
    },
    {
      "@type": "WebSite",
      "@id": "{base}/{slug}#site",
      "url": "{base}/{slug}",
      "name": "{s.display_name}",
      "inLanguage": "pt-BR",
      "publisher": { "@id": "{base}/{slug}#loja" }
    }
  ]
}
```
Mapeamento: `display_name` = `PublicStorefront.display_name` (`api-types.ts:153`); `logo` só quando `s.logo.kind !== "none"` e `logo.url` não é nulo; `sameAs` = `Object.values(s.contact.socials)` filtrado (o tipo `SocialKey` é instagram/facebook/tiktok/youtube/website, `api-types.ts:67`), o Instagram entra aqui sem tratamento especial. O `sameAs` só deve conter URLs absolutas de perfil (valide o prefixo `https://`, o campo é texto livre do lojista).
Atenção a duas coisas. (a) `email` e `telephone` só se o rodapé continuar mostrando (hoje mostra: `store-footer.tsx`, WhatsApp e e-mail do demo). D-48 ("sem contatos por enquanto") vale para o site institucional; se o usuário quiser os contatos fora do markup, basta omitir. Telefone: converter `contact.whatsapp` "(11) 98765-4321" para E.164 `+5511987654321` (ou extrair de `whatsapp_url` `https://wa.me/5511987654321`). (b) Sem `aggregateRating`/`review` (D-48). Organization em si não gera rich result; o ganho é a entidade e o logo.

### 2. Produto (`[slug]/produto/[produto]/page.tsx`, componente `ProductDetail`)
Nó: `Product` + `Offer`. Com BreadcrumbList no mesmo `@graph`.

Como representar o leilão: a página do produto só recebe o `Product` (`api-types.ts:186`), sem lance atual (o lance corrente existe em `AuctionItem.current_price_cents`, só na página do leilão) e sem data de fim. O que a página mostra e o que o `Offer` deve dizer é o "Lance inicial" (`starting_price_cents`, `product-detail.tsx:80`). Então:
- `price` = `starting_price_cents`. O texto visível é "Lance inicial R$ 9.000,00", então preço estruturado e visível coincidem; descrever isso no `Offer.description` evita o leitor entender como preço fixo.
- `availability` mapeado de `product.status`: `in_auction` = `InStock`; `sold` = `SoldOut`; `available` (ainda sem leilão), `unsold`: sem `offers` (nada comprável nem lanceável; ofertar `InStock` ali seria falso); `draft` nunca é público.
- `validFrom` e `priceValidUntil`: não emitir na página do produto. A janela real é do leilão (`Auction.starts_at`, `AuctionItem.ends_at`), que o produto não carrega, e o fim do item muda com a prorrogação (`extend_by_s`). Um `priceValidUntil` errado é pior que nenhum.
- `itemCondition`: não emitir (o dado não existe; o lojista pode vender novo ou usado; não inventar).
- `brand`: o dado só existe em `product.attributes` com `name` livre ("Marca", "Fabricante", "Calibre"). Emitir `brand` só se houver atributo com nome exato "Marca" ou "Fabricante" (visto no demo: "Marca: Apple", "Fabricante: Apple"). Pode também mapear `attributes` para `additionalProperty` (`PropertyValue`), que é fiel ao que a página mostra em "Ficha técnica".

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Product",
      "@id": "{base}/{slug}/produto/{p.slug}#produto",
      "name": "{p.title}",
      "description": "{p.description}",
      "sku": "{p.id}",
      "image": ["{p.photos[status=ready, por position].zoom.webp}"],
      "category": "{p.category.name}",
      "brand": { "@type": "Brand", "name": "{atributo Marca ou Fabricante}" },
      "additionalProperty": [{ "@type": "PropertyValue", "name": "{attributes[].name}", "value": "{attributes[].value}" }],
      "url": "{base}/{slug}/produto/{p.slug}",
      "offers": {
        "@type": "Offer",
        "url": "{base}/{slug}/produto/{p.slug}",
        "price": "{cents(p.starting_price_cents)}",
        "priceCurrency": "BRL",
        "availability": "https://schema.org/InStock | https://schema.org/SoldOut",
        "description": "Lance inicial em leilão online ao vivo.",
        "seller": { "@type": "Organization", "name": "{s.display_name}", "url": "{base}/{slug}" }
      }
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Início", "item": "{base}/{slug}" },
        { "@type": "ListItem", "position": 2, "name": "{p.category.name}", "item": "{base}/{slug}/categoria/{p.category.slug}" },
        { "@type": "ListItem", "position": 3, "name": "{p.title}" }
      ]
    }
  ]
}
```
Detalhes: `description` só se `p.description` não for nulo (hoje já é cortado em 160 caracteres nos metadados; no JSON-LD use inteiro, mas sem HTML). `image` ordena por `position` e filtra `status === "ready"` com `zoom.webp` (mesmo filtro de `product-detail.tsx:112`); se vazio, omitir `image` (o Google exige imagem para snippet de produto). Se `p.category` for nulo, remover o item 2 do breadcrumb e renumerar. O último item do breadcrumb sem `item` é aceito (é a página atual).
Exemplo real (omega-speedmaster-professional, `status: sold`, lance inicial R$ 9.000,00): `price "9000.00"`, `availability SoldOut`, `category "Relógio Luxo"`. O validador do plugin passou esse formato (0 crítico, 0 alto).

O que o Google aceita aqui (não verifiquei contra a documentação atual dentro desta auditoria; confirme no Rich Results Test e nas políticas antes de investir):
- Snippet de produto (Product com `offers`, imagem, nome): é markup de página e não precisa de conta no Merchant Center. Este é o alvo realista.
- Listagem de comerciante (merchant listing, com feed ou markup de loja) pressupõe produto comprável por um preço. Leilão com lance inicial que sobe não é isso. Tratar como fora de escopo até validar a política de Merchant Center para leilões; os avisos do plugin (devolução, frete, MemberProgram) são só desse caso e podem ser ignorados.

### 3. Leilão (`[slug]/leilao/[leilao]/page.tsx`)
Escolha: `Event` (modo online) para o pregão agendado ou ao vivo, mais `ItemList` com os itens, mais BreadcrumbList. Justificativa: um leilão ao vivo é um evento com hora marcada em que as pessoas entram para participar (o auditório); `Event` é o tipo de schema.org para isso e o rich result de eventos do Google aceita eventos online. `ItemList` sozinho descreveria só o catálogo e perderia a hora. Ressalva: o Google pode não mostrar rich result de Event para um leilão (a documentação de Event pede conteúdo de evento de verdade; não confirmei se leilão online se enquadra). O custo de emitir é baixo e o markup é fiel, mas não prometa rich result. `Offer` em vez de dados de lance: entrar é grátis (visível: "100% gratuito para participar", cadastro com CPF).

Estados (`auction.status`, `api-types.ts:248`): `scheduled` e `live` = Event normal; `finished` = Event com `endDate` real; `cancelled` = `eventStatus EventCancelled`; `draft` nunca é público.

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Event",
      "@id": "{base}/{slug}/leilao/{a.slug}#evento",
      "name": "{a.name}",
      "description": "{a.description}",
      "url": "{base}/{slug}/leilao/{a.slug}",
      "startDate": "{a.starts_at}",
      "endDate": "{a.finished_at}",
      "eventStatus": "https://schema.org/EventScheduled",
      "eventAttendanceMode": "https://schema.org/OnlineEventAttendanceMode",
      "location": { "@type": "VirtualLocation", "url": "{base}/{slug}/leilao/{a.slug}" },
      "image": ["{a.cover.card.webp}"],
      "organizer": { "@type": "Organization", "name": "{s.display_name}", "url": "{base}/{slug}" },
      "offers": { "@type": "Offer", "url": "{base}/{slug}/leilao/{a.slug}", "price": "0", "priceCurrency": "BRL", "availability": "https://schema.org/InStock" }
    },
    {
      "@type": "ItemList",
      "name": "Itens de {a.name}",
      "numberOfItems": "{a.items_count}",
      "itemListElement": [
        { "@type": "ListItem", "position": "{item.position}", "item": { "@type": "Product", "name": "{item.title}", "url": "{base}/{slug}/produto/{item.product.slug}", "image": "{item.product.photos[0].card.webp}" } }
      ]
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Início", "item": "{base}/{slug}" },
        { "@type": "ListItem", "position": 2, "name": "Leilões", "item": "{base}/{slug}/leiloes" },
        { "@type": "ListItem", "position": 3, "name": "{a.name}" }
      ]
    }
  ]
}
```
Mapeamento: `a = data.auction` (`getAuction`, `page.tsx` do leilão linha ~30). `starts_at` é UTC ISO 8601 (CLAUDE.md: datas em UTC); se vier sem offset, acrescentar `Z`. `endDate` só quando `a.finished_at` existe (em `scheduled`/`live` o fim é desconhecido: omitir, é recomendado e não obrigatório). `eventStatus`: `cancelled` = `EventCancelled`, senão `EventScheduled`. `image` = `a.cover.card.webp` (pode ser nulo, omitir). Itens: `a.items` (`AuctionItem[]`, pode estar ausente: `items ?? []`), pule os com `product === null`. Em `a.items_count` use o número, não string.
Decisão deliberada: os itens do `ItemList` não levam `Offer`. A página é renderizada por requisição (`await connection()`) e o lance atual muda ao vivo pela ilha `Auditorium`; um preço no JSON-LD ficaria divergente do que o cliente atualiza, e o preço canônico fica no Product da página do produto. `ItemList` aqui é semântica de relação (leilão contém itens), sem rich result próprio no Google (carrossel só para tipos específicos). Valor baixo, custo baixo.
Ordem de prioridade: Product e BreadcrumbList primeiro; Event depois; ItemList por último.

### 4. Categoria (`[slug]/categoria/[categoria]/page.tsx`)
Nó: `CollectionPage` com `mainEntity` `ItemList` (produtos da página) e BreadcrumbList. A página já mostra o breadcrumb "Início / {categoria}" (`categoria/[categoria]/page.tsx:41-43`), então o BreadcrumbList é fiel ao visível.

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": "{base}/{slug}/categoria/{c.slug}#pagina",
      "url": "{base}/{slug}/categoria/{c.slug}",
      "name": "{products.category.name}",
      "inLanguage": "pt-BR",
      "isPartOf": { "@type": "WebSite", "name": "{s.display_name}", "url": "{base}/{slug}" },
      "mainEntity": {
        "@type": "ItemList",
        "numberOfItems": "{products.total}",
        "itemListElement": [
          { "@type": "ListItem", "position": "{i+1}", "url": "{base}/{slug}/produto/{products.data[i].slug}", "name": "{products.data[i].title}" }
        ]
      }
    },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Início", "item": "{base}/{slug}" },
        { "@type": "ListItem", "position": 2, "name": "{products.category.name}" }
      ]
    }
  ]
}
```
Mapeamento: `products` é o `ProductPage` (`api-types.ts:204`): `category.name`, `total`, `data[]`. Em `?pagina=N` o `ItemList` lista só os itens da página; `position` pode ser relativo à página (a API não devolve o tamanho de página, então um deslocamento global exigiria um novo campo; não vale). Rich result: nenhum (CollectionPage/ItemList não têm); serve de contexto. Se preferir o mínimo, mantenha só o BreadcrumbList e omita o `ItemList`.

### 5. Lista de leilões (`[slug]/leiloes/page.tsx`)
`CollectionPage` simples + BreadcrumbList (Início > Leilões). `ItemList` com `upcoming` e `finished` (`Auction[]`): `url` = `{base}/{slug}/leilao/{a.slug}`, `name` = `a.name`. Mesmo regime do item 4: sem rich result, baixo valor, só o BreadcrumbList é o que mais compensa.

### 6. Home da loja: breadcrumb
Não emitir BreadcrumbList na home da loja (é a raiz). Já tem o grafo do item 1.

### 7. Páginas sem JSON-LD de propósito
`/{slug}/quero-leiloar`, `/termos`, `/entrar`, `/cadastro`, `/minha-conta/*`: formulário, texto legal ou área logada; sem ganho (e `entrar`/`cadastro` não devem ser indexadas; checar `robots` em outro achado).

## Implementação (arquivos a criar ou editar; nada foi alterado nesta auditoria)
- `apps/web/src/lib/jsonld.ts` (novo): `jsonLdScript(obj)` que devolve `<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj).replace(/</g, "\\u003c") }} />`. O `replace` é obrigatório: título de produto, descrição e nome de loja são texto livre de lojista, e `</script>` dentro do JSON abriria XSS. Siga `apps/web/AGENTS.md` e `node_modules/next/dist/docs/` (guia de JSON-LD do Next 16) para o formato do componente.
- Helpers `centsToDecimal`, `storeNode(s)`, `breadcrumb(items)` no mesmo arquivo, para as 5 páginas não repetirem.
- Emitir o script dentro do componente async de cada página (onde os dados já existem: `ProductDetail`, `AuctionContent`, `Category`, `StoreHome`, `AuctionsPageContent`), não no layout, para o JSON-LD sair no HTML da própria página. Com Cache Components, os dados vêm de funções com `"use cache"` e os ganhos de dados "fresh" (leilão) continuam dinâmicos.
- Teste: um teste unitário que gera o JSON-LD a partir de fixtures de `Product` (status `sold`, `in_auction`, `available`, sem foto, sem categoria) e confere `availability`, ausência de `offers` em `available`, e que `</script>` no título é escapado.
- `SITE_URL` para todas as URLs de página (`apps/web/src/lib/site-url.ts`).

## Limites desta verificação
- Não há URL pública, então Rich Results Test e Schema Markup Validator do Google não foram usados. Apenas parse JSON e o validador local do plugin (só Product).
- Não verifiquei na documentação oficial atual do Google (a regra de elegibilidade de Event para leilão online, nem a política de Merchant Center para leilões); estão marcados como "confirmar".
- Não conferi se `ProductDetailLayout` mostra um breadcrumb visível (o da categoria mostra). O BreadcrumbList do Product deve refletir um caminho que o usuário consiga seguir; se a página não tiver breadcrumb visível, é aceitável mesmo assim, mas o ideal é acrescentar um.
- Todos os produtos do demo estão `sold`; os ramos `in_auction`/`available` do mapeamento de `availability` não foram vistos em dados reais.
