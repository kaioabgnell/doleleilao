<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Discovery\Application\Port\SponsorableAuctions;
use DoleLeilao\Discovery\Application\SponsorableAuction;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Support\Facades\DB;

/** Camada anticorrupção: o lote (contexto Leilão) e o interruptor da loja (contexto Loja). */
final class EloquentSponsorableAuctions implements SponsorableAuctions
{
    public function lock(int $auctionId): ?SponsorableAuction
    {
        $row = DB::table('auctions')->where('id', $auctionId)->lockForUpdate()->first(['id', 'auctioneer_id', 'name', 'status']);
        if ($row === null) {
            return null;
        }
        $auctioneerId = Scalar::int($row->auctioneer_id);
        $listed = DB::table('storefront_settings')->where('auctioneer_id', $auctioneerId)->value('listed_in_discovery');

        return new SponsorableAuction(Scalar::int($row->id), $auctioneerId, Scalar::string($row->name), AuctionStatus::from(Scalar::string($row->status)), $listed === null || (bool) $listed);
    }
}
