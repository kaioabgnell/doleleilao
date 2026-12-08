"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CreditCard, QrCode, ReceiptText } from "lucide-react";
import { PixPayment } from "@/components/billing/pix-payment";
import { PaymentStatusBadge } from "@/components/billing/payment-status-badge";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { Modal } from "@/components/ui/dialog";
import type { BillingPayment, PaymentAttempt, PixCode } from "@/lib/api-types";
import { formatRate } from "@/lib/credit-card";
import { formatCents } from "@/lib/money";
import { panelRequest } from "@/lib/panel-client";
import { confirmWithBank } from "@/lib/stripe";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** Ações de uma cobrança no histórico (D-80): ver o detalhe e pagar a que está em aberto (cartão ou Pix). */
export function PaymentActions({ payment }: { payment: BillingPayment }) {
  const [open, setOpen] = useState<"detail" | "pay" | null>(null);
  const payable = payment.can_pay;
  return (
    <div className="flex justify-end gap-2">
      {payable ? (
        <button type="button" className={buttonClass("primary", "min-h-9 px-3 text-sm")} onClick={() => setOpen("pay")}>
          {payment.pix ? "Ver Pix" : "Pagar"}
        </button>
      ) : null}
      <button type="button" className={buttonClass("ghost", "min-h-9 px-3 text-sm")} onClick={() => setOpen("detail")}>
        Detalhes
        <span className="sr-only"> da cobrança de {payment.auction.name}</span>
      </button>
      {open === "detail" ? <DetailModal payment={payment} onClose={() => setOpen(null)} /> : null}
      {open === "pay" ? <PayModal payment={payment} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}

/** Detalhe: a taxa de cada item (ou o plano do patrocínio), as tentativas e os estornos. */
function DetailModal({ payment: initial, onClose }: { payment: BillingPayment; onClose: () => void }) {
  const [payment, setPayment] = useState<BillingPayment>(initial);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void panelRequest<{ payment: BillingPayment }>(`billing/payments/${initial.id}`).then((r) => {
      if (!active) return;
      if (r.ok && r.data) setPayment(r.data.payment);
      else setError(r.message ?? "Não foi possível carregar o detalhe.");
    });
    return () => {
      active = false;
    };
  }, [initial.id]);

  const lines = payment.lines;
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      icon={<ReceiptText className="size-5" />}
      title={payment.auction.name}
      description={payment.description}
      footer={
        <button type="button" className={buttonClass("secondary")} onClick={onClose}>
          Fechar
        </button>
      }
    >
      <div className="flex flex-col gap-4 text-left text-sm">
        {error ? <Alert tone="error" title={error} /> : null}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Info label="Situação">
            <PaymentStatusBadge status={payment.status} />
          </Info>
          <Info label="Valor">
            <span className="tabular">{formatCents(payment.amount_cents)}</span>
          </Info>
          {payment.refunded_cents > 0 ? (
            <Info label="Estornado">
              <span className="tabular">{formatCents(payment.refunded_cents)}</span>
            </Info>
          ) : null}
          <Info label="Criada em">
            <span className="tabular">{dateTime.format(new Date(payment.created_at))}</span>
          </Info>
          {payment.paid_at ? (
            <Info label="Paga em">
              <span className="tabular">{dateTime.format(new Date(payment.paid_at))}</span>
            </Info>
          ) : null}
          {payment.method ? (
            <Info label="Forma">{payment.method === "pix" ? "Pix" : payment.card ? `${payment.card.brand_label} •••• ${payment.card.last4}` : "Cartão"}</Info>
          ) : null}
          {payment.attempts > 0 ? <Info label="Tentativas no cartão">{payment.attempts}</Info> : null}
        </dl>

        {payment.status === "failed" && payment.failure_message ? (
          <Alert tone="error" title="Motivo da recusa">
            {payment.failure_message}
            {payment.next_attempt_at ? ` Tentamos de novo em ${dateTime.format(new Date(payment.next_attempt_at))}.` : ""}
          </Alert>
        ) : null}

        {lines && lines.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem]">
              <caption className="sr-only">Taxa de cada item vendido</caption>
              <thead>
                <tr className="border-b border-dl-line text-left text-dl-ink-muted">
                  <th scope="col" className="py-2 font-medium">
                    Item
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Arrematado por
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Taxa
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Valor
                  </th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, i) => (
                  <tr key={`${line.item_title}-${i}`} className="border-b border-dl-line last:border-0">
                    <td className="py-2 pr-3 text-dl-ink">
                      {line.item_title}
                      {line.refunded ? <span className="block text-xs text-dl-ink-muted">Estornada: o arrematante desistiu</span> : null}
                    </td>
                    <td className="py-2 text-right text-dl-ink tabular">{formatCents(line.base_cents)}</td>
                    <td className="py-2 text-right text-dl-ink-muted tabular">{formatRate(line.rate_bps)}</td>
                    <td className={`py-2 text-right font-medium tabular ${line.refunded ? "text-dl-ink-muted line-through" : "text-dl-ink"}`}>
                      {formatCents(line.fee_cents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-dl-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-medium text-dl-ink">{children}</dd>
    </div>
  );
}

/** Pagar uma taxa em aberto: com o cartão salvo (o banco pode pedir confirmação) ou com Pix. */
function PayModal({ payment, onClose }: { payment: BillingPayment; onClose: () => void }) {
  const router = useRouter();
  const [pix, setPix] = useState<PixCode | null>(payment.pix);
  const [busy, setBusy] = useState<"card" | "pix" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function paid() {
    onClose();
    router.refresh();
  }

  async function payWithCard() {
    setBusy("card");
    setError(null);
    const result = await panelRequest<PaymentAttempt>(`billing/payments/${payment.id}/card`, { method: "POST" });
    if (!result.ok || !result.data) {
      setBusy(null);
      setError(result.errors?.payment_card?.[0] ?? result.message ?? "Não foi possível cobrar o cartão.");
      if (result.status === 401) router.refresh();
      return;
    }
    if (result.data.requires_action) {
      const bankError = await confirmWithBank(result.data.requires_action.client_secret);
      if (bankError) {
        setBusy(null);
        setError(bankError);
        return;
      }
      const check = await panelRequest<{ payment: BillingPayment }>(`billing/payments/${payment.id}/refresh`, { method: "POST" });
      if (check.data?.payment.status !== "paid") {
        setBusy(null);
        setError("O banco ainda não confirmou o pagamento. Atualize a página em alguns instantes.");
        return;
      }
    }
    paid();
  }

  async function payWithPix() {
    setBusy("pix");
    setError(null);
    const result = await panelRequest<{ payment: BillingPayment }>(`billing/payments/${payment.id}/pix`, { method: "POST" });
    setBusy(null);
    if (!result.ok || !result.data?.payment.pix) {
      setError(result.message ?? "Não foi possível gerar o Pix.");
      return;
    }
    setPix(result.data.payment.pix);
  }

  return (
    <Modal
      open
      onClose={() => (busy ? undefined : pix ? paid() : onClose())}
      icon={pix ? <QrCode className="size-5" /> : <CreditCard className="size-5" />}
      title={`Pagar ${formatCents(payment.amount_cents)}`}
      description={`${payment.description}: ${payment.auction.name}.`}
      footer={
        pix ? (
          <button type="button" className={buttonClass("secondary")} onClick={paid}>
            Fechar
          </button>
        ) : (
          <>
            <button type="button" className={buttonClass("secondary")} disabled={busy !== null} onClick={() => void payWithPix()}>
              <QrCode aria-hidden className="size-4" />
              {busy === "pix" ? "Gerando…" : "Pagar com Pix"}
            </button>
            <button type="button" data-autofocus className={buttonClass("primary")} disabled={busy !== null} onClick={() => void payWithCard()}>
              <CreditCard aria-hidden className="size-4" />
              {busy === "card" ? "Cobrando…" : "Pagar com o cartão"}
            </button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4 text-left">
        {error ? <Alert tone="error" title={error} /> : null}
        {pix ? (
          <PixPayment
            paymentId={payment.id}
            pix={pix}
            onPaid={paid}
            onClosed={() => {
              setPix(null);
              setError("O Pix venceu sem pagamento. Gere outro.");
            }}
          />
        ) : (
          <p className="text-sm text-dl-ink-muted">
            O cartão usado é o salvo em Configurações → Pagamento. Se ele foi recusado, troque o cartão lá (a cobrança é feita na hora) ou pague com Pix.
          </p>
        )}
      </div>
    </Modal>
  );
}
