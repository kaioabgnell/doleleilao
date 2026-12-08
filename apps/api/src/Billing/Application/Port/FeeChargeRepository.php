<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Application\AwardFee;
use DoleLeilao\Billing\Domain\FeeCharge;

interface FeeChargeRepository
{
    public function existsForAuction(int $auctionId): bool;

    /** Grava o débito e as taxas de cada item. Devolve o id do débito. */
    public function create(FeeCharge $charge): int;

    /** Taxa de um item arrematado (para a desistência, D-79). */
    public function awardFee(int $awardId): ?AwardFee;

    public function markAwardFeeRefunded(int $awardId, ?\DateTimeImmutable $at): void;
}
