<?php

declare(strict_types=1);

namespace App\Http\Resources;

use DoleLeilao\Discovery\Application\DiscoveryAuction;
use DoleLeilao\Discovery\Application\DiscoveryAuctioneer;
use DoleLeilao\Discovery\Application\DiscoveryItem;
use DoleLeilao\Discovery\Application\DiscoveryStore;
use DoleLeilao\Discovery\Domain\SponsorshipPlan;

/** JSON da página Ao vivo (specs/06-api-e-tempo-real.md#página-ao-vivo). */
final class DiscoveryPresenter
{
    /** @return array<string, mixed> o card do leilão (RF-V05) */
    public static function auction(DiscoveryAuction $a): array
    {
        return [
            'id' => $a->publicId,
            'slug' => $a->slug,
            'name' => $a->name,
            'status' => $a->status->value,
            'starts_at' => AuctionItemResource::iso($a->startsAt),
            'items_count' => $a->itemsCount,
            'current_position' => $a->currentPosition,
            'category' => ['key' => $a->category->value, 'name' => $a->category->label()],
            'sponsorship' => $a->tier?->value,
            'cover' => $a->coverUrl === null ? null : ['url' => $a->coverUrl, 'thumb' => $a->coverThumbUrl ?? $a->coverUrl],
            'store' => self::store($a->store),
        ];
    }

    /** @return array<string, mixed> o leiloeiro com selo e histórico (RF-V06) */
    public static function store(DiscoveryStore $s): array
    {
        return [
            'slug' => $s->slug,
            'name' => $s->name,
            'logo' => ['kind' => $s->logoKind, 'url' => $s->logoUrl],
            'verified' => $s->reputation->isVerified(),
            'auctions_held' => $s->reputation->auctionsHeld,
            'items_sold' => $s->reputation->itemsSold,
            'member_since' => $s->reputation->memberSince->format('Y-m'),
            'city' => $s->city,
        ];
    }

    /** @return array<string, mixed> o perfil na lista de leiloeiros (RF-V14) */
    public static function auctioneer(DiscoveryAuctioneer $a): array
    {
        return [...self::store($a->store), 'live' => $a->live, 'next_starts_at' => AuctionItemResource::iso($a->nextStartsAt)];
    }

    /** @return array<string, mixed> */
    public static function item(DiscoveryItem $i): array
    {
        return [
            'id' => $i->publicId,
            'title' => $i->title,
            'product_slug' => $i->productSlug,
            'thumb' => $i->thumbUrl,
            'auction' => self::auction($i->auction),
        ];
    }

    /** @return array<string, mixed> o plano no modal "Patrocinar leilão" (RF-S03) */
    public static function plan(SponsorshipPlan $p, bool $soldOut): array
    {
        return [
            'key' => $p->tier->value,
            'name' => $p->name,
            'price_cents' => $p->price->cents,
            'installments' => $p->installments,
            'installment_cents' => $p->installment()->cents,
            'recommended' => $p->recommended,
            'sold_out' => $soldOut,
            'summary' => $p->summary,
            'details' => $p->details,
        ];
    }
}
