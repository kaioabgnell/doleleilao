<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Application\ChargeRequest;
use DoleLeilao\Billing\Application\GatewayPayment;
use DoleLeilao\Billing\Application\IssuedPix;
use DoleLeilao\Billing\Domain\ChargeOutcome;
use DoleLeilao\Billing\Domain\CreditCard;
use DoleLeilao\Billing\Domain\InvalidCard;
use DoleLeilao\Shared\Domain\Money;

/** Gateway de pagamento (D-77, T-47). Na produção, a Stripe; nos testes, um gateway falso. */
interface PaymentGateway
{
    /**
     * `$reference`: o id público da loja, único em qualquer ambiente. O local e a produção em modo de
     * teste usam a mesma sandbox, então o id numérico repetiria entre eles.
     */
    public function createCustomer(int $auctioneerId, string $reference, string $name, ?string $email): string;

    /** Começa o cadastro do cartão: o navegador confirma com o banco usando o segredo devolvido. */
    public function startCardSetup(string $customerId): string;

    /**
     * Termina o cadastro: confere que o banco aprovou o cartão e o deixa como padrão do cliente.
     *
     * @throws InvalidCard se o cartão não foi confirmado
     */
    public function finishCardSetup(string $customerId, string $setupIntentId): CreditCard;

    /** `offSession`: cobrança sem o leiloeiro na tela (fim do lote, novas tentativas). */
    public function chargeCard(ChargeRequest $request, CreditCard $card, bool $offSession): ChargeOutcome;

    public function startPix(ChargeRequest $request, int $expiresInSeconds): IssuedPix;

    public function retrieve(string $intentId): GatewayPayment;

    public function refund(string $intentId, Money $amount, string $idempotencyKey): void;
}
