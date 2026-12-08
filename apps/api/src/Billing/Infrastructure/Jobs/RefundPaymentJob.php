<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Jobs;

use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Shared\Domain\Money;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\Log;

/** Estorno no gateway, depois de a transação gravar (D-73, D-79). Idempotente pela chave. */
final class RefundPaymentJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [30, 120, 600, 3600];

    public function __construct(public readonly string $intentId, public readonly int $cents, public readonly string $idempotencyKey) {}

    public function handle(PaymentGateway $gateway): void
    {
        $gateway->refund($this->intentId, Money::fromCents($this->cents), $this->idempotencyKey);
    }

    public function failed(\Throwable $e): void
    {
        Log::error('Estorno não feito na Stripe: conferir no Dashboard.', ['intent' => $this->intentId, 'cents' => $this->cents, 'key' => $this->idempotencyKey, 'error' => $e->getMessage()]);
    }
}
