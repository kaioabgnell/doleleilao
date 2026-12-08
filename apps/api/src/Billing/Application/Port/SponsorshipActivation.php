<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Domain\Payment;

/**
 * Aplica o plano de patrocínio pago fora da requisição (Pix pago, 3DS confirmado), no contexto
 * Discovery. Devolve falso se o plano não pôde mais ser aplicado (o pagamento é estornado).
 */
interface SponsorshipActivation
{
    public function activate(Payment $payment): bool;
}
