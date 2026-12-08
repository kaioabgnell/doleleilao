"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { buttonClass } from "@/components/ui/button-styles";
import type { BillingPayment, PixCode } from "@/lib/api-types";
import { panelRequest } from "@/lib/panel-client";

/** De quanto em quanto tempo a tela pergunta à API se o Pix já foi pago. */
const POLL_MS = 4000;

/**
 * Pix avulso (D-77): QR code, "copia e cola", prazo e a confirmação automática. Enquanto aberto,
 * consulta a cobrança na API (que pergunta ao gateway), então funciona mesmo sem o webhook no local.
 */
export function PixPayment({
  paymentId,
  pix,
  onPaid,
  onClosed,
}: {
  paymentId: string;
  pix: PixCode;
  /** O Pix foi pago. */
  onPaid: (payment: BillingPayment) => void;
  /** Venceu ou foi cancelado sem pagamento. */
  onClosed?: (payment: BillingPayment) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const expiresAt = new Date(pix.expires_at).getTime();
  const remaining = Math.max(0, expiresAt - now);
  const settle = useEffectEvent((payment: BillingPayment) => (payment.status === "paid" ? onPaid(payment) : onClosed?.(payment)));

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    async function poll() {
      const result = await panelRequest<{ payment: BillingPayment }>(`billing/payments/${paymentId}/refresh`, { method: "POST" });
      if (stopped) return;
      const payment = result.data?.payment;
      if (payment && payment.status !== "awaiting_pix") return settle(payment);
      timer = window.setTimeout(poll, POLL_MS);
    }
    timer = window.setTimeout(poll, POLL_MS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [paymentId]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pix.copy_paste);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      {/* Fundo branco em qualquer tema: o leitor do banco precisa de contraste no QR. */}
      <div className="rounded-card border border-dl-line bg-white p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- QR code servido pela Stripe */}
        <img src={pix.image_url} alt="QR code do Pix" width={208} height={208} className="size-52" />
      </div>

      <p className="text-sm text-dl-ink-muted" aria-live="polite">
        {remaining > 0 ? (
          <>
            Abra o app do seu banco, escolha pagar com Pix e leia o código. Vale por mais{" "}
            <span className="font-semibold text-dl-ink tabular">{formatRemaining(remaining)}</span>.
          </>
        ) : (
          "Este código venceu. Feche e gere outro."
        )}
      </p>

      <div className="flex w-full flex-col gap-2">
        <label htmlFor={`pix-${paymentId}`} className="text-left text-sm font-medium text-dl-ink">
          Pix copia e cola
        </label>
        <div className="flex gap-2">
          <input
            id={`pix-${paymentId}`}
            readOnly
            value={pix.copy_paste}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 w-full min-w-0 truncate rounded-field border border-dl-line bg-dl-page px-3 font-code text-sm text-dl-ink"
          />
          <button type="button" className={buttonClass("secondary", "shrink-0")} onClick={() => void copy()}>
            {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
        <span className="sr-only" aria-live="polite">
          {copied ? "Código copiado." : ""}
        </span>
      </div>

      <p className="flex items-center gap-2 text-sm text-dl-ink-muted">
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-state-live" />
        Esperando o pagamento. Esta tela atualiza sozinha.
      </p>

      {pix.instructions_url ? (
        <a
          href={pix.instructions_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm font-medium text-dl-copper underline-offset-4 hover:underline"
        >
          Ver instruções do pagamento
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      ) : null}
    </div>
  );
}

/** "29:58" até uma hora; "23 h 59 min" acima disso. */
function formatRemaining(ms: number): string {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
