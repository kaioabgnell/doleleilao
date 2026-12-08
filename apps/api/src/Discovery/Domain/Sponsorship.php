<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

use DoleLeilao\Shared\Domain\Money;

/**
 * Patrocínio de um lote (D-71): vale do momento em que é salvo até o fim do leilão. Nome, preço e
 * parcelas são copiados do plano naquela hora (congelados): mudar a tabela depois não altera a cobrança.
 */
final readonly class Sponsorship
{
    public function __construct(
        public int $auctionId,
        public int $auctioneerId,
        public SponsorshipTier $tier,
        public string $planName,
        public Money $price,
        public int $installments,
        public \DateTimeImmutable $chosenAt,
    ) {}

    public static function choose(int $auctionId, int $auctioneerId, SponsorshipPlan $plan, \DateTimeImmutable $now): self
    {
        return new self($auctionId, $auctioneerId, $plan->tier, $plan->name, $plan->price, $plan->installments, $now);
    }
}
