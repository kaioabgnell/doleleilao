# AI Search Readiness (GEO)
Nota: 52/100 (média ponderada: Citabilidade 55 × 25% + Estrutura 65 × 20% + Multimodal 55 × 15% + Autoridade e marca 30 × 20% + Acesso técnico 55 × 20%).

Escopo: acesso dos rastreadores de IA, citabilidade da home (`apps/web/public/index.html`), entidade e marca, conteúdo que depende de JS (home e lojas) e llms.txt. Medido em 30/11/2026 contra `http://localhost:3000` (`next dev`), com `curl` usando os user-agents de cada robô e extração com trafilatura 2.4.0 (o runtime do plugin). Não fiz buscas externas sobre a marca (o domínio não está no ar).

Notas por plataforma (estimativa, antes do lançamento):

| Plataforma | Nota | Motivo principal |
|---|---|---|
| Google AI Overviews / AI Mode | 58 | Segue o Googlebot, que executa JS: lojas legíveis. A home é boa. Pesam os fatos vencidos e a entidade fraca |
| ChatGPT Search (OAI-SearchBot) | 45 | Não executa JS. Nas lojas, title e description chegam no `<body>` e o conteúdo dentro de `<div hidden>` |
| Perplexity (PerplexityBot) | 45 | Mesmo caso do ChatGPT |
| Bing Copilot (Bingbot) | 52 | Bingbot está na lista de bots do Next: metadados no `<head>`. O conteúdo da loja continua num bloco `hidden` |

## O que funciona

- **A home é HTML estático, sem depender de JS para o texto.** `raw/home.json`: `mode_used: "raw"`, `is_spa: false`. O CSS não esconde texto antes do JS: o hero tem `data-enter="off"` (`index.html:91`). O canvas da multidão (`index.html:92`) é decorativo e o `aria-label` da cena (`index.html:101`) descreve o que acontece.
- **O robots.txt libera todos os robôs de busca** e bloqueia só as áreas privadas (`robots.ts:6`: `/painel`, `/api/`, `/design-system`, `/*/minha-conta`, `/*/api/`). Nenhum rastreador de IA está bloqueado hoje.
- **A home tem estrutura boa:** H1 "Plataforma de leilão online para lojistas" (`index.html:96`), H2 por seção, 8 perguntas reais em H3 (`index.html:601-608`) com respostas de 1 a 3 frases.
- **Números concretos e verificáveis:** as faixas da taxa (7,5% / 6% / 5% / 2,5%, `index.html:546-549`), R$ 0 de mensalidade, prorrogação de 15 s (`index.html:606`), 10 cores e 3 modelos (`index.html:491-500`). O simulador já vem com um exemplo no HTML do servidor: "Faixa de 6%: taxa de R$ 21,00" (`index.html:521`).
- **JSON-LD em grafo com `@id`:** `Organization`, `WebSite` e `SoftwareApplication`, todos com o nome "Dole Leilão" (`index.html:30-45`). O logo `/brand/dole-leilao-512.png` responde 200.
- **As páginas da plataforma** (`/cadastro`, `/privacidade`) têm metadados no `<head>` para qualquer robô. A privacidade é datada ("Atualizada em 08 de novembro de 2026") e diz quem é controlador e quem é operador: um trecho bom para citação.
- **Título, description e H1 da home são coerentes** e trazem o termo-chave "plataforma de leilão online ao vivo para lojistas".

## Achados

### [High] Lojas: para robôs de IA, o `<title>`/description chegam no `<body>` e o conteúdo vem num `<div hidden>` trocado por JS
- Evidência: `curl -A` com os UAs de GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot e PerplexityBot em `/relojoaria-demo`. O `</head>` fecha no byte 2505 e o `<title>` aparece no byte 58 847, já no `<body>`. A description vem logo depois. Com Bingbot, o `<title>` fica no byte 2613, dentro do `<head>`. Do texto da página, 1 942 de 1 990 caracteres ficam dentro de `<div hidden id="S:0|1|2">`. Fora deles só sobra o título. O mesmo vale para produto (594 de 644), leilão (555 de 582), categoria, leilões e quero-leiloar. Por que acontece:
  - `apps/web/src/app/[slug]/layout.tsx:37` envolve a loja inteira num `Suspense` cujo fallback é um esqueleto `animate-pulse`. Com `cacheComponents: true` (`next.config.ts:6`), o HTML inicial é esse esqueleto e o conteúdo chega por streaming.
  - Os metadados entram por *streaming metadata*. A lista padrão de "HTML-limited bots" do Next 16.4.5 (`node_modules/next/dist/shared/lib/router/utils/html-bots.js`) tem Bingbot, applebot, WhatsApp e LinkedInBot, mas **nenhum robô de IA**.
- Por que importa (primeiro princípio): GPTBot, OAI-SearchBot, ClaudeBot e PerplexityBot não executam JS. Eles leem o HTML como chega. Um analisador que procura o `<title>` no `<head>` ou que descarta elementos `hidden` vê uma página vazia. O trafilatura ainda extrai o texto, mas fora de ordem. Nada garante que o parser de cada fornecedor faça o mesmo. As lojas são a parte B2C, onde estão os produtos e os leilões que alguém perguntaria a um assistente.
- Correção recomendada:
  1. `apps/web/next.config.ts`: adicione `htmlLimitedBots`. Atenção: a opção **substitui** a lista padrão, então copie a padrão e acrescente os de IA, por exemplo `...|Yeti|googleweblight|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|CCBot|Amazonbot|DuckAssistBot` com flag `i`. Isso põe os metadados no `<head>` para esses robôs.
  2. Para o conteúdo: deixe os dados públicos da loja cacheáveis (`'use cache'` + `cacheTag` em `getStorefront`, `getAuctions` e `getProduct`, descartados quando a loja muda). Assim cabeçalho, H1 e lista de produtos entram no shell estático. Deixe em `Suspense` pequenos só o que lê cookie (`getBidder`, `getFavoriteIds`, banner de e-mail). O fallback da loja inteira em `[slug]/layout.tsx:37` sai.
- Como saber se falhou / validar: `curl -s -A "OAI-SearchBot/1.3" http://localhost:3000/relojoaria-demo/produto/omega-speedmaster-professional`. O `<title>` tem de vir antes de `</head>` e o `<h1>` não pode estar dentro de `[hidden]`. Repita com `next build && next start`, porque o dev não representa a produção (não verifiquei o build).
- Depende de / desbloqueia: desbloqueia canonical e JSON-LD de Product nas lojas, que só ajudam se chegarem no `<head>`/HTML inicial. Tem a mesma causa do produto inexistente com HTTP 200: `notFound()` chamado depois que o streaming começou.

### [High] Fatos vencidos ou contraditórios na home e no JSON-LD (gratuidade, cartão, "quem paga")
- Evidência: "Grátis até 30/11/2026" aparece em `index.html:7, 12, 99, 527, 619`, no JSON-LD (`index.html:34` `Offer price "0"`, sem `priceValidUntil`) e no FAQ (`index.html:36, 601`). O prazo vence hoje. Os outros pontos:
  - "Sem cartão de crédito e sem mensalidade" (`index.html:99`, `619`), mas a D-54 torna o cartão **obrigatório para agendar** um lote. O painel diz isso em `apps/web/src/app/painel/configuracoes/pagamento/page.tsx:19`. O FAQ está correto ("o cadastro não pede cartão"); o hero e o rodapé generalizam.
  - "Quem paga: leiloeiro ou arrematante → Em breve" (`index.html:552`), mas a D-54 já definiu a escolha por lote ("Assumir a taxa" ou "Repassar ao vencedor"). A própria resposta do FAQ (`index.html:602`) já diz isso e termina com "Em breve, mais informações".
- Por que importa: buscadores generativos citam a frase literal. A partir de amanhã, um assistente responderia "é grátis até 30/11/2026" (já vencido) e "não precisa de cartão", e o leiloeiro descobriria o contrário no passo 3 do painel. Fato errado citado custa confiança e gera suporte.
- Correção recomendada (o texto é decisão do usuário): em `index.html`, troque a promessa com data pelo estado vigente a partir de 01/12/2026 ("Criar a loja e cadastrar é grátis; a taxa vale só para item arrematado; o cartão é pedido para agendar o primeiro leilão"). No JSON-LD, substitua o `Offer price 0` por uma oferta que descreva a taxa por faixa, ou ao menos ponha `priceValidUntil: "2026-11-30"`. Alinhe "quem paga" com a D-54.
- Como saber se falhou / validar: `grep -n "30/11/2026\|Sem cartão" apps/web/public/index.html` não devolve nada que contradiga as D-47/D-54. Teste o JSON-LD no Rich Results Test depois do lançamento.
- Depende de / desbloqueia: o P-10 (gateway) não bloqueia o texto. A regra de "quem paga" já está decidida.

### [Medium] Sem política explícita por robô de IA no robots.txt (busca × treino)
- Evidência: `robots.ts:6` gera um único grupo `User-Agent: *`. Saída de `/robots.txt`: `User-Agent: * / Allow: / / Disallow: /painel …`. Hoje, sem querer, vale "tudo liberado, busca e treino".
- Por que importa: cada robô controla uma coisa diferente.
  - **Busca (convém liberar):** OAI-SearchBot (aparecer no ChatGPT Search; a OpenAI diz que mudanças levam cerca de 24 h), Claude-SearchBot (indexação da busca do Claude), PerplexityBot, Bingbot (Bing e Copilot) e Googlebot (Search e AI Overviews).
  - **Acionados pelo usuário:** ChatGPT-User, Claude-User e Perplexity-User buscam a página quando alguém pede. A OpenAI avisa que, para o ChatGPT-User, "robots.txt rules may not apply" e que ele não decide se o site aparece no Search.
  - **Treino (opcional bloquear):** GPTBot (treino da OpenAI, **não** governa o ChatGPT Search), ClaudeBot (treino da Anthropic, **não** governa a busca do Claude), CCBot, Applebot-Extended (só treino da Apple Intelligence, não tira do Siri/Spotlight) e Google-Extended. O Google-Extended governa treino e grounding do Gemini/Vertex e o treino dos modelos de IA da Busca; **não** tira o site da Busca nem dos AI Overviews, que seguem o Googlebot.
  - As lojas expõem fotos e descrições dos lojistas. Liberar treino é uma escolha que afeta o conteúdo deles.
- Correção recomendada (`apps/web/src/app/robots.ts`): passe `rules` para um array, com a lista de bloqueios privados numa constante. Ponha os robôs de busca e os acionados pelo usuário num grupo com `allow: "/"` e os mesmos bloqueios. Ponha os de treino num grupo próprio, liberado ou bloqueado conforme a decisão do usuário. **Cuidado:** um robô com grupo próprio ignora o grupo `*`, então os `disallow` privados têm de se repetir em cada grupo. Aproveite para tirar o `host:` (`robots.ts:8`): `Host` é diretiva só do Yandex e hoje sai com protocolo (`Host: http://localhost:3000`).
- Como saber se falhou / validar: `curl -s localhost:3000/robots.txt` mostra os grupos nomeados, cada um com `Disallow: /painel` e `Disallow: /*/minha-conta`. Depois do lançamento, confira no testador de robots do Search Console.
- Depende de / desbloqueia: decisão do usuário sobre treino (nova, não reabre nenhuma D-).

### [Medium] A home não tem um trecho autocontido que defina o produto nem compare com o jeito atual (WhatsApp/live)
- Evidência: nenhuma frase do corpo diz "O Dole Leilão é …". A definição só existe no `<title>` e no JSON-LD (`index.html:34`). Não há trecho sobre "o que é leilão online ao vivo" nem comparação com leilão por grupo de WhatsApp ou live, embora `specs/01-visao-produto.md:5` descreva bem esse contraste (lances perdidos nas mensagens, sem registro auditável, cronômetro "de cabeça"). Nas respostas do FAQ, 4 de 8 começam com "Sim." ou "Não." e não repetem o sujeito (`index.html:601, 603, 607, 608`). Os parágrafos têm de 15 a 35 palavras, curtos demais para responder sozinhos.
- Por que importa: o motor generativo cita um trecho solto, fora da página. "Sim. Até 30/11/2026 todas as funcionalidades são gratuitas" não diz **o que** é gratuito. Perguntas como "como fazer leilão pelo Instagram" ou "plataforma de leilão online para loja" pedem uma definição e um contraste prontos.
- Correção recomendada (`index.html`, texto é decisão do usuário):
  - Logo abaixo do H1, ou como primeira dúvida do FAQ, um bloco de 40 a 60 palavras: "O Dole Leilão é uma plataforma brasileira de leilão online ao vivo para lojistas: você cria uma loja com a sua marca, marca o dia do leilão e seus seguidores dão lances pelo celular, com cronômetro do servidor, lance automático e chat."
  - Uma dúvida "Qual a diferença entre fazer leilão no WhatsApp ou numa live e no Dole Leilão?", respondida com 3 contrastes concretos.
  - Reescreva as respostas para repetir o sujeito ("Não. O pagamento do arremate não passa pelo Dole Leilão: …").
  - Uma frase sobre a origem do nome ("dou-lhe uma, dou-lhe duas, dou-lhe três"; o auditório mostra "Dole 1, Dole 2, Dole 3").
- Como saber se falhou / validar: copie cada parágrafo isolado e pergunte se ele responde à pergunta sem o resto da página. Depois do lançamento, pergunte ao ChatGPT, Perplexity e Gemini "o que é o Dole Leilão" e compare com o bloco.
- Depende de / desbloqueia: ajuda o achado de entidade abaixo.

### [Medium] Entidade fraca e com risco de confusão: "Dole" (fruta), sem `sameAs`, gênero da marca inconsistente
- Evidência:
  - O `Organization` (`index.html:32`) tem só `name`, `url` e `logo`: falta `description`, `sameAs`, `areaServed`, `foundingDate`. A D-48 tira contatos e prova social (decisão do usuário, mas tem custo de GEO: sem perfis ligados, o modelo não tem como confirmar que a marca existe).
  - "Dole" é também a marca de frutas Dole Food Company, entidade forte nos modelos. Em nenhum lugar o site explica o nome. "Dole 3" aparece solto no alt do hero (`index.html:101`) e no registro ("Dole 3, vendido para carla.m", `index.html:580`).
  - Gênero misturado: "A Dole Leilão é gratuita mesmo?" (`index.html:36, 601`) contra "o Dole Leilão" e "do Dole Leilão" em 18 ocorrências no resto do produto (`privacy-policy.ts:11`, `entrar/page.tsx:10`, `loja-nao-encontrada/page.tsx:17`, e-mails da API).
  - O título da privacidade repete a marca: "Política de privacidade · Dole Leilão · Dole Leilão" (`raw/pages-summary.json`).
- Por que importa: o motor decide citar com base em uma entidade reconhecível e coerente. Nome ambíguo, sem perfis externos e com grafia variável dilui o sinal. A correlação de menções em YouTube, Reddit e Wikipedia com a citação em IA é bem maior que a de backlinks.
- Correção recomendada:
  - No JSON-LD: `description` (a mesma frase do bloco de definição), `areaServed: "BR"`, `knowsAbout: ["leilão online", "leilão ao vivo"]` e `sameAs` quando existirem perfis (Instagram é o canal do público).
  - Padronizar "o Dole Leilão" na home.
  - A frase da origem do nome.
  - Corrigir a duplicação no título da privacidade (`apps/web/src/app/privacidade/page.tsx`: tirar "Dole Leilão" do `title`, porque o template já põe).
  - Fora do site, depois do lançamento: um vídeo no YouTube mostrando o auditório e o perfil no Instagram.
- Como saber se falhou / validar: o validador do schema.org mostra `Organization.sameAs`. `grep -n "A Dole Leilão"` não devolve nada.
- Depende de / desbloqueia: `sameAs` e contatos dependem de rever a D-48 (decisão do usuário).

### [Medium] Tabela de taxas e listas viram texto colado na extração
- Evidência: o trafilatura (`raw/home.json`, `extracted_text`) devolve "Até R$ 100,007,5%", "R$ 0com tudo liberado", "2,5% a 7,5%por item", "01Crie a loja" e "Loja com sua marcaIncluído". A causa são `<li><span>…</span><b>…</b></li>` sem separador (`index.html:528, 543, 546-552`).
- Por que importa: "R$ 100,007,5%" é ambíguo para um modelo e a tabela de preços é o fato mais citável da página ("quanto custa").
- Correção recomendada (`index.html`): faça as faixas como `<table>` com `<th>Valor do item</th><th>Taxa</th>` ou como `<dl>`, ou ponha um espaço ou ": " visível entre os pares. Some uma frase-resumo: "A taxa é de 7,5% para itens de até R$ 100,00, 6% de R$ 100,01 a R$ 500,00, 5% de R$ 500,01 a R$ 1.000,00 e 2,5% acima disso. Exemplo: item arrematado por R$ 350,00 paga R$ 21,00."
- Como saber se falhou / validar: rode o `render_page.py` de novo (`CLAUDE_SEO_LOCAL_TARGETS=localhost:3000`). O `extracted_text` tem de mostrar "Até R$ 100,00: 7,5%".
- Depende de / desbloqueia: nada.

### [Low] `/llms.txt` (e qualquer `*.txt`/`*.xml` inexistente) responde HTTP 200 com "Loja não encontrada"
- Evidência: `/llms.txt`, `/llms-full.txt`, `/ai.txt`, `/license.xml` e `/foo.txt` dão 200 `text/html` com `<title>Loja não encontrada · Dole Leilão</title>` e `noindex`. `/nao-existe-xyz` dá 404. A causa é o matcher do proxy, que pula caminhos com extensão (`apps/web/src/proxy.ts:100`). Eles caem em `[slug]/layout.tsx:48` (`notFound()` depois de o streaming começar).
- Por que importa: é um soft 404. Ferramentas que checam `/llms.txt` recebem 200 e HTML. Sobre o llms.txt: o Google ignora e nenhum buscador grande confirma que usa. Para uma home de uma página só, já estática e legível, **não vale a pena agora**. Se quiser depois do lançamento, um `apps/web/public/llms.txt` curto (definição, preços, links de `/cadastro` e `/privacidade`) custa 15 minutos. RSL 1.0 / licença de uso: ausente, não necessário.
- Correção recomendada: em `[slug]/layout.tsx`, recuse slugs com ponto antes de qualquer streaming, já que o próprio proxy só aceita `[A-Za-z0-9-]`. Ou faça o proxy cobrir esses caminhos e responder 404.
- Como saber se falhou / validar: `curl -o /dev/null -w "%{http_code}" localhost:3000/llms.txt` → 404 (ou 200 `text/plain` se o arquivo for criado).
- Depende de / desbloqueia: mesma família do produto inexistente com 200.

### [Low] Texto de maquete no HTML (usuários e valores fictícios, URL fictícia)
- Evidência: as maquetes do auditório e do registro estão no DOM com `aria-hidden="true"` (`index.html:150, 240, 575`), mas o texto continua no HTML: "R$ 2.300,00 · por joao.r · 11 lances", "doleleilao.com.br/casa-do-relogio/leilao/sexta-20h" (`index.html:153`), "joao_relogios / Anulado". O passo a passo também aparece duas vezes, nas versões computador e celular (`index.html:301-311` e `332-355`).
- Por que importa: `aria-hidden` não é sinal para extratores. O trafilatura descartou, mas outros parsers podem citar valores fictícios ou duplicar os passos.
- Correção recomendada: baixa prioridade. Se mexer, desenhe os valores fictícios por CSS ou JS, ou deixe só uma versão dos passos no HTML.
- Como saber se falhou / validar: o `extracted_text` não traz "joao.r" nem a URL fictícia.
- Depende de / desbloqueia: nada.

### [Low] `og:image` relativo e canonical comentado na home
- Evidência: `index.html:13` `content="/share.jpg"` (o protocolo OG pede URL absoluta). `index.html:18`: canonical comentado "quando o domínio estiver no ar".
- Por que importa: os cartões de prévia do ChatGPT, Perplexity e WhatsApp podem não resolver uma URL relativa.
- Correção recomendada: **antes do lançamento**, `https://doleleilao.com.br/share.jpg` e descomentar o canonical.
- Como saber se falhou / validar: depurador de compartilhamento do Facebook/LinkedIn depois do lançamento.
- Depende de / desbloqueia: domínio no ar.

### [Info] FAQPage, multimodal e descoberta
- O `FAQPage` existe (`index.html:35-44`). O rich result de FAQ foi aposentado pelo Google em 07/05/2026. Nada a fazer; as perguntas continuam úteis como texto.
- Multimodal: imagens com `alt` ou `aria-label` descritivo, sem vídeo. As falas do hero ("Dou R$ 500,00") são desenhadas em canvas e não chegam a nenhum robô. Um vídeo curto do auditório (YouTube) seria o sinal externo de maior correlação com citação em IA. Fica para depois do lançamento.
- O sitemap só tem `/`, `/cadastro` e `/privacidade`. Lojas, produtos e leilões dependem de links para serem descobertos (tratado na auditoria técnica).

## Top 5 mudanças (impacto × esforço)
1. Atualizar os fatos com data, cartão e "quem paga" na home e no JSON-LD: 30 min de código, o texto é decisão do usuário.
2. `htmlLimitedBots` com os robôs de IA (30 min) e shell da loja com dados cacheados, sem fallback da loja inteira (0,5 a 1 dia).
3. Política explícita no `robots.ts`: busca liberada, treino por decisão do usuário (30 min).
4. Bloco de definição, comparação com WhatsApp/live e respostas do FAQ com sujeito (2 a 3 h de texto).
5. Taxas em `<table>`/`<dl>` com frase-resumo e exemplo (30 min).

## Não verificado
- Build de produção (`next build`/`start`): o streaming foi medido no `next dev`.
- Se os parsers reais de OpenAI, Anthropic e Perplexity descartam elementos `hidden`.
- Menções da marca (Wikipedia, Reddit, YouTube, LinkedIn): domínio fora do ar e buscas externas fora do escopo; DataForSEO indisponível.
- Documentação atual do PerplexityBot e do Google-Extended: só consultei as páginas da OpenAI e da Anthropic.
