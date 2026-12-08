<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Domain\AuctioneerReputation;

/** A loja como aparece na página Ao vivo: nome, logo, selo, histórico e (se ligada) a cidade. */
final readonly class DiscoveryStore
{
    public function __construct(
        public int $id,
        public string $slug,
        public string $name,
        public string $logoKind,
        public ?string $logoUrl,
        public AuctioneerReputation $reputation,
        public ?string $city,
    ) {}
}
