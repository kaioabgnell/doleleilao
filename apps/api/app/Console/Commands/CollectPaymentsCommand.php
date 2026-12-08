<?php

declare(strict_types=1);

namespace App\Console\Commands;

use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Shared\Domain\Clock;
use Illuminate\Console\Command;

/** Novas tentativas das cobranças recusadas (D-78) e retomada das que ficaram em processamento. */
final class CollectPaymentsCommand extends Command
{
    protected $signature = 'billing:collect';

    protected $description = 'Tenta de novo, no cartão, as cobranças cuja hora chegou';

    public function handle(PaymentRepository $payments, PaymentQueue $queue, Clock $clock): int
    {
        $due = $payments->dueForAttempt($clock->now());
        foreach ($due as $publicId) {
            $queue->collect($publicId);
        }
        $this->info(count($due).' cobrança(s) na fila.');

        return self::SUCCESS;
    }
}
