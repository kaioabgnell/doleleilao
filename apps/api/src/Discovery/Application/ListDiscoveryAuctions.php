<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Application\Port\DiscoverySource;
use DoleLeilao\Discovery\Domain\ListingRank;
use DoleLeilao\Discovery\Domain\RankedAuction;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Shared\Domain\MarketCategory;

/**
 * Listas da página Ao vivo (RF-V04, RF-V09, RF-V14, RF-V18), já na ordem da `ListingRank`.
 * "Hoje" e "semana" são contados no horário de Brasília.
 */
final readonly class ListDiscoveryAuctions
{
    public const string TIMEZONE = 'America/Sao_Paulo';

    public function __construct(private DiscoverySource $source, private Clock $clock) {}

    /**
     * Contadores dos filtros, categorias com pelo menos 1 leilão e o próximo leilão (para o vazio).
     *
     * @return array{live: int, today: int, week: int, total: int, categories: list<array{category: MarketCategory, count: int}>, next: DiscoveryAuction|null}
     */
    public function summary(): array
    {
        $all = $this->source->auctions();
        $counts = [];
        foreach ($all as $auction) {
            $counts[$auction->category->value] = ($counts[$auction->category->value] ?? 0) + 1;
        }
        $categories = [];
        foreach (MarketCategory::cases() as $category) {
            if (isset($counts[$category->value])) {
                $categories[] = ['category' => $category, 'count' => $counts[$category->value]];
            }
        }
        $scheduled = array_values(array_filter($all, static fn (DiscoveryAuction $a): bool => ! $a->isLive()));
        usort($scheduled, static fn (DiscoveryAuction $a, DiscoveryAuction $b): int => $a->startsAt <=> $b->startsAt);

        return [
            'live' => count(array_filter($all, static fn (DiscoveryAuction $a): bool => $a->isLive())),
            'today' => count($this->when($all, 'today')),
            'week' => count($this->when($all, 'week')),
            'total' => count($all),
            'categories' => $categories,
            'next' => $scheduled[0] ?? null,
        ];
    }

    /**
     * "Anúncios patrocinados": só Diamante, em rodízio igual para todos no mesmo intervalo de 30 s.
     * `total` conta todos os Diamante, para o "Ver todos" quando o carrossel não mostra todos.
     *
     * @return array{data: list<DiscoveryAuction>, total: int}
     */
    public function sponsored(?MarketCategory $category = null, int $limit = 12): array
    {
        $diamonds = array_values(array_filter(
            $this->filter($this->source->auctions(), $category),
            static fn (DiscoveryAuction $a): bool => $a->tier === SponsorshipTier::Diamond,
        ));

        return [
            'data' => $this->inOrder($diamonds, ListingRank::rotate(array_map(static fn (DiscoveryAuction $a) => $a->ranked(), $diamonds), ListingRank::seed($this->clock->now()), $limit)),
            'total' => count($diamonds),
        ];
    }

    /**
     * "Ao vivo agora" (`live`) ou "Próximos leilões" (`upcoming`), com os filtros dos chips.
     *
     * @param  'live'|'upcoming'  $status
     * @param  'today'|'week'|null  $when
     * @return array{data: list<DiscoveryAuction>, total: int}
     */
    public function auctions(string $status, ?string $when, ?MarketCategory $category, int $offset, int $limit): array
    {
        $all = $this->filter($this->source->auctions(), $category);
        if ($when !== null) {
            $all = $this->when($all, $when);
        }
        $live = $status === 'live';
        $list = array_values(array_filter($all, static fn (DiscoveryAuction $a): bool => $a->isLive() === $live));
        $ranked = array_map(static fn (DiscoveryAuction $a) => $a->ranked(), $list);
        $ordered = $this->inOrder($list, $live ? ListingRank::live($ranked) : ListingRank::upcoming($ranked, new \DateTimeZone(self::TIMEZONE)));

        return ['data' => array_slice($ordered, $offset, $limit), 'total' => count($ordered)];
    }

    /** @return array{data: list<DiscoveryAuctioneer>, total: int} */
    public function auctioneers(int $offset, int $limit): array
    {
        $all = $this->source->auctioneers();
        $byKey = [];
        foreach ($all as $auctioneer) {
            $byKey[(string) $auctioneer->store->id] = $auctioneer;
        }
        $ordered = array_map(static fn ($r) => $byKey[$r->key], ListingRank::auctioneers(array_map(static fn (DiscoveryAuctioneer $a) => $a->ranked(), $all)));

        return ['data' => array_slice($ordered, $offset, $limit), 'total' => count($ordered)];
    }

    /**
     * @param  list<DiscoveryAuction>  $auctions
     * @return list<DiscoveryAuction>
     */
    private function filter(array $auctions, ?MarketCategory $category): array
    {
        return $category === null ? $auctions : array_values(array_filter($auctions, static fn (DiscoveryAuction $a): bool => $a->category === $category));
    }

    /**
     * Hoje: ao vivo + agendados para hoje (Brasília). Semana: ao vivo + os que começam nos próximos 7 dias.
     *
     * @param  list<DiscoveryAuction>  $auctions
     * @param  'today'|'week'  $when
     * @return list<DiscoveryAuction>
     */
    private function when(array $auctions, string $when): array
    {
        $tz = new \DateTimeZone(self::TIMEZONE);
        $now = $this->clock->now()->setTimezone($tz);
        $limit = $when === 'today' ? $now->setTime(23, 59, 59, 999999) : $now->modify('+7 days');

        return array_values(array_filter($auctions, static fn (DiscoveryAuction $a): bool => $a->isLive() || $a->startsAt <= $limit));
    }

    /**
     * @param  list<DiscoveryAuction>  $auctions
     * @param  list<RankedAuction>  $ranked
     * @return list<DiscoveryAuction>
     */
    private function inOrder(array $auctions, array $ranked): array
    {
        $byKey = [];
        foreach ($auctions as $auction) {
            $byKey[(string) $auction->id] = $auction;
        }

        return array_map(static fn ($r): DiscoveryAuction => $byKey[$r->key], $ranked);
    }
}
