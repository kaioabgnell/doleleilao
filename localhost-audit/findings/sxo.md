# Search Experience (SXO)
Nota: 46/100 (SXO Gap Score, separado da nota de SEO: média da frente B2B, home `/` = 51, e da B2C, vitrine `/{slug}` = 42, em 7 dimensões: tipo de página, profundidade, UX, schema, mídia, autoridade e atualidade)

Método: 8 buscas no WebSearch em pt-BR (4 B2B, 4 B2C), 134 resultados classificados pela taxonomia de 8 tipos do plugin. Página-alvo lida dos arquivos já coletados (`raw/home.json` do `render_page.py`, `raw/*.rendered.html`, `raw/*.aria.yaml`, capturas e `perf-lab.json`) e do código. Não alterei nenhum arquivo do projeto.

## O que funciona
- **Home com a proposta certa acima da dobra no celular.** Em `screenshots/home-mobile.png` aparecem H1 "Plataforma de leilão online para lojistas", subtítulo com "seguidores dão lances pelo celular", "Criar loja grátis" e o item em pregão. O LCP no celular é 1,2 s (`perf-lab.json`). O título (`index.html:6`) casa com a consulta principal.
- **Preço transparente**: faixas de 2,5% a 7,5%, sem mensalidade, com simulador (`index.html:513-557`). É exatamente a barreira de preço que aparece nas SERPs (app da Wix a US$ 6,99/mês, plugin a US$ 49/mês, freelancer de US$ 499 a US$ 5.000).
- **A arquitetura B2C tem o tipo de página que o Google já premia.** Há URL por loja, por leilão e por produto, o mesmo desenho que ranqueia para relógios: Catawiki `/u/{vendedor}` e `/l/{lote}`, iArremate `/{casa}/{leilao}`.
- **Leilão encerrado continua público com o resultado** (D-46, `raw/loja-leilao.aria.yaml`: "1 de 1 item arrematado"). Os lotes encerrados do Catawiki são a maioria dos resultados de "leilão Rolex".
- **O bloco "Primeira vez aqui?" da loja** responde "é grátis?", "o que preciso?" e "é seguro?" e oferece "Criar minha conta" e "Ver a agenda de leilões" (`raw/loja-home.aria.yaml`).
- **O rodapé da loja traz o WhatsApp e o e-mail do lojista**, e os termos de uso são detalhados (pagamento, retirada, desistência).
- **Sem estouro horizontal no celular** e LCP de 1,9 s no produto (com o `next dev`).

## Achados

### [High] Desencontro de tipo de página no B2B: consultas de aprendizado e de comparação caem numa landing page única
- Evidência: SERP (tabela no anexo A):
  - "como fazer leilão no Instagram": 14 de 14 resultados são artigos de passo a passo (Nuvemshop, Tray, Neil Patel, Canaltech…). **Desencontro CRITICAL** (landing page para consulta de passo a passo).
  - "sistema de leilão online ao vivo para leiloeiro software": 13 de 18 são diretórios de software (G2, Capterra, GetApp, B2B Stack). **HIGH**.
  - "criar site de leilão próprio para minha loja": 9 de 17 são guias e listas (WordPress, Hostinger, Shopify), 3 são apps da Wix e 3 são pedidos no Workana. **HIGH**.
  - "plataforma de leilão online para lojistas": 9 de 17 são artigos e notícias, 3 são apps da Wix e 3 são pedidos no Workana. **MEDIUM**: a landing serve à parte comercial.
  - O Dole Leilão oferece uma página só. O menu tem apenas âncoras (`index.html:74-78`: `#auditorio`, `#recursos`, `#modelos`, `#precos`, `#duvidas`), o rodapé também (`index.html:629-632`), a home tem 3 links internos e 451 palavras (`raw/pages-summary.json`) e o `sitemap.ts:4-10` lista 3 URLs. Sobre Instagram há uma frase (`index.html:291`) e uma pergunta do FAQ (`index.html:604`).
- Por que importa (primeiro princípio): o Google ordena primeiro pelo tipo de página que já satisfaz a intenção. Uma landing não compete com artigos numa busca de passo a passo nem com diretórios numa busca de "qual sistema". Sem uma página do tipo certo, o domínio não entra nessas SERPs, por melhor que a home seja. Há uma oportunidade: em "como fazer leilão no Instagram" nenhum resultado fala de leilão de produto. O Google devolve sorteio, rifa e "loja no Instagram", ou seja, a intenção está sem resposta e a concorrência é baixa.
- Correção recomendada (arquivo e o que mudar):
  - A home continua como landing: é o tipo certo para a marca e para a parte comercial de "plataforma de leilão online".
  - Criar páginas do tipo que cada SERP pede (plano no anexo D). Comece por `/blog/como-fazer-leilao-no-instagram` (guia de 1.200 a 1.800 palavras: leilão x sorteio x rifa com revisão jurídica, passo a passo, divulgação nos stories e na bio, CTA "Criar loja grátis"), pelas páginas de segmento `/modelos/relogios`, `/modelos/roupas` e `/modelos/eletronicos` (hoje são só abas em `index.html:494-496`) e por `/precos`.
  - Ligar essas páginas no menu e no rodapé de `apps/web/public/index.html` e no `sitemap.ts`.
- Como saber se falhou / validar: antes do lançamento, refaça a busca de cada consulta e confira se a página nova é do tipo dominante. Depois do lançamento, no Search Console:
  - as consultas de passo a passo dão impressões na URL do guia, não na home;
  - se a home aparecer para elas com posição média acima de 30, o desencontro continua.
- Depende de / desbloqueia: depende do achado "reservar as rotas" (abaixo) e de alguém responsável pelo conteúdo (D-34: 1 dev + 1 PM). Desbloqueia as personas "lojista de Instagram" e "lojista faça você mesmo".

### [High] As vitrines não têm caminho de descoberta: sem elas no sitemap e sem links da plataforma
- Evidência:
  - `apps/web/src/app/sitemap.ts:4-10` tem só `/`, `/cadastro` e `/privacidade`.
  - A home só linka `/cadastro`, `/entrar` e `/privacidade` (`raw/pages-summary.json`, `internal_links: 3`). A loja linka a plataforma (`utm_source` no rodapé), mas a plataforma não linka nenhuma loja.
  - O tráfego previsto das lojas vem da bio do Instagram e do WhatsApp (`index.html:604`). Esses links costumam ser `nofollow` ou passar por redirecionador, e não servem como caminho de rastreamento.
  - Nas SERPs B2C, páginas com o mesmo desenho ranqueiam: Catawiki `/u/` (7 de 16 em "leilão de relógios online"), Catawiki `/l/` (10 de 16 em "leilão Rolex") e iArremate `/{casa}/{leilao}`.
- Por que importa (primeiro princípio): o Google só ordena o que descobriu. Hoje nenhuma consulta de comprador ("leilão Rolex", "{loja} leilão") tem chance, porque as páginas que responderiam a ela ficam órfãs.
- Correção recomendada (arquivo e o que mudar):
  - Em `apps/web/src/app/sitemap.ts`, gerar um índice de sitemaps com `generateSitemaps`, um por loja pública (`is_public`): home da loja, `/leiloes`, cada leilão visível (D-46), cada produto (com imagem) e as categorias com produto.
  - Avaliar um diretório `/lojas` (o slug já está reservado) com adesão opcional do lojista: é **decisão do usuário**, porque a D-01 quer que cada loja pareça dona de si.
  - Cruzar com o achado de sitemap da auditoria técnica.
- Como saber se falhou / validar: `curl -s localhost:3000/sitemap.xml` traz URLs de `relojoaria-demo`. Depois do lançamento, o relatório "Páginas" do Search Console mostra URLs de loja descobertas pelo sitemap.
- Depende de / desbloqueia: desbloqueia os dois achados seguintes da vitrine.

### [High] Títulos e dados do leilão e do produto não falam a língua da SERP de lote
- Evidência:
  - Título fixo `title: "Leilão"` (`apps/web/src/app/[slug]/leilao/[leilao]/page.tsx:11`): todo leilão de uma loja sai como "Leilão · Relojoaria Demo" (`pages-summary`), sem o nome do lote ("Coleção Novembro") e sem a data.
  - A descrição "Leilões online de {loja}, com lances ao vivo." (`[slug]/layout.tsx:27`) se repete em leilões, leilão, categoria, "quero leiloar" e termos.
  - O produto usa só o título da peça (`produto/[produto]/page.tsx:18`), sem "leilão". A ficha mostra "Referência: —" e a descrição tem uma frase (85 palavras na página).
  - Nenhuma página de loja tem JSON-LD (`jsonld_types: []`).
  - Na SERP de "leilão Rolex online lance", 10 de 16 resultados são lotes do Catawiki com título "Rolex - Datejust - 116233 - Homem - 2000-2010", "sem preço de reserva" e o valor final. As notícias que ranqueiam (anexo A) destacam a data, o número de peças e o lance inicial.
- Por que importa (primeiro princípio): quem busca escreve marca, modelo, referência, ano e "leilão". O Google precisa achar essas palavras no título, no H1 e nos dados estruturados para ligar a página à consulta. Títulos iguais em todos os leilões fazem as páginas competirem entre si e escondem o que distingue um evento.
- Correção recomendada (arquivo e o que mudar):
  - `leilao/[leilao]/page.tsx`: trocar o `metadata` fixo por `generateMetadata`. Título "{nome do lote}: leilão online em {dd/mm} · {loja}"; descrição "{N} itens, lances a partir de R$ X, ao vivo em {data e hora}. Lance automático e chat."
  - Produto: título "{peça} em leilão · {loja}" e descrição com status, lance inicial e referência.
  - No formulário do produto no painel, dica para preencher referência e ano (a ficha continua livre, D-27).
  - JSON-LD:
    - `Product` + `Offer` no produto (preço = lance atual ou inicial; `SoldOut` quando arrematado);
    - `Event` com `eventAttendanceMode` online e `VirtualLocation` no leilão;
    - `BreadcrumbList`;
    - `Organization` da loja com `sameAs` do Instagram (`socials` já existe em `Storefront`).
  - Gerar e validar com `/seo schema`.
- Como saber se falhou / validar: dois leilões da mesma loja com títulos diferentes. Nenhuma descrição repetida entre páginas da loja. Depois do lançamento, o Teste de pesquisa aprimorada reconhece `Product` e `Event`.
- Depende de / desbloqueia: depende do sitemap das lojas. Desbloqueia a persona "comprador pesquisador".

### [High] A confiança do comprador esbarra na lista de sinais de golpe que domina a SERP
- Evidência:
  - Em "site de leilão online é confiável como saber golpe", 11 de 17 resultados são guias contra golpe (Serasa, Conta Azul, Canaltech, Olhar Digital) e 6 são páginas do siteconfiavel.com.br que avaliam domínios de leilão (leiloei.com, leilo.online…).
  - Os sinais de alerta citados: contato só por WhatsApp, pagamento para pessoa física, sem edital, domínio estranho. Há também a notícia de mais de 400 sites falsos de leilão só em São Paulo.
  - No Dole, o pagamento é combinado direto com a loja pelo WhatsApp ou e-mail (`index.html:608`; termos padrão em `apps/api/src/Storefront/Domain/StoreTerms.php`).
  - A vitrine mostra WhatsApp e e-mail, mas não diz **quem vende**: o tipo `Storefront` (`apps/web/src/lib/api-types.ts:69-84`) não expõe razão social nem CNPJ, e o endereço é "só no painel".
  - Não existe página da plataforma para o comprador ("como conferir uma loja", o que o Dole faz e o que não faz).
- Por que importa (primeiro princípio): o comprador chega a um domínio novo, numa loja nova, e o cadastro pede CPF. É a hora em que ele aplica exatamente essa lista. Todas as lojas estão no mesmo domínio, então uma loja ruim contamina a confiança em todas. Páginas como "doleleilao.com.br é confiável?" vão aparecer na busca de marca, e convém ter uma resposta própria.
- Correção recomendada (arquivo e o que mudar):
  - (a) Bloco "Quem vende" no rodapé e nos termos da loja: nome ou razão social, CNPJ (quando houver; CPF nunca) e cidade/UF. Opcional, preenchido em "Dados da empresa" no painel (passo 1 da D-42).
  - (b) Página da plataforma `/ajuda/comprar-com-seguranca` (o slug `ajuda` já está reservado): como funciona o leilão, que o pagamento é combinado com a loja, como conferir a loja (CNPJ, termos, leilões encerrados) e como relatar um problema. O canal de denúncia é **decisão do usuário** por causa da D-48 ("sem contatos").
  - (c) Linkar essa página no bloco "Primeira vez aqui?" (`components/store/templates/first-visit.tsx`) e no rodapé de todas as lojas.
- Como saber se falhou / validar: o bloco "Quem vende" aparece em todas as páginas da loja que tiverem o dado. Teste rápido com 3 pessoas pelo celular: "Você daria seu CPF para esta loja? Por quê?".
- Depende de / desbloqueia: decisão do usuário sobre o canal de denúncia. Desbloqueia a persona "comprador no celular".

### [High] A oferta da home vence hoje, e partes do texto já contradizem decisões em vigor
- Evidência:
  - "Grátis até 30/11/2026" aparece em `index.html:7` (meta description), `:12` (og:description), `:34` (`Offer` do `SoftwareApplication`), `:36`/`:601` (FAQ), `:99` (hero) e `:619` (fechamento).
  - "Quem paga: leiloeiro ou arrematante: **Em breve**" (`index.html:552`) e "Em breve, mais informações" (`:37`/`:602`), mas a escolha já existe (D-54, `settings.fee_payer`; D-58/D-59).
  - "Sem cartão de crédito" (`:99`, `:619`; "o cadastro não pede cartão" em `:601`), mas o cartão é obrigatório para agendar o lote (D-54/D-55).
  - "cadastro com CPF e e-mail confirmado" (`:39`/`:604`), mas o e-mail virou opção do lote (D-56). O mesmo texto antigo está nos termos padrão das lojas (`StoreTerms.php:27`).
- Por que importa (primeiro princípio): a partir de 01/12 o snippet mostra uma oferta vencida, e quem lê entende que o site está abandonado. A promessa "sem cartão" seguida do cartão obrigatório no passo 3 quebra a expectativa justamente na ativação. Regras escritas que diferem das regras reais minam a confiança num produto cujo valor é a regra justa.
- Correção recomendada (arquivo e o que mudar): só texto; não reabre D-47 nem D-54.
  - Em `apps/web/public/index.html`, trocar pela oferta permanente: "Sem mensalidade. Taxa só sobre item arrematado, de 2,5% a 7,5%."
  - Explicar o cartão: "Cartão só para agendar o leilão; a taxa é debitada por lote, só dos itens vendidos."
  - Trocar "Em breve" por "Você escolhe em cada leilão: assumir a taxa ou repassar a quem arrematou."
  - No FAQ do cadastro: "nome, CPF e celular; o leiloeiro pode exigir e-mail confirmado no leilão."
  - Atualizar o `Offer` do JSON-LD e o `StoreTerms.php:27`.
- Como saber se falhou / validar: `grep -n "30/11/2026\|Em breve\|Sem cartão" apps/web/public/index.html` não retorna nada. Os termos padrão citam o e-mail só "quando o leilão exigir".
- Depende de / desbloqueia: nada. Melhora a confiança das três personas de lojista.

### [Medium] Autoridade do B2B quase nula (custo de SEO da D-48, decisão do usuário) e ausência nos diretórios que dominam a SERP de "sistema de leilão"
- Evidência: a D-48 define "sem prova social e sem contatos". A home não tem "sobre", identificação da empresa nem contato. Em "sistema de leilão online ao vivo…", 13 de 18 resultados são G2, Capterra, GetApp e B2B Stack, e o Dole não está em nenhum (o domínio ainda não está no ar). Autoridade do B2B: 3/15.
- Por que importa (primeiro princípio): o lojista vai pôr na plataforma o CPF dos seus clientes, então "quem está por trás disso" decide a contratação. Os avaliadores de qualidade do Google procuram quem responde pelo site (E-E-A-T). Na SERP de comparação, quem aparece são os diretórios, e estar listado neles é como entrar ali sem ranquear uma página própria.
- Correção recomendada (arquivo e o que mudar): **decisão do usuário**.
  - Compatível com a D-48: um link "Ver uma loja de exemplo" na home para uma loja de demonstração bem montada (é o produto, não é prova social).
  - A conferir com o usuário: página `/sobre` (slug reservado) com razão social e CNPJ (não é contato nem prova social, mas ele precisa confirmar).
  - Quando a D-48 mudar: cadastro na Capterra/GetApp Brasil e na B2B Stack, e depoimentos.
  - Para a análise de E-E-A-T, `/seo content`.
- Como saber se falhou / validar: a confirmar quando o usuário decidir.
- Depende de / desbloqueia: decisão do usuário. Desbloqueia a persona "leiloeiro profissional".

### [Medium] Toda página nova de primeiro nível precisa ser reservada antes do lançamento
- Evidência:
  - `apps/web/src/proxy.ts:8-20` lista 11 rotas do site.
  - Em `proxy.ts:74-83`, qualquer outro primeiro trecho é consultado na API como loja e, se não existir, vira 404 de "loja não encontrada". Uma rota nova `/blog/...` seria engolida pelo proxy.
  - `apps/api/src/Storefront/Domain/StoreSlug.php:21-28` já reserva `blog`, `ajuda`, `modelos`, `precos`, `lojas` e `sobre`, mas não `recursos`, `seguranca`, `guia`, `para`, `comparativo` nem `leiloeiros`.
- Por que importa (primeiro princípio): o plano de conteúdo depende de URLs limpas. Se um lojista registrar `recursos` como slug, a plataforma perde esse caminho (D-29: troca de slug a cada 30 dias, com 301).
- Correção recomendada (arquivo e o que mudar): usar os prefixos já reservados (`blog`, `ajuda`, `modelos`, `precos`, `lojas`, `sobre`). Acrescentar `recursos` (e qualquer outro escolhido) a `StoreSlug::RESERVED`, cada prefixo usado a `SITE_ROUTES` em `proxy.ts`, e conferir no banco se nenhuma loja já usa esses slugs.
- Como saber se falhou / validar: a checagem de slug da API responde `reason: "reserved"` para `recursos`. Com a rota criada, `curl -s -o /dev/null -w "%{http_code}" localhost:3000/blog` retorna 200, não 404.
- Depende de / desbloqueia: desbloqueia o primeiro achado (páginas novas).

### [Medium] Na vitrine, a marca da loja não é o título, e o primeiro quadro no celular é só banner
- Evidência:
  - No modelo Eletrônicos sem leilão em destaque, o H1 é "Produtos" (`apps/web/src/components/store/templates/home.tsx:377`; `pages-summary`: `h1 ["Produtos"]`). Nos modelos Relógios e Roupa, o H1 é o nome da loja (`home.tsx:166` e `:252`).
  - Em `screenshots/loja-home-mobile.png`, o logo e o banner "Novidades em breve, 24 de novembro" (data vencida, conteúdo do lojista) ocupam a primeira tela inteira.
  - Não há campo "Sobre a loja" (`Storefront` em `api-types.ts:69-84`).
- Por que importa (primeiro princípio): na busca de marca "{loja} leilão", o H1, o título e a descrição precisam dizer quem é a loja e o que ela leiloa. O comprador que vem do Instagram precisa ver, na primeira tela, o próximo leilão ou o que está à venda.
- Correção recomendada (arquivo e o que mudar):
  - H1 com o nome da loja em todos os modelos, e "Produtos" como H2.
  - Campo opcional "Sobre a loja" (1 ou 2 frases: o que leiloa e cidade), usado na meta description da home da loja e num bloco curto.
  - Limitar a altura do banner no celular (por exemplo, 16:9) para a agenda ou os produtos aparecerem antes de 844 px.
- Como saber se falhou / validar: na captura do celular, o H1 com o nome da loja e pelo menos um produto ou o próximo leilão aparecem na primeira tela.
- Depende de / desbloqueia: nada.

### [Medium] O produto arrematado é beco sem saída para quem chega pela busca
- Evidência:
  - `apps/web/src/app/[slug]/produto/[produto]/page.tsx:47` mostra só "Este produto já foi arrematado.", sem o valor final, sem o leilão em que foi vendido e sem um próximo passo.
  - A página mostra só "Lance inicial R$ 9.000,00" (`raw/loja-produto.aria.yaml`).
  - Item que está num leilão linka a lista `/leiloes`, não o leilão dele (`page.tsx:41-43`).
  - Na SERP de "leilão Rolex", os lotes encerrados do Catawiki ranqueiam com o valor final.
- Por que importa (primeiro princípio): com o tempo, a maior parte do catálogo indexado será de itens vendidos (cada peça vende uma vez). São essas páginas que vão captar a cauda longa ("Omega Speedmaster leilão"), e sem um próximo passo a visita se perde.
- Correção recomendada (arquivo e o que mudar):
  - "Arrematado por R$ X em {data} no leilão {nome}", com link para o leilão.
  - Bloco "Próximos leilões da loja" e "Favoritar para saber de peças parecidas".
  - Item em leilão: link direto para o leilão dele.
- Como saber se falhou / validar: o produto vendido tem link para o leilão e para `/leiloes`. A nota de Ação da persona "comprador pesquisador" passa de 18.
- Depende de / desbloqueia: o dado do arremate já existe (resultado do leilão, D-59).

### [Medium] Prévia de compartilhamento fraca justamente nas páginas que circulam no WhatsApp
- Evidência: `pages-summary` mostra `og: []` em loja-home, loja-leiloes, loja-leilao e loja-categoria. A página do leilão tem o botão "Enviar o leilão pelo WhatsApp" (`raw/loja-leilao.aria.yaml`), e o link sai com o título "Leilão · Relojoaria Demo" e sem imagem. Só o produto tem `og:image`.
- Por que importa (primeiro princípio): a aquisição B2C é social (bio, stories, WhatsApp). A prévia faz o papel do snippet nesse canal: é nela que se decide o clique.
- Correção recomendada (arquivo e o que mudar): `generateMetadata` do leilão com `openGraph` (título com nome e data, descrição com itens e "a partir de R$ X", imagem da capa do lote ou da primeira peça). Home da loja com o logo ou o banner.
- Como saber se falhou / validar: `curl -s localhost:3000/relojoaria-demo/leilao/colecao-novembro | grep -o 'og:[a-z]*'` lista `og:title` e `og:image`.
- Depende de / desbloqueia: o achado dos títulos (mesma função).

### [Low] Categoria vazia indexável
- Evidência: `/relojoaria-demo/categoria/relogio-luxo` mostra "Nenhum produto nesta categoria por enquanto.", tem 54 palavras e nenhum `meta robots` (`pages-summary`).
- Por que importa (primeiro princípio): página vazia indexada é conteúdo raso e gasta rastreamento.
- Correção recomendada (arquivo e o que mudar): em `categoria/[categoria]/page.tsx`, `robots: { index: false }` quando não houver produto, e deixar a categoria fora do sitemap.
- Como saber se falhou / validar: a categoria vazia sai com `noindex`.
- Depende de / desbloqueia: sitemap das lojas.

### [Low] A loja de exemplo tem a categoria "Super Clones"
- Evidência: menu da loja em `raw/loja-produto.aria.yaml` (`/relojoaria-demo/categoria/super-clones`).
- Por que importa (primeiro princípio): se essa loja virar a "loja de exemplo" da home, um nome que sugere réplicas derruba a confiança e expõe a plataforma.
- Correção recomendada (arquivo e o que mudar): limpar os dados de demonstração antes de usar a loja publicamente.
- Como saber se falhou / validar: o menu da loja de exemplo não tem a categoria.
- Depende de / desbloqueia: a "loja de exemplo" do achado de autoridade.

### [Info] FAQPage na home
- Evidência: `index.html:35-43`.
- Por que importa (primeiro princípio): o Google aposentou o resultado aprimorado de FAQ em 07/05/2026. O bloco continua servindo de conteúdo legível por máquinas.
- Correção recomendada (arquivo e o que mudar): nenhuma (não criar nem remover). Só atualizar o texto junto com o achado da oferta vencida.
- Como saber se falhou / validar: n/a.
- Depende de / desbloqueia: n/a.

## Anexo A: SERP de trás para frente (8 buscas, pt-BR)

| Consulta | Resultados | Tipo dominante (taxonomia) | Confiança | O que o Dole oferece | Desencontro |
|---|---|---|---|---|---|
| plataforma de leilão online para lojistas | 17 | Artigo/notícia (Hostinger "7 melhores plugins", Serasa, Itatiaia, Jornal Contábil) | 53% (apps da Wix 18%, pedidos no Workana 18%) | Home (landing) | MEDIUM |
| como fazer leilão no Instagram | 14 | Artigo de passo a passo (Nuvemshop, Tray, Neil Patel, Canaltech, Tecnoblog), mas sobre sorteio, rifa e loja no Instagram | 100% | Nada (1 frase e 1 pergunta do FAQ) | CRITICAL |
| sistema de leilão online ao vivo para leiloeiro software | 18 | Comparação/diretório (G2 ×4, Capterra ×6, GetApp, B2B Stack, Spendbase) | 72% | Home | HIGH |
| criar site de leilão próprio para minha loja | 17 | Artigo de passo a passo ou lista (Seahawk, WPBeginner, Hostinger, Shopify) | 53% (apps da Wix 18%, Workana 18%) | Home | HIGH |
| leilão de relógios online | 16 | Vitrine de vendedor em marketplace (Catawiki `/u/`) + notícia de evento (Gazeta SP, Exame, BPMoney) | 44% + 38% | Vitrine `/{slug}` e leilão | MEDIUM (o tipo existe; os sinais são fracos) |
| leilão Rolex online lance | 16 | Página de produto/lote (Catawiki `/l/`, com referência, ano e "sem preço de reserva") | 63% | `/{slug}/produto/{produto}` | ALIGNED no tipo, fraco no título e nos dados |
| leilão ao vivo instagram relógios loja lances | 18 | Notícia de evento (Monitor Mercantil ×7, IstoÉ Dinheiro ×3) + catálogo de leilão em plataforma multi-loja (iArremate `/{casa}/{leilao}`) | 83% | `/{slug}/leilao/{leilao}` | MEDIUM |
| site de leilão online é confiável como saber golpe | 17 | Artigo antigolpe (Serasa, Conta Azul, Canaltech, Olhar Digital) + verificador de domínio (siteconfiavel) | 65% + 35% | Nada para o comprador (o `#seguranca` da home é B2B) | HIGH (confiança) |

O que a SERP revela além do tipo:
- **Alternativas reais do lojista**: plugin WordPress (até US$ 49/mês), app da Wix (US$ 6,99/mês), freelancer (US$ 499 a US$ 5.000, Seahawk) e pedidos no Workana. É contra isso que o Dole compete, não contra as leiloeiras.
- **O vocabulário do leiloeiro profissional**: "marca branca", "ao vivo, cronometrado e silencioso", "transmissão de vídeo" (iRostrum, WeAuction).
- **O formato "live" de venda no Instagram** (Troca de Luxo, na Forbes: "quem responde primeiro leva", 500 pessoas simultâneas) é o comportamento que o Dole transforma em leilão.

## Anexo B: user stories (cada uma cita o sinal de origem)

1. **Lojista pequeno de Instagram (descoberta).** Quero aprender a fazer um leilão com meus seguidores, porque tenho estoque parado e vejo outras lojas vendendo em live, mas esbarro na **falta de informação**: o Google me devolve sorteio e rifa, com dúvida sobre o que é permitido. *(Fonte: SERP de "como fazer leilão no Instagram", 14 de 14 sobre sorteio, rifa ou loja; iDinheiro "rifa no Instagram: é legal?"; Forbes sobre a Troca de Luxo.)*
2. **Lojista "faça você mesmo" (consideração).** Quero decidir entre plugin de WordPress, app da Wix ou contratar alguém para montar meu site de leilão, porque quero gastar pouco, mas esbarro no **cansaço de comparar e na dúvida de preço**. *(Fonte: Hostinger "7 melhores plugins", apps da Wix com preço, 6 pedidos no Workana, estimativa da Seahawk.)*
3. **Leiloeiro profissional (consideração e decisão).** Quero comparar sistemas de leilão ao vivo em sites de avaliação, porque vou conduzir pregões com centenas de pessoas e não posso falhar no ao vivo, mas esbarro na **falta de confiança**: não acho avaliações, clientes nem quem está por trás do Dole. *(Fonte: 13 de 18 resultados em G2/Capterra/B2B Stack; "marca branca" e "transmissão" no iRostrum e no WeAuction; resenha da ClickBid sobre ajustes durante o evento ao vivo.)*
4. **Comprador no celular, vindo da bio (decisão).** Quero ver na hora qual peça está em leilão, quando começa e o lance atual, e saber se a loja é de verdade, porque tenho medo de golpe de leilão falso, mas esbarro na **falta de confiança**: o pagamento é combinado pelo WhatsApp, o mesmo sinal de alerta dos guias, e a loja não diz quem é. *(Fonte: SERP antigolpe, com Serasa, Conta Azul, Canaltech e 400 sites falsos em SP; 6 páginas do siteconfiavel avaliando domínios de leilão.)*
5. **Comprador pesquisador ou colecionador (descoberta e consideração).** Quero achar lotes de um modelo com referência, ano, estado e valor final dos encerrados, para calibrar meu lance, mas esbarro na **falta de informação**: o produto do Dole mostra "Referência: —", uma frase de descrição e nenhum valor final. *(Fonte: 10 de 16 lotes do Catawiki em "leilão Rolex", com título "Rolex - Datejust - 116233 - Homem - 2000-2010" e preços finais; notícias com "lances a partir de R$ 1 mil".)*

## Anexo C: personas e notas (escala do plugin, 25 pontos por dimensão)

| Persona | Página avaliada | Relevância | Clareza | Confiança | Ação | Total | Faixa |
|---|---|---|---|---|---|---|---|
| Comprador pesquisador (vem do Google) | Produto | 12 | 13 | 9 | 10 | **44** | Precisa de trabalho |
| Leiloeiro profissional | Home | 13 | 14 | 6 | 12 | **45** | Precisa de trabalho |
| Lojista "faça você mesmo" | Home | 12 | 15 | 8 | 17 | **52** | Precisa de trabalho |
| Comprador no celular (vem da bio) | Loja, leilão e produto | 18 | 14 | 10 | 19 | **61** | Bom |
| Lojista pequeno de Instagram | Home | 17 | 19 | 8 | 19 | **63** | Bom |

Da mais fraca para a mais forte:

- **Comprador pesquisador (44).**
  - Relevância: o produto existe, mas o título não tem "leilão" e a referência está vazia.
  - Clareza: o status e o lance inicial aparecem; o valor final e o leilão, não.
  - Confiança: não diz quem vende.
  - Ação: arrematado = beco sem saída.
  - Melhorar: "Arrematado por R$ X em {data} no leilão {nome}", "Próximos leilões da loja", título "{peça} em leilão · {loja}", `Product`/`Offer`.
- **Leiloeiro profissional (45).**
  - Relevância: a home fala com o lojista de Instagram; os recursos profissionais estão lá (prorrogação de 15 s, anulação com motivo, banimento, planilha), mas espalhados em âncoras.
  - Clareza: falta uma tabela de especificações.
  - Confiança: sem clientes, sem empresa e sem contato (D-48).
  - Ação: só autosserviço, sem demonstração.
  - Melhorar: `/recursos/pregao-ao-vivo` com especificações e limites honestos (até 500 pessoas por auditório, D-21; vídeo só por link do YouTube, D-26; sem lance presencial, D-35), link "Ver uma loja de exemplo" e, se o usuário liberar, diretórios.
- **Lojista "faça você mesmo" (52).**
  - Relevância: nada compara o Dole com plugin, app ou freelancer.
  - Clareza: preço claro.
  - Ação: boa.
  - Melhorar: `/blog/plugin-wordpress-app-wix-ou-plataforma-de-leilao` com tabela (custo inicial, mensalidade, lance em tempo real, prorrogação, manutenção e segurança, tempo até o primeiro leilão) e CTA "Criar loja grátis".
- **Comprador no celular (61).**
  - Relevância e Ação boas ("Primeira vez aqui?", "Quero participar", agenda).
  - Clareza: no modelo Eletrônicos, o H1 é "Produtos" e o banner toma a primeira tela; o título do leilão é genérico; o LCP do leilão no celular é 7,2 s no `next dev`, a medir em produção.
  - Confiança: não diz quem vende.
  - Melhorar: H1 com o nome da loja, banner mais baixo, "Quem vende", `/ajuda/comprar-com-seguranca`.
- **Lojista pequeno de Instagram (63).**
  - Relevância e Clareza boas: "Estoque parado e seguidores no Instagram" e os 3 passos.
  - Confiança: fraca (D-48, oferta que vence hoje, "sem cartão" x D-54).
  - Ação: forte, mas sem alternativa de menor compromisso.
  - Melhorar: corrigir a oferta, o guia `/blog/como-fazer-leilao-no-instagram` e "Ver uma loja de exemplo".

Problema que se repete: **Confiança é a dimensão mais baixa nas 5 personas** (6 a 10 de 25). No B2B, parte disso é custo da D-48 (decisão do usuário). No B2C, não depende da D-48: é "quem vende" na loja e uma página de segurança para o comprador.

## Anexo D: páginas novas que fazem sentido (por prioridade)

| # | Página | Tipo | Consulta-alvo | Persona | Observação |
|---|---|---|---|---|---|
| 1 | Não é página nova: títulos, JSON-LD, sitemap e "Quem vende" nos modelos da loja | Produto, evento, vitrine | "leilão {marca} {modelo}", "{loja} leilão" | Compradores | Vale para todas as lojas de uma vez |
| 2 | `/ajuda/comprar-com-seguranca` e `/ajuda/como-dar-lance` | Artigo/ajuda | "leilão online é confiável", "como participar de leilão online" | Comprador no celular | `ajuda` já reservado; linkar de todas as lojas |
| 3 | `/blog/como-fazer-leilao-no-instagram` | Artigo de passo a passo | "como fazer leilão no Instagram", "leilão pelo Instagram é permitido" | Lojista de Instagram | Intenção sem resposta na SERP; revisão jurídica antes de publicar |
| 4 | `/modelos/relogios`, `/modelos/roupas`, `/modelos/eletronicos` | Híbrido (serviço + conteúdo) | "leilão de relógios para relojoaria", "leilão para brechó", "leilão de celulares" | Lojista por segmento | `modelos` já reservado; capturas e textos já existem nas abas |
| 5 | `/precos` | Landing de preço | "quanto custa plataforma de leilão", "taxa de leilão online" | Faça você mesmo e Instagram | `precos` já reservado; simulador pronto |
| 6 | `/blog/plugin-wordpress-app-wix-ou-plataforma-de-leilao` | Comparação | "criar site de leilão", "plugin de leilão WordPress" | Faça você mesmo | Compara caminhos, não marcas concorrentes |
| 7 | `/recursos/pregao-ao-vivo` | Híbrido | "sistema de leilão ao vivo", "software para leiloeiro" | Leiloeiro profissional | Reservar `recursos` antes |
| 8 | `/lojas` (diretório com adesão opcional) | Listagem | "leilão de relógios online" (agregador) | Comprador pesquisador | **Decisão do usuário** (D-01) |

Com o time de 2 pessoas (D-34), comece pelos itens 1 a 3: corrigem o B2C inteiro, atacam o único desencontro CRITICAL e não pedem uma rotina de blog. A home continua sendo a página de conversão; as novas levam até ela.

## Anexo E: SXO Gap Score por dimensão

| Dimensão | B2B (home) | B2C (vitrine) | Principal motivo |
|---|---|---|---|
| Tipo de página (0-15) | 5 | 11 | B2B: uma landing para SERPs de artigo e de diretório. B2C: o tipo existe (loja, leilão, produto) |
| Profundidade (0-15) | 7 | 5 | Home com 451 palavras e FAQ de 8 perguntas. Produto com 85, leilão com 98, categoria com 54 |
| Sinais de UX (0-15) | 12 | 9 | Home: CTA acima da dobra e LCP de 1,2 s, mas CLS de 0,301 no desktop. Loja: banner na primeira tela, H1 "Produtos", LCP do leilão a medir em produção |
| Schema (0-15) | 10 | 0 | Home: `Organization`, `WebSite`, `SoftwareApplication` (`Offer` vencendo) e `FAQPage`. Loja: nenhum |
| Mídia (0-15) | 11 | 7 | Home: hero animado, réplica das telas e fotos. Loja: fotos, mas sem `og:image` no leilão nem na home da loja |
| Autoridade (0-15) | 3 | 5 | B2B: sem prova social, empresa ou contato (D-48). B2C: WhatsApp e e-mail da loja, mas sem identificação de quem vende |
| Atualidade (0-10) | 3 | 5 | B2B: oferta vence hoje e há "Em breve" já implementado. B2C: leilões encerrados com data e resultado, produto sem valor final |
| **Total** | **51** | **42** | Média: **46** |

## Limitações
- O WebSearch não é a SERP do Google Brasil: não mostra anúncios, "As pessoas também perguntam", AI Overview, trecho em destaque, carrosséis nem pacote local, e a ordem é aproximada. Por isso as user stories usam títulos e domínios dos resultados, não PAA nem anúncios.
- Foram 8 buscas (o limite pedido), sem volume de busca (sem Planejador de palavras-chave nem DataForSEO).
- Domínio fora do ar: sem Search Console, posições ou CTR reais. A busca de marca "{loja} + leilão" não pôde ser testada (a loja de exemplo é fictícia); foi inferida pelas páginas do Catawiki `/u/` e do iArremate `/{casa}/{leilao}` que aparecem nas SERPs.
- A loja de exemplo tem dados de teste (tudo arrematado, categoria vazia, banner com data vencida). A nota da vitrine mede o modelo e o que ele leva o lojista a preencher, não uma loja real.
- O desempenho das páginas da loja vem do `next dev`. O LCP de 7,2 s do leilão não representa produção.
- Não renderizei de novo: o navegador do plugin bloqueia localhost, então usei os arquivos de `localhost-audit/raw` e as capturas. A classificação dos resultados foi feita pelo título, pela URL e pelo resumo, sem abrir cada página.
- Aspectos jurídicos (leilão x sorteio ou rifa, papel do leiloeiro oficial) não foram avaliados. O guia do item 3 do anexo D precisa de revisão jurídica.
- Sem wireframe (não foi pedido).

## Fontes das buscas
- [Hostinger: 7 melhores plugins de leilão](https://www.hostinger.com/br/tutoriais/?p=14640) · [Wix App Market: Auction Store](https://pt.wix.com/app-market/auction-store) · [Workana: sistema de leilões online](https://www.workana.com/job/sistema-de-leiloes-online) · [Itatiaia: sites e apps de leilão](https://www.itatiaia.com.br/economia/negocios/como-os-sites-e-aplicativos-de-leilao-estao-transformando-o-setor-no-brasil/)
- [Nuvemshop: sorteio no Instagram](https://www.nuvemshop.com.br/blog/como-fazer-sorteio-no-instagram/) · [Tray: como vender pelo Instagram](https://tray.com.br/escola/como-vender-pelo-instagram/) · [iDinheiro: rifa no Instagram](https://www.idinheiro.com.br/ganhar-dinheiro/renda-extra/como-fazer-rifa-no-instagram-entenda-se-e-legal/)
- [Capterra Brasil: iRostrum](https://www.capterra.com.br/software/184014/irostrum) · [G2: Auctria](https://www.g2.com/pt/products/auctria/reviews/auctria-review-8780385) · [B2B Stack: Auctria](https://www.b2bstack.com.br/product/auctria)
- [Seahawk: site de leilões com WordPress](https://seahawkmedia.com/pt/wordpress/construir-site-de-leiloes/) · [WPBeginner: site de leilão](https://www.wpbeginner.com/pt/plugins/how-to-build-an-online-auction-site-using-wordpress/)
- [Gazeta SP: relógios de luxo em leilão online](https://www.gazetasp.com.br/economia/relogios-de-luxo-entram-em-leilao-online-com-lances-a-partir-de-r-1/) · [Exame: leilão de relógios de luxo](https://exame.com/casual/leilao-de-relogios-de-luxo-tem-rolex-com-lance-a-partir-de-r-50/) · [Catawiki: lote Rolex Datejust](https://www.catawiki.com/pt/l/102180066-rolex-datejust-116233-homem-2000-2010) · [Catawiki: vendedor watchbonafide](https://www.catawiki.com/pt/u/2985305-watchbonafide?page=2)
- [Forbes: resale de luxo ao vivo](https://forbes.com.br/infomercial/2022/01/resale-de-luxo-e-ao-vivo/) · [iArremate: catálogo](https://www.iarremate.com/vittoriaz/001) · [Monitor Mercantil: relógios, malas e Romero Britto](https://monitormercantil.com.br/relugios-malas-e-romero-brito/)
- [Serasa: golpe do leilão falso](https://www.serasa.com.br/premium/blog/golpe-leilao-falso-como-identificar-para-nao-cair) · [Canaltech: 7 dicas para leilões online](https://canaltech.com.br/seguranca/7-dicas-para-participar-de-leiloes-online-com-seguranca/) · [AutoPapo: fraudes em leilões](https://autopapo.com.br/noticia/leiloes-de-carros-online-evitar-golpes/) · [siteconfiavel: leiloei.com](https://www.siteconfiavel.com.br/site/leiloei-com)

## Dados estruturados para o audit-data.json (Search Experience)
```json
{"category":"Search Experience","score":46,"subscores":{"b2b_home":51,"b2c_vitrine":42},
 "findings":[
  {"severity":"High","title":"Desencontro de tipo de página no B2B (CRITICAL em 'como fazer leilão no Instagram', HIGH em 'sistema de leilão' e 'criar site de leilão')","file":"apps/web/public/index.html:74-78; apps/web/src/app/sitemap.ts:4-10"},
  {"severity":"High","title":"Vitrines sem caminho de descoberta (fora do sitemap, sem links da plataforma)","file":"apps/web/src/app/sitemap.ts:4-10"},
  {"severity":"High","title":"Títulos e dados do leilão e do produto genéricos, sem JSON-LD","file":"apps/web/src/app/[slug]/leilao/[leilao]/page.tsx:11; apps/web/src/app/[slug]/produto/[produto]/page.tsx:18"},
  {"severity":"High","title":"Confiança do comprador: o fluxo coincide com a lista de sinais de golpe; a loja não diz quem vende","file":"apps/web/src/lib/api-types.ts:69-84"},
  {"severity":"High","title":"Oferta 'Grátis até 30/11/2026' vence hoje; 'Em breve', 'sem cartão' e 'e-mail confirmado' contradizem D-54 e D-56","file":"apps/web/public/index.html:7,12,34,99,552,604; apps/api/src/Storefront/Domain/StoreTerms.php:27"},
  {"severity":"Medium","title":"Autoridade do B2B quase nula (D-48, decisão do usuário) e ausência em diretórios","file":"specs/10-decisoes.md D-48"},
  {"severity":"Medium","title":"Rotas novas colidem com slugs de loja: reservar e incluir em SITE_ROUTES","file":"apps/web/src/proxy.ts:8-20; apps/api/src/Storefront/Domain/StoreSlug.php:21-28"},
  {"severity":"Medium","title":"H1 'Produtos' no modelo Eletrônicos e banner tomando a primeira tela no celular","file":"apps/web/src/components/store/templates/home.tsx:377"},
  {"severity":"Medium","title":"Produto arrematado sem valor final nem próximo passo","file":"apps/web/src/app/[slug]/produto/[produto]/page.tsx:47"},
  {"severity":"Medium","title":"Sem Open Graph no leilão e na home da loja (compartilhamento no WhatsApp)","file":"apps/web/src/app/[slug]/leilao/[leilao]/page.tsx:11"},
  {"severity":"Low","title":"Categoria vazia indexável","file":"apps/web/src/app/[slug]/categoria/[categoria]/page.tsx:11-15"},
  {"severity":"Low","title":"Loja de exemplo com a categoria 'Super Clones'","file":"dados locais"},
  {"severity":"Info","title":"FAQPage na home (rich result aposentado em 07/05/2026)","file":"apps/web/public/index.html:35-43"}
 ]}
```
