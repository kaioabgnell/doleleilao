<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Jobs;

use DoleLeilao\Billing\Application\ConfirmPayment;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Aviso do webhook da Stripe (D-77). A situação é lida de novo na Stripe (os avisos podem chegar
 * fora de ordem). Pagamento que não existe aqui (a gravação falhou depois de cobrar) é estornado,
 * depois de esperar um pouco: o aviso pode chegar antes de a transação gravar.
 */
final class ProcessGatewayEvent implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;

    public int $tries = 4;

    /** @var list<int> */
    public array $backoff = [60, 300, 900];

    public function __construct(public readonly string $eventId, public readonly string $type, public readonly string $intentId) {}

    public function handle(ConfirmPayment $confirm, PaymentGateway $gateway): void
    {
        if ($this->type === 'charge.dispute.created') {
            Log::warning('Contestação aberta na Stripe: responder pelo Dashboard.', ['intent' => $this->intentId]);
            $this->processed();

            return;
        }

        $remote = $gateway->retrieve($this->intentId);
        $payment = $confirm->apply($remote);
        if ($payment === null && $remote->paid && $remote->paymentPublicId !== null) {
            if ($this->attempts() < 3) {
                $this->release(120);

                return;
            }
            Log::warning('Pagamento sem cobrança no sistema: estornado.', ['intent' => $this->intentId, 'payment' => $remote->paymentPublicId]);
            $gateway->refund($this->intentId, $remote->amount, "refund:orphan:{$this->intentId}");
        }
        $this->processed();
    }

    private function processed(): void
    {
        DB::table('gateway_events')->where('event_id', $this->eventId)->update(['processed_at' => now(), 'updated_at' => now()]);
    }
}
