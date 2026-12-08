<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

use DoleLeilao\Discovery\Domain\Sponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipTier;

/** Patrocínio dos lotes (`auction_sponsorships`). */
interface SponsorshipRepository
{
    public function forAuction(int $auctionId): ?Sponsorship;

    /** Grava o patrocínio do lote (troca o anterior, se houver). */
    public function save(Sponsorship $sponsorship): void;

    public function remove(int $auctionId): void;

    /** Lotes agendados e ao vivo, de qualquer loja, com o plano, menos `$exceptAuctionId` (vagas, RF-S09). */
    public function countActive(SponsorshipTier $tier, int $exceptAuctionId): int;

    /** Lotes da loja agendados ou ao vivo com patrocínio (trava o interruptor, RF-V03). */
    public function countActiveFor(int $auctioneerId): int;
}
