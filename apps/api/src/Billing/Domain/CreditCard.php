<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Cartão de crédito do leiloeiro, onde a taxa e o patrocínio são cobrados (D-54, D-77). O número e o
 * código de segurança vão do navegador direto para a Stripe, que confere o cartão com o banco e
 * devolve o `paymentMethodId`. Aqui ficam só a bandeira, os 4 últimos dígitos, o nome e a validade,
 * para mostrar na tela. Cartão sem `paymentMethodId` (cadastrado antes do gateway) não serve para cobrar.
 */
final readonly class CreditCard
{
    public function __construct(
        public CardBrand $brand,
        public string $last4,
        public string $holderName,
        public int $expMonth,
        public int $expYear,
        public ?string $paymentMethodId = null,
    ) {}

    /** Nome como o leiloeiro digitou, em maiúsculas e sem espaços repetidos (até 60 letras). */
    public static function normalizeHolder(?string $name): string
    {
        return mb_substr(mb_strtoupper(trim((string) preg_replace('/\s+/u', ' ', (string) $name))), 0, 60);
    }

    public function canBeCharged(): bool
    {
        return $this->paymentMethodId !== null && $this->paymentMethodId !== '';
    }
}
