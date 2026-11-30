# Prontidão para agentes de IA (Agentic Browsing)
Nota: 78/100 (Agent-UX por heurística manual sobre as árvores de acessibilidade; não é o score do plugin nem do Lighthouse)

Data: 30/11/2026. Alvo: http://localhost:3000. Método: leitura de `raw/*.aria.yaml` e `raw/*.rendered.html` + `curl`.

## Lighthouse Agentic Browsing (ESTIMATIVA, não medido)
O Lighthouse não rodou (npx bloqueado) e o navegador do plugin bloqueia localhost. Não há versão nem N medidos, então não existe fração oficial "X/N". Leitura qualitativa do que as auditorias de acessibilidade/interação cobrem, a partir das árvores:
- Nomes acessíveis de links/botões: passa nas 6 páginas lidas (sem link ou botão vazio; "Favoritar" repete por card, ver Medium).
- Rótulos de formulário: passa (todos os `textbox` têm nome, nos dois cadastros).
- Landmarks (banner, navigation, main, contentinfo): passa, com 2 ressalvas (loja-leilao sem `main`; cadastro da plataforma sem `banner`/`navigation`).
- Elementos interativos que não são botão/link: nenhum `div` com `onclick`/`role=button` encontrado em home e leilões. Canvas são decorativos (`aria-hidden`).
- Estimativa: sem falhas bloqueantes esperadas. Meça no domínio de produção com `lighthouse_agentic.py` antes do lançamento e registre como X/N com a versão.

## O que funciona
- Home: `banner`, `navigation "Principal"`, `main` com regiões nomeadas, "Pular para o conteúdo", H1 único. CTA "Criar loja grátis" -> `/cadastro` presente no topo, no hero, no card de preço e no rodapé (`home.aria.yaml`).
- Preço legível como texto: faixas 7,5% / 6% / 5% / 2,5%, mensalidade R$ 0, item sem lance R$ 0. O simulador tem `textbox` rotulado e `status` com resultado ("Faixa de 6%: taxa de R$ 21,00"), então um agente lê e opera.
- Formulários: `/cadastro` (plataforma) e `/{slug}/cadastro` com rótulo, dica e placeholder por campo, `group` e `radiogroup` nomeados, checkbox de termos nomeado, botão "Criar minha loja" / "Criar minha conta". Links "abre em nova aba" avisam no nome.
- Loja: link por produto com nome, atributos e "Lance inicial R$ ..." no nome acessível; produto com `dl` (lance inicial, incremento) e tabela com `caption`; data/hora do leilão em texto ("sex., 27 de nov. · 20h").
- Animações: os 3 `<canvas>` (`hc-canvas`, `au-fx`) são `aria-hidden`; a réplica animada tem `img` com descrição completa do fluxo e botão "Pausar animação". Nenhum conteúdo essencial só em canvas.
- Estados `Arrematado`/`Encerrado` em texto, não só cor.

## Tarefas principais (passo a passo para um agente)
- Lojista: home -> Preços (texto) -> "Criar loja grátis" -> `/cadastro` -> preencher 3 grupos -> "Criar minha loja". Concluível. Obstáculo: datas de preço (ver High).
- Comprador: `/relojoaria-demo` -> "Leilões" -> agenda -> leilão -> produto -> "Cadastre-se" -> formulário. Concluível. Hoje a agenda local diz "Nenhum leilão agendado", então não deu para ver o estado "ao vivo" com lance atual e cronômetro (não verificado).

## Política para agentes e descoberta (curl)
- `robots.txt` (200, text/plain): `User-agent: *` / `Allow: /`, bloqueia `/painel`, `/api/`, `/design-system`, `/*/minha-conta`, `/*/api/`. Sem grupos por bot de IA, sem `Content-Signal` (rascunho/proposta, vendor-matrix não consultado nesta execução).
- Access policy:
  - Treinamento (GPTBot, Google-Extended, CCBot etc.): sem regra própria, cai em `*` = permitido.
  - Busca (OAI-SearchBot, PerplexityBot, Googlebot): permitido por `*`.
  - Disparado pelo usuário (ChatGPT-User, Claude-User, agentes de navegador): permitido por `*`; áreas logadas bloqueadas.
  - Decisão sobre treinamento é do dono do produto; sem opinião aqui. Atenção: `Host: http://localhost:3000` e `Sitemap` apontam para localhost por causa de `NEXT_PUBLIC_SITE_URL`; no deploy devem usar o domínio.
- `/llms.txt`: HTTP 200 com `text/html` (é a rota dinâmica `/{slug}` devolvendo página, soft 404, não é um llms.txt). Idem `/ai-catalog.json` (200 HTML). `/.well-known/ai-catalog.json`, `security.txt`, `mcp.json`: 404.
- Markdown: `Accept: text/markdown` devolve `text/html`. Não há entrega em Markdown.

## Achados
### [High] A home depende de uma data que vence hoje, sem versão neutra
- Evidência: `home.aria.yaml`: "Grátis até 30/11/2026", card "Lançamento" e "A partir de 1º/12/2026"; FAQ "Até quando?". Hoje é 30/11/2026.
- Por que importa: um agente (ou pessoa) que consulta amanhã lê "grátis até ontem" e responde preço errado ao lojista; a taxa efetiva já está na página, mas a ordem a apresenta como futura. Decisão de preço é do usuário (D-62/D-48), o problema é só de texto.
- Correção recomendada: `apps/web/public/index.html`: a partir de 1º/12 trocar o card "Lançamento" por texto no passado ou remover e deixar o hero com "Sem mensalidade, taxa só sobre o item vendido (2,5% a 7,5%)". Evitar data absoluta no hero/rodapé.
- Como saber se falhou / validar: buscar "30/11/2026" em `index.html` após a virada; perguntar a um agente "quanto custa?".
- Depende de / desbloqueia: decisão do usuário sobre quando encerrar a promoção.

### [Medium] "Quem paga: leiloeiro ou arrematante: Em breve" e "Em breve, mais informações"
- Evidência: lista de taxas e FAQ na home. Também o destaque da loja com link "Em breve" para `https://instagram.com`.
- Por que importa: um agente que compara preço não consegue responder quem arca com a taxa; link "Em breve" para instagram.com genérico é ruído (nome acessível sem informação).
- Correção recomendada: publicar a regra quando decidida; na loja, esconder o destaque sem destino real ou dar nome descritivo.
- Como saber se falhou / validar: ler a seção Preços só pelo texto.
- Depende de / desbloqueia: decisão de produto.

### [Medium] Controles repetidos com o mesmo nome e passos como `button`
- Evidência: `loja-home.aria.yaml`: 6x `button "Favoritar"` sem o nome do produto; home: `button "01 Crie a loja"`, "02...", "03..." dentro de lista (parecem passos/abas, não ação).
- Por que importa: um agente que decide pelo nome acessível não sabe qual item será favoritado; botão que não faz nada confunde a planificação de ações.
- Correção recomendada: `aria-label="Favoritar Macbook Pro 16GB"` (e `aria-pressed`); se os passos são só seleção de ilustração, usar `role="tab"` ou `aria-expanded`, ou texto simples.
- Como saber se falhou / validar: nomes únicos na árvore de acessibilidade.
- Depende de / desbloqueia: nada.

### [Medium] Landmarks incompletos em páginas isoladas
- Evidência: `loja-leilao.aria.yaml` não tem `main` (o cabeçalho do leilão é um segundo `banner` e "Resultado do leilão" é `region` solta); `plataforma-cadastro.aria.yaml` só tem o link do logo, `main` e `alert`.
- Por que importa: agentes usam `main` para pular ao conteúdo; dois `banner` ambíguos.
- Correção recomendada: `apps/web/src/app/[slug]/leilao/[leilao]/page.tsx`: envolver em `<main>`, trocar o segundo `banner` por `<header>` dentro do `main`.
- Como saber se falhou / validar: árvore com um `main` por página.
- Depende de / desbloqueia: nada.

### [Medium] Estado "ao vivo" do leilão não verificado
- Evidência: só há leilão encerrado no ambiente local. A página mostra "Resultado do leilão" com `Arrematado por Kaio G. + taxa...`.
- Por que importa: o caso do comprador (lance atual, cronômetro, botão de lance) é o principal e não pôde ser inspecionado; cronômetro e lance que mudam por WebSocket precisam de `aria-live` (a home só tem 1 região `aria-live="polite"`).
- Correção recomendada: criar um leilão ao vivo no seed e reauditar; garantir nome acessível no campo/botão de lance e valor atual em `status`.
- Como saber se falhou / validar: árvore de um leilão em andamento.
- Depende de / desbloqueia: seed local.

### [Low] `llms.txt` e `ai-catalog.json` respondem 200 HTML (soft 404)
- Evidência: `curl -I /llms.txt` -> `200 text/html` (rota `[slug]`); `/.well-known/*` -> 404 HTML.
- Por que importa: cliente que busca o arquivo recebe HTML com status de sucesso. Combina com o achado já conhecido do produto inexistente em 200.
- Correção recomendada: corrigir o status do 404 de `[slug]` (não existe slug `llms.txt`). Criar `llms.txt` só se for útil (ver abaixo).
- Como saber se falhou / validar: `curl -I` retorna 404 ou `text/plain`.
- Depende de / desbloqueia: correção do 404 já em andamento no SEO.

### [Info] Oportunidades (não são defeitos), na ordem de custo-benefício
- `Markdown`: não vale agora. O HTML já é semântico e curto; manter uma segunda renderização custa mais que entrega. Reavaliar com muitas lojas e páginas de produto indexadas.
- `llms.txt`: barato (um arquivo estático com o que é a plataforma, preço e link do cadastro). Opcional; sem promessa de efeito em citação ou tráfego.
- `WebMCP` (rascunho/proposta, status a confirmar no vendor-matrix.md, não consultado nesta execução) e `ai-catalog.json` (rascunho): prematuro. O produto ainda não está no ar e as ações (lance, cadastro) exigem login e CPF; expor ferramentas para lance por agente traz risco antifraude e de regras de lance. Se um dia fizer sentido, começar só com leitura (listar leilões, ver lance atual).
- `Content-Signal` (proposta): só se o usuário quiser declarar política de treinamento; hoje fica implícita.
- Web Bot Auth: sem necessidade neste estágio.

## Não verificado
- Lighthouse real e Agent-UX do plugin (`agent_ux_check.py`); renderização de leilão ao vivo; `/entrar`, `/quero-leiloar` e termos só por amostra; vendor-matrix.md não lido para datar os rascunhos; ordem de foco e comportamento de teclado nos "passos" e abas.
- Sandbox: não renderizei nada; sem aviso de sandbox.

## JSON para audit-data.json (AI Search Readiness)
[
 {"title":"Home com datas de preço que vencem em 30/11/2026","severity":"high","description":"Hero, card Lançamento e FAQ citam 'grátis até 30/11/2026'.","recommendation":"Trocar por texto sem data absoluta a partir de 1º/12."},
 {"title":"Quem paga a taxa ainda 'Em breve'","severity":"medium","description":"Agentes não respondem quem arca com a taxa.","recommendation":"Publicar a regra quando decidida."},
 {"title":"Botões 'Favoritar' sem nome do produto","severity":"medium","description":"6 botões iguais na loja.","recommendation":"aria-label com o nome do item."},
 {"title":"Landmarks incompletos","severity":"medium","description":"Leilão sem main; cadastro da plataforma sem banner/nav.","recommendation":"Adicionar main/header."},
 {"title":"llms.txt e ai-catalog.json retornam 200 HTML","severity":"low","description":"Soft 404 da rota [slug].","recommendation":"Retornar 404 real."}
]
