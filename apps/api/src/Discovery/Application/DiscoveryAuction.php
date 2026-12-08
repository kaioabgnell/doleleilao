<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Discovery\Domain\RankedAuction;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\MarketCategory;

/** Um lote agendado ou ao vivo de uma loja listada (o card da página Ao vivo, RF-V05). */
final readonly class DiscoveryAuction
{
    public function __construct(
        public int $id,
        public string $publicId,
        public string $slug,
        public string $name,
        public AuctionStatus $status,
        public \DateTimeImmutable $startsAt,
        public int $itemsCount,
        public ?int $currentPosition,
        public MarketCategory $category,
        public ?SponsorshipTier $tier,
        public ?string $coverUrl,
        public ?string $coverThumbUrl,
        public DiscoveryStore $store,
    ) {}

    public function isLive(): bool
    {
        return $this->status === AuctionStatus::Live;
    }

    public function ranked(int $relevance = 0): RankedAuction
    {
        return new RankedAuction((string) $this->id, $this->tier, $this->startsAt, $relevance);
    }
}
