<?php

declare(strict_types=1);

use DoleLeilao\Auction\Domain\FeePayer;
use DoleLeilao\Billing\Domain\ChargeLine;
use DoleLeilao\Billing\Domain\FeeCharge;
use DoleLeilao\Billing\Domain\ItemFee;
use DoleLeilao\Shared\Domain\Money;

/* Débito do lote (D-54): só as taxas dos itens. O destaque da página Ao vivo é debitado à parte, quando é escolhido (D-73). */

function feeLineOf(int $fee): ChargeLine
{
    return new ChargeLine(1, 'Item', new ItemFee(Money::fromCents($fee * 10), 1000, Money::fromCents($fee)));
}

function chargeWith(array $lines): ?FeeCharge
{
    return FeeCharge::forAuction(1, 2, 'Lote', FeePayer::Auctioneer, $lines, null, new DateTimeImmutable('2026-12-06 12:00:00'));
}

it('soma as taxas dos itens arrematados', function () {
    expect(chargeWith([feeLineOf(750), feeLineOf(1200)])?->total()->cents)->toBe(1950);
});

it('ignora itens com taxa zero', function () {
    expect(chargeWith([feeLineOf(0), feeLineOf(500)])?->lines)->toHaveCount(1);
});

it('sem taxa a cobrar, não há débito', function () {
    expect(chargeWith([]))->toBeNull()
        ->and(chargeWith([feeLineOf(0)]))->toBeNull();
});
