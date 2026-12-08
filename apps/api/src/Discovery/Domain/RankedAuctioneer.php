<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

/** Um leiloeiro na lista da página Ao vivo (RF-V14). O patrocínio não conta aqui. */
final readonly class RankedAuctioneer
{
    public function __construct(
        public string $key,
        public bool $live,
        public ?\DateTimeImmutable $nextStartsAt,
        public int $auctionsHeld,
        public string $name,
    ) {}
}
