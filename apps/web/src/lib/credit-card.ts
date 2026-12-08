/**
 * Taxa do leiloeiro (Configurações → Pagamento, D-47). Os campos do cartão são da Stripe (D-77):
 * o número e o código de segurança não passam pelo site nem pela API.
 */
import type { FeeTier } from "./api-types";
import { formatCents } from "./money";

/** 750 → "7,5%". */
export function formatRate(bps: number): string {
  return `${(bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** "Até R$ 100,00", "R$ 100,01 a R$ 500,00", "Acima de R$ 1.000,00". */
export function tierRange(tier: FeeTier): string {
  if (tier.max_cents === null) return `Acima de ${formatCents(tier.min_cents - 1)}`;
  if (tier.min_cents === 0) return `Até ${formatCents(tier.max_cents)}`;
  return `${formatCents(tier.min_cents)} a ${formatCents(tier.max_cents)}`;
}
