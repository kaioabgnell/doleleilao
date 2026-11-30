# Conteúdo e E-E-A-T
Nota: 46/100 (média ponderada: home institucional 62 e vitrines 32. Desconta afirmações que vencem hoje ou contradizem decisões já implementadas, a falta de termos da plataforma e as páginas da loja rasas, embora os dados para enriquecê-las já existam)

E-E-A-T (modelo interno da skill, não é peso do Google):

| Fator | Peso | Nota | Motivo |
|---|---|---|---|
| Experiência | 20% | 45 | O produto aparece em ação (réplicas das telas reais, registro de lances). Sem casos e sem loja real (D-48). Na demo, a foto do produto parece imagem de fabricante, não foto própria |
| Especialidade | 25% | 70 | Detalhes concretos e verificáveis: prorrogação de 15 s, cronômetro do servidor, Argon2id, faixas da taxa, simulador |
| Autoridade | 25% | 20 | Sem identificação da empresa, sem `sameAs`, sem perfis e sem "quem somos" (D-48, e o domínio ainda não está no ar) |
| Confiabilidade | 30% | 38 | Preço transparente e política de privacidade publicada. Mas há promessas que vencem hoje, "sem cartão" desmentido pelo painel, a taxa omitida na vitrine e termos aceitos sem existirem |
| **Total** | | **44** | |

Prontidão para citação por IA: **40/100** (home 55: FAQ com respostas autocontidas, tabela de faixas com números explícitos. Vitrines 20: quase nenhum fato citável, e o texto extraído da home em `raw/home.json` perde o H1 e todos os H2).

Legibilidade da home (cerca de 500 palavras de prosa, sem rótulos de interface): 10,4 palavras por frase, 1 frase com mais de 20 palavras, Flesch adaptado ao português (Martins) **76,7**, ou seja, fácil. Contagem: 451 palavras em `pages-summary.json`, no piso de 500 da home. Para uma página única de SaaS (D-48), a profundidade está adequada.

## O que funciona

- Proposta clara para o lojista já no primeiro bloco. O H1 "Plataforma de leilão online para lojistas" (index.html:96), o lead (index.html:97) e o título (index.html:6) usam o mesmo termo principal sem repetição forçada: "leilão online" aparece 1 vez no corpo e "leilão" 11 vezes. A palavra-chave está natural.
- O texto é concreto e verificável, sem adjetivos de virtude: "O tempo do item é prorrogado, por padrão em 15 segundos" (index.html:606), "Senhas guardadas com Argon2id" (index.html:566), "Anular um lance exige motivo" (index.html:564). Isso é bom para o E-E-A-T e para citação por IA.
- Preço transparente: 4 faixas explícitas, item sem lance a R$ 0, sem mensalidade e um simulador (index.html:519-553).
- A política de privacidade tem estrutura LGPD clara (11 H2), data de atualização e e-mail do encarregado (lib/privacy-policy.ts:66).
- A página de créditos tem autor, licença e origem de cada foto, com `noindex, follow` (credits.html).
- As vitrines têm "Primeira vez aqui?" com 4 passos e termos da loja com regras claras de lance, pagamento e banimento.
- O título e a descrição do produto vêm dos dados do lojista (produto/[produto]/page.tsx:17-20).

## Achados

### [High] "Grátis até 30/11/2026" vence hoje em 10 lugares, inclusive nos dados estruturados
- Evidência: index.html:7 (meta description), :12 (og:description), :34 (`SoftwareApplication.offers` com `"price":"0"` e "até 30/11/2026"), :36 (FAQ no JSON-LD), :99 (hero), :527 (cartão "Lançamento"), :601 (FAQ visível), :619 (fechamento). Também credits.html:12 e :90. A cobrança começa em 01/12/2026 (D-47).
- Por que importa: a partir de amanhã a página afirma algo falso sobre preço. É o tipo de inconsistência que o avaliador de qualidade marca como falta de confiança em página transacional. O snippet, a prévia social e a resposta de IA citam essa frase por semanas depois da troca, até o novo rastreamento.
- Correção recomendada: em `apps/web/public/index.html` e `credits.html`, trocar por um texto permanente, por exemplo: "Criar a loja e usar é grátis. Sem mensalidade. Taxa de 2,5% a 7,5% só no item arrematado." Remover o cartão "Lançamento" ou marcá-lo como encerrado. Trocar a pergunta "É gratuita mesmo? Até quando?" por "Quanto custa?". No JSON-LD, manter `price: "0"` para a assinatura e descrever a taxa em `offers.description`. Atualizar o FAQ visível e o JSON-LD juntos.
- Como saber se falhou / validar: `grep -n "30/11/2026" apps/web/public/*.html` deve achar só o comentário de autoria (linha 50). Conferir a prévia no WhatsApp ou no depurador de OG após o deploy.
- Depende de / desbloqueia: roadmap "Trocar o 'Em breve' do site pelo texto final (P-10)" (08-roadmap.md, seção Cobrança). Desbloqueia o achado seguinte.

### [High] "Sem cartão de crédito" contradiz D-54/D-55: o cartão é obrigatório para agendar
- Evidência: index.html:99 "Sem cartão de crédito e sem mensalidade", index.html:619 e credits.html:90 "Sem cartão de crédito". O próprio painel diz "Ele é necessário para agendar leilões" (app/painel/configuracoes/pagamento/page.tsx:19). O FAQ (index.html:601) fala só do *cadastro*, o que é tecnicamente correto, mas o hero não faz essa ressalva.
- Por que importa: o lojista descobre a exigência no passo 3 dos primeiros passos (D-55), depois de montar a loja. A promessa quebrada na hora de converter custa confiança e cadastros que não viram leilão.
- Correção recomendada: "Cadastro sem cartão. O cartão entra só para agendar o primeiro leilão: a taxa dos itens arrematados é debitada nele depois do leilão."
- Como saber se falhou / validar: nenhuma ocorrência de "Sem cartão" sem a ressalva. Conferir se o texto bate com `onboarding-section.tsx:23`.
- Depende de / desbloqueia: D-54, D-55.

### [High] "Quem paga: Em breve" e "Em breve, mais informações" já estão desatualizados
- Evidência: index.html:552 ("Quem paga: leiloeiro ou arrematante | Em breve"), :602 e :37 (JSON-LD). Isso já está decidido e implementado: débito no cartão do leiloeiro, um por lote, e as opções "Assumir a taxa" ou "Repassar ao vencedor" (D-54, D-58, D-59; roadmap marcado [x]).
- Por que importa: a pergunta que mais trava o lojista (quanto pago, quando e como) fica sem resposta, embora a resposta exista. Conteúdo desatualizado sobre dinheiro pesa direto em Confiabilidade.
- Correção recomendada: texto final (P-10), por exemplo: "A taxa é debitada no seu cartão de crédito uma vez por leilão encerrado, somando os itens arrematados. No cadastro do leilão você escolhe assumir a taxa ou repassá-la ao vencedor; se repassar, o vencedor vê o total com a taxa." Não prometer detalhes do gateway, que ainda está pendente.
- Como saber se falhou / validar: `grep -n "Em breve" apps/web/public/index.html` vazio.
- Depende de / desbloqueia: item aberto do roadmap "Trocar o 'Em breve, mais informações'".

### [High] A vitrine diz "Você só paga o item que arrematar", mas a mesma loja mostra a taxa repassada
- Evidência: components/store/templates/first-visit.tsx:6, na home de toda loja. Na página do leilão da mesma loja: "Apple Watch Arrematado por Kaio G. + taxa de 2,5% (R$ 77,50) = R$ 3.177,50" (raw/loja-leilao.aria.yaml). Os termos padrão da loja não citam a taxa (api/src/Storefront/Domain/StoreTerms.php:23-64).
- Por que importa: o comprador é o usuário final e o preço é informação essencial (CDC, art. 6º, III e art. 31). Uma afirmação absoluta, desmentida duas telas depois, mina a confiança na loja e na plataforma.
- Correção recomendada: em first-visit.tsx, trocar por "Cadastro, auditório e lances não custam nada. Você paga o item que arrematar e, quando o leilão informar, a taxa da plataforma." Em StoreTerms::DEFAULT, incluir a seção "## Taxa" ("Quando o leilão indicar, quem arremata paga também a taxa da plataforma, mostrada na página do leilão antes do lance"). Se o texto da loja for personalizado, os termos já salvos não mudam (`is_default`).
- Como saber se falhou / validar: home da loja sem "só paga o item". Em `/relojoaria-demo/termos`, a palavra "taxa" aparece.
- Depende de / desbloqueia: D-58 e D-59.

### [High] O cadastro do lojista pede aceite de "termos de uso" que não existem, e sem link
- Evidência: app/(acesso)/cadastro/register-form.tsx:204-205 tem "Li e aceito os termos de uso e a política de privacidade" em `<span>`, sem link. Não há rota de termos da plataforma em `apps/web/src/app/`. O roadmap confirma a pendência: "falta ... os termos de uso do leiloeiro com a plataforma" (08-roadmap.md:160, Fase 7).
- Por que importa: a partir de 01/12 a plataforma debita dinheiro no cartão. O contrato (taxa, momento do débito, contestação, cancelamento, suspensão) não está publicado em lugar nenhum. É o sinal de Confiança mais básico de um serviço pago.
- Correção recomendada: pendência conhecida da Fase 7, a decidir com o usuário. Quando entrar: página `/termos` da plataforma, ligada no rodapé da home, no cadastro (os dois `<span>` viram links) e no sitemap.
- Como saber se falhou / validar: os links do aceite abrem as páginas. `/termos` responde 200.
- Depende de / desbloqueia: revisão jurídica (Fase 7). Desbloqueia o próximo achado.

### [Medium] Sem prova social, sem contatos e sem identificação da empresa (decisão do usuário: D-48)
- Evidência: index.html:636 tem `<div class="socials"></div>` vazio. O rodapé traz só "© 2026 Dole Leilão" e "Privacidade" (:635). O `Organization` no JSON-LD (:32) tem só nome, URL e logo, sem `legalName`, `sameAs` nem `contactPoint`. Não há razão social nem CNPJ em nenhuma página, nem na política de privacidade.
- Por que importa: Autoridade e Confiança são os fatores mais fracos (20 e 38). O avaliador pergunta quem responde pelo site e como falar com ele, sobretudo quando há cobrança. Com serviço pago, o Decreto 7.962/2013 (art. 2º: nome empresarial, CNPJ, endereço físico e eletrônico) provavelmente se aplica, e a LGPD (art. 9º) pede a identificação do controlador. Vale confirmar com o jurídico.
- Correção recomendada (sem reabrir D-48: nada de depoimentos, números ou logos de clientes): uma linha legal no rodapé (razão social, CNPJ e o e-mail do encarregado que já existe), `legalName` e `email` no `Organization` e um link para uma loja de demonstração ("Ver uma loja de exemplo"), que é demonstração do produto e não prova social.
- Como saber se falhou / validar: o rodapé da home e `/privacidade` mostram razão social e CNPJ.
- Depende de / desbloqueia: decisão do usuário (D-48) e dados da empresa.

### [Medium] A política de privacidade não cobre o que já está no ar (cartão, cookie `dl_v`)
- Evidência: lib/privacy-policy.ts:46 diz "Usamos cookies necessários para manter você conectado". Mas a loja grava `dl_v` em todo visitante anônimo por 1 ano (`Set-Cookie: dl_v=...; Max-Age=31536000` em raw/store.json, D-60). O texto não cita os dados do cartão do leiloeiro (bandeira, 4 dígitos, nome, validade; D-54) e não identifica o controlador. A data é "Atualizada em 08/11/2026", anterior a D-54 e D-60. A revisão jurídica está pendente (privacy-policy.ts:3).
- Por que importa: é a página de Confiança que o próprio site indica (index.html:570). Se ela diverge do comportamento real, perde valor como sinal.
- Correção recomendada: incluir as seções "Dados de pagamento do leiloeiro" e "Cookie de visita (`dl_v`): contagem de quem está na loja, 1 ano", identificar o controlador e atualizar `PRIVACY_POLICY_UPDATED_AT`.
- Como saber se falhou / validar: a política cita `dl_v` e "cartão".
- Depende de / desbloqueia: revisão jurídica (Fase 7).

### [Medium] FAQ, mockup e termos padrão ainda exigem "e-mail confirmado" (contradiz D-56)
- Evidência: index.html:39 (JSON-LD) e :604 "fazem cadastro com CPF e e-mail confirmado", :442 "CPF e e-mail confirmado". StoreTerms.php:27 "nome, CPF, celular e e-mail confirmado" aparece em `/{slug}/termos` de toda loja com termos padrão. Pela D-56, o padrão é "Todos com cadastro" (nome, CPF e telefone) e o e-mail é exigência opcional do lote.
- Por que importa: é informação errada exatamente onde se mede o atrito para participar. Afasta compradores e desmente a home da loja ("Alguns leilões pedem também o e-mail confirmado", first-visit.tsx:12).
- Correção recomendada: "Para dar lance, fazem cadastro com nome, CPF e celular; o leiloeiro pode exigir e-mail confirmado em cada leilão." Mesma troca em StoreTerms.php:27.
- Como saber se falhou / validar: `grep -rn "e-mail confirmado" apps/web/public apps/api/src/Storefront` só acha as frases com "pode exigir".

### [High] Vitrines rasas (54 a 98 palavras), embora a plataforma já tenha os dados
- Evidência (pages-summary.json): categoria 54 palavras, leiloes 75, produto 85, quero-leiloar 89, leilao 98. No produto vendido, o destaque é "Lance inicial R$ 9.000,00" e o resto é "Este produto já foi arrematado." (product/[produto]/page.tsx:46-47, templates/product-detail.tsx:190-203): sem valor final, data, leilão ou link. O valor final já é público na página do leilão ("R$ 3.100,00"). No leilão encerrado, a descrição do lote só aparece antes do início (auditorium.tsx:498, dentro de `BeforeStart`) e os itens do resultado não têm link (auditorium.tsx:1205). A descrição do produto na demo tem 8 palavras.
- Por que importa: são essas URLs que ranqueariam para a cauda longa ("Omega Speedmaster leilão", "preço de arremate Rolex Datejust"). Preço de arremate, data e número de lances são dados primários e únicos, o melhor sinal de Experiência e o fato mais citável por IA. Página vendida que mostra só o lance inicial também induz o leitor a erro sobre o preço.
- Correção recomendada (gerado pela plataforma, sem trabalho do lojista):
  - **Produto vendido**: "Arrematado por R$ 3.100,00 em 27/11/2026 no leilão *Coleção Novembro*, depois de N lances", com link para o leilão. Exige um campo público agregado na API do produto (`last_result`: valor, data, slug do lote, nº de lances), sem dados do comprador.
  - **Produto em leilão**: link para o lote específico com data, hora e lance atual, não para `/leiloes` (product/page.tsx:42).
  - **Produto disponível**: link para a categoria e para "Quero participar" do próximo lote.
  - **Leilão encerrado**: mostrar a descrição, a data com ano, nº de itens, lances e participantes (`participants_count` já existe) e cada item com link para o produto.
  - **Categoria**: nº de itens e próximos lotes com itens dela.
- Como saber se falhou / validar: o produto vendido mostra o valor final e o link do lote. O leilão encerrado ganha mais de 150 palavras e um link por item.
- Depende de / desbloqueia: campo público na API. Desbloqueia o JSON-LD `Product`/`Offer`/`Event` da categoria Schema.

### [Medium] O lojista não tem onde escrever o texto da loja nem da categoria
- Evidência: `PublicStorefront` (lib/api-types.ts:150-171) não tem descrição, "sobre" nem cidade (o endereço é "Só no painel", :80-81). `StoreCategory` (:142-148) não tem descrição. Só produto e leilão têm `description`, os dois opcionais. A home da loja depende do bloco padrão "Primeira vez aqui?", igual em todas as lojas.
- Por que importa: hoje nenhuma página da loja diz quem vende, de onde e com que especialidade. Num leilão de usados, esse é o centro do E-E-A-T da loja.
- Correção recomendada: campos "Sobre a loja" (até cerca de 600 caracteres, mais cidade/UF opcional) e "Texto da categoria", exibidos na home da loja e na categoria. Na tela de produto do painel, um guia de descrição: estado, ano, o que acompanha, defeitos e um lembrete para usar fotos próprias, não imagens de fabricante.
- Como saber se falhou / validar: a home da loja mostra o texto próprio e a categoria tem uma introdução.

### [Medium] Categorias vazias no menu de todas as páginas, indexáveis
- Evidência: `/relojoaria-demo/categoria/relogio-luxo` responde 200, sem `noindex`, com "Nenhum produto nesta categoria por enquanto." (54 palavras) e é ligada no menu de toda página (raw/*.aria.yaml). O produto Omega não tem categoria, e o breadcrumb mostra só "Início".
- Por que importa: página vazia indexável é candidata a soft 404 e dilui a loja.
- Correção recomendada: esconder do menu as categorias sem produto (contagem na API) e, em categoria/[categoria]/page.tsx:11-15, devolver `robots: { index: false, follow: true }` quando `total === 0`.
- Como saber se falhou / validar: categoria vazia com `noindex` e fora do menu.

### [Low] Termos e "Primeira vez aqui?" idênticos entre lojas
- Evidência: os termos padrão (496 palavras) e first-visit.tsx mudam só o nome da loja.
- Por que importa: é boilerplate legítimo e não gera penalidade, mas não acrescenta conteúdo único. O conteúdo único depende dos achados anteriores.
- Correção recomendada: nada a remover. Avaliar `noindex, follow` em `/{slug}/quero-leiloar` (formulário de 89 palavras).

### [Low] Data sem ano nos leilões
- Evidência: lib/auction-time.ts:6 (`dayFormat` sem `year`) gera "sex., 27 de nov. · 20h" na lista de encerrados e no leilão.
- Por que importa: o arquivo de encerrados envelhece e, depois de um ano, a data fica ambígua. É um sinal de atualidade.
- Correção recomendada: incluir o ano quando for diferente do ano corrente, ou sempre nos encerrados.

### [Low] Créditos: alteração das fotos CC BY-SA marcada em só um item; OG copiado da home
- Evidência: credits.html marca "recortada" só em uma foto, embora a home recorte e fatie outras (passos-fatias, `au-crop1/2`). credits.html:11-12 reutiliza o og:title e og:description da home, com "grátis até 30/11/2026".
- Correção recomendada: indicar "redimensionada/recortada" em cada foto alterada e dar OG próprio à página.

### [Info] Pontos para a revisão jurídica (não é parecer)
- "Leiloeiro" é profissão regulamentada no Brasil (leiloeiro oficial, Decreto 21.981/1932). Vale revisar o uso do termo no marketing.
- Os termos padrão dão "até 7 dias" para comunicar problemas (StoreTerms.php:49), o que pode conflitar com os prazos do CDC (art. 26).
- A demo tem a categoria "Super Clones" (termo usado para réplicas) e um banner "Em breve" que aponta para https://instagram.com. Os termos não proíbem venda de falsificações. São dados de demonstração, mas vale prever a regra nos termos da plataforma.

### [Info] FAQPage na home
- Evidência: index.html:35-43. O rich result de FAQ foi aposentado em 07/05/2026. Não remover nem criar. As respostas continuam úteis como texto citável, desde que atualizadas conforme os achados acima.

# On-page
Nota: 54/100 (títulos e H1 da home bons; nas lojas, título fixo no leilão, descrição repetida em 8 de 9 páginas, H1 genérico, leilão sem `<main>` e pouca ligação entre produto e leilão)

## O que funciona
- Home: título com 62 caracteres e o termo principal, descrição com 152 caracteres, H1 único alinhado ao título, um H2 por seção e H3 nos recursos e no FAQ.
- Produto: título "Nome do produto · Loja" e descrição vinda do lojista. Categoria e termos com H1 correto e breadcrumb na categoria.
- `lang="pt-BR"` em todas as páginas. `/privacidade` e `/termos` têm hierarquia de headings limpa.
- `metadata_template.py` (14 pares título/descrição): `site_risk: low`, `templated_ratio: 0.0`, `shared_cta_phrases: {}`, sem padrão de metadados em massa com CTA. Esse teste não pega duplicação exata, tratada abaixo.

## Achados

### [High] Título fixo "Leilão" em todo leilão
- Evidência: leilao/[leilao]/page.tsx:11 `export const metadata: Metadata = { title: "Leilão" };` gera "Leilão · Relojoaria Demo" para todo lote de toda loja.
- Por que importa: títulos duplicados não dizem do que a página trata. Nas buscas e no compartilhamento, todos os lotes parecem iguais.
- Correção recomendada: `generateMetadata` com `getAuction`: "Coleção Novembro: leilão ao vivo em 27/11/2026 · Relojoaria Demo", e para os encerrados "Resultado: Coleção Novembro (27/11/2026) · Relojoaria Demo". A descrição sai da `auction.description` ou é gerada: "Leilão ao vivo de Relojoaria Demo em 27/11 às 20h, 8 itens: Apple Watch, … Lances pelo celular."
- Como saber se falhou / validar: dois lotes têm títulos diferentes.

### [High] A mesma meta description em 8 de 9 páginas indexáveis da loja
- Evidência: [slug]/layout.tsx:27 `Leilões online de ${name}, com lances ao vivo.` aparece em home da loja, leiloes, leilao, categoria, quero-leiloar, termos, entrar e cadastro (pages-summary.json). Só o produto tem descrição própria, e ela é cortada sem respeitar palavras (produto/page.tsx:19 `slice(0, 160)`). Quando a descrição está vazia (`""`), ela não cai no texto padrão.
- Por que importa: com descrição duplicada, o Google reescreve o snippet. O lojista perde o controle da mensagem e a página não se diferencia.
- Correção recomendada: descrição por rota. Leiloes: próximo lote, data e nº de itens. Categoria: "N peças de Relógio Luxo em leilão ao vivo na Relojoaria Demo". Quero-leiloar: "Mande fotos e conte o que quer leiloar…". Termos: "Regras de lance, pagamento e envio da Relojoaria Demo". Produto: completar descrições curtas com "Lance inicial R$ X · situação", cortar na última palavra e usar o texto padrão também para `""`.
- Como saber se falhou / validar: nenhuma descrição repetida entre as URLs indexáveis da loja.

### [Medium] H1 da home da loja é "Produtos"; o nome da loja não está no H1
- Evidência: components/store/templates/home.tsx:376 (modelo Eletrônicos sem leilão em destaque). Com destaque, o H1 vira o nome do lote (home.tsx:140, :241, :337).
- Correção recomendada: H1 com o nome da loja ("Relojoaria Demo: leilões online"), que pode ser visualmente discreto. "Produtos" e o lote em destaque descem para H2.

### [Medium] Página do leilão sem `<main>` e com um segundo `<header>` solto
- Evidência: raw/loja-leilao.rendered.html tem 0 `<main>`. A raiz é uma `<div>` (auditorium.tsx:266) e o `<header>` dela vira um segundo "banner" na árvore de acessibilidade.
- Por que importa: extratores de conteúdo principal (busca, IA, leitores de tela) usam `<main>`. É a página mais "viva" da loja.
- Correção recomendada: trocar a `<div>` raiz do `Auditorium` por `<main>`.

### [Medium] Pouca ligação entre produto, leilão e categoria
- Evidência: o resultado do leilão lista itens sem link (auditorium.tsx:1205 `<span>`). O produto em leilão liga para `/leiloes` genérico (produto/page.tsx:42), o vendido não liga para nada e o breadcrumb fica só em "Início" sem categoria. No lote agendado, a âncora é "Ver detalhes", genérica (auditorium.tsx:513-515). Os cards repetem o nome no nome acessível ("Macbook Pro 16GB Macbook Pro 16GB…").
- Por que importa: o produto só é alcançado pela grade paginada da home e pela categoria. Sem sitemap das lojas (categoria Técnico), há risco de páginas órfãs.
- Correção recomendada: link item → produto no resultado, produto → lote específico e âncora com o nome ("Ver o Apple Watch"). Imagem dentro do link do card com `alt=""`.

### [Medium] Home institucional com só 3 URLs internas (decisão do usuário: D-48)
- Evidência: a home só liga para `/entrar`, `/cadastro` e `/privacidade` (além de `credits.html`). Todo o resto são âncoras. D-48 define uma página só com âncoras.
- Por que importa: uma URL disputa todas as intenções B2B (preço, segmentos relógios/roupas/brechó/eletrônicos, "como fazer leilão no Instagram"). O termo "sistema de leilão online", comum nas buscas, não aparece.
- Correção recomendada: sem reabrir D-48, o próximo passo, quando o usuário quiser, são páginas por segmento e de preços. Agora, um link para uma loja de demonstração e o reforço natural de "leilão online ao vivo" no corpo.

### [Low] `/privacidade`: marca duplicada no título e página sem saída
- Evidência: o título sai "Política de privacidade · Dole Leilão · Dole Leilão" (privacidade/page.tsx:7 mais o template em layout.tsx:12). A página tem 0 links internos e a logo (privacidade/page.tsx:19) não é link.
- Correção recomendada: `title: "Política de privacidade"` e logo envolvida em `<Link href="/">`.

### [Low] 404 de produto em inglês
- Evidência: título "404: This page could not be found." (pages-summary.json, produto-inexistente). Não existe `not-found.tsx` em `apps/web/src/app`. O status 200 fica com a categoria Técnico.
- Correção recomendada: `app/[slug]/not-found.tsx` em pt-BR, com links para a home da loja e os leilões.

### [Low] Detalhes de headings e texto duplicado na home
- Evidência: H4 "14 lances, 1 anulado" (index.html:578) salta de H2 dentro de um mockup `aria-hidden`. Os 3 passos estão duas vezes no DOM, na lista de desktop e nos cartões de celular (index.html:300-364).
- Correção recomendada: trocar o H4 do mockup por `<p>`. A duplicação dos passos pode ficar (uma das versões fica oculta por CSS); é só um registro.

### [Info] UTM em link interno do rodapé das lojas (decisão do usuário: D-06/D-20)
- Evidência: store-footer.tsx:55 `https://doleleilao.com.br/?utm_source={slug}&utm_medium=footer`. Lojas e home estão no mesmo domínio.
- Custo: gera variantes `/?utm_source=…` da home. A mitigação é o canonical da home, comentado em index.html:18 até o domínio entrar no ar (antes do lançamento).

## Dados estruturados para audit-data.json (Content Quality)

```json
{
  "category": "Content Quality",
  "score": 46,
  "onpage_score": 54,
  "eeat": {"experience": 45, "expertise": 70, "authoritativeness": 20, "trustworthiness": 38, "weighted": 44},
  "ai_citation_readiness": 40,
  "metadata_template": {"site_risk": "low", "templated_ratio": 0.0, "shared_cta_phrases": {}, "exact_duplicate_descriptions": 8, "pages_checked": 14},
  "findings": [
    {"id": "C1", "severity": "High", "title": "Gratis ate 30/11/2026 vence hoje em 10 lugares, inclusive JSON-LD Offer", "files": ["apps/web/public/index.html:7,12,34,36,99,527,601,619", "apps/web/public/credits.html:12,90"]},
    {"id": "C2", "severity": "High", "title": "Sem cartao de credito contradiz D-54/D-55", "files": ["apps/web/public/index.html:99,619", "apps/web/public/credits.html:90"]},
    {"id": "C3", "severity": "High", "title": "Quem paga: Em breve desatualizado", "files": ["apps/web/public/index.html:37,552,602"]},
    {"id": "C4", "severity": "High", "title": "Vitrine diz que so paga o item, mas mostra taxa repassada; termos sem taxa", "files": ["apps/web/src/components/store/templates/first-visit.tsx:6", "apps/api/src/Storefront/Domain/StoreTerms.php"]},
    {"id": "C5", "severity": "High", "title": "Aceite de termos de uso inexistentes e sem link no cadastro do lojista", "files": ["apps/web/src/app/(acesso)/cadastro/register-form.tsx:204"]},
    {"id": "C6", "severity": "Medium", "title": "Sem identificacao da empresa nem contatos (decisao D-48)", "files": ["apps/web/public/index.html:32,635,636"]},
    {"id": "C7", "severity": "Medium", "title": "Politica de privacidade nao cobre cartao e cookie dl_v", "files": ["apps/web/src/lib/privacy-policy.ts:46"]},
    {"id": "C8", "severity": "Medium", "title": "E-mail confirmado obrigatorio contradiz D-56", "files": ["apps/web/public/index.html:39,442,604", "apps/api/src/Storefront/Domain/StoreTerms.php:27"]},
    {"id": "C9", "severity": "High", "title": "Vitrines rasas sem dados de resultado que a plataforma ja tem", "files": ["apps/web/src/app/[slug]/produto/[produto]/page.tsx:42-47", "apps/web/src/app/[slug]/leilao/[leilao]/auditorium.tsx:498,1205"]},
    {"id": "C10", "severity": "Medium", "title": "Sem campo de texto da loja e da categoria", "files": ["apps/web/src/lib/api-types.ts:142-171"]},
    {"id": "C11", "severity": "Medium", "title": "Categorias vazias no menu e indexaveis", "files": ["apps/web/src/app/[slug]/categoria/[categoria]/page.tsx:11-15"]},
    {"id": "O1", "severity": "High", "title": "Titulo fixo Leilao em todo lote", "files": ["apps/web/src/app/[slug]/leilao/[leilao]/page.tsx:11"]},
    {"id": "O2", "severity": "High", "title": "Meta description identica em 8 de 9 paginas da loja", "files": ["apps/web/src/app/[slug]/layout.tsx:27"]},
    {"id": "O3", "severity": "Medium", "title": "H1 da home da loja e Produtos", "files": ["apps/web/src/components/store/templates/home.tsx:376"]},
    {"id": "O4", "severity": "Medium", "title": "Pagina do leilao sem main", "files": ["apps/web/src/app/[slug]/leilao/[leilao]/auditorium.tsx:266"]},
    {"id": "O5", "severity": "Medium", "title": "Pouca ligacao produto-leilao-categoria", "files": ["apps/web/src/app/[slug]/leilao/[leilao]/auditorium.tsx:1205"]},
    {"id": "O6", "severity": "Low", "title": "Privacidade com marca duplicada no titulo e sem links", "files": ["apps/web/src/app/privacidade/page.tsx:7,19"]}
  ]
}
```

## Não verificado
- Os modelos Relógios e Roupa (a demo usa Eletrônicos), o leilão agendado ou ao vivo e o produto disponível ou em leilão: só existiam as capturas do lote encerrado e do produto vendido.
- O `render_page.py` falhou na loja (`raw/store.json`: `net::ERR_FAILED`). Usei o HTML renderizado já coletado.
- Os pontos legais (Decreto 7.962, LGPD art. 9º, CDC, "leiloeiro") são alertas para o jurídico, não parecer.
- Sem GSC nem dados de busca: o volume dos termos ("sistema de leilão online" e outros) não foi medido.
