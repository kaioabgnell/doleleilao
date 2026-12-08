"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreditCard, RefreshCw } from "lucide-react";
import { CardEntryForm } from "@/components/billing/card-entry-form";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import type { PaymentCard } from "@/lib/api-types";

/** Cartão do leiloeiro (D-54): o salvo, desenhado como cartão, ou os campos para cadastrar ou trocar. */
export function PaymentCardForm({ card: initial, legacy }: { card: PaymentCard | null; legacy?: PaymentCard | null }) {
  const router = useRouter();
  const [card, setCard] = useState(initial);
  const [editing, setEditing] = useState(initial === null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <section aria-labelledby="card-title" className="flex flex-col gap-5 rounded-card border border-dl-line bg-dl-card p-4 sm:p-6">
      <div>
        <h2 id="card-title" className="font-brand text-lg font-bold text-dl-ink">
          Cartão de crédito
        </h2>
        <p className="mt-1 text-sm text-dl-ink-muted">
          Onde a taxa dos itens arrematados é cobrada, depois de cada leilão, e o destaque dos leilões patrocinados.
        </p>
      </div>

      {!card && legacy ? (
        <Alert tone="info" title={`Cadastre o cartão de novo (${legacy.brand_label} final ${legacy.last4})`}>
          Mudamos a forma de cobrança: agora o banco confere o cartão na hora do cadastro. Os cartões salvos antes disso precisam ser cadastrados mais uma vez.
        </Alert>
      ) : null}

      {message ? <Alert tone={message.tone} title={message.text} /> : null}

      {card && !editing ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <SavedCard card={card} />
          <button
            type="button"
            className={buttonClass("secondary", "sm:mb-1")}
            onClick={() => {
              setMessage(null);
              setEditing(true);
            }}
          >
            <RefreshCw aria-hidden className="size-4" />
            Trocar cartão
          </button>
        </div>
      ) : (
        <CardEntryForm
          id="card"
          onBusy={setBusy}
          onSaved={(saved) => {
            setCard(saved);
            setEditing(false);
            setMessage({
              tone: "success",
              text: card ? "Cartão trocado." : "Cartão salvo. Você já pode agendar seus leilões.",
            });
            router.refresh();
          }}
          actions={
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={buttonClass("primary")} disabled={busy}>
                {busy ? "Salvando…" : card ? "Salvar novo cartão" : "Salvar cartão"}
              </button>
              {card ? (
                <button
                  type="button"
                  className={buttonClass("ghost")}
                  disabled={busy}
                  onClick={() => {
                    setMessage(null);
                    setEditing(false);
                  }}
                >
                  Cancelar
                </button>
              ) : null}
            </div>
          }
        />
      )}
    </section>
  );
}

/** O cartão salvo, desenhado como um cartão: bandeira, final, nome e validade. */
function SavedCard({ card }: { card: PaymentCard }) {
  const expiry = `${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year).slice(-2)}`;
  return (
    <div
      role="group"
      aria-label={`Cartão ${card.brand_label} terminado em ${card.last4}, validade ${expiry}`}
      className="flex aspect-[1.586] w-full max-w-sm flex-col justify-between rounded-card bg-dl-stage p-5 text-dl-on-stage shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <CreditCard aria-hidden className="size-7 text-dl-on-stage-muted" />
        <span className="text-sm font-semibold">{card.brand_label}</span>
      </div>
      <p aria-hidden className="text-lg font-medium tracking-[0.18em] tabular sm:text-xl">
        •••• •••• •••• {card.last4}
      </p>
      <div aria-hidden className="flex items-end justify-between gap-3 text-sm">
        <span className="min-w-0">
          <span className="block text-xs text-dl-on-stage-muted">Nome</span>
          <span className="block truncate font-medium">{card.holder_name}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-xs text-dl-on-stage-muted">Validade</span>
          <span className="block font-medium tabular">{expiry}</span>
        </span>
      </div>
    </div>
  );
}
