<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Shared\Domain\Money;

/**
 * Pedido de cobrança ao gateway. `intentId` reaproveita o PaymentIntent da cobrança (nova tentativa
 * ou Pix depois do cartão recusado). `idempotencyKey` repete a mesma resposta se o pedido for
 * reenviado (fila, transação repetida), sem cobrar duas vezes.
 */
final readonly class ChargeRequest
{
    /** @param array<string, string> $metadata */
    public function __construct(
        public string $customerId,
        public Money $amount,
        public string $description,
        public ?string $intentId,
        public string $idempotencyKey,
        public array $metadata,
    ) {}

    public static function for(Payment $payment, string $customerId, string $attemptKey): self
    {
        return new self(
            $customerId,
            $payment->amount,
            mb_substr("{$payment->description} · {$payment->auctionName}", 0, 200),
            $payment->intentId,
            "payment:{$payment->publicId}:{$attemptKey}",
            array_filter([
                'payment_public_id' => $payment->publicId,
                'kind' => $payment->kind->value,
                'auctioneer_id' => (string) $payment->auctioneerId,
                'auction_id' => $payment->auctionId === null ? null : (string) $payment->auctionId,
            ], static fn (?string $v): bool => $v !== null),
        );
    }
}
