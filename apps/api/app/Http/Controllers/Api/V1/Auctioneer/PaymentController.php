<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\Payments\PaymentHistory;
use DoleLeilao\Billing\Application\ConfirmPayment;
use DoleLeilao\Billing\Application\PayOpenPayment;
use DoleLeilao\Billing\Domain\PaymentDeclined;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Configurações → Cobranças (D-80): o histórico do que a plataforma cobrou (taxa dos itens vendidos e
 * patrocínio), com o valor e o leilão de cada cobrança, e o pagamento das que estão em aberto, com o
 * cartão ou com Pix (D-77). Tentativas de patrocínio recusadas ou com o Pix vencido não são cobranças
 * e ficam fora da lista.
 */
final class PaymentController
{
    use ResolvesAuctioneerUser;

    /** `?status=open|paid|refunded&page=` */
    public function index(Request $request): JsonResponse
    {
        $auctioneerId = $this->currentUser($request)->auctioneer_id;
        $base = fn (): Builder => PaymentHistory::listed($auctioneerId);
        $page = PaymentHistory::page($auctioneerId, $request->string('status')->value());

        $monthStart = now('America/Sao_Paulo')->startOfMonth()->utc();
        $open = $base()->whereIn('status', PaymentHistory::OPEN);

        return response()->json([
            'data' => $page['data'],
            'meta' => $page['meta'],
            'test_mode' => StripeSettings::currentMode() === StripeSettings::TEST,
            'summary' => [
                'paid_this_month_cents' => Scalar::int($base()->where('status', PaymentStatus::Paid)->where('paid_at', '>=', $monthStart)
                    ->selectRaw('CAST(COALESCE(SUM(amount - refunded_amount), 0) AS SIGNED) as total')->value('total')),
                'open_cents' => Scalar::int((clone $open)->selectRaw('CAST(COALESCE(SUM(amount), 0) AS SIGNED) as total')->value('total')),
                'open_count' => (clone $open)->count(),
                'overdue_count' => $base()->where('kind', PaymentKind::AuctionFee)->whereIn('status', [PaymentStatus::Failed, PaymentStatus::AwaitingPix])->count(),
            ],
            'counts' => $page['counts'],
        ]);
    }

    /** Detalhe: os itens da taxa (com a desistência estornada) ou o plano do patrocínio. */
    public function show(Request $request, string $payment): JsonResponse
    {
        return response()->json(['payment' => $this->detail($this->find($request, $payment))]);
    }

    /** Pagar agora com o cartão cadastrado. O banco pode pedir confirmação: `requires_action.client_secret`. */
    public function payWithCard(Request $request, string $payment, PayOpenPayment $pay): JsonResponse
    {
        $record = $this->find($request, $payment);
        $result = $pay->withCard($record->public_id, $record->auctioneer_id);
        if ($result === null) {
            abort(404);
        }
        $outcome = $result['outcome'];
        if (! $outcome->paid && ! $outcome->requiresAuthentication()) {
            throw new PaymentDeclined((string) $outcome->failureMessage);
        }

        return response()->json([
            'payment' => $this->detail($record->refresh()),
            'requires_action' => $outcome->requiresAuthentication() ? ['client_secret' => $outcome->clientSecret] : null,
        ]);
    }

    /** Emite o QR code do Pix (ou devolve o que ainda vale). */
    public function payWithPix(Request $request, string $payment, PayOpenPayment $pay): JsonResponse
    {
        $record = $this->find($request, $payment);
        $pay->withPix($record->public_id, $record->auctioneer_id, config()->integer('services.stripe.pix_expires_seconds'));

        return response()->json(['payment' => $this->detail($record->refresh())]);
    }

    /** Consulta o gateway (o Pix foi pago? o banco confirmou?). A tela chama enquanto espera. */
    public function refresh(Request $request, string $payment, ConfirmPayment $confirm): JsonResponse
    {
        $record = $this->find($request, $payment);
        $confirm->refresh($record->public_id);

        return response()->json(['payment' => $this->detail($record->refresh())]);
    }

    private function find(Request $request, string $publicId): PaymentRecord
    {
        return PaymentHistory::listed($this->currentUser($request)->auctioneer_id)->where('public_id', $publicId)->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function detail(PaymentRecord $record): array
    {
        return PaymentHistory::detail($record);
    }
}
