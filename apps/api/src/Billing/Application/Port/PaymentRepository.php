<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Domain\Payment;

/** Cobranças no gateway (`payments`). Sempre pelo id informado: também roda na fila e no webhook. */
interface PaymentRepository
{
    public function nextPublicId(): string;

    /** Grava (cria ou atualiza pelo `publicId`) e mantém a situação do débito do lote igual. */
    public function save(Payment $payment, ?int $awardId = null): void;

    public function find(string $publicId): ?Payment;

    /** Com trava até o fim da transação: só uma tentativa por vez na mesma cobrança. */
    public function lock(string $publicId): ?Payment;

    public function findByIntent(string $intentId): ?Payment;

    /** A cobrança da taxa do lote (não a de um item com a desistência desfeita). */
    public function forFeeCharge(int $feeChargeId): ?Payment;

    public function forSponsorshipPayment(int $sponsorshipPaymentId): ?Payment;

    /** A última cobrança da taxa de um item com a desistência desfeita (D-79), ainda valendo. */
    public function forAward(int $awardId): ?Payment;

    /** @return list<string> cobranças cuja hora de tentar no cartão já chegou */
    public function dueForAttempt(\DateTimeImmutable $now, int $limit = 100): array;

    /** @return list<string> taxas em aberto do leiloeiro, recusadas ou com Pix gerado e não pago (tentadas de novo quando ele troca o cartão) */
    public function failedFor(int $auctioneerId): array;

    /** Taxa recusada e não paga (D-78). */
    public function hasOverdue(int $auctioneerId): bool;
}
