"use client";

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CreditCard, QrCode } from "lucide-react";
import { PixPayment } from "@/components/billing/pix-payment";
import { buttonClass } from "@/components/ui/button-styles";
import { Modal } from "@/components/ui/dialog";
import type { AuctionSponsorship, PendingSponsorshipPayment, SponsorshipTier } from "@/lib/api-types";
import { formatCents } from "@/lib/money";
import { panelRequest, type ClientResult } from "@/lib/panel-client";
import { confirmWithBank } from "@/lib/stripe";

type Saved = { sponsorship: AuctionSponsorship | null; payment?: PendingSponsorshipPayment };

type Step =
  { kind: "declined"; message: string; paymentId: string; retry: (body: object) => Promise<void> } | { kind: "pix"; payment: PendingSponsorshipPayment };

/**
 * Pagamento do patrocínio ao gravar o plano (D-73, D-77). A API cobra o cartão na hora; se o banco
 * pedir confirmação (3DS), abre a janela dele e grava de novo com a cobrança; se recusar, oferece
 * Pix (QR code, esperando o pagamento). `checkout` devolve a mensagem de erro, ou null se o plano
 * ficou valendo. O `dialog` precisa ser desenhado por quem usa.
 */
export function useSponsorshipCheckout(): [(auctionId: string, plan: SponsorshipTier) => Promise<string | null>, ReactNode] {
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const done = useRef<((error: string | null) => void) | null>(null);

  function finish(error: string | null) {
    setStep(null);
    setBusy(false);
    done.current?.(error);
    done.current = null;
  }

  async function handle(result: ClientResult<Saved>, put: (body: object) => Promise<ClientResult<Saved>>, plan: SponsorshipTier): Promise<void> {
    const payment = result.data?.payment;
    if (result.ok && result.status === 202 && payment) {
      if (payment.pix) return setStep({ kind: "pix", payment });
      if (payment.requires_action) {
        const bankError = await confirmWithBank(payment.requires_action.client_secret);
        if (bankError) return declined(bankError, payment.id, put, plan);
        return handle(await put({ plan, payment_id: payment.id }), put, plan);
      }
      return finish("o pagamento ainda não foi confirmado. Tente de novo em instantes.");
    }
    if (result.ok) return finish(null);

    const paymentId = result.problem?.payment_id;
    const cardError = result.errors?.payment_card?.[0];
    if (cardError && typeof paymentId === "string") return declined(cardError, paymentId, put, plan);
    finish(result.errors?.payment_overdue?.[0] ?? result.errors?.plan?.[0] ?? cardError ?? result.message ?? "tente de novo.");
  }

  function declined(message: string, paymentId: string, put: (body: object) => Promise<ClientResult<Saved>>, plan: SponsorshipTier) {
    setBusy(false);
    setStep({
      kind: "declined",
      message,
      paymentId,
      retry: async (body) => {
        setBusy(true);
        await handle(await put({ plan, payment_id: paymentId, ...body }), put, plan);
      },
    });
  }

  function checkout(auctionId: string, plan: SponsorshipTier): Promise<string | null> {
    const put = (body: object) => panelRequest<Saved>(`auctions/${auctionId}/sponsorship`, { method: "PUT", body });
    return new Promise((resolve) => {
      done.current = resolve;
      void put({ plan }).then((result) => handle(result, put, plan));
    });
  }

  const dialog =
    step === null
      ? null
      : createPortal(
          step.kind === "declined" ? (
            <Modal
              open
              tone="danger"
              onClose={() => !busy && finish(`o cartão foi recusado: ${step.message}`)}
              icon={<CreditCard className="size-5" />}
              title="O cartão foi recusado"
              description={`${step.message} O destaque ainda não foi salvo. Pague com Pix agora, ou troque o cartão em Configurações → Pagamento e salve de novo.`}
              footer={
                <>
                  <button type="button" className={buttonClass("secondary")} disabled={busy} onClick={() => finish(`o cartão foi recusado: ${step.message}`)}>
                    Agora não
                  </button>
                  <button type="button" data-autofocus className={buttonClass("primary")} disabled={busy} onClick={() => void step.retry({ method: "pix" })}>
                    <QrCode aria-hidden className="size-4" />
                    {busy ? "Gerando o Pix…" : "Pagar com Pix"}
                  </button>
                </>
              }
            />
          ) : (
            <Modal
              open
              onClose={() => finish("o Pix não foi pago. Se você pagar o código depois, o destaque passa a valer sozinho.")}
              icon={<QrCode className="size-5" />}
              title={`Pague ${formatCents(step.payment.amount_cents)} com Pix`}
              description="O destaque passa a valer assim que o banco confirmar o pagamento."
              footer={
                <button
                  type="button"
                  className={buttonClass("secondary")}
                  onClick={() => finish("o Pix não foi pago. Se você pagar o código depois, o destaque passa a valer sozinho.")}
                >
                  Fechar
                </button>
              }
            >
              {step.payment.pix ? (
                <PixPayment
                  paymentId={step.payment.id}
                  pix={step.payment.pix}
                  onPaid={() => finish(null)}
                  onClosed={() => finish("o Pix venceu sem pagamento. Escolha o plano e salve de novo para gerar outro.")}
                />
              ) : null}
            </Modal>
          ),
          document.body,
        );

  return [checkout, dialog];
}
