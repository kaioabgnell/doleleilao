<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Período em que o leiloeiro ficou isento da taxa por item arrematado (D-83). A isenção vale na hora
 * da cobrança: se cobre o momento em que o lote é cobrado, não há débito. O patrocínio não muda.
 * Sem fim, está valendo.
 */
final readonly class FeeExemption
{
    public function __construct(
        public \DateTimeImmutable $startsAt,
        public ?\DateTimeImmutable $endsAt,
    ) {}

    public function covers(\DateTimeImmutable $at): bool
    {
        return $this->startsAt <= $at && ($this->endsAt === null || $at < $this->endsAt);
    }

    public function isOpen(): bool
    {
        return $this->endsAt === null;
    }

    /** @param list<self> $periods */
    public static function anyCovers(array $periods, \DateTimeImmutable $at): bool
    {
        foreach ($periods as $period) {
            if ($period->covers($at)) {
                return true;
            }
        }

        return false;
    }
}
