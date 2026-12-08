"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import type { DiscoverySettings } from "@/lib/api-types";
import { panelRequest } from "@/lib/panel-client";

type Key = "listed_in_discovery" | "show_city";

/** Os dois interruptores gravam na hora (sem botão "Salvar"); a página Ao vivo muda em até 30 s. */
export function DiscoverySettingsForm({ initial }: { initial: DiscoverySettings }) {
  const [settings, setSettings] = useState(initial);
  const [busy, setBusy] = useState<Key | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function toggle(key: Key, value: boolean) {
    setBusy(key);
    setMessage(null);
    const result = await panelRequest<DiscoverySettings>("storefront/discovery", { method: "PUT", body: { [key]: value } });
    setBusy(null);
    if (!result.ok || !result.data) {
      setMessage({ tone: "error", text: result.errors?.[key]?.[0] ?? result.message ?? "Não foi possível salvar." });
      return;
    }
    setSettings(result.data);
    setMessage({ tone: "success", text: "Salvo. A página Ao vivo muda em até 30 segundos." });
  }

  const lockedListed = settings.listed_in_discovery && settings.active_sponsorships > 0;

  return (
    <div className="flex flex-col gap-4">
      {message ? <Alert tone={message.tone} title={message.text} /> : null}
      {!settings.is_public ? (
        <Alert tone="info" title="Sua página ainda não está no ar">
          <p>Ela entra em Leilões ao vivo depois que você escolher um modelo e publicar a página.</p>
        </Alert>
      ) : null}

      <section className="flex flex-col divide-y divide-dl-line rounded-card border border-dl-line bg-dl-card">
        <SwitchRow
          title="Mostrar minha página em Leilões ao vivo"
          text={
            lockedListed
              ? `Você tem ${settings.active_sponsorships === 1 ? "1 leilão patrocinado" : `${settings.active_sponsorships} leilões patrocinados`} agendado ou ao vivo. Para desligar, tire o destaque deles ou espere terminarem.`
              : "Seus leilões agendados e ao vivo aparecem na página, com o nome e a logo da sua loja. Desligado, a sua página continua no ar normalmente."
          }
          checked={settings.listed_in_discovery}
          disabled={busy !== null || lockedListed}
          onChange={(v) => void toggle("listed_in_discovery", v)}
        />
        <SwitchRow
          title="Mostrar minha cidade"
          text={
            settings.city
              ? `Aparece “${settings.city}” no seu perfil de leiloeiro. Nunca o endereço completo.`
              : "Cadastre o endereço em Dados da empresa para mostrar a cidade."
          }
          checked={settings.show_city}
          disabled={busy !== null || (!settings.city && !settings.show_city)}
          onChange={(v) => void toggle("show_city", v)}
        />
      </section>

      {settings.listed_in_discovery && settings.is_public ? (
        <a href="/aovivo/leiloeiros" target="_blank" rel="noopener" className={buttonClass("secondary", "w-fit")}>
          <ExternalLink aria-hidden className="size-4" />
          Ver Leilões ao vivo
        </a>
      ) : null}
      <p className="text-sm text-dl-ink-muted">
        Quer mais destaque? Patrocine um leilão em{" "}
        <Link href="/painel/leiloes" className="font-medium text-dl-copper underline-offset-4 hover:underline">
          Leilões
        </Link>
        , na seção “Patrocinar leilão” do lote.
      </p>
    </div>
  );
}

function SwitchRow({ title, text, checked, disabled, onChange }: { title: string; text: string; checked: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
      <div>
        <p id={`${id}-t`} className="font-semibold text-dl-ink">
          {title}
        </p>
        <p id={`${id}-d`} className="mt-0.5 max-w-2xl text-sm text-dl-ink-muted">
          {text}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-d`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-dl-line transition-colors duration-150 ease-ui aria-checked:bg-dl-copper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span aria-hidden className="absolute left-1 size-5 rounded-full bg-dl-card shadow-sm transition-transform duration-150 ease-ui group-aria-checked:translate-x-5" />
      </button>
    </div>
  );
}
