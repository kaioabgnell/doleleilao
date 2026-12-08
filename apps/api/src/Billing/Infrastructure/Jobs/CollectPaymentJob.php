<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Jobs;

use DoleLeilao\Billing\Application\CollectPayment;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/** Cobrança automática no cartão (D-77). Falha de rede é repetida; a chave de idempotência evita cobrar duas vezes. */
final class CollectPaymentJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;

    public int $tries = 3;

    /** @var list<int> */
    public array $backoff = [30, 120];

    public function __construct(public readonly string $paymentPublicId, public readonly bool $force = false) {}

    public function handle(CollectPayment $collect): void
    {
        $collect->handle($this->paymentPublicId, $this->force);
    }
}
