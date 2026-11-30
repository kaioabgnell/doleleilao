<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Application;

use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Storefront\Application\Port\VisitorPresence;

/**
 * Pessoas na loja agora (RF-G03 simplificado, D-60): cada aba aberta e visível manda um sinal a
 * cada `BEAT_MINUTES`; está online quem mandou nos últimos `BEAT_MINUTES` + 1 min de folga (o
 * sinal pode atrasar uns segundos). Quem fecha a aba sai da contagem em até 6 min.
 */
final readonly class StorePresence
{
    public const int BEAT_MINUTES = 5;

    private const int WINDOW_SECONDS = (self::BEAT_MINUTES + 1) * 60;

    public function __construct(private VisitorPresence $presence, private Clock $clock) {}

    public function beat(int $auctioneerId, string $visitorKey): void
    {
        $now = $this->clock->now();
        $this->presence->touch($auctioneerId, $visitorKey, $now, $this->windowStart($now));
    }

    public function online(int $auctioneerId): int
    {
        return $this->presence->countSince($auctioneerId, $this->windowStart($this->clock->now()));
    }

    private function windowStart(\DateTimeImmutable $now): \DateTimeImmutable
    {
        return $now->modify('-'.self::WINDOW_SECONDS.' seconds');
    }
}
