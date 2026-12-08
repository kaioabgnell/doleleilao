<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Application\Port\SponsorshipActivation;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Situação da cobrança lida no gateway (D-77): o aviso do webhook, a consulta da tela enquanto o Pix
 * não é pago e a volta do 3DS. Paga, a cobrança do patrocínio aplica o plano escolhido; se o plano
 * não puder mais valer, o pagamento é estornado. Rodar de novo não muda nada.
 */
final readonly class ConfirmPayment
{
    public function __construct(
        private PaymentRepository $payments,
        private PaymentGateway $gateway,
        private SponsorshipActivation $activation,
        private PaySponsorship $sponsorships,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    /** Consulta o gateway quando a cobrança está à espera (Pix ou confirmação do banco). */
    public function refresh(string $publicId): ?Payment
    {
        $payment = $this->payments->find($publicId);
        if ($payment === null || $payment->intentId === null || ! $payment->status->isOpen()) {
            return $payment;
        }

        return $this->apply($this->gateway->retrieve($payment->intentId)) ?? $payment;
    }

    /** Nulo se o gateway fala de uma cobrança que não existe aqui. */
    public function apply(GatewayPayment $remote): ?Payment
    {
        $result = $this->tx->run(function () use ($remote): ?array {
            $known = $this->payments->findByIntent($remote->intentId)
                ?? ($remote->paymentPublicId === null ? null : $this->payments->find($remote->paymentPublicId));
            $payment = $known === null ? null : $this->payments->lock($known->publicId);
            if ($payment === null) {
                return null;
            }
            $paidNow = false;
            if ($remote->paid && $payment->status !== PaymentStatus::Canceled) {
                $paidNow = $payment->confirmPaid($remote->method ?? $payment->method ?? PaymentMethod::Card, $remote->cardBrand, $remote->cardLast4, $this->clock->now());
            } elseif ($remote->expired) {
                $payment->pixExpired();
            }
            $this->payments->save($payment);

            return ['payment' => $payment, 'paidNow' => $paidNow];
        });
        if ($result === null) {
            return null;
        }

        $payment = $result['payment'];
        if ($payment->kind === PaymentKind::Sponsorship && $payment->status === PaymentStatus::Paid && $payment->sponsorshipPaymentId === null) {
            if (! $this->activation->activate($payment)) {
                $this->sponsorships->refundUnused($payment->publicId);
            }

            return $this->payments->find($payment->publicId);
        }

        return $payment;
    }
}
