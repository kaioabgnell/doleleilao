<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Discovery\Application\Port\SponsorableAuctions;
use DoleLeilao\Discovery\Application\Port\SponsorshipPayments;
use DoleLeilao\Discovery\Application\Port\SponsorshipRepository;
use DoleLeilao\Discovery\Domain\SponsorshipNotAllowed;
use DoleLeilao\Discovery\Domain\SponsorshipPolicy;
use DoleLeilao\Shared\Application\EventBus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Storefront\Domain\StorefrontChanged;

/** "Remover" o patrocínio (RF-S04): só antes de o leilão começar. O que foi pago é estornado (D-73). */
final readonly class RemoveSponsorship
{
    public function __construct(
        private SponsorableAuctions $auctions,
        private SponsorshipRepository $sponsorships,
        private SponsorshipPayments $payments,
        private TransactionManager $tx,
        private EventBus $events,
    ) {}

    /** @throws SponsorshipNotAllowed */
    public function handle(int $auctionId): void
    {
        $auctioneerId = $this->tx->run(function () use ($auctionId): ?int {
            $auction = $this->auctions->lock($auctionId);
            if ($auction === null || $this->sponsorships->forAuction($auctionId) === null) {
                return null;
            }
            SponsorshipPolicy::assertCanRemove($auction->status);
            $this->sponsorships->remove($auctionId);
            $this->payments->refund($auctionId);

            return $auction->auctioneerId;
        });

        if ($auctioneerId !== null) {
            $this->events->publish(new StorefrontChanged($auctioneerId));
        }
    }
}
