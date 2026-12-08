<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Shared\Domain\Money;

/**
 * O plano pode ser salvo, mas precisa ser pago antes (D-73, D-77): a API cobra `amount` (cartão ou
 * Pix) e salva de novo com a cobrança paga. Nada foi gravado.
 */
final class SponsorshipPaymentRequired extends \RuntimeException
{
    public function __construct(public readonly Money $amount)
    {
        parent::__construct("O patrocínio precisa de um pagamento de {$amount->format()}.");
    }
}
