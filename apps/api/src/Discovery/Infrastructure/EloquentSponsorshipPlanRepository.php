<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Discovery\Application\Port\SponsorshipPlanRepository;
use DoleLeilao\Discovery\Domain\SponsorshipPlan;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Discovery\Infrastructure\Eloquent\SponsorshipPlanRecord;
use DoleLeilao\Shared\Domain\Money;

final class EloquentSponsorshipPlanRepository implements SponsorshipPlanRepository
{
    public function all(): array
    {
        $plans = [];
        foreach (SponsorshipPlanRecord::query()->orderBy('position')->orderBy('id')->get() as $record) {
            $plan = self::toDomain($record);
            if ($plan !== null) {
                $plans[] = $plan;
            }
        }

        return $plans;
    }

    public function find(SponsorshipTier $tier): ?SponsorshipPlan
    {
        $record = SponsorshipPlanRecord::query()->where('key', $tier->value)->first();

        return $record === null ? null : self::toDomain($record);
    }

    private static function toDomain(SponsorshipPlanRecord $r): ?SponsorshipPlan
    {
        $tier = SponsorshipTier::tryFrom($r->key);
        if ($tier === null) {
            return null;
        }

        $summary = array_values(array_filter($r->summary, 'is_string'));
        $details = [];
        foreach ($r->details as $detail) {
            if (is_array($detail) && is_string($detail['title'] ?? null) && is_string($detail['body'] ?? null)) {
                $details[] = ['title' => $detail['title'], 'body' => $detail['body']];
            }
        }

        return new SponsorshipPlan($tier, $r->name, Money::fromCents($r->price_cents), max(1, $r->installments), $r->recommended, $r->active, $r->max_active, $summary, $details);
    }
}
