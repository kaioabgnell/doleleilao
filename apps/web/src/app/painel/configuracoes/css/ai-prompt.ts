import { HOOKS, VARIABLES } from "./css-hooks";

export type TemplateKey = "watches" | "fashion" | "electronics";

/** O que o prompt sabe da loja: o modelo e o valor de cada variável do tema agora. */
export interface PromptTheme {
  template: TemplateKey | null;
  vars: Record<string, string> | null;
}

const TEMPLATE_NAME: Record<TemplateKey, string> = { watches: "Relógios", fashion: "Roupa", electronics: "Eletrônicos" };

export const WISH_PLACEHOLDER = "[Escreva aqui o que você quer mudar. Exemplo: deixar o topo preto com o nome da loja em dourado e os cartões de produto com cantos mais arredondados.]";

/**
 * Prompt para colar no Claude, no ChatGPT ou em outra IA (D-76): explica como a página da loja é
 * feita e o que a plataforma recusa (as mesmas regras de `CustomCss` na API), para a IA devolver um
 * CSS que já passa ao salvar.
 */
export function buildCssPrompt(theme: PromptTheme, currentCss: string): string {
  const template = theme.template
    ? `- Modelo da loja: ${TEMPLATE_NAME[theme.template]} (o .sf-store tem data-template="${theme.template}").`
    : "- A loja ainda não tem modelo escolhido.";
  const colors = theme.vars
    ? ["- Cores atuais (variáveis do tema, definidas no .sf-store):", ...VARIABLES.filter((v) => theme.vars?.[v]).map((v) => `  ${v}: ${theme.vars?.[v]};`)].join("\n")
    : `- Variáveis do tema, definidas no .sf-store: ${VARIABLES.join(", ")}.`;
  const hooks = HOOKS.map(([hook, label]) => `  .${hook}: ${label}`).join("\n");
  const css = currentCss.trim() === "" ? "(ainda não uso CSS próprio)" : "```css\n" + currentCss.trim() + "\n```";

  return `Você é especialista em CSS. Tenho uma loja de leilões online na plataforma Dole Leilão e quero mudar o visual dela com CSS. Escreva o CSS para eu colar no campo "CSS customizado" da loja.

O QUE EU QUERO
${WISH_PLACEHOLDER}

SOBRE A MINHA LOJA
${template}
${colors}
- O CSS que eu já uso está no fim deste texto. Mantenha o que eu não pedi para mudar.

COMO A PÁGINA É FEITA
- Use só estas classes. Elas são fixas; o resto do HTML usa classes utilitárias que mudam sem aviso, então não use outras classes nem a estrutura das tags:
${hooks}
- Toda a loja fica dentro do .sf-store. O mesmo CSS vale em todas as páginas: início, produto, categoria, lista de leilões e a sala do leilão ao vivo.
- O meu CSS entra depois do CSS do site, então uma regra simples já vale, sem !important.
- Para trocar uma cor ou um canto do tema, redefina a variável no .sf-store. Só as variáveis pedem !important:
  .sf-store { --store-primary: #1F5C4A !important; }
- Para valer só num modelo, use .sf-store[data-template="watches"] (Relógios), "fashion" (Roupa) ou "electronics" (Eletrônicos).

REGRAS (a plataforma recusa o CSS que quebrar alguma)
- Nada de endereço de fora: sem url(https://…), @import, image-set(), src() nem @font-face com arquivo. Imagem só embutida: url(data:image/svg+xml,…) ou url(data:image/png;base64,…).
- Fontes: só as que a página já carrega ou fontes do sistema (Georgia, "Times New Roman", "Helvetica Neue", Arial, system-ui, monospace).
- Sem "</", HTML, JavaScript, expression(), behavior: ou -moz-binding.
- No máximo 50.000 caracteres.
- Não esconda nem mude a faixa da Dole Leilão no alto da página (.sf-dole).
- Na sala do leilão (.sf-auction-page), não esconda o lance atual, o cronômetro nem o botão de dar lance.
- Texto legível: contraste de pelo menos 4,5:1 com o fundo. Botões e links com pelo menos 44 px de altura no celular.
- Tem que funcionar no celular (390 px de largura) e no computador. Pode usar @media.

COMO RESPONDER
- Responda só com o CSS completo, num único bloco de código, pronto para colar (o que eu já tinha mais o novo).
- Um comentário curto em português antes de cada bloco de regras dizendo o que ele muda.

MEU CSS ATUAL
${css}
`;
}
