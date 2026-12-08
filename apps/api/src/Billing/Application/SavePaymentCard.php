<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\BillingCustomers;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Application\Port\PaymentQueue;
use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Domain\CreditCard;

/**
 * Configurações → Pagamento (D-77): o banco já aprovou o cartão no navegador; aqui ele é conferido
 * no gateway e guardado (ou trocado). Cobranças recusadas são tentadas de novo no cartão novo.
 */
final readonly class SavePaymentCard
{
    public function __construct(
        private BillingCustomers $customers,
        private PaymentGateway $gateway,
        private PaymentCardRepository $cards,
        private PaymentRepository $payments,
        private PaymentQueue $queue,
    ) {}

    public function handle(int $auctioneerId, string $setupIntentId): CreditCard
    {
        $card = $this->gateway->finishCardSetup($this->customers->idFor($auctioneerId), $setupIntentId);
        $this->cards->save($auctioneerId, $card);
        foreach ($this->payments->failedFor($auctioneerId) as $publicId) {
            $this->queue->collect($publicId, force: true);
        }

        return $card;
    }
}
