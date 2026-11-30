<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Infrastructure;

use DoleLeilao\Storefront\Application\Port\VisitorPresence;
use Illuminate\Support\Facades\Redis;

/**
 * Presença no Redis: um conjunto ordenado por loja (`presence:storefront:{id}`), com o resumo da
 * chave do visitante (nunca a chave em si) e a hora do último sinal. Cada sinal custa O(log n) e
 * limpa quem já saiu da janela; a chave expira sozinha se a loja ficar sem visitas.
 */
final class RedisVisitorPresence implements VisitorPresence
{
    public function touch(int $auctioneerId, string $visitorKey, \DateTimeImmutable $at, \DateTimeImmutable $forgetBefore): void
    {
        $key = self::key($auctioneerId);
        $ttl = max(60, 2 * ($at->getTimestamp() - $forgetBefore->getTimestamp()));
        // Cliente phpredis (REDIS_CLIENT=phpredis): os três comandos vão juntos numa ida só.
        Redis::connection()->pipeline(function (\Redis $pipe) use ($key, $visitorKey, $at, $forgetBefore, $ttl): void {
            $pipe->zadd($key, $at->getTimestamp(), hash('sha256', $visitorKey));
            $pipe->zremrangebyscore($key, '-inf', '('.$forgetBefore->getTimestamp());
            $pipe->expire($key, $ttl);
        });
    }

    public function countSince(int $auctioneerId, \DateTimeImmutable $since): int
    {
        $count = Redis::connection()->zcount(self::key($auctioneerId), (string) $since->getTimestamp(), '+inf');

        return is_int($count) ? $count : 0;
    }

    private static function key(int $auctioneerId): string
    {
        return "presence:storefront:{$auctioneerId}";
    }
}
