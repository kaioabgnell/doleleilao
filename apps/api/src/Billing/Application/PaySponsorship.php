<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Application\Port\SponsorshipPaymentRepository;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Domain\SponsorshipBilling;
use DoleLeilao\Billing\Domain\SponsorshipPayment;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Shared\Domain\Money;

/**
 * Patrocínio pago na hora (D-73, D-77). O plano só é gravado com a cobrança já paga no gateway
 * (cartão na hora, depois do 3DS ou Pix): sem ela, `pay` pede o pagamento (SponsorshipPaymentRequired)
 * e nada muda. Antes do leilão começar, trocar de plano estorna o anterior e cobra o novo inteiro;
 * remover, cancelar e excluir o rascunho estornam tudo; ao vivo, subir de plano cobra a diferença.
 * Os estornos no gateway vão para a fila, depois de a transação gravar.
 */
final readonly class PaySponsorship
{
    public function __construct(
        private SponsorshipPaymentRepository $sponsorshipPayments,
        private PaymentRepository $payments,
        private PaymentCardRepository $cards,
        private PaymentGateway $gateway,
        private PaymentQueue $queue,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    public function hasCard(int $auctioneerId): bool
    {
        return $this->cards->findFor($auctioneerId)?->canBeCharged() === true;
    }

    public function hasOverdue(int $auctioneerId): bool
    {
        return $this->payments->hasOverdue($auctioneerId);
    }

    /** Quanto o plano custa agora: o preço cheio antes do leilão, a diferença ao vivo. */
    public function quote(int $auctionId, Money $price, bool $started): Money
    {
        return SponsorshipBilling::decide($this->sponsorshipPayments->activeFor($auctionId), $price, $started)['charge'];
    }

    /**
     * Grava o plano pago. Chamado com o lote travado, dentro da transação de quem escolhe o plano.
     *
     * @throws SponsorshipPaymentRequired há valor a cobrar e `paidWith` não é uma cobrança paga deste plano
     */
    public function pay(int $auctionId, int $auctioneerId, string $auctionName, string $planKey, string $planName, Money $price, bool $started, ?string $paidWith = null): void
    {
        $now = $this->clock->now();
        $decision = SponsorshipBilling::decide($this->sponsorshipPayments->activeFor($auctionId), $price, $started);
        $payment = null;
        if ($decision['charge']->cents > 0) {
            $payment = $paidWith === null ? null : $this->payments->lock($paidWith);
            if ($payment === null || $payment->kind !== PaymentKind::Sponsorship || $payment->auctionId !== $auctionId
                || $payment->planKey !== $planKey || ! $payment->amount->equals($decision['charge'])) {
                throw new SponsorshipPaymentRequired($decision['charge']);
            }
            if ($payment->sponsorshipPaymentId !== null) {
                return;
            }
            // Recusada, à espera do Pix ou do banco: o controller cobra de novo na mesma cobrança.
            $this->syncWithGateway($payment);
            if ($payment->status !== PaymentStatus::Paid) {
                throw new SponsorshipPaymentRequired($decision['charge']);
            }
        }

        foreach ($decision['refund'] as $previous) {
            $this->refundSponsorshipPayment($previous, $now);
        }
        if ($payment !== null) {
            $byCard = $payment->method === PaymentMethod::Card;
            $id = $this->sponsorshipPayments->add(SponsorshipPayment::charge(
                $auctionId, $auctioneerId, $auctionName, $planKey, $planName, $payment->amount,
                $byCard ? $payment->cardBrand : null, $byCard ? $payment->cardLast4 : null, $payment->paidAt ?? $now,
            ));
            $payment->linkSponsorshipPayment($id);
            $this->payments->save($payment);
        }
    }

    /** Estorna tudo o que foi pago pelo patrocínio do lote. Rodar de novo não faz nada. */
    public function refundAll(int $auctionId): void
    {
        $this->tx->run(function () use ($auctionId): void {
            $now = $this->clock->now();
            foreach ($this->sponsorshipPayments->activeFor($auctionId) as $payment) {
                $this->refundSponsorshipPayment($payment, $now);
            }
        });
    }

    /** Cobrança de patrocínio paga que não virou plano (o plano mudou ou não vale mais): estorno total. */
    public function refundUnused(string $publicId): void
    {
        $this->tx->run(function () use ($publicId): void {
            $payment = $this->payments->lock($publicId);
            if ($payment === null || $payment->kind !== PaymentKind::Sponsorship || $payment->status !== PaymentStatus::Paid || $payment->sponsorshipPaymentId !== null) {
                return;
            }
            $this->refundPayment($payment, 'unused');
        });
    }

    public function paid(int $auctionId): ?SponsorshipPaid
    {
        $active = $this->sponsorshipPayments->activeFor($auctionId);
        $last = $active[array_key_last($active) ?? 0] ?? null;
        if ($last === null) {
            return null;
        }

        return new SponsorshipPaid(
            array_reduce($active, static fn (Money $sum, SponsorshipPayment $p): Money => $sum->add($p->amount), Money::zero()),
            $last->cardBrand,
            $last->cardLast4,
            $last->chargedAt,
        );
    }

    private function refundSponsorshipPayment(SponsorshipPayment $previous, \DateTimeImmutable $now): void
    {
        $this->sponsorshipPayments->markRefunded($previous->refund($now));
        $payment = $previous->id === null ? null : $this->payments->forSponsorshipPayment($previous->id);
        // Débitos de antes do gateway não têm cobrança: o estorno é só o registro.
        if ($payment !== null && $payment->status === PaymentStatus::Paid) {
            $this->refundPayment($payment, 'plan');
        }
    }

    private function refundPayment(Payment $payment, string $reason): void
    {
        $amount = $payment->refund($payment->amount);
        $this->payments->save($payment);
        if ($amount->cents > 0 && $payment->intentId !== null) {
            $this->queue->refund($payment->intentId, $amount, "refund:{$payment->publicId}:{$reason}");
        }
    }

    /** Volta do 3DS: o gateway já pode ter aprovado antes do aviso chegar. */
    private function syncWithGateway(Payment $payment): void
    {
        if ($payment->status === PaymentStatus::Paid || $payment->intentId === null) {
            return;
        }
        $remote = $this->gateway->retrieve($payment->intentId);
        if ($remote->paid) {
            $payment->confirmPaid($remote->method ?? PaymentMethod::Card, $remote->cardBrand, $remote->cardLast4, $this->clock->now());
            $this->payments->save($payment);
        }
    }
}
