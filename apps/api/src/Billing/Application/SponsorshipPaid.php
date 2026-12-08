<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Shared\Domain\Money;

/** O que já foi pago pelo destaque de um lote (soma dos débitos não estornados) e no último cartão usado (nulo se foi Pix). */
final readonly class SponsorshipPaid
{
    public function __construct(
        public Money $amount,
        public ?CardBrand $cardBrand,
        public ?string $cardLast4,
        public \DateTimeImmutable $paidAt,
    ) {}
}
