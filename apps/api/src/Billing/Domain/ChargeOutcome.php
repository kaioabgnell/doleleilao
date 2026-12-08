<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Resposta do gateway a uma cobrança no cartão: paga, recusada (com o motivo em português) ou à
 * espera da confirmação do banco (3DS, só dá para resolver com o leiloeiro na tela).
 */
final readonly class ChargeOutcome
{
    private function __construct(
        public string $intentId,
        public bool $paid,
        public ?string $failureCode = null,
        public ?string $failureMessage = null,
        public ?string $clientSecret = null,
    ) {}

    public static function paid(string $intentId): self
    {
        return new self($intentId, true);
    }

    public static function declined(string $intentId, string $code, string $message): self
    {
        return new self($intentId, false, $code, $message);
    }

    public static function requiresAction(string $intentId, string $clientSecret): self
    {
        return new self($intentId, false, 'authentication_required', 'O banco pediu para você confirmar esta cobrança.', $clientSecret);
    }

    public function requiresAuthentication(): bool
    {
        return $this->clientSecret !== null;
    }
}
