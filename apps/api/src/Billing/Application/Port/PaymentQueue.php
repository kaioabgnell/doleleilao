<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Shared\Domain\Money;

/**
 * Trabalho com o gateway feito na fila, só depois de a transação gravar (nunca chamar a Stripe com
 * a transação aberta e perder o registro num rollback).
 */
interface PaymentQueue
{
    /** `force`: tenta mesmo fora da hora (o leiloeiro acabou de trocar o cartão). */
    public function collect(string $paymentPublicId, bool $force = false): void;

    public function refund(string $intentId, Money $amount, string $idempotencyKey): void;
}
