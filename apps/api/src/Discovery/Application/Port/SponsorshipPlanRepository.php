<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

use DoleLeilao\Discovery\Domain\SponsorshipPlan;
use DoleLeilao\Discovery\Domain\SponsorshipTier;

/** Planos da tabela `sponsorship_plans` (RF-S01). */
interface SponsorshipPlanRepository
{
    /** @return list<SponsorshipPlan> na ordem de exibição, inclusive os desligados */
    public function all(): array;

    public function find(SponsorshipTier $tier): ?SponsorshipPlan;
}
