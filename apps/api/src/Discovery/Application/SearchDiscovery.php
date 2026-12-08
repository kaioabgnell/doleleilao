<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Application\Port\DiscoverySource;
use DoleLeilao\Discovery\Domain\ListingRank;
use DoleLeilao\Discovery\Domain\RankedAuction;
use DoleLeilao\Shared\Domain\Slugify;

/**
 * Busca da página Ao vivo (RF-V07, RF-V08): itens dos lotes listados, nomes desses lotes e nomes dos
 * leiloeiros listados. Itens e lotes na ordem da `ListingRank::search` (Diamante primeiro).
 * Não encontra produtos do catálogo fora de leilão.
 */
final readonly class SearchDiscovery
{
    public const int MIN_LENGTH = 2;

    public function __construct(private DiscoverySource $source) {}

    /** @return array{items: list<DiscoveryItem>, auctions: list<DiscoveryAuction>, auctioneers: list<DiscoveryAuctioneer>} */
    public function search(string $term, int $items = 48, int $auctions = 24, int $auctioneers = 12): array
    {
        $term = trim(preg_replace('/\s+/u', ' ', $term) ?? '');
        if (mb_strlen($term) < self::MIN_LENGTH || Slugify::from($term, 200) === '') {
            return ['items' => [], 'auctions' => [], 'auctioneers' => []];
        }

        return [
            'items' => $this->items($term, $items),
            'auctions' => $this->auctions($term, $auctions),
            'auctioneers' => $this->auctioneers($term, $auctioneers),
        ];
    }

    /** @return list<DiscoveryItem> */
    private function items(string $term, int $limit): array
    {
        $found = $this->source->itemsMatching($term, 200);
        $ranked = [];
        foreach ($found as $i => $item) {
            $relevance = max(1, ListingRank::relevance($item->title, $term));
            $ranked[] = new RankedAuction((string) $i, $item->auction->tier, $item->auction->startsAt, $relevance);
        }

        return array_slice(array_map(static fn (RankedAuction $r): DiscoveryItem => $found[(int) $r->key], ListingRank::search($ranked)), 0, $limit);
    }

    /** @return list<DiscoveryAuction> */
    private function auctions(string $term, int $limit): array
    {
        $byKey = [];
        $ranked = [];
        foreach ($this->source->auctions() as $auction) {
            $relevance = ListingRank::relevance($auction->name, $term);
            if ($relevance > 0) {
                $byKey[(string) $auction->id] = $auction;
                $ranked[] = $auction->ranked($relevance);
            }
        }

        return array_slice(array_map(static fn (RankedAuction $r): DiscoveryAuction => $byKey[$r->key], ListingRank::search($ranked)), 0, $limit);
    }

    /** @return list<DiscoveryAuctioneer> */
    private function auctioneers(string $term, int $limit): array
    {
        $matches = [];
        foreach ($this->source->auctioneers() as $auctioneer) {
            $relevance = ListingRank::relevance($auctioneer->store->name, $term);
            if ($relevance > 0) {
                $matches[] = ['relevance' => $relevance, 'auctioneer' => $auctioneer];
            }
        }
        usort($matches, static fn (array $a, array $b): int => [$b['relevance'], mb_strtolower($a['auctioneer']->store->name)] <=> [$a['relevance'], mb_strtolower($b['auctioneer']->store->name)]);

        return array_slice(array_map(static fn (array $m): DiscoveryAuctioneer => $m['auctioneer'], $matches), 0, $limit);
    }
}
