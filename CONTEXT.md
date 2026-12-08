# Dole Leilão — Contexto do domínio

Glossário que vale para código, interface, issues e conversas. Detalhes e regras: [specs/03-dominio.md](specs/03-dominio.md). Decisões: [specs/10-decisoes.md](specs/10-decisoes.md).

## Termos

| Termo (pt-BR) | No código | Definição |
|---|---|---|
| Leiloeiro | `Auctioneer` | Empresa ou pessoa (CPF/CNPJ) dona de uma loja. É o tenant. |
| Loja | `Storefront` | Vitrine pública do leiloeiro em `/{slug}`: modelo + personalização. |
| Modelo | `template` | Visual base da loja: `watches` (Relógios), `fashion` (Roupa), `electronics` (Eletrônicos). |
| Primeiros passos | `OnboardingProgress` | Seção do dashboard do leiloeiro novo com 4 passos: dados da empresa → produtos → pagamento → leilão. Calculada a partir dos dados reais (D-42, D-55). |
| Participante | `Bidder` | Pessoa cadastrada **numa loja** para dar lances. A conta vale só para aquele leiloeiro. |
| Cadastro completo | `Bidder::isEligible()` | Nome, CPF e telefone (o cadastro já pede os três). Habilita o participante automaticamente nos lotes da loja. Foto/avatar é opcional. |
| E-mail confirmado | `require_verified_email` (configuração do lote) | O lote pode exigir o e-mail confirmado para dar lances. Padrão: não exige (D-56). |
| Produto | `Product` | Item do catálogo do leiloeiro. Tem fotos, link do YouTube, ficha técnica livre, valor inicial e incremento (R$) e, opcional, o valor do produto (`reference_price`), mostrado ao cliente como "valor médio de mercado". |
| Lote de leilão (ou Leilão) | `Auction` | **O grupo de itens leiloados naquele dia**, com data e hora. No painel: "lote". Na loja: "leilão". |
| Item | `AuctionItem` | Um produto dentro de um lote. Vai a pregão sozinho, um de cada vez. |
| Pregão | estado do `AuctionItem` | A disputa ao vivo de um item: abre, recebe lances, prorroga, encerra. |
| Lance | `Bid` | Oferta de um participante num item. Nunca é alterado nem apagado (só anulado com motivo). |
| Lance automático | `AutoBid` | Valor máximo que o participante autoriza o sistema a ofertar por ele. |
| Incremento | `Increment` | Acréscimo mínimo sobre o lance atual, em reais, livre por produto. O lance não precisa ser múltiplo dele. |
| Arrematação | `Award` | Resultado de um item encerrado com vencedor (o arrematante). |
| Auditório | (tela) | Página pública do lote ao vivo: pregão + chat. |
| Notificação | `Notification` | Aviso no sino do painel ou da loja (D-43). Só o contexto de Notificações cria; os outros publicam eventos. |
| Quero participar | `AuctionParticipation` | Interesse do participante num leilão. Não é aprovação (D-44): só define quem recebe os avisos do leilão. |
| Banimento | `Ban` | Bloqueio de um participante numa loja, com efeito imediato. |
| Leiloeiro banido | `AuctioneerStatus::Suspended` | Loja tirada do ar pela equipe Dole Leilão no painel do dono (D-82): os leilões em andamento e agendados são cancelados e a loja mostra o aviso com o suporte@. Não confundir com o banimento de participante (`Ban`). |
| Isenção de taxas | `FeeExemption` | Período em que o leiloeiro não paga a taxa por item arrematado, ligado pela equipe Dole Leilão (D-83). Vale na hora da cobrança; o patrocínio continua cobrado. |
| Taxa | `ItemFee` | O que o Dole Leilão cobra por item arrematado: alíquota única pela faixa do valor (D-47). Item sem venda não paga. |
| Faixa da taxa | `FeeTier` | Intervalo de valor com a alíquota e a vigência (tabela `fee_tiers`). |
| Quem paga a taxa | `FeePayer` | Escolha do lote: o leiloeiro **assume** (`auctioneer`) ou **repassa ao vencedor** (`bidder`). O débito é sempre no cartão do leiloeiro. |
| Cartão do leiloeiro | `CreditCard` | Cartão de crédito em Configurações → Pagamento, exigido para agendar lotes. Cadastrado pela Stripe (o banco confere na hora); guarda só a referência da Stripe, bandeira, 4 últimos dígitos, nome e validade (D-54, D-77). |
| Débito da taxa | `FeeCharge` | A soma das taxas dos itens arrematados de um lote encerrado, uma por lote (`fee_charges` + `award_fees`). O patrocínio é cobrado à parte (D-73). |
| Cobrança | `Payment` | Uma coisa a cobrar do leiloeiro, com a situação no gateway: a taxa de um lote ou um patrocínio (tabela `payments`). É o que aparece em Configurações → Cobranças (D-80). Paga no cartão ou com Pix; pode ser recusada, ter novas tentativas e estornos. "Vencida" = taxa recusada ou com Pix gerado e não pago, o que bloqueia agendar e patrocinar (D-78). |
| Gateway de pagamento | `PaymentGateway` | A porta para quem processa os pagamentos (hoje a Stripe, `StripePaymentGateway`). Só o contexto `Billing` fala com ela (T-47). |
| Página Ao vivo | contexto `Discovery`; rotas `app/aovivo/` | Página da plataforma em `/aovivo` ("Leilões ao vivo" na tela) que junta os leilões agendados e ao vivo de todas as lojas, com busca e a lista de leiloeiros. O clique leva à loja (D-67). |
| Mostrar na página Ao vivo | `listed_in_discovery` | Interruptor da loja (Configurações → Página Ao vivo), ligado por padrão. Desligado, a loja e os leilões dela não aparecem no `/aovivo`. |
| Leiloeiro verificado | `AuctioneerReputation::isVerified()` | E-mail do dono confirmado e pelo menos 1 item arrematado que não seja desistência (D-68). Calculado, sem aprovação manual. |
| Categoria da plataforma | `MarketCategory` | Uma das 12 categorias fixas, escolhida por lote, que filtra a página Ao vivo (D-69). Não é a categoria da loja (`Category`), que é livre. |
| Patrocínio | `Sponsorship` | Plano pago para um lote aparecer com destaque na página Ao vivo, do momento em que é salvo até o fim do leilão. Cobrado quando o plano é gravado, no cartão ou com Pix (D-73, D-77). |
| Plano de destaque | `SponsorshipPlan` (`diamond`, `gold`, `silver`) | Diamante, Ouro e Prata, com preço, textos e limite de vagas na tabela `sponsorship_plans` (muda-se no banco). |
| Procurados por você | (tela; `dl_seen` no navegador) | Os últimos leilões e itens que a pessoa abriu, guardados só no aparelho dela (D-70). |
| Equipe Dole Leilão | `PlatformAdmin` (contexto `Platform`) | Dono e operação da plataforma, com login próprio no painel `/admin` (D-81). Não tem loja. |

## Palavras na interface (D-65)

Os termos acima valem para o código, as specs e as conversas. Na tela de quem anuncia (site, cadastro, login, painel e e-mails da plataforma) o texto fala com gente comum, não com "lojista":

| No código e nas specs | Na tela de quem anuncia |
|---|---|
| Leiloeiro (falando com ele) | você / quem anuncia / vendedor |
| Loja | sua página de leilões, ou sua página; nos botões da conta, conta ("Criar conta grátis") |
| Pregão | leilão ao vivo (tela de condução, seção do lote); disputa (o item em pregão) |
| Arrematante | quem arrematou (texto corrido) / comprador (rótulos curtos e colunas) |
| Incremento | quanto sobe cada lance |
| Auditório | sala do leilão |
| Estoque / audiência, comunidade | seus itens / seus contatos, grupos e seguidores |

A loja pública (o lado de quem dá lance) e os textos para o participante ainda usam "loja", "leiloeiro" e "pregão" nos rótulos que já existiam ("Em pregão", "Destaque do leiloeiro").

## Evite

- "Lote" para um produto isolado. Use **item**.
- "Usuário" sem qualificar. Diga **leiloeiro** ou **participante**.
- "Leilão" no código para o item. `Auction` é sempre o lote do dia.
- "Vitrine" para a página Ao vivo. Vitrine é a loja do leiloeiro.
- "Destaque" sozinho no código. O selo pago é o **patrocínio** (`Sponsorship`); o "Destaque do leiloeiro" do auditório são as falas do leiloeiro (T-37), outra coisa.
