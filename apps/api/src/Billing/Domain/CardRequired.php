<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

/** Debitar exige o cartão cadastrado em Configurações → Pagamento (D-54, D-73). 422 em `payment_card`. */
final class CardRequired extends RuleViolation
{
    public function __construct()
    {
        parent::__construct('payment_card', 'Cadastre um cartão de crédito para patrocinar o leilão.');
    }
}
