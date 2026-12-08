<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Discovery\Application\Port\DiscoveryClicks;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Como as visualizações de produto: a desduplicação fica no cache e a contagem por dia (Brasília) no banco. */
final class CacheDiscoveryClicks implements DiscoveryClicks
{
    public function record(int $auctionId, int $auctioneerId, bool $sponsored, string $viewer, \DateTimeImmutable $now): void
    {
        if (! Cache::add("discovery-click:{$auctionId}:{$viewer}", 1, $now->modify('+30 minutes'))) {
            return;
        }

        DB::table('discovery_clicks_daily')->upsert(
            [[
                'auction_id' => $auctionId,
                'auctioneer_id' => $auctioneerId,
                'date' => $now->setTimezone(new \DateTimeZone('America/Sao_Paulo'))->format('Y-m-d'),
                'source' => $sponsored ? 'sponsored' : 'organic',
                'clicks' => 1,
            ]],
            ['auction_id', 'date', 'source'],
            ['clicks' => DB::raw('clicks + 1')],
        );
    }

    public function totals(int $auctionId): array
    {
        $sums = DB::table('discovery_clicks_daily')->where('auction_id', $auctionId)->groupBy('source')->selectRaw('source, sum(clicks) as total')->pluck('total', 'source');

        return ['sponsored' => Scalar::int($sums['sponsored'] ?? 0), 'organic' => Scalar::int($sums['organic'] ?? 0)];
    }
}
