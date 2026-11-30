<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\Resources\AuctionItemResource;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Storefront\Application\StorePresence;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Painel: pessoas com a loja aberta agora (RF-G03 simplificado, D-60). O painel pede a cada 5 min. */
final class AnalyticsController
{
    use ResolvesAuctioneerUser;

    public function __construct(private readonly Clock $clock) {}

    public function online(Request $request, StorePresence $presence): JsonResponse
    {
        return response()->json([
            'online' => $presence->online($this->currentUser($request)->auctioneer_id),
            'window_minutes' => StorePresence::BEAT_MINUTES,
            'measured_at' => AuctionItemResource::iso($this->clock->now()),
        ]);
    }
}
