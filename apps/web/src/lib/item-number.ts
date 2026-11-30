import type { CSSProperties } from "react";

/**
 * Coluna do número do item nas listas do lote: a largura cabe o maior número do lote (a posição
 * pode ter 3 ou 4 dígitos), então o número nunca invade o nome. Use o estilo na lista e a classe
 * `itemNumberClass` no número.
 */
export function itemNumberColumn(items: { position: number }[]): CSSProperties {
  const digits = String(Math.max(1, ...items.map((i) => i.position))).length;
  return { "--item-no-w": `${digits + 0.5}ch` } as CSSProperties;
}

export const itemNumberClass = "w-[var(--item-no-w,1.5rem)] shrink-0 text-right tabular";
