<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Application\Port;

use DoleLeilao\Platform\Domain\ModeratedAuctioneer;
use DoleLeilao\Storefront\Domain\AuctioneerStatus;

/** Contas dos leiloeiros, de todas as lojas (o painel do dono não tem loja atual). */
interface AuctioneerAccounts
{
    public function find(int $auctioneerId): ?ModeratedAuctioneer;

    public function changeStatus(int $auctioneerId, AuctioneerStatus $status): void;

    /** Encerra as sessões do painel do leiloeiro (os tokens das contas da loja). */
    public function revokeSessions(int $auctioneerId): void;
}
