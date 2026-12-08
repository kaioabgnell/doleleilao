<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\BillingCustomers;
use DoleLeilao\Billing\Application\Port\BillingNotifier;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Cobrança automática no cartão, sem o leiloeiro na tela (D-77, D-78): a taxa do lote encerrado e
 * as novas tentativas. Recusada, guarda o motivo, agenda a próxima tentativa e avisa por e-mail.
 * Roda na fila; a trava e a chave de idempotência garantem uma cobrança só, mesmo repetida.
 */
final readonly class CollectPayment
{
    public function __construct(
        private PaymentRepository $payments,
        private PaymentCardRepository $cards,
        private BillingCustomers $customers,
        private PaymentGateway $gateway,
        private BillingNotifier $notifier,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    /** `force`: tenta mesmo fora da hora (o leiloeiro acabou de trocar o cartão). */
    public function handle(string $publicId, bool $force = false): ?Payment
    {
        $payment = $this->tx->run(function () use ($publicId, $force): ?Payment {
            $payment = $this->payments->lock($publicId);
            $now = $this->clock->now();
            if ($payment === null) {
                return null;
            }
            $collect = match ($payment->status) {
                PaymentStatus::Pending => true,
                PaymentStatus::Failed => $force || $payment->isDueForAttempt($now),
                // Pix gerado e não pago também entra quando o leiloeiro troca o cartão (`force`): é taxa
                // em aberto e bloqueia. É o mesmo PaymentIntent, então cartão e Pix nunca cobram duas vezes.
                PaymentStatus::AwaitingPix => $force,
                default => false,
            };
            if (! $collect) {
                return null;
            }

            $card = $this->cards->findFor($payment->auctioneerId);
            if ($card === null || ! $card->canBeCharged()) {
                $payment->cardMissing($now);
            } else {
                $request = ChargeRequest::for($payment, $this->customers->idFor($payment->auctioneerId), 'auto:'.($payment->attempts + 1));
                $payment->cardAttempted($this->gateway->chargeCard($request, $card, offSession: true), $card, automatic: true, now: $now);
            }
            $this->payments->save($payment);

            return $payment;
        });

        if ($payment?->status === PaymentStatus::Failed) {
            $this->notifier->paymentFailed($payment);
        }

        return $payment;
    }
}
