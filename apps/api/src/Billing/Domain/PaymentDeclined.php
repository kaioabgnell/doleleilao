<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

/** O banco recusou a cobrança feita com o leiloeiro na tela (patrocínio, D-73). 422 em `payment_card`. */
final class PaymentDeclined extends RuleViolation
{
    public function __construct(string $message)
    {
        parent::__construct('payment_card', $message);
    }
}
