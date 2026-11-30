<?php

declare(strict_types=1);

namespace DoleLeilao\Identity\Infrastructure;

/**
 * O participante passou a valer em mais lotes da loja: completou o cadastro (D-23) ou confirmou o
 * e-mail, que os lotes com `require_verified_email` exigem (D-56).
 */
final readonly class BidderBecameEligible
{
    public function __construct(public int $bidderId, public int $auctioneerId) {}
}
