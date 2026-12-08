<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

/** Um lote numa lista da página Ao vivo, com o que importa para a ordem. `relevance`: só na busca. */
final readonly class RankedAuction
{
    public function __construct(
        public string $key,
        public ?SponsorshipTier $tier,
        public \DateTimeImmutable $startsAt,
        public int $relevance = 0,
    ) {}

    public function level(): int
    {
        return $this->tier?->listingLevel() ?? 0;
    }
}
