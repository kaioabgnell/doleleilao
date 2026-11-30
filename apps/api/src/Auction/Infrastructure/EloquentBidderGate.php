<?php

declare(strict_types=1);

namespace DoleLeilao\Auction\Infrastructure;

use DoleLeilao\Auction\Application\BidderNotAllowed;
use DoleLeilao\Auction\Application\Port\BidderGate;
use DoleLeilao\Auction\Infrastructure\Eloquent\AuctionRecord;
use DoleLeilao\Identity\Infrastructure\BidderUser;
use Illuminate\Support\Facades\DB;

final class EloquentBidderGate implements BidderGate
{
    /** Regra 1, no lote do item: banido não dá lance; o e-mail confirmado só no lote que exige (D-56). */
    public function assertCanBid(int $bidderId, int $itemId): void
    {
        $bidder = BidderUser::query()->find($bidderId) ?? throw BidderNotAllowed::incomplete();
        if (self::isBanned($bidder->auctioneer_id, $bidderId)) {
            throw BidderNotAllowed::banned();
        }
        if (! $bidder->isEligible()) {
            throw BidderNotAllowed::incomplete();
        }
        if (! $bidder->hasVerifiedEmail() && self::auctionOfItem($itemId)?->requiresVerifiedEmail()) {
            throw BidderNotAllowed::emailUnverified();
        }
    }

    private static function auctionOfItem(int $itemId): ?AuctionRecord
    {
        $auctionId = DB::table('auction_items')->where('id', $itemId)->value('auction_id');

        return is_int($auctionId) ? AuctionRecord::withoutGlobalScope('tenant')->find($auctionId) : null;
    }

    public static function isBanned(int $auctioneerId, int $bidderId): bool
    {
        return DB::table('bans')
            ->where('auctioneer_id', $auctioneerId)
            ->where('bidder_id', $bidderId)
            ->whereNull('lifted_at')
            ->exists();
    }
}
