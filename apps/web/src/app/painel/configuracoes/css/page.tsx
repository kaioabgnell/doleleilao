import type { Metadata } from "next";
import { Suspense } from "react";
import { resolveStoreTheme, type BackgroundKey, type StoreColorKey, type StoreFontKey, type TemplateKey } from "@doleleilao/design-tokens";
import type { CustomCssSettings, Storefront } from "@/lib/api-types";
import { getMe, panelApi } from "@/lib/auctioneer";
import type { PromptTheme } from "./ai-prompt";
import { CssEditor } from "./css-editor";

export const metadata: Metadata = { title: "CSS customizado" };

/** Configurações → CSS customizado (D-66): o leiloeiro ajusta o visual da página com CSS próprio. */
export default function CustomCssPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-dl-ink-muted">Configurações</p>
        <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">CSS customizado</h1>
        <p className="mt-1 max-w-3xl text-dl-ink-muted">
          Ajuste espaços, bordas, fontes e detalhes da sua página além do modelo e das cores de “Dados da empresa”. Escreva o CSS ou peça para uma IA escrever. Vale para todas as páginas da loja, inclusive a sala do leilão.
        </p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <CssContent />
      </Suspense>
    </div>
  );
}

async function CssContent() {
  const [css, storefront, me] = await Promise.all([
    panelApi<CustomCssSettings>("/auctioneer/storefront/custom-css"),
    panelApi<Storefront>("/auctioneer/storefront"),
    getMe(),
  ]);
  if (!css.ok) throw new Error(css.problem.detail ?? "Não foi possível carregar o CSS da sua página.");

  return (
    <CssEditor
      initial={css.data}
      slug={me.auctioneer.slug}
      isPublic={storefront.ok && storefront.data.is_public}
      theme={storefront.ok ? promptTheme(storefront.data) : { template: null, vars: null }}
    />
  );
}

/** Modelo e valores do tema para o texto da IA; sem modelo (ou tema incompleto), só os nomes. */
function promptTheme(storefront: Storefront): PromptTheme {
  if (!storefront.template) return { template: null, vars: null };
  try {
    const vars = resolveStoreTheme({
      template: storefront.template as TemplateKey,
      primary: storefront.primary_color as StoreColorKey,
      accent: storefront.accent_color as StoreColorKey,
      background: storefront.background as BackgroundKey,
      headingFont: storefront.heading_font as StoreFontKey,
    });
    return { template: storefront.template, vars };
  } catch {
    return { template: storefront.template, vars: null };
  }
}
