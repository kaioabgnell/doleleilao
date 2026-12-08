<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Infrastructure;

use DoleLeilao\Platform\Application\Port\PlatformActionLog;
use DoleLeilao\Platform\Domain\PlatformAction;
use Illuminate\Support\Facades\DB;

final class EloquentPlatformActionLog implements PlatformActionLog
{
    public function record(?int $adminId, int $auctioneerId, PlatformAction $action, ?string $reason, \DateTimeImmutable $at): void
    {
        DB::table('platform_actions')->insert([
            'platform_admin_id' => $adminId,
            'auctioneer_id' => $auctioneerId,
            'action' => $action->value,
            'reason' => $reason,
            'created_at' => $at->format('Y-m-d H:i:s.u'),
        ]);
    }
}
