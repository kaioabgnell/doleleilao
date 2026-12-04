# Loja modelo TickSpark

Loja de demonstração para mostrar o Dole Leilão funcionando: leilão de relógios, modelo Relógios,
20 produtos, 5 categorias, logo e 3 banners. Os produtos, as descrições e os lances iniciais vêm do
catálogo em PDF "Leilão Watch Select" (04/12/2026). O nome da empresa do PDF não é usado.

| Arquivo | O que é |
|---|---|
| `loja.json` | Cadastro (e-mail, CNPJ fictício, telefone fictício), visual da loja, endereço e banners |
| `produtos.json` | Categorias e os 20 produtos. Valor do produto = lance inicial + R$ 1.200,00; cada lance sobe R$ 100,00 |
| `assets/produtos/` | Uma foto por produto (1600 × 1600), recortada do PDF |
| `assets/logo/` | Logo TickSpark em SVG (texto em curvas) e PNG transparente, positiva e negativa, e o símbolo |
| `assets/banners/` | 3 banners, cada um em versão computador (1920 × 640) e celular (1080 × 1350) |
| `leilao.json` | Leilão "Noite dos Automáticos": 19/12/2026 às 19h, 10 itens, 3 min por item, 1 min de intervalo, o tempo volta para 30 s; o resto no padrão |
| `assets/leilao/` | Capa do leilão (1600 × 2000; o conteúdo cabe no corte quadrado do celular) |
| `tickspark.css` | CSS customizado da loja (Configurações → CSS customizado, D-66): uma fonte só, rótulos sem caixa-alta, vitrine em duas colunas no celular, fotos inteiras no quadro, as mesmas margens em todas as páginas |
| `criar-loja-modelo.mjs` | Monta a loja pela API, como um leiloeiro faria no painel |

## Como criar

```bash
# local (API em http://127.0.0.1:8000)
LOJA_SENHA='senha-da-conta' node infra/loja-modelo/criar-loja-modelo.mjs

# produção
API_URL=https://api.doleleilao.com.br/api/v1 LOJA_SENHA='senha-da-conta' node infra/loja-modelo/criar-loja-modelo.mjs
```

O script pode rodar de novo: entra na conta se ela já existir e só cria o que falta. O CSS só
entra se a loja ainda não tiver um (o que for ajustado no painel é mantido); para trocar pelo
arquivo, rode com `CSS=substituir`.

O leilão só sai do rascunho (agendado e visível na loja) com um cartão em Configurações → Pagamento
(D-54). Sem cartão, o script avisa e deixa o leilão em rascunho. A data e a capa ("19 dez") são fixas:
se a réplica for depois de 19/12/2026, troque `starts_at` em `leilao.json` e refaça a capa.

Depois do cadastro, a loja só fica pública com o e-mail confirmado: abra o link do e-mail
"Confirme seu e-mail no Dole Leilão" que chega em `loja_modelo@doleleilao.com.br`.
