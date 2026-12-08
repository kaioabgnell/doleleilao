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
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Shared\Domain\Money;

/**
 * Cobra o plano de patrocínio com o leiloeiro na tela (D-73, D-77), antes de gravar o plano: no
 * cartão (o banco pode pedir confirmação, 3DS) ou com Pix. A cobrança é gravada antes de ir ao
 * gateway, para não se perder. `retry` reaproveita a cobrança recusada do mesmo plano (o Pix depois
 * do cartão recusado), com o mesmo PaymentIntent.
 */
final readonly class StartSponsorshipPayment
{
    public function __construct(
        private PaymentRepository $payments,
        private PaymentCardRepository $cards,
        private BillingCustomers $customers,
        private PaymentGateway $gateway,
        private Clock $clock,
    ) {}

    /**
     * @return array{payment: Payment, outcome: ?ChargeOutcome}
     *
     * @throws InvalidCard cartão escolhido sem cartão que sirva para cobrar
     */
    public function handle(int $auctionId, int $auctioneerId, string $auctionName, string $planKey, string $planName, Money $amount, PaymentMethod $method, int $pixExpiresInSeconds, ?string $retry = null): array
    {
        $now = $this->clock->now();
        $payment = $retry === null ? null : $this->payments->find($retry);
        if ($payment === null || $payment->kind !== PaymentKind::Sponsorship || $payment->auctionId !== $auctionId || $payment->planKey !== $planKey
            || ! $payment->amount->equals($amount) || ! $payment->status->isOpen()) {
            $payment = Payment::forSponsorship($this->payments->nextPublicId(), $auctioneerId, $auctionId, $auctionName, "Patrocínio {$planName}", $amount, $planKey, $now);
            $this->payments->save($payment);
        }
        $customer = $this->customers->idFor($auctioneerId);

        if ($method === PaymentMethod::Pix) {
            $issued = $this->gateway->startPix(ChargeRequest::for($payment, $customer, 'pix:'.$now->format('YmdHi')), $pixExpiresInSeconds);
            $payment->pixIssued($issued->intentId, $issued->pix);
            $this->payments->save($payment);

            return ['payment' => $payment, 'outcome' => null];
        }

        $card = $this->cards->findFor($auctioneerId);
        if ($card === null || ! $card->canBeCharged()) {
            throw new InvalidCard('payment_card', 'Cadastre um cartão de crédito para patrocinar o leilão, ou pague com Pix.');
        }
        $outcome = $this->gateway->chargeCard(ChargeRequest::for($payment, $customer, 'card:'.$card->paymentMethodId), $card, offSession: false);
        $payment->cardAttempted($outcome, $card, automatic: false, now: $now);
        $this->payments->save($payment);

        return ['payment' => $payment, 'outcome' => $outcome];
    }
}
