<?php

declare(strict_types=1);

namespace App\Http;

use DoleLeilao\Auction\Domain\FeePayer;
use DoleLeilao\Billing\Application\QuoteBidderFee;
use DoleLeilao\Billing\Domain\FeeTier;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Shared\Domain\Money;

/**
 * Taxa repassada a quem arrematou (D-54), para mostrar nas telas (D-58, D-59): pronta para um
 * arremate (% + valor + total) ou as faixas, para as telas ao vivo recalcularem a cada lance.
 * Nulo quando o lote é da opção "o leiloeiro assume" ou quando o leiloeiro está isento (D-83).
 * A regra fica em `QuoteBidderFee`.
 */
final readonly class BidderFee
{
    public function __construct(private QuoteBidderFee $quote, private Clock $clock) {}

    /** @param array<string, mixed> $settings configurações do lote */
    public static function passedOn(array $settings): bool
    {
        return QuoteBidderFee::payerOf($settings) === FeePayer::Bidder;
    }

    /**
     * @param  array<string, mixed>  $settings
     * @return array{rate_bps: int, fee_cents: int, total_cents: int}|null
     */
    public function forAward(array $settings, int $amountCents, \DateTimeInterface $awardedAt, int $auctioneerId): ?array
    {
        $fee = $this->quote->forAward(QuoteBidderFee::payerOf($settings), Money::fromCents($amountCents), \DateTimeImmutable::createFromInterface($awardedAt), $auctioneerId);

        return $fee === null ? null : [
            'rate_bps' => $fee->rateBps,
            'fee_cents' => $fee->fee->cents,
            'total_cents' => $amountCents + $fee->fee->cents,
        ];
    }

    /**
     * @param  array<string, mixed>  $settings
     * @return array{payer: string, tiers: list<array{min_cents: int, max_cents: int|null, rate_bps: int}>}|null
     */
    public function tiers(array $settings, int $auctioneerId): ?array
    {
        if (! self::passedOn($settings) || $this->quote->isExempt($auctioneerId)) {
            return null;
        }

        return [
            'payer' => FeePayer::Bidder->value,
            'tiers' => array_map(static fn (FeeTier $t): array => [
                'min_cents' => $t->from->cents,
                'max_cents' => $t->upTo?->cents,
                'rate_bps' => $t->rateBps,
            ], $this->quote->schedule()->inEffect($this->clock->now())),
        ];
    }
}
