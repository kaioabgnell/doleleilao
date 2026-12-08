<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

/** Cobrança recusada e não paga bloqueia agendar e patrocinar (D-78). 422 em `payment_overdue`. */
final class PaymentOverdue extends RuleViolation
{
    public function __construct(string $action = 'agendar o leilão')
    {
        parent::__construct('payment_overdue', "Você tem uma cobrança em aberto. Pague em Configurações → Cobranças para {$action}.");
    }
}
