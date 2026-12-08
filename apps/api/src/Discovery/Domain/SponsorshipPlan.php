<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

use DoleLeilao\Shared\Domain\Money;

/**
 * Plano de destaque como está na tabela `sponsorship_plans` (RF-S01): muda-se a linha no banco,
 * sem tela. `maxActive` nulo = sem limite de vagas.
 */
final readonly class SponsorshipPlan
{
    /**
     * @param  list<string>  $summary  benefícios em lista curta
     * @param  list<array{title: string, body: string}>  $details  "Entenda os benefícios"
     */
    public function __construct(
        public SponsorshipTier $tier,
        public string $name,
        public Money $price,
        public int $installments,
        public bool $recommended,
        public bool $active,
        public ?int $maxActive,
        public array $summary,
        public array $details,
    ) {}

    /** Valor de cada parcela, arredondado para cima no centavo. Só para exibir: sem gateway, o débito é o valor cheio (P-10). */
    public function installment(): Money
    {
        $installments = max(1, $this->installments);

        return Money::fromCents(intdiv($this->price->cents + $installments - 1, $installments));
    }

    /** @param int $activeCount lotes agendados e ao vivo que já usam o plano */
    public function isSoldOut(int $activeCount): bool
    {
        return $this->maxActive !== null && $activeCount >= $this->maxActive;
    }
}
