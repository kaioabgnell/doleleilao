<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Application\Port\DiscoverySource;

/**
 * "Procurados por você" (RF-V11, T-45): o histórico fica no aparelho; aqui só se descobre quais dos
 * leilões e produtos abertos ainda estão agendados ou ao vivo. Nada é guardado.
 */
final readonly class LookupSeen
{
    public const int MAX_REFS = 20;

    public function __construct(private DiscoverySource $source) {}

    /**
     * @param  list<array{kind: 'auction'|'product', store: string, id: string}>  $refs
     * @return list<array{ref: array{kind: 'auction'|'product', store: string, id: string}, auction: DiscoveryAuction, item: DiscoveryItem|null}>
     */
    public function handle(array $refs): array
    {
        $refs = array_slice($refs, 0, self::MAX_REFS);
        $auctions = [];
        foreach ($this->source->auctions() as $auction) {
            $auctions[$auction->store->slug.'/'.$auction->slug] = $auction;
        }

        $products = array_values(array_filter($refs, static fn (array $r): bool => $r['kind'] === 'product'));
        $items = [];
        foreach ($this->source->itemsForProducts(array_map(static fn (array $r): array => ['store' => $r['store'], 'product' => $r['id']], $products)) as $item) {
            $items[$item->auction->store->slug.'/'.$item->productSlug] ??= $item;
        }

        $found = [];
        foreach ($refs as $ref) {
            $key = $ref['store'].'/'.$ref['id'];
            if ($ref['kind'] === 'auction' && isset($auctions[$key])) {
                $found[] = ['ref' => $ref, 'auction' => $auctions[$key], 'item' => null];
            } elseif ($ref['kind'] === 'product' && isset($items[$key])) {
                $found[] = ['ref' => $ref, 'auction' => $items[$key]->auction, 'item' => $items[$key]];
            }
        }

        return $found;
    }
}
