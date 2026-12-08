<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Stripe;

use Stripe\Exception\SignatureVerificationException;
use Stripe\Webhook;

/**
 * Aviso da Stripe no webhook: confere a assinatura (`Stripe-Signature`, segredo `whsec_…`) antes de
 * ler qualquer coisa. Devolve nulo se a assinatura não confere.
 *
 * O mesmo endereço fica cadastrado no Dashboard de teste e no real, cada um com o seu segredo: vale
 * a assinatura de qualquer um deles, e `mode` diz de qual veio (o controller ignora o do outro modo).
 */
final readonly class StripeWebhook
{
    /** @param array<string, string> $secrets modo (test/live) → whsec_… */
    public function __construct(private array $secrets) {}

    /** @return array{id: string, type: string, intent_id: ?string, mode: string}|null */
    public function parse(string $payload, string $signature): ?array
    {
        $event = null;
        foreach ($this->secrets as $secret) {
            try {
                $event = Webhook::constructEvent($payload, $signature, $secret);
                break;
            } catch (SignatureVerificationException|\UnexpectedValueException) {
                continue;
            }
        }
        if ($event === null) {
            return null;
        }
        $object = $event->data->object;
        $intentId = match (true) {
            str_starts_with($event->type, 'payment_intent.') => $object->id ?? null,
            default => $object->payment_intent ?? null,
        };

        return [
            'id' => $event->id,
            'type' => $event->type,
            'intent_id' => is_string($intentId) ? $intentId : null,
            'mode' => $event->livemode === true ? StripeSettings::LIVE : StripeSettings::TEST,
        ];
    }
}
