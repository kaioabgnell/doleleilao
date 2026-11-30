# Sitemap e arquitetura de URLs
Nota: 35/100 (o XML atual é válido e coerente com o robots, mas cobre 3 URLs: nenhuma vitrine de loja, produto, leilão ou categoria, que é onde está o tráfego B2C; sem `lastmod`; sem fonte de dados na API para gerar o resto).

## O que funciona
- `curl localhost:3000/sitemap.xml` devolve XML bem formado (`urlset` com namespace sitemaps.org/0.9), 3 `<url>`, todos com `<loc>` absoluta. Sem duplicatas, sem URL de outro host, bem abaixo de 50 mil URLs / 50 MB.
- `robots.ts:6` aponta para `${SITE_URL}/sitemap.xml`; `site-url.ts` usa `NEXT_PUBLIC_SITE_URL` (localhost em dev, `https://doleleilao.com.br` por padrão). Domínio de produção sai certo sem mudar código.
- Áreas privadas coerentes: `/painel` está em `Disallow` e com `robots: {index:false}` (`painel/layout.tsx:13`); `/{slug}/minha-conta/*`, `/{slug}/entrar`, `/{slug}/cadastro`, `/{slug}/esqueci-senha`, `/{slug}/redefinir-senha` são `noindex` e nenhuma está no sitemap. `/credits.html` é `noindex`.
- Os `Disallow` não bloqueiam páginas que precisam ser rastreadas para o `noindex` valer (as páginas `noindex` da loja não estão no robots, o que é o correto).
- Loja inexistente responde 404 de verdade (`/loja-inexistente-xyz` = 404) e loja com endereço antigo faz 301 (`PublicStorefrontController::show`, RF-A06). O sitemap só precisa listar o slug atual.

## Achados

### [High] Sitemap não lista nenhuma página de loja
- Evidência: `apps/web/src/app/sitemap.ts:4-10` retorna só `/`, `/cadastro`, `/privacidade`. `curl localhost:3000/sitemap.xml` confirma. `curl localhost:3000/sitemap/0.xml` = 404 (não há `generateSitemaps`).
- Por que importa (primeiro princípio): o sitemap é a lista que o dono do site entrega ao buscador dizendo "estas são as URLs que valem". Numa plataforma multi-loja, cada nova vitrine, produto e leilão nasce sem links externos e sem histórico; o sitemap é a principal forma de o Google descobri-los (especialmente produtos e leilões novos de lojas pequenas, que dependem do Instagram e quase não têm backlinks). Hoje só o site institucional B2B é descobrível.
- Correção recomendada: ver o desenho completo na seção "Desenho proposto" abaixo (`apps/web/src/app/sitemap.ts` com `generateSitemaps`, mais um endpoint de feed na API).
- Como saber se falhou / validar: `/sitemap.xml` (ou o índice) lista os filhos; amostra de 20 URLs de cada filho responde 200 com canonical igual à `<loc>`; no Search Console, "Sitemaps" mostra "Sucesso" e "Páginas descobertas" próximo do total esperado.
- Depende de / desbloqueia: depende do achado do endpoint de feed (abaixo) e do canonical nas páginas da loja (achado de on-page: sem canonical, o sitemap e a página podem discordar). Desbloqueia a medição de cobertura por loja no Search Console.

### [High] A API não tem endpoint para listar lojas nem datas de modificação públicas
- Evidência: `apps/api/routes/api.php:56-73`: só existe `storefronts/{slug}` (por slug conhecido), `/products`, `/products/{product}`, `/auctions`, `/auctions/{auction}`. Não existe "listar todas as lojas ativas". `ProductResource.php:48-51` só inclui `created_at`/`updated_at` quando `! $this->public`, ou seja, o público NÃO recebe `updated_at`. `AuctionResource.php:36-57`: o público recebe `starts_at`, `started_at`, `finished_at`, mas nenhum `updated_at`. `StoreAuctionController::index` limita a 50 (`->limit(50)`, `AuctionController.php:~32`) e o `/products` pagina de 24 em 24 (máx. página 500, `CatalogController::PAGE_SIZE`): raspar por aí custaria N+1 chamadas por loja e ainda sem `lastmod`.
- Por que importa: sem lista de lojas o Next não sabe quais slugs existem; sem `updated_at` o `lastmod` seria inventado (data do build) e o Google passa a ignorar `lastmod` de sites em que ele não bate com a mudança real.
- Correção recomendada: criar na API um endpoint dedicado ao sitemap, por exemplo `GET /api/v1/sitemap/entries?type=store|auction|product|category&cursor=...&limit=50000`, protegido por um token interno (header, não público) ou `throttle` forte e cache. Resposta mínima por linha: `{ path: "relojoaria-demo/produto/omega-...", updated_at }` (ou `store_slug`, `slug`, `updated_at`). Regras de seleção no servidor (veja tabela abaixo), ordenadas por `id` (paginação por cursor, estável). Também `GET /api/v1/sitemap/meta` com a contagem por tipo, para o Next calcular quantos arquivos de 50 mil gerar sem baixar tudo. Usar `StorefrontResolver` (estado `live`: `AuctioneerStatus::Active` e `storefront->template !== null`) para só incluir lojas no ar.
- Como saber se falhou / validar: teste de feature (Pest) garantindo que loja suspensa, loja sem template, produto `draft`/`unsold`, leilão `draft`/`cancelled` ou `visible_in_store=false` não aparecem; e que `updated_at` muda quando o produto é editado.
- Depende de / desbloqueia: desbloqueia o achado anterior. Atenção a multi-tenancy: o escopo global de tenant (`CurrentTenant`) precisa ser contornado de forma explícita e auditada nesse endpoint (consulta cruzando todas as lojas).

### [Medium] `lastmod` ausente no sitemap atual, e de onde viria o real
- Evidência: `sitemap.ts:6-8` não define `lastModified`; o XML não tem `<lastmod>`.
- Por que importa: o Google usa `lastmod` (quando confiável) para decidir o que recrawlear. Para leilão e produto, a mudança relevante é pontual e verificável (preço inicial, status, fotos), então um `lastmod` real é barato e útil.
- Correção recomendada (fonte de cada tipo):
  - Produto: `products.updated_at` (já existe no model; só falta expor). Cuidado: `views_count` é incrementado por `POST /products/{product}/views` (`api.php:67`); se isso tocar `updated_at`, todo produto visto parece "modificado" e o `lastmod` vira ruído. Verificar se o incremento usa `timestamps=false`/`updateQuietly`/`DB::increment` sem tocar o timestamp.
  - Leilão: `max(auctions.updated_at, finished_at)`; quando encerra, `finished_at` é a última mudança significativa (resultado e lances finais ficam públicos).
  - Categoria: maior `updated_at` entre a categoria e os produtos dela, ou omitir `lastmod` (melhor omitir que inventar).
  - Home da loja e `/leiloes`: maior `updated_at` entre banners, tema, leilões visíveis e produtos disponíveis da loja; ou omitir.
  - Institucionais (`/`, `/privacidade`): data fixa de edição do arquivo (ex.: `mtime` do build ou constante manual), nunca `new Date()`.
  - Formato: ISO 8601 / W3C Datetime (`toIso8601ZuluString()`, que a API já usa).
- Como saber se falhou / validar: o `expanded.lastmod_identical_share` do `sitemap_discovery.py` deve ficar bem abaixo de 1,0 nos filhos de produto e leilão; nenhum `lastmod` no futuro.
- Depende de / desbloqueia: depende do endpoint de feed.

### [Medium] `/cadastro` e `/entrar` da raiz sem `noindex`; decidir se `/cadastro` fica no sitemap
- Evidência: `apps/web/src/app/(acesso)/cadastro/page.tsx:5`: `metadata = { title: "Crie sua loja de leilões" }`, sem `robots`. `curl localhost:3000/cadastro` e `/entrar` não têm `<meta name="robots">` (já `/relojoaria-demo/entrar` tem `noindex`). `/cadastro` está no sitemap (`sitemap.ts:7`).
- Por que importa: `/cadastro` raiz é a página de conversão B2B (criar loja) com título próprio, então indexá-la é aceitável e até útil (busca "criar loja de leilão"); o problema é que é um formulário quase sem texto, com risco de ser tratada como página fraca e de competir com a home pela mesma intenção. Já `/entrar` (login) não tem valor de busca e deveria ser `noindex`, como a versão da loja.
- Correção recomendada: decisão do dono do produto. Opção A (recomendada se o formulário tiver texto de valor, preço, passos): manter `/cadastro` no sitemap, com `alternates.canonical` e descrição própria. Opção B: `robots: {index:false}` e tirar do sitemap (a home já tem o CTA). Em qualquer caso, `/entrar` (em `(entrada)/entrar`) deve receber `robots: {index:false}`. Regra de coerência: URL no sitemap = indexável = canonical para si mesma; nunca `noindex` dentro do sitemap.
- Como saber se falhou / validar: crawler do sitemap sem nenhuma URL com `noindex`/redirecionamento/canonical diferente.
- Depende de / desbloqueia: nenhuma.

### [Medium] `/privacidade` no sitemap: aceitável, valor baixo
- Evidência: `sitemap.ts:8`, prioridade 0.3.
- Por que importa: política de privacidade é página obrigatória (LGPD) e não precisa competir em busca. Estar no sitemap é inofensivo, mas não ajuda. Manter ou tirar é indiferente; não gastar esforço aqui.
- Correção recomendada: pode manter. Também considerar `/{slug}/termos` (termos de cada loja): incluir só se tiver conteúdo próprio; por padrão deixar fora (texto gerado a partir de modelo, quase idêntico entre lojas, e há risco de conteúdo duplicado entre dezenas de lojas).
- Como saber se falhou / validar: n/a.

### [Low] `changefreq` e `priority` presentes: o Google ignora
- Evidência: `sitemap.ts:6-8` (`changeFrequency: "weekly", priority: 1` etc.), refletido no XML.
- Por que importa: o Google declara que ignora os dois campos; Bing os trata como dica fraca. Não prejudicam, mas dão falsa sensação de controle e geram ruído nos 50 mil itens de cada filho (mais bytes sem benefício).
- Correção recomendada: remover os dois campos de `sitemap.ts` e não incluir nos novos filhos. Manter só `url` e `lastModified`.
- Como saber se falhou / validar: XML sem `<changefreq>` e `<priority>`.

### [Low] `Host:` no robots.txt é diretiva morta
- Evidência: `robots.ts:7` (`host: SITE_URL`) gera `Host: http://localhost:3000`.
- Por que importa: `Host` foi uma diretiva só do Yandex (hoje também descontinuada). Google e Bing ignoram. O domínio preferido é definido por canonical absoluto, redirecionamento 301 www/não-www e HTTPS, não por essa linha. Em produção, se `SITE_URL` vier sem `https`, a linha ainda sairia errada.
- Correção recomendada: remover `host` de `robots.ts`. Antes do lançamento, garantir `NEXT_PUBLIC_SITE_URL=https://doleleilao.com.br` no build (o valor é embutido no build, não lido em runtime), senão o sitemap sai com `http://localhost`. Confirmar também que `robots.txt` e o `sitemap.xml` de produção não herdam `Disallow: /` de staging.
- Como saber se falhou / validar: `curl https://doleleilao.com.br/robots.txt` mostra `Sitemap:` com https e domínio certo.
- Depende de / desbloqueia: lançamento (domínio no ar). Registrar como "antes do lançamento".

### [Medium] Coerência sitemap x robots x noindex: regras a fixar antes de gerar as lojas
- Evidência: `robots.ts:6` tem `Disallow: /*/minha-conta` e `/*/api/`; `noindex` só nas rotas de conta/acesso (grep de `robots:` em `src/app`). Páginas públicas da loja (`[slug]`, `leiloes`, `leilao`, `produto`, `categoria`, `quero-leiloar`, `termos`) não definem `robots`, nem canonical (achado de on-page). `/{slug}/produto/nao-existe` responde 200 (achado preliminar confirmado por `curl -I`: HTTP 200), o que faria o sitemap, se alguma vez listasse produto removido, apontar para soft 404.
- Por que importa: o Google trata sitemap com URLs 404/redirecionadas/noindex como sinal de baixa qualidade e passa a confiar menos no arquivo inteiro.
- Correção recomendada: (1) o filtro do feed na API é a fonte única da verdade e deve ser o mesmo critério que o `notFound()` do site usa; (2) página de produto inexistente deve responder 404 real (`notFound()`), (3) o sitemap só lista URLs cuja página tem canonical para si; (4) não bloquear por robots nada que esteja `noindex` (senão o Google nunca vê o `noindex`).
- Como saber se falhou / validar: script que baixa o sitemap e, para cada URL (amostra), verifica status 200, ausência de `noindex` e canonical = `<loc>`.
- Depende de / desbloqueia: depende do achado de canonical/404 do relatório de on-page.

## Desenho proposto (multi-loja)

### Estrutura de arquivos
`generateSitemaps` do Next 16 (confirmado em `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/generate-sitemaps.md`): `sitemap.ts` exporta `generateSitemaps()` (lista de `{id}`) e a função padrão recebe `props.id` como **Promise<string>** (mudança da v16.0.0; usar `await props.id`, e converter para número). Os arquivos saem em `/sitemap/[id].xml`. Atenção: o Next **não gera automaticamente um arquivo de índice** em `/sitemap.xml` quando se usa `generateSitemaps` (cada id vira um `urlset`). Portanto o `robots.ts` deve listar os `sitemap/{id}.xml`, ou criar um índice manual em um route handler (`app/sitemap-index.xml/route.ts` devolvendo `<sitemapindex>` com os filhos e `lastmod`) e apontar o `robots.ts` para ele. Recomendo o route handler (único `Sitemap:` no robots e envio único no Search Console). Verificar em `next dev` antes de decidir; o doc não prevê índice.

Ids sugeridos (por tipo, e partidos em blocos de 50 000 quando passar do limite; usar 45 000 de margem):
| id | Conteúdo | Observação |
|---|---|---|
| `site` | `/`, `/cadastro` (se mantido), `/privacidade` | fixo, `lastmod` = data real de edição |
| `stores` | `/{slug}`, `/{slug}/leiloes`, `/{slug}/quero-leiloar` por loja no ar | 3 URLs por loja; com 10 mil lojas = 30 mil |
| `auctions-N` | `/{slug}/leilao/{leilao}` | blocos de 45 mil |
| `products-N` | `/{slug}/produto/{produto}` | blocos de 45 mil; o maior volume |
| `categories-N` | `/{slug}/categoria/{categoria}` | só com 1+ produto visível |

Um sitemap por tipo, não por loja: por loja geraria milhares de arquivos pequenos (o índice tem limite de 50 mil filhos e a manutenção é pior) e lojas pequenas (5 produtos) não justificam um arquivo cada. Por loja só valeria se o volume de uma loja passasse de 50 mil (improvável). O benefício de "por loja" (ver cobertura por loja no Search Console) se obtém melhor por prefixo de URL (propriedade de prefixo ou relatório de páginas filtrado por `/{slug}/`).

### O que entra e o que fica de fora
| Tipo | Entra | Fica de fora | Justificativa |
|---|---|---|---|
| Loja (`/{slug}`) | `AuctioneerStatus::Active` com `storefront->template` definido (o mesmo critério de `StorefrontResolver`, `StorefrontResolver.php:27`) | suspensa, sem template (em montagem), slug antigo (é 301) | só o slug atual, com 200 |
| Loja sem leilão nem produto | só a home da loja, e apenas se tiver ao menos 1 produto disponível | loja vazia | loja vazia é página fina; entra quando tiver conteúdo |
| `/{slug}/leiloes` | se a loja tem leilão agendado/ao vivo/encerrado visível | sem nenhum | página de listagem |
| Leilão agendado ou ao vivo | `visible_in_store = true`, status `scheduled` ou `live` | `draft`, `cancelled`, `visible_in_store=false` | espelha `StoreAuctionController::index` |
| Leilão encerrado (`finished`) | manter por um tempo (ex.: 90 dias) | depois disso, tirar do sitemap, mas manter a página (200, indexável) | tem resultado e prova de histórico de preços; vale pouco como destino de busca; sair do sitemap reduz o custo de rastreio sem apagar a página |
| Produto `available` / `in_auction` | sim | `draft` | principal alvo de busca (marca, modelo) |
| Produto `sold` (arrematado) | manter com `lastmod` da data da venda por algum tempo (ex.: 90 dias) | depois, sair do sitemap | a vitrine mostra arrematados por último (`CatalogController::index`), então a página existe; o valor de busca de "preço de arremate" é real, mas é menor |
| Produto `unsold` | só se voltar a `available` | sim, enquanto `unsold` | evitar página sem ação possível. Decisão de negócio: confirmar o que a página mostra |
| Categoria | com 1+ produto visível | vazia | evitar página sem conteúdo |
| `/{slug}/termos` | fora | | texto-padrão replicado entre lojas |
| `/{slug}/entrar`, `/cadastro`, `/esqueci-senha`, `/minha-conta/*` | fora | | `noindex` já aplicado |
| Paginação/filtros de busca (`?q=`, `?page=`) | fora | | parâmetros; canonical para a base |

Observação de risco: com milhares de lojas, produtos de revenda de mesma marca/modelo (ex.: relógios) terão descrições parecidas; sitemap grande não corrige conteúdo duplicado. O portão de qualidade de "páginas programáticas" se aplica a produto: exigir título e descrição únicos por produto (a descrição do produto de demonstração é "Lorem Ipsum...", ver `/products` da API) e não incluir no sitemap produto sem foto ou sem descrição real.

### Limites
Máx. 50 000 URLs e 50 MB descomprimidos por arquivo; usar 45 000 por filho. `generateSitemaps` roda em build/primeiro acesso; com muitos dados, o `sitemap.ts` deve buscar no feed paginado por cursor (um arquivo = uma chamada de até 45 000 linhas, ou paginadas em 5 000). Cache: usar `fetch` com `next: { revalidate: 3600 }` e `tags`, e o `POST /api/revalidate` que já existe (`apps/web/src/app/api/revalidate/route.ts`) para invalidar quando o leiloeiro salvar (ou simplesmente TTL de 1 h; sitemap não precisa ser em tempo real). O índice deve listar o `lastmod` de cada filho (maior `updated_at` do bloco).

### Esqueleto sugerido (não aplicado, apenas referência)
```ts
// apps/web/src/app/sitemap.ts
export async function generateSitemaps() {
  const meta = await fetchSitemapMeta(); // { stores, auctions, products, categories }
  const ids = [{ id: "site" }];
  for (const [type, total] of Object.entries(meta)) {
    const blocks = Math.max(1, Math.ceil(total / 45000));
    for (let i = 0; i < blocks; i++) ids.push({ id: `${type}-${i}` });
  }
  return ids;
}
export default async function sitemap(props: { id: Promise<string> }) {
  const id = await props.id; // Next 16: id é Promise<string>
  // "site" -> fixas; "products-3" -> fetchSitemapEntries("product", 3*45000, 45000)
  // retornar { url, lastModified } (sem changeFrequency/priority)
}
```
Cuidado com o tipo de `id`: ids com letras funcionam como string; confirmar na versão instalada.

## Validação do XML atual
| Verificação | Resultado |
|---|---|
| XML bem formado, namespace correto | Passa |
| Arquivo acessível (200) | Passa (`/sitemap.xml`) |
| Limite 50 mil URLs / 50 MB | Passa (3 URLs) |
| `loc` absolutas, mesmo host, sem duplicatas | Passa (host é `localhost:3000` por causa de `NEXT_PUBLIC_SITE_URL`; correto no local) |
| `lastmod` presente | Falha (0 de 3) |
| `changefreq`/`priority` | Presentes (ignorados pelo Google; remover) |
| Cobertura das vitrines | Falha (0 lojas, 0 produtos, 0 leilões, 0 categorias) |
| URLs retornam 200 e indexáveis | Passa para `/`, `/cadastro`, `/privacidade` (200). `/cadastro` sem `noindex` (consistente com estar listado) |
| Referência no robots | Passa (`Sitemap:` presente); `Host:` inútil |
| Índice de sitemaps | N/A hoje; necessário ao introduzir `generateSitemaps` |
| Quality gate de páginas programáticas (30+/50+) | Aplicável ao crescer: produto e leilão por loja; exigir conteúdo único por página (descrições reais, fotos) antes de listar em massa |

## Antes do lançamento (domínio no ar)
- Definir `NEXT_PUBLIC_SITE_URL=https://doleleilao.com.br` no build de produção.
- Enviar o índice no Search Console; confirmar `robots.txt` sem `Disallow: /` herdado.
- Não foi possível validar em produção, nem checar cobertura real no Search Console.

## Não verificado
- Se `POST /products/{product}/views` altera `products.updated_at` (afeta a confiabilidade do `lastmod`).
- Se `CategoryRecord` tem `updated_at` e como as categorias são escopadas por loja.
- Comportamento exato do índice automático com `generateSitemaps` no Next instalado (precisa de teste em `next dev`).
- Volume real de lojas/produtos (só há a loja `relojoaria-demo`).
