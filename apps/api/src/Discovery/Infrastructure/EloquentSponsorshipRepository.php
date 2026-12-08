<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Discovery\Application\Port\SponsorshipRepository;
use DoleLeilao\Discovery\Domain\Sponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Discovery\Infrastructure\Eloquent\AuctionSponsorshipRecord;
use DoleLeilao\Shared\Domain\Money;
use Illuminate\Support\Facades\DB;

/** Sempre pelo id do lote (já conferido na loja do leiloeiro) e sem escopo de loja: as vagas contam todas as lojas. */
final class EloquentSponsorshipRepository implements SponsorshipRepository
{
    private const array ACTIVE = [AuctionStatus::Scheduled->value, AuctionStatus::Live->value];

    public function forAuction(int $auctionId): ?Sponsorship
    {
        $record = AuctionSponsorshipRecord::withoutGlobalScope('tenant')->where('auction_id', $auctionId)->first();
        $tier = $record === null ? null : SponsorshipTier::tryFrom($record->plan_key);
        if ($record === null || $tier === null) {
            return null;
        }

        return new Sponsorship($record->auction_id, $record->auctioneer_id, $tier, $record->plan_name, Money::fromCents($record->price_cents), $record->installments, $record->chosen_at->toDateTimeImmutable());
    }

    public function save(Sponsorship $sponsorship): void
    {
        $record = AuctionSponsorshipRecord::withoutGlobalScope('tenant')->firstOrNew(['auction_id' => $sponsorship->auctionId]);
        $record->fill([
            'auctioneer_id' => $sponsorship->auctioneerId,
            'plan_key' => $sponsorship->tier->value,
            'plan_name' => $sponsorship->planName,
            'price_cents' => $sponsorship->price->cents,
            'installments' => $sponsorship->installments,
            'chosen_at' => $sponsorship->chosenAt,
        ])->save();
    }

    public function remove(int $auctionId): void
    {
        AuctionSponsorshipRecord::withoutGlobalScope('tenant')->where('auction_id', $auctionId)->delete();
    }

    public function countActive(SponsorshipTier $tier, int $exceptAuctionId): int
    {
        return DB::table('auction_sponsorships as s')
            ->join('auctions as a', 'a.id', '=', 's.auction_id')
            ->where('s.plan_key', $tier->value)
            ->where('s.auction_id', '!=', $exceptAuctionId)
            ->whereIn('a.status', self::ACTIVE)
            ->count();
    }

    public function countActiveFor(int $auctioneerId): int
    {
        return DB::table('auction_sponsorships as s')
            ->join('auctions as a', 'a.id', '=', 's.auction_id')
            ->where('s.auctioneer_id', $auctioneerId)
            ->whereIn('a.status', self::ACTIVE)
            ->count();
    }
}
