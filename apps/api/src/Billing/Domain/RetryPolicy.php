<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Novas tentativas da cobrança recusada no cartão (D-78): 1, 3 e 5 dias depois de cada recusa.
 * Depois da 4ª tentativa o sistema para e a cobrança fica esperando o leiloeiro pagar.
 */
final class RetryPolicy
{
    /** @var list<int> dias até a próxima tentativa, pela quantidade de tentativas já feitas */
    private const array DELAYS_IN_DAYS = [1, 3, 5];

    public static function nextAttemptAt(int $attempts, \DateTimeImmutable $now): ?\DateTimeImmutable
    {
        $days = self::DELAYS_IN_DAYS[$attempts - 1] ?? null;

        return $days === null ? null : $now->modify("+{$days} days");
    }
}
