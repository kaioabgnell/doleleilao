<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Domain\PixCode;

final readonly class IssuedPix
{
    public function __construct(public string $intentId, public PixCode $pix) {}
}
