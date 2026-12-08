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
 * A cobrança no cartão do leiloeiro continua em `ChargeAuctionFees`. Leiloeiro isento (D-83) não
 * cobra a taxa, então também não há o que repassar.
 */
final class QuoteBidderFee
{
    private ?FeeSchedule $schedule = null;

    /** @var array<int, bool> */
    private array $exempt = [];

    public function __construct(private readonly FeeTierRepository $tiers, private readonly FeeExemptions $exemptions) {}

    /** @param array<string, mixed> $settings configurações do lote */
    public static function payerOf(array $settings): FeePayer
    {
        return FeePayer::tryFrom(is_string($settings['fee_payer'] ?? null) ? $settings['fee_payer'] : '') ?? FeePayer::Auctioneer;
    }

    public function forAward(FeePayer $payer, Money $amount, \DateTimeImmutable $awardedAt, int $auctioneerId): ?ItemFee
    {
        if ($payer !== FeePayer::Bidder || $this->isExempt($auctioneerId)) {
            return null;
        }

        return $this->schedule()->quote($amount, $awardedAt);
    }

    public function isExempt(int $auctioneerId): bool
    {
        return $this->exempt[$auctioneerId] ??= $this->exemptions->isExempt($auctioneerId);
    }

    public function schedule(): FeeSchedule
    {
        return $this->schedule ??= $this->tiers->schedule();
    }
}
