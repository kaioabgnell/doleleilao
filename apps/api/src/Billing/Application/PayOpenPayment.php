<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\BillingCustomers;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Domain\ChargeOutcome;
use DoleLeilao\Billing\Domain\InvalidCard;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Histórico de cobranças (D-80): o leiloeiro paga agora uma cobrança em aberto, com o cartão
 * cadastrado (o banco pode pedir confirmação na tela, 3DS) ou com um Pix avulso (D-77).
 */
final readonly class PayOpenPayment
{
    public function __construct(
        private PaymentRepository $payments,
        private PaymentCardRepository $cards,
        private BillingCustomers $customers,
        private PaymentGateway $gateway,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    /**
     * @return array{payment: Payment, outcome: ChargeOutcome}|null nulo se a cobrança não é do leiloeiro
     *
     * @throws InvalidCard sem cartão que sirva para cobrar
     */
    public function withCard(string $publicId, int $auctioneerId): ?array
    {
        return $this->tx->run(function () use ($publicId, $auctioneerId): ?array {
            $payment = $this->openPayment($publicId, $auctioneerId);
            if ($payment === null) {
                return null;
            }
            $card = $this->cards->findFor($auctioneerId);
            if ($card === null || ! $card->canBeCharged()) {
                throw new InvalidCard('payment_card', 'Cadastre um cartão de crédito em Configurações → Pagamento ou pague com Pix.');
            }
            $now = $this->clock->now();
            // Dois cliques no mesmo minuto, com o mesmo cartão, dão a mesma resposta (sem cobrar duas vezes).
            $key = 'manual:'.$card->paymentMethodId.':'.$now->format('YmdHi');
            $outcome = $this->gateway->chargeCard(ChargeRequest::for($payment, $this->customers->idFor($auctioneerId), $key), $card, offSession: false);
            $payment->cardAttempted($outcome, $card, automatic: false, now: $now);
            $this->payments->save($payment);

            return ['payment' => $payment, 'outcome' => $outcome];
        });
    }

    /** Emite o QR code (ou devolve o que ainda vale). Nulo se a cobrança não é do leiloeiro. */
    public function withPix(string $publicId, int $auctioneerId, int $expiresInSeconds): ?Payment
    {
        return $this->tx->run(function () use ($publicId, $auctioneerId, $expiresInSeconds): ?Payment {
            $payment = $this->openPayment($publicId, $auctioneerId);
            $now = $this->clock->now();
            if ($payment === null) {
                return null;
            }
            if ($payment->status === PaymentStatus::AwaitingPix && $payment->pix !== null && $payment->pix->expiresAt > $now->modify('+5 minutes')) {
                return $payment;
            }
            $issued = $this->gateway->startPix(ChargeRequest::for($payment, $this->customers->idFor($auctioneerId), 'pix:'.$now->format('YmdHi')), $expiresInSeconds);
            $payment->pixIssued($issued->intentId, $issued->pix);
            $this->payments->save($payment);

            return $payment;
        });
    }

    private function openPayment(string $publicId, int $auctioneerId): ?Payment
    {
        $payment = $this->payments->lock($publicId);
        if ($payment === null || $payment->auctioneerId !== $auctioneerId) {
            return null;
        }
        if (! $payment->status->isOpen()) {
            throw new InvalidCard('payment', $payment->status === PaymentStatus::Paid ? 'Esta cobrança já foi paga.' : 'Esta cobrança não está mais em aberto.');
        }

        return $payment;
    }
}
