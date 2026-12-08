<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

use DoleLeilao\Discovery\Application\SponsorableAuction;

/** O lote e a loja, como o patrocínio precisa ver (camada anticorrupção para Leilão e Loja). */
interface SponsorableAuctions
{
    /** Trava a linha do lote até o fim da transação. */
    public function lock(int $auctionId): ?SponsorableAuction;
}
