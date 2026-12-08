<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Domain\FeeExemption;

/** Períodos de isenção da taxa por leiloeiro (tabela `fee_exemptions`, D-83). */
interface FeeExemptionRepository
{
    /** @return list<FeeExemption> */
    public function periodsOf(int $auctioneerId): array;

    public function open(int $auctioneerId, \DateTimeImmutable $at, ?string $reason, ?int $grantedBy): void;

    /** Fecha o período aberto, se houver. */
    public function close(int $auctioneerId, \DateTimeImmutable $at): void;
}
