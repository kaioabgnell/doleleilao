<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Application;

final class AuctioneerNotFound extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Não encontramos este leiloeiro.');
    }
}
