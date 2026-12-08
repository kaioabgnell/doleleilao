<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Application\Port\DiscoveryClicks;
use DoleLeilao\Discovery\Application\Port\DiscoverySource;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Clique num card da página Ao vivo (RF-V13, T-46). "Patrocinado" só conta como tal se o lote
 * tem patrocínio; lote que não está na página é ignorado.
 */
final readonly class RecordDiscoveryClick
{
    public function __construct(private DiscoverySource $source, private DiscoveryClicks $clicks, private Clock $clock) {}

    public function handle(string $auctionPublicId, bool $fromSponsoredPlacement, string $viewer): void
    {
        foreach ($this->source->auctions() as $auction) {
            if ($auction->publicId === $auctionPublicId) {
                $this->clicks->record($auction->id, $auction->store->id, $fromSponsoredPlacement && $auction->tier !== null, $viewer, $this->clock->now());

                return;
            }
        }
    }
}
