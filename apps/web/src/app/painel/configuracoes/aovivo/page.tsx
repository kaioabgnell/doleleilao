import type { Metadata } from "next";
import { Suspense } from "react";
import type { DiscoverySettings } from "@/lib/api-types";
import { panelApi } from "@/lib/auctioneer";
import { DiscoverySettingsForm } from "./discovery-settings-form";

export const metadata: Metadata = { title: "Página Ao vivo" };

/** Configurações → Página Ao vivo (RF-V03): a loja aparece (ou não) em Leilões ao vivo, e com a cidade. */
export default function DiscoverySettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-dl-ink-muted">Configurações</p>
        <h1 className="font-brand text-2xl font-bold text-dl-ink sm:text-3xl">Página Ao vivo</h1>
        <p className="mt-1 max-w-3xl text-dl-ink-muted">
          Leilões ao vivo é a página da Dole Leilão que junta os leilões de todas as lojas. Quem compra encontra o seu leilão por lá e vai direto para a sua página dar lances.
        </p>
      </div>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-card bg-dl-card" aria-busy="true" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}

async function SettingsContent() {
  const settings = await panelApi<DiscoverySettings>("/auctioneer/storefront/discovery");
  if (!settings.ok) throw new Error(settings.problem.detail ?? "Não foi possível carregar as configurações.");
  return <DiscoverySettingsForm initial={settings.data} />;
}
