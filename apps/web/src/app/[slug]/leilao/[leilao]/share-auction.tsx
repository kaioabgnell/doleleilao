"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Link2, MessageCircle } from "lucide-react";
import { storeButtonOutline } from "@/components/store/store-ui";
import type { AuctionStatus } from "@/lib/api-types";
import { formatAuctionDate } from "@/lib/auction-time";

/** Texto da mensagem: muda com o momento do leilão. Sem artigo antes da loja ("de Relojoaria Demo"). */
function shareText({ name, store, status, startsAt, url }: { name: string; store: string; status: AuctionStatus; startsAt: string; url: string }): string {
  if (status === "live") return `Leilão ao vivo agora: "${name}", de ${store}. Entre e dê seu lance: ${url}`;
  if (status === "finished") return `Veja o resultado do leilão "${name}", de ${store}: ${url}`;
  return `Leilão "${name}", de ${store}, ${formatAuctionDate(startsAt)}. Participe pelo link: ${url}`;
}

/** Copia pela API do navegador; sem ela (página fora de https), pelo jeito antigo. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.append(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    return ok;
  }
}

const noSubscribe = () => () => {};

/**
 * Compartilhar o leilão: copiar o link ou abrir o WhatsApp com a mensagem pronta (`wa.me/?text=`,
 * sem número: a pessoa escolhe o contato no WhatsApp). O link é sempre o endereço limpo do leilão.
 */
export function ShareAuction({ path, name, store, status, startsAt }: { path: string; name: string; store: string; status: AuctionStatus; startsAt: string }) {
  // O endereço do site só existe no navegador (localhost, domínio próprio, produção).
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const [copied, setCopied] = useState<"ok" | "erro" | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const url = `${origin}${path}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(shareText({ name, store, status, startsAt, url }))}`;
  const button = `${storeButtonOutline} px-3 text-sm transition-[translate,scale,border-color] duration-150 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none`;

  return (
    <div role="group" aria-label="Compartilhar leilão" className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:items-center">
      <span className="text-sm font-medium text-store-text-muted">Compartilhar</span>
      {/* Celular: os dois botões lado a lado, da mesma largura. */}
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <button type="button" className={button} onClick={async () => setCopied((await copyText(url)) ? "ok" : "erro")}>
          {copied === "ok" ? <Check aria-hidden className="size-4 shrink-0 text-state-winning" /> : <Link2 aria-hidden className="size-4 shrink-0" />}
          <span aria-live="polite">{copied === "ok" ? "Link copiado" : copied === "erro" ? "Não deu para copiar" : "Copiar link"}</span>
        </button>
        <a href={whatsapp} target="_blank" rel="noreferrer" className={button} aria-label="Enviar o leilão pelo WhatsApp">
          <MessageCircle aria-hidden className="size-4 shrink-0" />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
