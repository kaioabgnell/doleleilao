<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\FeeChargeRepository;
use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Domain\WithdrawalRefundWindow;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Desistência do arremate (D-57, D-79): "você só paga se o item for vendido". Marcar a desistência
 * até 30 dias depois do leilão (`WithdrawalRefundWindow`) estorna a taxa do item (ou tira da cobrança
 * ainda não paga); depois disso, a taxa fica. Desfazer cobra de novo só a taxa que foi devolvida,
 * numa cobrança daquele item. Rodar de novo não muda nada.
 */
final readonly class AdjustFeeForWithdrawal
{
    public function __construct(
        private FeeChargeRepository $charges,
        private PaymentRepository $payments,
        private PaymentQueue $queue,
        private TransactionManager $tx,
        private Clock $clock,
    ) {}

    /** A taxa do item foi devolvida (ou já tinha sido)? Nulo: o item não teve taxa (ex.: período gratuito). */
    public function withdrawn(int $awardId): ?bool
    {
        return $this->tx->run(function () use ($awardId): ?bool {
            $fee = $this->charges->awardFee($awardId);
            if ($fee === null) {
                return null;
            }
            if ($fee->refundedAt !== null) {
                return true;
            }
            if (! WithdrawalRefundWindow::allows($fee->chargedAt, $this->clock->now())) {
                return false;
            }
            $found = $this->payments->forAward($awardId) ?? $this->payments->forFeeCharge($fee->feeChargeId);
            $payment = $found === null ? null : $this->payments->lock($found->publicId);
            if ($payment?->status === PaymentStatus::Paid) {
                $refunded = $payment->refund($fee->fee);
                $this->payments->save($payment);
                if ($refunded->cents > 0 && $payment->intentId !== null) {
                    $this->queue->refund($payment->intentId, $refunded, "refund:{$payment->publicId}:award:{$awardId}");
                }
            } elseif ($payment !== null && $payment->status->isOpen()) {
                $payment->reduce($fee->fee);
                $this->payments->save($payment);
            }
            $this->charges->markAwardFeeRefunded($awardId, $this->clock->now());

            return true;
        });
    }

    public function reinstated(int $awardId): void
    {
        $this->tx->run(function () use ($awardId): void {
            $fee = $this->charges->awardFee($awardId);
            if ($fee === null || $fee->refundedAt === null) {
                return;
            }
            $this->charges->markAwardFeeRefunded($awardId, null);
            $payment = Payment::forFeeCharge(
                $this->payments->nextPublicId(),
                $fee->auctioneerId,
                $fee->feeChargeId,
                $fee->auctionId,
                $fee->auctionName,
                mb_substr("Taxa de {$fee->itemTitle} (desistência desfeita)", 0, 120),
                $fee->fee,
                $this->clock->now(),
            );
            $this->payments->save($payment, awardId: $awardId);
            $this->queue->collect($payment->publicId);
        });
    }
}
