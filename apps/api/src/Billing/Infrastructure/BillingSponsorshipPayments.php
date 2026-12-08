<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\PaySponsorship;
use DoleLeilao\Discovery\Application\Port\SponsorshipPayments;
use DoleLeilao\Discovery\Domain\Sponsorship;

/** Camada anticorrupção: o patrocínio do lote (contexto Discovery) pago pela Cobrança. */
final readonly class BillingSponsorshipPayments implements SponsorshipPayments
{
    public function __construct(private PaySponsorship $payments) {}

    public function hasCard(int $auctioneerId): bool
    {
        return $this->payments->hasCard($auctioneerId);
    }

    public function hasOverdue(int $auctioneerId): bool
    {
        return $this->payments->hasOverdue($auctioneerId);
    }

    public function pay(Sponsorship $sponsorship, string $auctionName, bool $started, ?string $paidWith = null): void
    {
        $this->payments->pay($sponsorship->auctionId, $sponsorship->auctioneerId, $auctionName, $sponsorship->tier->value, $sponsorship->planName, $sponsorship->price, $started, $paidWith);
    }

    public function refund(int $auctionId): void
    {
        $this->payments->refundAll($auctionId);
    }
}
