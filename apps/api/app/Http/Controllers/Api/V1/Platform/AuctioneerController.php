<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Platform;

use App\Http\Payments\PaymentHistory;
use DoleLeilao\Platform\Application\AuctioneerNotFound;
use DoleLeilao\Platform\Application\ModerateAuctioneer;
use DoleLeilao\Platform\Infrastructure\AuctioneerOverview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Painel do dono (D-81): os leiloeiros cadastrados, o resumo de cada um, o histórico do que pagou à
 * plataforma, banir e reativar (D-82) e a isenção da taxa por item arrematado (D-83).
 */
final class AuctioneerController
{
    use ResolvesPlatformAdmin;

    public function __construct(private readonly AuctioneerOverview $overview) {}

    /** `?q=&status=active|pending|banned|exempt&page=` */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:active,pending,banned,exempt'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return response()->json($this->overview->list(
            $request->string('q')->value(),
            $request->string('status')->value(),
            $request->integer('page', 1),
        ));
    }

    public function show(string $auctioneer): JsonResponse
    {
        return response()->json(['auctioneer' => $this->overview->detail($this->id($auctioneer))]);
    }

    /** `?status=open|paid|refunded&page=`: todas as cobranças, inclusive patrocínio recusado. */
    public function payments(Request $request, string $auctioneer): JsonResponse
    {
        $id = $this->id($auctioneer);

        return response()->json(PaymentHistory::page($id, $request->string('status')->value(), everything: true));
    }

    /** Detalhe de uma cobrança (os itens da taxa). */
    public function payment(string $auctioneer, string $payment): JsonResponse
    {
        $record = PaymentHistory::listed($this->id($auctioneer), everything: true)->where('public_id', $payment)->firstOrFail();

        return response()->json(['payment' => PaymentHistory::detail($record)]);
    }

    public function ban(Request $request, string $auctioneer, ModerateAuctioneer $moderate): JsonResponse
    {
        $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $id = $this->id($auctioneer);
        $cancelled = $moderate->ban($id, $request->string('reason')->value(), $this->currentAdmin($request)->id);

        return response()->json(['auctioneer' => $this->overview->detail($id), 'cancelled_auctions' => $cancelled]);
    }

    public function reactivate(Request $request, string $auctioneer, ModerateAuctioneer $moderate): JsonResponse
    {
        $id = $this->id($auctioneer);
        $moderate->reactivate($id, $this->currentAdmin($request)->id);

        return response()->json(['auctioneer' => $this->overview->detail($id)]);
    }

    public function feeExemption(Request $request, string $auctioneer, ModerateAuctioneer $moderate): JsonResponse
    {
        $request->validate([
            'exempt' => ['required', 'boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $id = $this->id($auctioneer);
        $moderate->setFeeExemption($id, $request->boolean('exempt'), $request->filled('reason') ? $request->string('reason')->value() : null, $this->currentAdmin($request)->id);

        return response()->json(['auctioneer' => $this->overview->detail($id)]);
    }

    private function id(string $publicId): int
    {
        return $this->overview->idOf($publicId) ?? throw new AuctioneerNotFound;
    }
}
