<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Store;

use App\Http\Problem;
use DoleLeilao\Storefront\Application\StorePresence;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Sinal "estou com a loja aberta" (RF-G03 simplificado, D-60): o site manda a cada 5 min. */
final class PresenceController
{
    use ResolvesStore;

    public function beat(Request $request, string $slug, StorePresence $presence): JsonResponse
    {
        $store = $this->resolveStore($slug);
        // Chave anônima do navegador (cookie `dl_v` do site), a mesma das visualizações de produto.
        $visitor = trim((string) $request->header('X-Viewer-Key', ''));
        if (strlen($visitor) < 8 || strlen($visitor) > 100) {
            return Problem::make(422, 'Falta a chave do visitante.');
        }
        $presence->beat($store->id, $visitor);

        return response()->json(null, 204);
    }
}
