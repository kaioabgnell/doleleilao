<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Prazo para a desistência devolver a taxa do item (D-79): até 30 dias depois da cobrança da taxa
 * (o fim do leilão). Depois disso, marcar a desistência não mexe mais na cobrança.
 */
final class WithdrawalRefundWindow
{
    public const int DAYS = 30;

    public static function until(\DateTimeImmutable $chargedAt): \DateTimeImmutable
    {
        return $chargedAt->modify('+'.self::DAYS.' days');
    }

    public static function allows(\DateTimeImmutable $chargedAt, \DateTimeImmutable $now): bool
    {
        return $now <= self::until($chargedAt);
    }
}
