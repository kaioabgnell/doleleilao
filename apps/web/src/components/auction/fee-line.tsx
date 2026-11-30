import type { AwardFee } from "@/lib/api-types";
import { formatRate } from "@/lib/fee";
import { formatCents } from "@/lib/money";

/**
 * Linha da taxa repassada a quem arrematou (D-59): "+ taxa de 2,5% (R$ 77,50) = R$ 3.177,50".
 * `tone` escolhe as cores do painel (dl-*) ou da loja (store-*).
 */
export function FeeLine({ fee, tone, label = "a pagar", className = "" }: { fee: AwardFee; tone: "panel" | "store"; label?: string; className?: string }) {
  const muted = tone === "panel" ? "text-dl-ink-muted" : "text-store-text-muted";
  const strong = tone === "panel" ? "text-dl-ink" : "text-store-text";
  return (
    <span className={`text-sm tabular ${muted} ${className}`}>
      + taxa de {formatRate(fee.rate_bps)} ({formatCents(fee.fee_cents)}) ={" "}
      <strong className={`font-semibold ${strong}`}>{formatCents(fee.total_cents)}</strong>
      {label ? ` ${label}` : null}
    </span>
  );
}
