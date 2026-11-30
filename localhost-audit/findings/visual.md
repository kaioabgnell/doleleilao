# Visual
Nota: 76/100 (home e loja bem resolvidas e sem overflow; descontos por 404 sem marca, banner que consome a dobra no celular, hierarquia fraca no topo da loja e leilão encerrado sem CTA).

Observação: as capturas são 780 px de largura (2x de ~390 px CSS); tamanhos abaixo estão em px CSS. O botão redondo "N" no canto inferior direito de todas as capturas da loja é o indicador do `next dev` e não existe em produção; não foi contado como defeito.

## O que funciona
- Home, celular (`home-mobile.png`): H1 "Plataforma de leilão online para lojistas" (~40 px), subtítulo, CTA "Criar loja grátis" em largura total (~44 px de altura) e CTA duplicado no cabeçalho, tudo visível sem rolar. Há uma mini-demo ao vivo (cartão "Ao vivo", R$ 500,00) já na dobra, o que mostra o produto.
- Home, desktop (`home-desktop.png`): H1, subtítulo, dois CTAs ("Criar loja grátis" e "Ver o auditório") e navegação completa acima da dobra. Ilustração do auditório ocupa o resto, sem sobreposição.
- `mobile_horizontal_overflow` é `false` em home, loja-home, loja-leilao, loja-produto, loja-categoria e produto-inexistente (`raw/pages-summary.json`). Não há rolagem horizontal da página.
- Loja no celular: busca em largura total, abas de categoria com rolagem horizontal (o "Rel" cortado na borda direita sugere que há mais), botões "Copiar link" e "WhatsApp" lado a lado com ~44 px de altura (`loja-leilao-mobile.png`), preço grande e legível (`loja-produto-mobile.png`).
- Texto corrido com ~16 px ou mais no celular em todas as páginas; contraste dos títulos e do vinho dos links bom.
- Não há banner de cookie, pop-up nem interstício intrusivo em nenhuma captura.
- Consistência: a identidade da loja (logo Watch, vinho) é aplicada de forma uniforme em loja-home, leilão, produto e categoria; a home institucional tem identidade própria (marrom), o que é coerente com o modelo multi-loja.

## Achados

### [Medium] 404 de produto inexistente é o padrão do Next, em inglês, sem a cara da loja
- Evidência: `screenshots/produto-inexistente-mobile.png` e `-desktop.png`: fundo branco, "404 | This page could not be found." centralizado, sem cabeçalho, busca, categorias, rodapé nem link de saída. `raw/pages-summary.json` mostra `produto-inexistente` com status 200 e H1 "404" (já em outra frente: status deveria ser 404). Já `loja-inexistente` (loja que não existe) devolve 404 com H1 "Loja não encontrada", portanto o projeto sabe tratar isso para a loja, mas não para o produto.
- Por que importa: quem chega por link antigo do Instagram vê uma tela morta em outro idioma, sem caminho para os outros produtos; abandona. Para o buscador, 200 com conteúdo de erro é soft 404.
- Correção recomendada: criar `apps/web/src/app/[slug]/not-found.tsx` (e chamar `notFound()` em `produto/[produto]/page.tsx`, `leilao/[leilao]/page.tsx`, `categoria/[categoria]/page.tsx`) em pt-BR, dentro do layout da loja: título "Produto não encontrado", frase curta e botões "Ver leilões" e "Voltar ao início da loja". Confirmar que o status HTTP sai 404 (no `next dev` o streaming pode manter 200; validar em build de produção).
- Como saber se falhou / validar: `curl -I http://localhost:3000/relojoaria-demo/produto/xxx` retorna 404; a captura mostra o cabeçalho e o rodapé da loja.
- Depende de / desbloqueia: achado de soft 404 da frente técnica.

### [Medium] Banner da loja ocupa a dobra inteira no celular e empurra o conteúdo para baixo
- Evidência: `screenshots/loja-home-mobile.png`: depois de logo, busca e abas, o banner "Novidades em breve, 24 de novembro" (formato retrato, ~450 px de altura) toma ~55% da tela; o H1 "Produtos" e os primeiros cartões só aparecem no fim da dobra, cortados. O banner não é clicável de forma visível e não tem CTA. A data "24 de novembro" já passou (hoje 30/11/2026) e a própria loja tem leilão encerrado em 27/11.
- Por que importa: no celular o visitante vê um aviso desatualizado em vez de leilão ao vivo ou próximo; o LCP também tende a ser essa imagem grande.
- Correção recomendada: limitar a altura do banner no celular (ex.: razão 16:9 ou 4:3 com `object-cover`, máx. ~220 px) e trocar a arte quando a data passar; se houver leilão ativo ou agendado, mostrar o cartão do leilão com contagem e botão "Entrar no leilão" acima dos produtos. Conteúdo do banner é do lojista; o ajuste de layout é do código.
- Como saber se falhou / validar: em 390x844, H1 "Produtos" e pelo menos um cartão de produto completo visíveis sem rolar.
- Depende de / desbloqueia: LCP da loja-home.

### [Medium] Leilão encerrado não tem próximo passo no celular nem no desktop
- Evidência: `screenshots/loja-leilao-mobile.png` e `-desktop.png`: página "Coleção Novembro" com selo "Encerrado" e lista do resultado (1 item). Abaixo, só o aviso do chat e o rodapé; não há link "Ver próximos leilões", "Ver produtos" nem "Seguir loja". Desktop deixa ~250 px de vazio entre o aviso do chat e o rodapé.
- Por que importa: quem chega pelo compartilhamento (WhatsApp) em um leilão acabado cai em beco sem saída; perde-se a chance de levar para o próximo leilão.
- Correção recomendada: em `apps/web/src/app/[slug]/leilao/[leilao]/page.tsx`, quando o status for encerrado, adicionar bloco com botão primário "Ver próximos leilões" (`/{slug}/leiloes`) e "Ver produtos".
- Como saber se falhou / validar: a captura mostra um botão primário abaixo do resultado.
- Depende de / desbloqueia: nada.

### [Low] Cabeçalho da loja no celular sem "Cadastre-se" e sem "Quero leiloar"; rodapé alto
- Evidência: `screenshots/loja-home-mobile.png`: só "Entrar" no canto; no desktop há "Entrar", "Cadastre-se" e "Quero leiloar". O cabeçalho inteiro (logo, busca, abas) ocupa ~330 px de 844, quase 40% da dobra. No rodapé (`loja-categoria-mobile.png`) cada link tem ~48 px de altura e ocupam uma coluna longa de ~600 px; os toques ficam bons, mas a página fica comprida.
- Por que importa: a conversão em cadastro no celular (público principal vindo do Instagram) depende de achar a conta; o cabeçalho alto reduz espaço útil.
- Correção recomendada: no celular, trocar "Entrar" por "Entrar / Cadastre-se" ou ícone de conta com menu; deixar a busca recolhida em ícone ou rolar junto com a página (sem fixar). Rodapé em duas colunas.
- Como saber se falhou / validar: captura 390x844 com cadastro acessível em até um toque e produto visível na dobra.
- Depende de / desbloqueia: nada.

### [Low] Produto: dobra no celular mostra só a foto e o preço; breadcrumb incompleto
- Evidência: `screenshots/loja-produto-mobile.png`: o breadcrumb mostra só "Início" (na categoria aparece "Início / Relógio Luxo", `loja-categoria-mobile.png`); a foto ocupa ~360 px; o título aparece só depois de ~620 px, e o estado ("Arrematado") e o preço no limite da dobra. Desktop (`loja-produto-desktop.png`) está bom: título, preço, status e foto lado a lado. A caixa "Referência —" mostra travessão sem valor.
- Por que importa: em produto ativo o botão de lance precisa estar à vista; aqui o produto está arrematado, então não foi possível ver o CTA de lance no celular (não verificado).
- Correção recomendada: no celular, mostrar título e preço antes da foto grande ou reduzir a foto (máx. ~300 px); completar o breadcrumb com a categoria/nome do produto; ocultar "Referência" quando vazio.
- Como saber se falhou / validar: em 390x844, título, preço e CTA aparecem sem rolar.
- Depende de / desbloqueia: nada.

### [Low] Home: "Grátis até 30/11/2026" aparece na dobra e vence hoje
- Evidência: `screenshots/home-mobile.png` (linha abaixo do CTA) e `home-desktop.png` (abaixo dos botões).
- Por que importa: a promessa expira na data da auditoria; a prova de gratuidade na dobra vira informação errada e pode custar confiança. Se a data for decisão de negócio, é "decisão do usuário", mas o texto precisa ser atualizado antes do lançamento.
- Correção recomendada: `apps/web/public/index.html`: revisar o texto da linha de apoio do hero e a meta description/OG.
- Como saber se falhou / validar: busca por "30/11/2026" no HTML não retorna resultado desatualizado.
- Depende de / desbloqueia: decisão de preços.

### [Low] Home: texto de apoio pequeno e CLS no desktop
- Evidência: `home-desktop.png`: linha "Grátis até..." e rótulos dos chips da ilustração ("Lance automático", "Na frente") com ~11-12 px; no celular a linha de apoio tem ~13 px e cinza claro. Rótulos de chip são decorativos; a linha de apoio é informação. O CLS de 0,301 do desktop (`raw/perf-lab.json`) é compatível com a demo animada (cartão "Ao vivo", mensagem do leiloeiro com cursor) mudando de tamanho; não foi possível ver o deslocamento em captura estática.
- Por que importa: leitura em tela pequena e estabilidade visual do primeiro viewport.
- Correção recomendada: subir a linha de apoio para 14-16 px e escurecer; reservar altura fixa (`min-height`/`aspect-ratio`) para o cartão e as mensagens da demo.
- Como saber se falhou / validar: CLS abaixo de 0,1 no desktop.
- Depende de / desbloqueia: D-62 (desempenho do institucional), decisão do usuário.

### [Info] Elementos que parecem estranhos mas são esperados
- O botão "N" circular é o indicador do `next dev`.
- Aviso de WebSocket em `loja-leilao` (`ws://localhost:8085` fechado) é o Reverb local fora do ar; sem efeito visual nas capturas.
- Banner da loja tem a faixa "LEILÃO DOLE LEILAO" cortada nas bordas; é característica da arte do lojista.

## Não verificado
- Menu hambúrguer da home aberto, tablet (768 px), 320 px de largura e estados com leilão ao vivo (botão de lance, chat) no celular: só havia capturas de leilão encerrado e produto arrematado.
- Alvos de toque medidos só a olho nas capturas (sem medição por script).
- Páginas /cadastro, /entrar, termos e quero-leiloar não têm captura; só dados de texto.
