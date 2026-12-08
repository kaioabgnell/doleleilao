<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

use DoleLeilao\Shared\Domain\Slugify;

/**
 * Ordem das listas da página Ao vivo (specs/11-pagina-ao-vivo.md#ordenação). O nível do plano é
 * Diamante > Ouro > (Prata = sem destaque).
 */
final class ListingRank
{
    /** Janela do rodízio de "Anúncios patrocinados": a mesma do cache da página. */
    public const int ROTATION_SECONDS = 30;

    /**
     * Ao vivo agora: nível do plano, depois o horário de início.
     *
     * @template T of RankedAuction
     *
     * @param  list<T>  $auctions
     * @return list<T>
     */
    public static function live(array $auctions): array
    {
        usort($auctions, static fn (RankedAuction $a, RankedAuction $b): int => [$b->level(), $a->startsAt] <=> [$a->level(), $b->startsAt]);

        return $auctions;
    }

    /**
     * Próximos leilões: agrupados pelo dia (no fuso de quem vê); dentro do dia, o plano e depois o horário.
     *
     * @template T of RankedAuction
     *
     * @param  list<T>  $auctions
     * @return list<T>
     */
    public static function upcoming(array $auctions, \DateTimeZone $timezone): array
    {
        $day = static fn (RankedAuction $a): string => $a->startsAt->setTimezone($timezone)->format('Y-m-d');
        usort($auctions, static fn (RankedAuction $a, RankedAuction $b): int => [$day($a), $b->level(), $a->startsAt] <=> [$day($b), $a->level(), $b->startsAt]);

        return $auctions;
    }

    /**
     * Busca: nível do plano, depois a relevância (começa com o termo > contém), depois o horário.
     *
     * @template T of RankedAuction
     *
     * @param  list<T>  $auctions
     * @return list<T>
     */
    public static function search(array $auctions): array
    {
        usort($auctions, static fn (RankedAuction $a, RankedAuction $b): int => [$b->level(), $b->relevance, $a->startsAt] <=> [$a->level(), $a->relevance, $b->startsAt]);

        return $auctions;
    }

    /**
     * Rodízio de "Anúncios patrocinados": embaralhado pela semente, igual para todos no mesmo intervalo.
     *
     * @template T of RankedAuction
     *
     * @param  list<T>  $auctions
     * @return list<T>
     */
    public static function rotate(array $auctions, int $seed, int $limit = 12): array
    {
        $order = static fn (RankedAuction $a): string => hash('xxh64', $seed.':'.$a->key);
        usort($auctions, static fn (RankedAuction $a, RankedAuction $b): int => [$order($a), $a->key] <=> [$order($b), $b->key]);

        return array_slice($auctions, 0, max(0, $limit));
    }

    public static function seed(\DateTimeImmutable $now): int
    {
        return intdiv($now->getTimestamp(), self::ROTATION_SECONDS);
    }

    /** 2: o título começa com o termo; 1: contém; 0: não tem. Sem diferença de acento e maiúscula. */
    public static function relevance(string $title, string $term): int
    {
        $title = Slugify::from($title, 1000);
        $term = Slugify::from($term, 1000);
        if ($term === '') {
            return 0;
        }

        return str_starts_with($title, $term) ? 2 : (str_contains($title, $term) ? 1 : 0);
    }

    /**
     * Leiloeiros (RF-V14): ao vivo, depois quem tem leilão marcado (o mais próximo primeiro), depois
     * por leilões realizados; o nome desempata.
     *
     * @param  list<RankedAuctioneer>  $auctioneers
     * @return list<RankedAuctioneer>
     */
    public static function auctioneers(array $auctioneers): array
    {
        $group = static fn (RankedAuctioneer $a): int => $a->live ? 0 : ($a->nextStartsAt !== null ? 1 : 2);
        $next = static fn (RankedAuctioneer $a): int => $a->nextStartsAt?->getTimestamp() ?? 0;
        usort($auctioneers, static fn (RankedAuctioneer $a, RankedAuctioneer $b): int => [$group($a), $next($a), $b->auctionsHeld, mb_strtolower($a->name)]
            <=> [$group($b), $next($b), $a->auctionsHeld, mb_strtolower($b->name)]);

        return $auctioneers;
    }
}
