<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

/** Cliques nos cards da página Ao vivo (RF-V15, T-46): 1 por visitante e leilão a cada 30 min. */
interface DiscoveryClicks
{
    public function record(int $auctionId, int $auctioneerId, bool $sponsored, string $viewer, \DateTimeImmutable $now): void;

    /** @return array{sponsored: int, organic: int} */
    public function totals(int $auctionId): array;
}
