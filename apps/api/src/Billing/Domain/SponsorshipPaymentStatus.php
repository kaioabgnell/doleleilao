<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** Débito do destaque no cartão (D-73): debitado ou estornado. */
enum SponsorshipPaymentStatus: string
{
    case Charged = 'charged';
    case Refunded = 'refunded';
}
