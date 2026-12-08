<?php

declare(strict_types=1);

namespace DoleLeilao\Auction\Application;

use DoleLeilao\Auction\Application\Port\AuctionItemRepository;
use DoleLeilao\Auction\Application\Port\AuctionRepository;
use DoleLeilao\Auction\Application\Port\AuditLog;
use DoleLeilao\Auction\Application\Port\CatalogGateway;
use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Shared\Application\EventBus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;

/**
 * Banimento da loja (D-82): cancela na hora os lotes em rascunho, agendados e ao vivo. No lote ao
 * vivo, os itens que faltavam saem do pregão sem arrematação e os já vendidos são anulados (o
 * produto volta a disponível e a arrematação some das listas). Sem LoteEncerrado, não há taxa.
 * O patrocínio pago não é estornado. Um lote por transação.
 */
final readonly class CancelAuctionsOfAuctioneer
{
    public function __construct(
        private TransactionManager $tx,
        private AuctionRepository $auctions,
        private AuctionItemRepository $items,
        private SettleClosedItem $settle,
        private CatalogGateway $catalog,
        private AuditLog $audit,
        private Clock $clock,
        private EventBus $events,
    ) {}

    /** @return int lotes cancelados */
    public function handle(int $auctioneerId, Actor $actor): int
    {
        $cancelled = 0;
        foreach ($this->auctions->cancellableIdsOf($auctioneerId) as $auctionId) {
            $events = $this->tx->run(fn (): array => $this->cancel($auctionId, $actor));
            foreach ($events as $event) {
                $this->events->publish($event);
            }
            $cancelled += $events === [] ? 0 : 1;
        }

        return $cancelled;
    }

    /** @return list<object> */
    private function cancel(int $auctionId, Actor $actor): array
    {
        $now = $this->clock->now();
        $auction = $this->auctions->lockForUpdate($auctionId);
        $status = $auction->status();
        if ($status === AuctionStatus::Finished || $status === AuctionStatus::Cancelled) {
            return []; // terminou enquanto o banimento rodava
        }

        $events = [];
        if ($status === AuctionStatus::Live) {
            foreach ($this->auctions->unclosedItemIds($auctionId) as $itemId) {
                $item = $this->items->lockForUpdate($itemId);
                $item->skip($now);
                $this->items->save($item);
                $events = [...$events, ...$this->settle->settle($item->releaseEvents())];
            }
            $this->auctions->setCurrentItem($auctionId, null);
            $this->catalog->release($this->auctions->soldProductIds($auctionId));
        } elseif ($status === AuctionStatus::Scheduled) {
            $this->catalog->release($this->auctions->queuedProductIds($auctionId));
        }

        $auction->cancelByPlatform($now);
        $this->auctions->save($auction);
        $this->audit->record($auctionId, $actor, 'auction_cancelled_by_platform', ['was' => $status->value], $now);

        return [...$events, ...$auction->releaseEvents()];
    }
}
