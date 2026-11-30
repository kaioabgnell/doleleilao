import type { AuctionFee, AuctionFeeTier, AwardFee } from "./api-types";

/**
 * Taxa sobre um valor, como a cobrança calcula (Billing\Domain\FeeTier): a alíquota da faixa que
 * cobre o valor, sobre o valor inteiro, com meio centavo arredondado para cima. Nulo: nenhuma faixa.
 */
export function feeFor(amountCents: number, tiers: AuctionFeeTier[]): { rateBps: number; feeCents: number } | null {
  const tier = tiers.find((t) => amountCents >= t.min_cents && (t.max_cents === null || amountCents <= t.max_cents));
  if (!tier) return null;
  return { rateBps: tier.rate_bps, feeCents: Math.floor((amountCents * tier.rate_bps + 5_000) / 10_000) };
}

/** 750 → "7,5%", 500 → "5%". */
export function formatRate(rateBps: number): string {
  return `${(rateBps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** Taxa pronta (como a API manda para um arremate) a partir das faixas; nulo sem taxa repassada. */
export function quoteFee(amountCents: number, fee: AuctionFee | null | undefined): AwardFee | null {
  if (!fee) return null;
  const result = feeFor(amountCents, fee.tiers);
  return result ? { rate_bps: result.rateBps, fee_cents: result.feeCents, total_cents: amountCents + result.feeCents } : null;
}
