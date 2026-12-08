<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

/**
 * Selo e histórico do leiloeiro na página Ao vivo (D-68). Calculado, sem aprovação manual.
 * `itemsSold` já não conta as desistências (D-57); `auctionsHeld` conta os lotes encerrados,
 * inclusive os escondidos da loja (D-46).
 */
final readonly class AuctioneerReputation
{
    public function __construct(
        public bool $emailVerified,
        public int $auctionsHeld,
        public int $itemsSold,
        public \DateTimeImmutable $memberSince,
    ) {}

    /** E-mail do dono confirmado e pelo menos 1 item arrematado que não virou desistência. */
    public function isVerified(): bool
    {
        return $this->emailVerified && $this->itemsSold >= 1;
    }
}
