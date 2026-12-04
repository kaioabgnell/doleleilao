import type { Metadata } from "next";
import { Suspense } from "react";
import type { CustomCssSettings, Storefront } from "@/lib/api-types";
import { getMe, panelApi } from "@/lib/auctioneer";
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
          Para quem conhece CSS: ajuste espaços, bordas, fontes e detalhes da sua página além do modelo e das cores de “Dados da empresa”. Vale para todas as páginas da loja, inclusive a sala do leilão.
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

  return <CssEditor initial={css.data} slug={me.auctioneer.slug} isPublic={storefront.ok && storefront.data.is_public} />;
}
