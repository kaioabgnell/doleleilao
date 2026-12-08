<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Domain\Payment;

/** Avisos ao leiloeiro por e-mail (D-78). */
interface BillingNotifier
{
    public function paymentFailed(Payment $payment): void;
}
