<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Infrastructure;

use DoleLeilao\Identity\Infrastructure\AuctioneerUser;
use DoleLeilao\Platform\Application\Port\AuctioneerAccounts;
use DoleLeilao\Platform\Domain\ModeratedAuctioneer;
use DoleLeilao\Storefront\Domain\AuctioneerStatus;
use DoleLeilao\Storefront\Infrastructure\Eloquent\AuctioneerRecord;
use Illuminate\Support\Facades\DB;

final class EloquentAuctioneerAccounts implements AuctioneerAccounts
{
    public function find(int $auctioneerId): ?ModeratedAuctioneer
    {
        $record = AuctioneerRecord::query()->find($auctioneerId);
        if ($record === null) {
            return null;
        }
        $verified = DB::table('auctioneer_users')->where('auctioneer_id', $record->id)->where('role', 'owner')->whereNotNull('email_verified_at')->exists();

        return new ModeratedAuctioneer($record->id, $record->public_id, $record->status, $verified);
    }

    public function changeStatus(int $auctioneerId, AuctioneerStatus $status): void
    {
        AuctioneerRecord::query()->whereKey($auctioneerId)->update(['status' => $status->value]);
    }

    public function revokeSessions(int $auctioneerId): void
    {
        foreach (AuctioneerUser::query()->where('auctioneer_id', $auctioneerId)->get() as $user) {
            $user->tokens()->delete();
        }
    }
}
