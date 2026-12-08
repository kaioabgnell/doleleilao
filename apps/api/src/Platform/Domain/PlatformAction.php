<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Domain;

/** O que a equipe Dole Leilão fez num leiloeiro (histórico do painel do dono, D-81). */
enum PlatformAction: string
{
    case Ban = 'ban';
    case Reactivate = 'reactivate';
    case ExemptOn = 'exempt_on';
    case ExemptOff = 'exempt_off';

    public function label(): string
    {
        return match ($this) {
            self::Ban => 'Banido',
            self::Reactivate => 'Reativado',
            self::ExemptOn => 'Isenção de taxas ligada',
            self::ExemptOff => 'Isenção de taxas desligada',
        };
    }
}
