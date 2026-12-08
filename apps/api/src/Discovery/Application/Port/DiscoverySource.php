<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

use DoleLeilao\Discovery\Application\DiscoveryAuction;
use DoleLeilao\Discovery\Application\DiscoveryAuctioneer;
use DoleLeilao\Discovery\Application\DiscoveryItem;

/**
 * A única leitura entre lojas do sistema (T-44): lotes, itens e lojas que podem aparecer na página
 * Ao vivo. Loja no ar (ativa, com modelo) e com "Mostrar minha página" ligado; lote agendado ou ao
 * vivo e visível na loja. Nada fora disso aparece em lista, busca ou contagem (RF-V02).
 */
interface DiscoverySource
{
    /** @return list<DiscoveryAuction> todos os lotes listados, sem ordem definida */
    public function auctions(): array;

    /** @return list<DiscoveryAuctioneer> lojas listadas com pelo menos 1 lote agendado, ao vivo ou encerrado */
    public function auctioneers(): array;

    /**
     * Itens ainda em disputa (na fila, abertos ou pausados) dos lotes listados com o termo no título.
     *
     * @return list<DiscoveryItem>
     */
    public function itemsMatching(string $term, int $limit): array;

    /**
     * Itens ainda em disputa dos lotes listados, pelo endereço do produto na loja.
     *
     * @param  list<array{store: string, product: string}>  $products
     * @return list<DiscoveryItem>
     */
    public function itemsForProducts(array $products): array;
}
