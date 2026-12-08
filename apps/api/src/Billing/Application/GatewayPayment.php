<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application;

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Shared\Domain\Money;

/** Situação de um PaymentIntent lida no gateway (depois do 3DS, no polling do Pix e no webhook). */
final readonly class GatewayPayment
{
    public function __construct(
        public string $intentId,
        public Money $amount,
        public bool $paid,
        public bool $expired,
        public ?PaymentMethod $method,
        public ?CardBrand $cardBrand,
        public ?string $cardLast4,
        public ?string $paymentPublicId,
    ) {}
}
