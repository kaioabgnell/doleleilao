<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure;

use DoleLeilao\Storefront\Domain\StorefrontChanged;
use DoleLeilao\Storefront\Domain\StorefrontPublished;

/**
 * Algo visível numa loja mudou: o retrato da página Ao vivo na API é descartado na hora (antes de o
 * site pedir de novo), para o destaque e os interruptores valerem em até 30 s (RF-S06, RF-V03).
 */
final class ForgetDiscoveryCache
{
    public function handle(StorefrontChanged|StorefrontPublished $event): void
    {
        EloquentDiscoverySource::forgetCache();
    }
}
