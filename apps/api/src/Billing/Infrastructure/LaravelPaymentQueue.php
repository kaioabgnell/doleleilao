<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Infrastructure\Jobs\CollectPaymentJob;
use DoleLeilao\Billing\Infrastructure\Jobs\RefundPaymentJob;
use DoleLeilao\Shared\Domain\Money;

/** Jobs despachados só depois de a transação gravar (`afterCommit`). */
final class LaravelPaymentQueue implements PaymentQueue
{
    public function collect(string $paymentPublicId, bool $force = false): void
    {
        CollectPaymentJob::dispatch($paymentPublicId, $force)->afterCommit();
    }

    public function refund(string $intentId, Money $amount, string $idempotencyKey): void
    {
        RefundPaymentJob::dispatch($intentId, $amount->cents, $idempotencyKey)->afterCommit();
    }
}
