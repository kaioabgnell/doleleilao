<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\Resources\AuctionItemResource;
use DoleLeilao\Storefront\Domain\CustomCss;
use DoleLeilao\Storefront\Infrastructure\CustomCssRepository;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Configurações → CSS customizado (D-66): o leiloeiro ajusta o visual da loja com CSS próprio. */
final class CustomCssController
{
    use ResolvesAuctioneerUser;

    public function __construct(private readonly CustomCssRepository $css) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->body($this->currentUser($request)->auctioneer_id));
    }

    /** `{css}` grava; texto vazio tira o CSS da loja. */
    public function update(Request $request): JsonResponse
    {
        $request->validate(['css' => ['present', 'nullable', 'string']]);
        $auctioneerId = $this->currentUser($request)->auctioneer_id;
        $this->css->save($auctioneerId, CustomCss::from($request->string('css')->value()));

        return response()->json($this->body($auctioneerId));
    }

    /** @return array<string, mixed> */
    private function body(int $auctioneerId): array
    {
        $current = $this->css->forAuctioneer($auctioneerId);

        return [
            'css' => $current['css'],
            'updated_at' => AuctionItemResource::iso($current['updated_at']),
            'max' => CustomCss::MAX,
        ];
    }
}
