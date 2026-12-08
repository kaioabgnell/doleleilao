<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Shared\Domain\Money;

/** A taxa de um item arrematado, com o débito do lote a que pertence. */
final readonly class AwardFee
{
    public function __construct(
        public int $awardId,
        public int $feeChargeId,
        public int $auctioneerId,
        public ?int $auctionId,
        public string $auctionName,
        public string $itemTitle,
        public Money $fee,
        public ?\DateTimeImmutable $refundedAt,
        /** Quando a taxa do lote foi cobrada (o fim do leilão): conta o prazo da desistência. */
        public \DateTimeImmutable $chargedAt,
    ) {}
}
