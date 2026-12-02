import { resolveStoreTheme, type BackgroundKey, type StoreColorKey, type StoreFontKey, type TemplateKey } from "@doleleilao/design-tokens";
import type { PublicStorefront } from "./api-types";

/** As variáveis --store-* do tema que quem anuncia escolheu (layout da loja e prévias do link). */
export function storeThemeVars(storefront: PublicStorefront) {
  return resolveStoreTheme({
    template: storefront.theme.template as TemplateKey,
    primary: storefront.theme.primary_color as StoreColorKey,
    accent: storefront.theme.accent_color as StoreColorKey,
    background: storefront.theme.background as BackgroundKey,
    headingFont: storefront.theme.heading_font as StoreFontKey,
  });
}
