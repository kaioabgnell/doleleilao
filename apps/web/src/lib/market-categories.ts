import type { MarketCategoryKey } from "./api-types";

/**
 * Categorias da plataforma (D-69): lista fixa, igual a `MarketCategory` na API. A chave é o endereço
 * em `/aovivo/{categoria}`. Diferente das categorias da loja, que são livres.
 */
export const MARKET_CATEGORIES: { key: MarketCategoryKey; name: string }[] = [
  { key: "relogios", name: "Relógios" },
  { key: "celulares-eletronicos", name: "Celulares e eletrônicos" },
  { key: "roupas-calcados", name: "Roupas e calçados" },
  { key: "joias", name: "Joias e bijuterias" },
  { key: "casa-decoracao", name: "Casa e decoração" },
  { key: "ferramentas", name: "Ferramentas" },
  { key: "veiculos-pecas", name: "Veículos e peças" },
  { key: "colecionaveis", name: "Colecionáveis" },
  { key: "arte-antiguidades", name: "Arte e antiguidades" },
  { key: "esportes", name: "Esportes" },
  { key: "brinquedos-games", name: "Brinquedos e games" },
  { key: "outros", name: "Outros" },
];

export function marketCategory(key: string): { key: MarketCategoryKey; name: string } | null {
  return MARKET_CATEGORIES.find((c) => c.key === key) ?? null;
}
