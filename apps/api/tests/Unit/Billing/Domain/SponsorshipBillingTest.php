<?php

declare(strict_types=1);

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\SponsorshipBilling;
use DoleLeilao\Billing\Domain\SponsorshipPayment;
use DoleLeilao\Billing\Domain\SponsorshipPaymentStatus;
use DoleLeilao\Shared\Domain\Money;

/* Destaque da página Ao vivo pago na hora em que é escolhido (D-73). */

function paidSponsorship(int $cents, string $plan = 'gold'): SponsorshipPayment
{
    return SponsorshipPayment::charge(7, 2, 'Noite', $plan, ucfirst($plan), Money::fromCents($cents), CardBrand::Visa, '1111', new DateTimeImmutable('2026-12-07 12:00:00'));
}

it('o primeiro plano debita o preço cheio no cartão', function () {
    $payment = paidSponsorship(9990, 'diamond');

    expect($payment->amount->cents)->toBe(9990)
        ->and($payment->status)->toBe(SponsorshipPaymentStatus::Charged)
        ->and($payment->cardLast4)->toBe('1111')
        ->and(SponsorshipBilling::decide([], Money::fromCents(9990), started: false))->toEqual(['refund' => [], 'charge' => Money::fromCents(9990)]);
});

it('antes do leilão começar, trocar de plano estorna o que foi pago e debita o preço cheio do novo', function () {
    $paid = paidSponsorship(5990);

    $decision = SponsorshipBilling::decide([$paid], Money::fromCents(2990), started: false);

    expect($decision['refund'])->toBe([$paid])
        ->and($decision['charge']->cents)->toBe(2990);
});

it('com o leilão ao vivo, subir de plano debita só a diferença e não estorna', function () {
    $paid = paidSponsorship(2990, 'silver');

    $decision = SponsorshipBilling::decide([$paid], Money::fromCents(9990), started: true);

    expect($decision['refund'])->toBe([])
        ->and($decision['charge']->cents)->toBe(7000);
});

it('ao vivo, soma tudo o que já foi pago antes de calcular a diferença', function () {
    $decision = SponsorshipBilling::decide([paidSponsorship(2990, 'silver'), paidSponsorship(3000, 'gold')], Money::fromCents(9990), started: true);

    expect($decision['charge']->cents)->toBe(4000);
});

it('nunca debita valor negativo', function () {
    expect(SponsorshipBilling::decide([paidSponsorship(9990)], Money::fromCents(5990), started: true)['charge']->cents)->toBe(0);
});

it('o estorno guarda a data e muda o status', function () {
    $refunded = paidSponsorship(5990)->refund(new DateTimeImmutable('2026-12-08 10:00:00'));

    expect($refunded->status)->toBe(SponsorshipPaymentStatus::Refunded)
        ->and($refunded->refundedAt?->format('Y-m-d'))->toBe('2026-12-08')
        ->and($refunded->amount->cents)->toBe(5990);
});
