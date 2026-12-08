import type { AuctioneerAccountStatus } from "@/lib/admin-types";

const labels: Record<AuctioneerAccountStatus, [string, string]> = {
  active: ["Ativo", "bg-state-winning/10 text-state-winning"],
  pending: ["E-mail pendente", "bg-state-live/10 text-state-live"],
  banned: ["Banido", "bg-state-outbid/10 text-state-outbid"],
};

/** Situação da conta do leiloeiro no painel do dono (D-81, D-82). */
export function AccountStatusBadge({ status }: { status: AuctioneerAccountStatus }) {
  const [label, tone] = labels[status];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>{label}</span>;
}

export function ExemptBadge() {
  return <span className="inline-block rounded-full bg-dl-copper/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-dl-copper">Isento de taxas</span>;
}
