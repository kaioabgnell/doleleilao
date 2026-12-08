<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Billing\Application\SponsorshipPaymentRequired;
use DoleLeilao\Discovery\Application\Port\SponsorableAuctions;
use DoleLeilao\Discovery\Application\Port\SponsorshipPayments;
use DoleLeilao\Discovery\Application\Port\SponsorshipPlanRepository;
use DoleLeilao\Discovery\Application\Port\SponsorshipRepository;
use DoleLeilao\Discovery\Domain\Sponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipNotAllowed;
use DoleLeilao\Discovery\Domain\SponsorshipPolicy;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Application\EventBus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Storefront\Domain\StorefrontChanged;

/**
 * "Patrocinar leilão" (RF-S03 a RF-S06): escolhe ou troca o plano do lote, pelas regras do ciclo.
 * O preço do plano fica congelado e é cobrado na hora (D-73, D-77): o plano só é gravado com a
 * cobrança paga (`paidWith`, no cartão ou com Pix); antes do leilão, trocar estorna o anterior; ao
 * vivo, subir de plano cobra a diferença. Sem cartão (e sem Pix pago), nada muda (422 em
 * `payment_card`); com taxa recusada em aberto, também não (D-78). O destaque vale na página assim
 * que o cache dela é descartado.
 */
final readonly class ChooseSponsorship
{
    public function __construct(
        private SponsorableAuctions $auctions,
        private SponsorshipPlanRepository $plans,
        private SponsorshipRepository $sponsorships,
        private SponsorshipPayments $payments,
        private TransactionManager $tx,
        private EventBus $events,
        private Clock $clock,
    ) {}

    /**
     * @throws SponsorshipNotAllowed
     * @throws SponsorshipPaymentRequired há valor a cobrar e `paidWith` não é a cobrança paga do plano
     */
    public function handle(int $auctionId, SponsorshipTier $tier, ?string $paidWith = null): ?Sponsorship
    {
        $result = $this->tx->run(function () use ($auctionId, $tier, $paidWith): ?Sponsorship {
            $auction = $this->auctions->lock($auctionId);
            $plan = $this->plans->find($tier);
            if ($auction === null) {
                return null;
            }
            if ($plan === null) {
                throw SponsorshipNotAllowed::unavailable($tier->value);
            }

            $current = $this->sponsorships->forAuction($auctionId);
            SponsorshipPolicy::assertCanChoose($auction->status, $current?->tier, $plan, $this->sponsorships->countActive($tier, $auctionId), $auction->listedInDiscovery);
            if ($current !== null && $current->tier === $tier) {
                return $current;
            }
            if ($this->payments->hasOverdue($auction->auctioneerId)) {
                throw SponsorshipNotAllowed::paymentOverdue();
            }
            if ($paidWith === null && ! $this->payments->hasCard($auction->auctioneerId)) {
                throw SponsorshipNotAllowed::cardRequired();
            }

            $sponsorship = Sponsorship::choose($auctionId, $auction->auctioneerId, $plan, $this->clock->now());
            $this->sponsorships->save($sponsorship);
            $this->payments->pay($sponsorship, $auction->name, started: $auction->status === AuctionStatus::Live, paidWith: $paidWith);

            return $sponsorship;
        });

        if ($result !== null) {
            $this->events->publish(new StorefrontChanged($result->auctioneerId));
        }

        return $result;
    }
}
