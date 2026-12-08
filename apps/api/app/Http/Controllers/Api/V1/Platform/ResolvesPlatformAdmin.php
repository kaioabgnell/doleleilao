<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Platform;

use DoleLeilao\Platform\Infrastructure\PlatformAdminUser;
use Illuminate\Http\Request;

trait ResolvesPlatformAdmin
{
    private function currentAdmin(Request $request): PlatformAdminUser
    {
        $admin = $request->user();
        if (! $admin instanceof PlatformAdminUser) {
            abort(401);
        }

        return $admin;
    }
}
