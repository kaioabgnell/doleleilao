<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Auction\Domain\AwardStatus;
use DoleLeilao\Auction\Domain\ItemStatus;
use DoleLeilao\Auction\Infrastructure\AuctionReadModel;
use DoleLeilao\Auction\Infrastructure\Eloquent\AuctionRecord;
use DoleLeilao\Catalog\Infrastructure\Eloquent\ProductPhotoRecord;
use DoleLeilao\Discovery\Application\DiscoveryAuction;
use DoleLeilao\Discovery\Application\DiscoveryAuctioneer;
use DoleLeilao\Discovery\Application\DiscoveryItem;
use DoleLeilao\Discovery\Application\DiscoveryStore;
use DoleLeilao\Discovery\Application\Port\DiscoverySource;
use DoleLeilao\Discovery\Domain\AuctioneerReputation;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\MarketCategory;
use DoleLeilao\Shared\Infrastructure\Media\MediaStorage;
use DoleLeilao\Shared\Infrastructure\Scalar;
use DoleLeilao\Storefront\Domain\AuctioneerStatus;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * A única leitura entre lojas do sistema (T-44). Sem escopo de loja: os filtros estão escritos aqui,
 * à mão, e cobertos pelos testes de isolamento (RF-V02):
 * - loja ativa, com modelo escolhido e "Mostrar minha página" ligado;
 * - lote agendado ou ao vivo e visível na loja;
 * - item ainda em disputa (na fila, aberto ou pausado).
 * Nenhuma escrita sai daqui. O retrato fica 30 s no cache (como arrays: o cache não guarda objetos)
 * e é descartado quando algo visível muda (`ForgetDiscoveryCache`).
 *
 * @phpstan-type StoreRow array{id: int, slug: string, name: string, logo_kind: string, logo_url: string|null, email_verified: bool, held: int, sold: int, member_since: string, city: string|null}
 * @phpstan-type AuctionRow array{id: int, public_id: string, slug: string, name: string, status: string, starts_at: string, items_count: int, current_position: int|null, category: string|null, tier: string|null, cover: string|null, cover_thumb: string|null, store_id: int}
 */
final class EloquentDiscoverySource implements DiscoverySource
{
    public const string CACHE_KEY = 'discovery:snapshot:v1';

    public const int CACHE_SECONDS = 30;

    private const array OPEN_ITEMS = [ItemStatus::Queued->value, ItemStatus::Open->value, ItemStatus::Paused->value];

    public function __construct(private readonly MediaStorage $media) {}

    public static function forgetCache(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    public function auctions(): array
    {
        $snapshot = $this->snapshot();

        return array_map(fn (array $row): DiscoveryAuction => $this->auction($row, $snapshot['stores']), $snapshot['auctions']);
    }

    public function auctioneers(): array
    {
        $snapshot = $this->snapshot();

        return array_map(fn (array $row): DiscoveryAuctioneer => new DiscoveryAuctioneer(
            $this->store($snapshot['stores'][$row['store_id']]),
            $row['live'],
            $row['next'] === null ? null : new \DateTimeImmutable($row['next']),
        ), $snapshot['auctioneers']);
    }

    public function itemsMatching(string $term, int $limit): array
    {
        $auctions = $this->auctionsById();
        $words = array_values(array_filter(preg_split('/\s+/u', mb_strtolower(trim($term))) ?: [], static fn (string $w): bool => $w !== ''));
        if ($auctions === [] || $words === []) {
            return [];
        }

        $rows = $this->openItems(array_keys($auctions))
            ->where(function (Builder $q) use ($words): void {
                foreach ($words as $word) {
                    $q->where('i.title', 'like', '%'.addcslashes($word, '%_\\').'%');
                }
            })
            ->orderBy('i.id')
            ->limit($limit)
            ->get();

        return $this->items(array_values($rows->all()), $auctions);
    }

    public function itemsForProducts(array $products): array
    {
        $auctions = $this->auctionsById();
        if ($auctions === [] || $products === []) {
            return [];
        }

        $byStore = [];
        foreach ($products as $ref) {
            $byStore[$ref['store']][] = $ref['product'];
        }
        $rows = [];
        foreach ($byStore as $store => $slugs) {
            $ids = array_keys(array_filter($auctions, static fn (DiscoveryAuction $a): bool => $a->store->slug === $store));
            if ($ids !== []) {
                array_push($rows, ...$this->openItems($ids)->whereIn('p.slug', array_slice($slugs, 0, 20))->get()->values()->all());
            }
        }

        return $this->items($rows, $auctions);
    }

    /**
     * @param  list<int>  $auctionIds
     */
    private function openItems(array $auctionIds): Builder
    {
        return DB::table('auction_items as i')
            ->leftJoin('products as p', 'p.id', '=', 'i.product_id')
            ->whereIn('i.auction_id', $auctionIds)
            ->whereIn('i.status', self::OPEN_ITEMS)
            ->select(['i.public_id', 'i.title', 'i.auction_id', 'i.product_id', 'p.slug as product_slug']);
    }

    /**
     * @param  list<object>  $rows
     * @param  array<int, DiscoveryAuction>  $auctions
     * @return list<DiscoveryItem>
     */
    private function items(array $rows, array $auctions): array
    {
        $productIds = array_values(array_unique(array_filter(array_map(static fn (object $r): ?int => Scalar::intOrNull($r->product_id ?? null), $rows))));
        $thumbs = []; // 1ª foto pronta de cada produto
        if ($productIds !== []) {
            $photos = ProductPhotoRecord::withoutGlobalScope('tenant')->whereIn('product_id', $productIds)->where('status', 'ready')->orderBy('position')->orderBy('id')->get();
            foreach ($photos as $photo) {
                $thumbs[$photo->product_id] ??= $this->media->url($photo->variants['thumb']['webp'] ?? null);
            }
        }

        $items = [];
        foreach ($rows as $row) {
            $auction = $auctions[Scalar::int($row->auction_id ?? 0)] ?? null;
            if ($auction === null) {
                continue;
            }
            $productId = Scalar::intOrNull($row->product_id ?? null);
            $items[] = new DiscoveryItem(
                Scalar::string($row->public_id ?? ''),
                Scalar::string($row->title ?? ''),
                is_string($row->product_slug ?? null) ? $row->product_slug : null,
                $productId === null ? null : ($thumbs[$productId] ?? null),
                $auction,
            );
        }

        return $items;
    }

    /** @return array<int, DiscoveryAuction> */
    private function auctionsById(): array
    {
        $byId = [];
        foreach ($this->auctions() as $auction) {
            $byId[$auction->id] = $auction;
        }

        return $byId;
    }

    /**
     * @param  AuctionRow  $row
     * @param  array<int, StoreRow>  $stores
     */
    private function auction(array $row, array $stores): DiscoveryAuction
    {
        return new DiscoveryAuction(
            $row['id'],
            $row['public_id'],
            $row['slug'],
            $row['name'],
            AuctionStatus::from($row['status']),
            new \DateTimeImmutable($row['starts_at']),
            $row['items_count'],
            $row['current_position'],
            MarketCategory::ofLot($row['category']),
            $row['tier'] === null ? null : SponsorshipTier::tryFrom($row['tier']),
            $row['cover'],
            $row['cover_thumb'],
            $this->store($stores[$row['store_id']]),
        );
    }

    /** @param StoreRow $row */
    private function store(array $row): DiscoveryStore
    {
        return new DiscoveryStore(
            $row['id'],
            $row['slug'],
            $row['name'],
            $row['logo_kind'],
            $row['logo_url'],
            new AuctioneerReputation($row['email_verified'], $row['held'], $row['sold'], new \DateTimeImmutable($row['member_since'])),
            $row['city'],
        );
    }

    /** @return array{stores: array<int, StoreRow>, auctions: list<AuctionRow>, auctioneers: list<array{store_id: int, live: bool, next: string|null}>} */
    private function snapshot(): array
    {
        // Sem guardar na instância: o controlador pode viver mais que uma requisição.
        $cached = Cache::get(self::CACHE_KEY);
        if (! is_array($cached)) {
            $cached = $this->build();
            Cache::put(self::CACHE_KEY, $cached, self::CACHE_SECONDS);
        }

        /** @var array{stores: array<int, StoreRow>, auctions: list<AuctionRow>, auctioneers: list<array{store_id: int, live: bool, next: string|null}>} $cached */
        return $cached;
    }

    /** @return array{stores: array<int, StoreRow>, auctions: list<AuctionRow>, auctioneers: list<array{store_id: int, live: bool, next: string|null}>} */
    private function build(): array
    {
        // Lojas no ar e listadas (filtro à mão: aqui não há escopo de loja).
        $listed = DB::table('auctioneers as u')
            ->join('storefront_settings as s', 's.auctioneer_id', '=', 'u.id')
            ->where('u.status', AuctioneerStatus::Active->value)
            ->whereNotNull('s.template')
            ->where('s.listed_in_discovery', true)
            ->get(['u.id', 'u.slug', 'u.display_name', 'u.created_at', 's.logo_kind', 's.logo_path', 's.show_city', 's.address_city', 's.address_state']);
        if ($listed->isEmpty()) {
            return ['stores' => [], 'auctions' => [], 'auctioneers' => []];
        }
        $storeIds = Scalar::ints($listed->pluck('id'));

        // Leiloeiros: pelo menos 1 lote agendado, ao vivo ou encerrado.
        $withAuctions = Scalar::ints(DB::table('auctions')
            ->whereIn('auctioneer_id', $storeIds)
            ->whereIn('status', [AuctionStatus::Scheduled->value, AuctionStatus::Live->value, AuctionStatus::Finished->value])
            ->distinct()
            ->pluck('auctioneer_id'));
        $held = DB::table('auctions')->whereIn('auctioneer_id', $storeIds)->where('status', AuctionStatus::Finished->value)
            ->groupBy('auctioneer_id')->selectRaw('auctioneer_id, count(*) as total')->pluck('total', 'auctioneer_id');
        $sold = DB::table('awards')->whereIn('auctioneer_id', $storeIds)->where('status', '!=', AwardStatus::Withdrawn->value)
            ->groupBy('auctioneer_id')->selectRaw('auctioneer_id, count(*) as total')->pluck('total', 'auctioneer_id');
        $verified = array_flip(Scalar::ints(DB::table('auctioneer_users')->whereIn('auctioneer_id', $storeIds)
            ->where('role', 'owner')->whereNotNull('email_verified_at')->distinct()->pluck('auctioneer_id')));

        $stores = [];
        foreach ($listed as $s) {
            $id = Scalar::int($s->id);
            $city = (bool) $s->show_city && is_string($s->address_city) && $s->address_city !== ''
                ? $s->address_city.(is_string($s->address_state) && $s->address_state !== '' ? '/'.$s->address_state : '')
                : null;
            $logoKind = is_string($s->logo_kind) ? $s->logo_kind : 'none';
            $stores[$id] = [
                'id' => $id,
                'slug' => Scalar::string($s->slug),
                'name' => Scalar::string($s->display_name),
                'logo_kind' => $logoKind,
                'logo_url' => $logoKind === 'none' ? null : $this->media->url(is_string($s->logo_path) ? $s->logo_path : null),
                'email_verified' => isset($verified[$id]),
                'held' => Scalar::int($held[$id] ?? 0),
                'sold' => Scalar::int($sold[$id] ?? 0),
                'member_since' => (new \DateTimeImmutable(Scalar::string($s->created_at), new \DateTimeZone('UTC')))->format(DATE_ATOM),
                'city' => $city,
            ];
        }

        $records = AuctionRecord::withoutGlobalScope('tenant')
            ->whereIn('auctioneer_id', $storeIds)
            ->whereIn('status', [AuctionStatus::Scheduled, AuctionStatus::Live])
            ->where('visible_in_store', true)
            ->get();
        AuctionReadModel::attachCovers($records);
        $ids = Scalar::ints($records->pluck('id'));
        $itemCounts = DB::table('auction_items')->whereIn('auction_id', $ids)->groupBy('auction_id')->selectRaw('auction_id, count(*) as total')->pluck('total', 'auction_id');
        $tiers = DB::table('auction_sponsorships')->whereIn('auction_id', $ids)->pluck('plan_key', 'auction_id');
        $positions = DB::table('auction_items')->whereIn('id', Scalar::ints($records->pluck('current_item_id')->filter()))->pluck('position', 'id');

        $auctions = [];
        $live = [];
        $next = [];
        foreach ($records as $a) {
            [$cover, $thumb] = $this->cover($a);
            $startsAt = $a->starts_at->toDateTimeImmutable()->setTimezone(new \DateTimeZone('UTC'));
            $auctions[] = [
                'id' => $a->id,
                'public_id' => $a->public_id,
                'slug' => $a->slug,
                'name' => $a->name,
                'status' => $a->status->value,
                'starts_at' => $startsAt->format(DATE_ATOM),
                'items_count' => Scalar::int($itemCounts[$a->id] ?? 0),
                'current_position' => $a->current_item_id === null ? null : Scalar::intOrNull($positions[$a->current_item_id] ?? null),
                'category' => $a->market_category,
                'tier' => is_string($tiers[$a->id] ?? null) ? $tiers[$a->id] : null,
                'cover' => $cover,
                'cover_thumb' => $thumb,
                'store_id' => $a->auctioneer_id,
            ];
            if ($a->status === AuctionStatus::Live) {
                $live[$a->auctioneer_id] = true;
            } elseif (! isset($next[$a->auctioneer_id]) || $startsAt->format(DATE_ATOM) < $next[$a->auctioneer_id]) {
                $next[$a->auctioneer_id] = $startsAt->format(DATE_ATOM);
            }
        }

        $auctioneers = [];
        foreach ($withAuctions as $id) {
            $auctioneers[] = ['store_id' => $id, 'live' => isset($live[$id]), 'next' => $next[$id] ?? null];
        }

        return ['stores' => $stores, 'auctions' => $auctions, 'auctioneers' => $auctioneers];
    }

    /** @return array{0: string|null, 1: string|null} capa do lote ou, sem ela, a 1ª foto do 1º item (como na loja) */
    private function cover(AuctionRecord $a): array
    {
        if ($a->cover_path !== null) {
            return [$this->media->url($a->cover_path), $this->media->url($a->cover_thumb_path ?? $a->cover_path)];
        }
        $photo = $a->getAttribute('cover_photo');
        if (! $photo instanceof ProductPhotoRecord) {
            return [null, null];
        }

        return [$this->media->url($photo->variants['card']['webp'] ?? null), $this->media->url($photo->variants['thumb']['webp'] ?? null)];
    }
}
