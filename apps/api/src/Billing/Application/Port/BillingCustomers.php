<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

/** Cliente do leiloeiro no gateway, criado na primeira vez que é preciso. */
interface BillingCustomers
{
    public function idFor(int $auctioneerId): string;
}
