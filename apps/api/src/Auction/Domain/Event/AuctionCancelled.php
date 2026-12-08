<?php

declare(strict_types=1);

namespace DoleLeilao\Auction\Domain\Event;

/** Lote cancelado pela equipe Dole Leilão no banimento da loja (D-82). Não gera taxa. */
final readonly class AuctionCancelled
{
    public function __construct(
        public int $auctionId,
        public string $auctionPublicId,
        public int $auctioneerId,
        public bool $wasLive,
        public \DateTimeImmutable $at,
    ) {}
}
