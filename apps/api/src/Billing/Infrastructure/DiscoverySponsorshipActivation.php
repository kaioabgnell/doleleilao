<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Application\Port\SponsorshipActivation;
use DoleLeilao\Billing\Application\SponsorshipPaymentRequired;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Discovery\Application\ChooseSponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\RuleViolation;
use DoleLeilao\Shared\Infrastructure\Tenancy\CurrentTenant;

/** Camada anticorrupção: o Pix (ou o 3DS) pago aplica o plano escolhido no contexto Discovery. */
final readonly class DiscoverySponsorshipActivation implements SponsorshipActivation
{
    public function __construct(private ChooseSponsorship $choose, private PaymentRepository $payments, private CurrentTenant $tenant) {}

    public function activate(Payment $payment): bool
    {
        $tier = $payment->planKey === null ? null : SponsorshipTier::tryFrom($payment->planKey);
        if ($payment->auctionId === null || $tier === null) {
            return false;
        }
        try {
            $auctionId = $payment->auctionId;
            $this->tenant->runAs($payment->auctioneerId, fn () => $this->choose->handle($auctionId, $tier, paidWith: $payment->publicId));
        } catch (RuleViolation|SponsorshipPaymentRequired) {
            return false;
        }

        return $this->payments->find($payment->publicId)?->sponsorshipPaymentId !== null;
    }
}
