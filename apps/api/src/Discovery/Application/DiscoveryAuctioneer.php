<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Domain\RankedAuctioneer;

/** Leiloeiro listado (RF-V06, RF-V14): a loja, se está ao vivo e o próximo leilão marcado. */
final readonly class DiscoveryAuctioneer
{
    public function __construct(
        public DiscoveryStore $store,
        public bool $live,
        public ?\DateTimeImmutable $nextStartsAt,
    ) {}

    public function ranked(): RankedAuctioneer
    {
        return new RankedAuctioneer((string) $this->store->id, $this->live, $this->nextStartsAt, $this->store->reputation->auctionsHeld, $this->store->name);
    }
}
