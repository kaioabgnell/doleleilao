<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Auction\Domain\AuctionStatus;

/** Lote que pode receber patrocínio: nome, status e se a loja aparece na página Ao vivo. */
final readonly class SponsorableAuction
{
    public function __construct(
        public int $auctionId,
        public int $auctioneerId,
        public string $name,
        public AuctionStatus $status,
        public bool $listedInDiscovery,
    ) {}
}
