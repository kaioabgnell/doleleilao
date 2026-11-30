<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Infrastructure;

use DoleLeilao\Storefront\Application\Port\VisitorPresence;
use Illuminate\Contracts\Cache\LockProvider;
use Illuminate\Contracts\Cache\Repository;

/**
 * Presença num store do cache, para quando não há Redis (hospedagem compartilhada: store `file`).
 * Mesma ideia da {@see RedisVisitorPresence}, fora do banco (D-60): um mapa por loja com o resumo
 * da chave do visitante e a hora do último sinal, gravado com trava para dois sinais não se perderem.
 */
final readonly class CacheVisitorPresence implements VisitorPresence
{
    public function __construct(private Repository $cache) {}

    public function touch(int $auctioneerId, string $visitorKey, \DateTimeImmutable $at, \DateTimeImmutable $forgetBefore): void
    {
        $key = self::key($auctioneerId);
        $ttl = max(60, 2 * ($at->getTimestamp() - $forgetBefore->getTimestamp()));
        $store = $this->cache->getStore();
        $write = function () use ($key, $visitorKey, $at, $forgetBefore, $ttl): void {
            $seen = array_filter(
                $this->seen($key),
                static fn (int $timestamp): bool => $timestamp >= $forgetBefore->getTimestamp(),
            );
            $seen[hash('sha256', $visitorKey)] = $at->getTimestamp();
            $this->cache->put($key, $seen, $ttl);
        };

        if ($store instanceof LockProvider) {
            $store->lock("{$key}:lock", 5)->block(2, $write);
        } else {
            $write();
        }
    }

    public function countSince(int $auctioneerId, \DateTimeImmutable $since): int
    {
        return count(array_filter(
            $this->seen(self::key($auctioneerId)),
            static fn (int $timestamp): bool => $timestamp >= $since->getTimestamp(),
        ));
    }

    /** @return array<string, int> */
    private function seen(string $key): array
    {
        $value = $this->cache->get($key);
        if (! is_array($value)) {
            return [];
        }

        return array_filter($value, static fn (mixed $timestamp, mixed $visitor): bool => is_string($visitor) && is_int($timestamp), ARRAY_FILTER_USE_BOTH);
    }

    private static function key(int $auctioneerId): string
    {
        return "presence:storefront:{$auctioneerId}";
    }
}
