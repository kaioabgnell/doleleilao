<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

/** Plano de destaque de um lote (D-71). O valor é a chave da tabela `sponsorship_plans`. */
enum SponsorshipTier: string
{
    case Diamond = 'diamond';
    case Gold = 'gold';
    case Silver = 'silver';

    /** Diamante > Ouro > Prata: trocar "para cima" é ir para um plano de rank maior. */
    public function rank(): int
    {
        return match ($this) {
            self::Diamond => 3,
            self::Gold => 2,
            self::Silver => 1,
        };
    }

    public function isAbove(self $other): bool
    {
        return $this->rank() > $other->rank();
    }

    /** Peso na ordem das listas: Prata não muda a posição (vale como sem destaque). */
    public function listingLevel(): int
    {
        return match ($this) {
            self::Diamond => 2,
            self::Gold => 1,
            self::Silver => 0,
        };
    }
}
