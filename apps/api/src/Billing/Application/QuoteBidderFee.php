<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Auction\Domain\FeePayer;
use DoleLeilao\Billing\Application\Port\FeeTierRepository;
use DoleLeilao\Billing\Domain\FeeSchedule;
use DoleLeilao\Billing\Domain\ItemFee;
use DoleLeilao\Shared\Domain\Money;

/**
 * Taxa que quem arrematou paga quando o lote a repassa (D-54), para mostrar nas telas e nas
 * mensagens (D-58, D-59). Nula quando o leiloeiro assume. Carrega as faixas uma vez por instância.
 * A cobrança no cartão do leiloeiro continua em `ChargeAuctionFees`.
 */
final class QuoteBidderFee
{
    private ?FeeSchedule $schedule = null;

    public function __construct(private readonly FeeTierRepository $tiers) {}

    /** @param array<string, mixed> $settings configurações do lote */
    public static function payerOf(array $settings): FeePayer
    {
        return FeePayer::tryFrom(is_string($settings['fee_payer'] ?? null) ? $settings['fee_payer'] : '') ?? FeePayer::Auctioneer;
    }

    public function forAward(FeePayer $payer, Money $amount, \DateTimeImmutable $awardedAt): ?ItemFee
    {
        return $payer === FeePayer::Bidder ? $this->schedule()->quote($amount, $awardedAt) : null;
    }

    public function schedule(): FeeSchedule
    {
        return $this->schedule ??= $this->tiers->schedule();
    }
}
