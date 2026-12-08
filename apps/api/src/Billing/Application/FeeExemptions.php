<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Application\Port\FeeExemptionRepository;
use DoleLeilao\Billing\Domain\FeeExemption;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Isenção da taxa por item arrematado (D-83), ligada e desligada pela equipe Dole Leilão (D-81).
 * Consultada na cobrança do lote, na taxa mostrada a quem arrematou e no agendamento sem cartão.
 */
final readonly class FeeExemptions
{
    public function __construct(private FeeExemptionRepository $periods, private Clock $clock) {}

    public function isExempt(int $auctioneerId, ?\DateTimeImmutable $at = null): bool
    {
        return FeeExemption::anyCovers($this->periods->periodsOf($auctioneerId), $at ?? $this->clock->now());
    }

    /** Liga ou desliga. Devolve se mudou (ligar o que já está ligado não abre outro período). */
    public function set(int $auctioneerId, bool $exempt, ?string $reason, ?int $grantedBy): bool
    {
        $now = $this->clock->now();
        $open = array_filter($this->periods->periodsOf($auctioneerId), static fn (FeeExemption $p): bool => $p->isOpen());
        if ($exempt === ($open !== [])) {
            return false;
        }
        $exempt
            ? $this->periods->open($auctioneerId, $now, $reason, $grantedBy)
            : $this->periods->close($auctioneerId, $now);

        return true;
    }
}
