/* Sem "use client": as classes servem também aos componentes de servidor (uma string exportada de um
   módulo de cliente chega ao servidor como referência, não como texto). */

/** Campos e botões da loja: usam as cores do leiloeiro (--store-*), legíveis também no fundo Ébano. */
export const storeInput =
  "sf-input block min-h-11 w-full rounded-field border border-store-border bg-store-surface px-3 text-base text-store-text placeholder:text-store-text-muted focus:border-store-primary focus:outline-2 focus:outline-offset-0 focus:outline-store-primary/30 aria-invalid:border-state-outbid";

export const storeButton =
  "sf-button inline-flex min-h-11 items-center justify-center gap-2 rounded-field bg-store-primary px-5 font-semibold text-store-on-primary hover:bg-store-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-primary disabled:opacity-60";

export const storeButtonOutline =
  "sf-button-outline inline-flex min-h-11 items-center justify-center gap-2 rounded-field border border-store-border px-5 font-semibold text-store-text hover:border-store-primary focus-visible:outline-2 focus-visible:outline-store-primary disabled:opacity-60";
