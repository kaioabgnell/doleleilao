import type { PaymentStatus } from "@/lib/api-types";

const labels: Record<PaymentStatus, [string, string]> = {
  pending: ["Processando", "bg-state-live/10 text-state-live"],
  awaiting_pix: ["Aguardando Pix", "bg-state-live/10 text-state-live"],
  paid: ["Paga", "bg-state-winning/10 text-state-winning"],
  failed: ["Recusada", "bg-state-outbid/10 text-state-outbid"],
  canceled: ["Cancelada", "bg-dl-page text-dl-ink-muted"],
  refunded: ["Estornada", "bg-state-closed/10 text-state-closed"],
  partially_refunded: ["Estornada em parte", "bg-state-closed/10 text-state-closed"],
};

/** Situação de uma cobrança (D-80). */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const [label, tone] = labels[status];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>{label}</span>;
}
