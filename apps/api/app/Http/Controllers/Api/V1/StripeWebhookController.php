<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use DoleLeilao\Billing\Infrastructure\Jobs\ProcessGatewayEvent;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeWebhook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Webhook da Stripe (D-77): confere a assinatura, guarda o aviso (o mesmo aviso repetido é
 * ignorado) e responde na hora; o processamento vai para a fila.
 */
final class StripeWebhookController
{
    private const array HANDLED = [
        'payment_intent.succeeded',
        'payment_intent.payment_failed',
        'payment_intent.canceled',
        'charge.dispute.created',
    ];

    public function __invoke(Request $request, StripeWebhook $webhook): JsonResponse
    {
        $event = $webhook->parse($request->getContent(), (string) $request->header('Stripe-Signature'));
        if ($event === null) {
            return response()->json(['received' => false], 400);
        }
        // Aviso do outro modo (o mesmo endereço no Dashboard de teste e no real): recebido e ignorado.
        if ($event['mode'] !== StripeSettings::currentMode() || $event['intent_id'] === null || ! in_array($event['type'], self::HANDLED, true)) {
            return response()->json(['received' => true]);
        }

        $now = now();
        $new = DB::table('gateway_events')->insertOrIgnore([
            'event_id' => $event['id'],
            'type' => $event['type'],
            'intent_id' => $event['intent_id'],
            'created_at' => $now,
            'updated_at' => $now,
        ]);
        if ($new > 0) {
            ProcessGatewayEvent::dispatch($event['id'], $event['type'], $event['intent_id']);
        }

        return response()->json(['received' => true]);
    }
}
