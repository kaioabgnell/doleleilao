<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\BillingCustomers;
use DoleLeilao\Billing\Application\Port\PaymentGateway;

/**
 * Configurações → Pagamento (D-77): abre o cadastro do cartão no gateway. O número e o código de
 * segurança vão do navegador direto para a Stripe, com o segredo devolvido aqui.
 */
final readonly class StartCardSetup
{
    public function __construct(private BillingCustomers $customers, private PaymentGateway $gateway) {}

    public function handle(int $auctioneerId): string
    {
        return $this->gateway->startCardSetup($this->customers->idFor($auctioneerId));
    }
}
