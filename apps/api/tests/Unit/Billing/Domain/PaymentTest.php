<?php

declare(strict_types=1);

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\ChargeOutcome;
use DoleLeilao\Billing\Domain\CreditCard;
use DoleLeilao\Billing\Domain\InvalidPayment;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Domain\PixCode;
use DoleLeilao\Shared\Domain\Money;

/* Cobrança no gateway (D-77): cartão automático, novas tentativas (D-78), Pix avulso e estornos. */

function payNow(): DateTimeImmutable
{
    return new DateTimeImmutable('2026-12-07 22:00:00', new DateTimeZone('UTC'));
}

function feePayment(int $cents = 5000): Payment
{
    return Payment::forFeeCharge('pay1', 2, 10, 7, 'Noite dos Relógios', 'Taxa de 2 itens vendidos', Money::fromCents($cents), payNow());
}

function visa(): CreditCard
{
    return new CreditCard(CardBrand::Visa, '4242', 'MARIA SILVA', 12, 2030, 'pm_1');
}

function pix(): PixCode
{
    return new PixCode('000201br.gov.bcb.pix', 'https://qr.example/1.png', null, payNow()->modify('+1 day'));
}

it('nasce em processamento, sem tentativa', function () {
    $p = feePayment();

    expect($p->status)->toBe(PaymentStatus::Pending)
        ->and($p->kind)->toBe(PaymentKind::AuctionFee)
        ->and($p->attempts)->toBe(0)
        ->and($p->isOverdue())->toBeFalse();
});

it('cartão aprovado: fica paga com o cartão e a data', function () {
    $p = feePayment();
    $p->cardAttempted(ChargeOutcome::paid('pi_1'), visa(), automatic: true, now: payNow());

    expect($p->status)->toBe(PaymentStatus::Paid)
        ->and($p->method)->toBe(PaymentMethod::Card)
        ->and($p->cardLast4)->toBe('4242')
        ->and($p->intentId)->toBe('pi_1')
        ->and($p->paidAt)->toEqual(payNow())
        ->and($p->attempts)->toBe(1);
});

it('cartão recusado: fica em aberto, guarda o motivo e agenda a próxima tentativa para 1 dia depois', function () {
    $p = feePayment();
    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'insufficient_funds', 'Saldo insuficiente.'), visa(), automatic: true, now: payNow());

    expect($p->status)->toBe(PaymentStatus::Failed)
        ->and($p->failureMessage)->toBe('Saldo insuficiente.')
        ->and($p->nextAttemptAt)->toEqual(payNow()->modify('+1 day'))
        ->and($p->isOverdue())->toBeTrue();
});

it('tenta de novo 1, 3 e 5 dias depois e para na 4ª recusa', function () {
    $p = feePayment();
    $declined = ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado.');
    $now = payNow();
    $waits = [];
    for ($i = 0; $i < 4; $i++) {
        $p->cardAttempted($declined, visa(), automatic: true, now: $now);
        $waits[] = $p->nextAttemptAt === null ? null : (int) $now->diff($p->nextAttemptAt)->days;
        $now = $p->nextAttemptAt ?? $now;
    }

    expect($waits)->toBe([1, 3, 5, null])
        ->and($p->attempts)->toBe(4)
        ->and($p->status)->toBe(PaymentStatus::Failed);
});

it('o pagamento feito pelo leiloeiro na tela não gasta as tentativas automáticas', function () {
    $p = feePayment();
    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado.'), visa(), automatic: true, now: payNow());
    $next = $p->nextAttemptAt;
    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado de novo.'), visa(), automatic: false, now: payNow()->modify('+2 hours'));

    expect($p->attempts)->toBe(1)
        ->and($p->nextAttemptAt)->toEqual($next)
        ->and($p->failureMessage)->toBe('Recusado de novo.');
});

it('sem cartão cadastrado, a tentativa automática vira recusa com o aviso', function () {
    $p = feePayment();
    $p->cardMissing(payNow());

    expect($p->status)->toBe(PaymentStatus::Failed)
        ->and($p->failureMessage)->toContain('Cadastre um cartão')
        ->and($p->nextAttemptAt)->not->toBeNull();
});

it('só tenta de novo quando chega a hora, e retoma processamento esquecido', function () {
    $p = feePayment();
    expect($p->isDueForAttempt(payNow()))->toBeFalse()
        ->and($p->isDueForAttempt(payNow()->modify('+11 minutes')))->toBeTrue();

    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado.'), visa(), automatic: true, now: payNow());
    expect($p->isDueForAttempt(payNow()->modify('+23 hours')))->toBeFalse()
        ->and($p->isDueForAttempt(payNow()->modify('+1 day')))->toBeTrue();
});

it('Pix emitido espera o pagamento; o aviso do gateway marca como paga', function () {
    $p = feePayment();
    $p->pixIssued('pi_1', pix());

    expect($p->status)->toBe(PaymentStatus::AwaitingPix)
        ->and($p->method)->toBe(PaymentMethod::Pix)
        ->and($p->pix?->copyPaste)->toBe('000201br.gov.bcb.pix');

    expect($p->confirmPaid(PaymentMethod::Pix, null, null, payNow()))->toBeTrue()
        ->and($p->status)->toBe(PaymentStatus::Paid)
        ->and($p->pix)->toBeNull()
        ->and($p->confirmPaid(PaymentMethod::Pix, null, null, payNow()))->toBeFalse();
});

it('Pix vencido: a taxa volta a ficar em aberto; o patrocínio é cancelado', function () {
    $fee = feePayment();
    $fee->pixIssued('pi_1', pix());
    $fee->pixExpired();

    $sponsorship = Payment::forSponsorship('pay2', 2, 7, 'Noite', 'Patrocínio Ouro', Money::fromCents(5990), 'gold', payNow());
    $sponsorship->pixIssued('pi_2', pix());
    $sponsorship->pixExpired();

    expect($fee->status)->toBe(PaymentStatus::Failed)
        ->and($fee->failureMessage)->toBe('O Pix venceu sem pagamento.')
        ->and($sponsorship->status)->toBe(PaymentStatus::Canceled)
        ->and($sponsorship->isOverdue())->toBeFalse();
});

it('o patrocínio nunca bloqueia: ou foi pago ou não vale', function () {
    $p = Payment::forSponsorship('pay2', 2, 7, 'Noite', 'Patrocínio Ouro', Money::fromCents(5990), 'gold', payNow());
    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado.'), visa(), automatic: false, now: payNow());

    expect($p->isOverdue())->toBeFalse();
});

it('estorna em partes, sem passar do valor pago', function () {
    $p = feePayment(5000);
    $p->cardAttempted(ChargeOutcome::paid('pi_1'), visa(), automatic: true, now: payNow());

    expect($p->refund(Money::fromCents(1500))->cents)->toBe(1500)
        ->and($p->refund(Money::fromCents(9000))->cents)->toBe(3500)
        ->and($p->refund(Money::fromCents(100))->cents)->toBe(0)
        ->and($p->refunded->cents)->toBe(5000)
        ->and($p->isFullyRefunded())->toBeTrue();
});

it('não estorna o que não foi pago', function () {
    feePayment()->refund(Money::fromCents(100));
})->throws(InvalidPayment::class);

it('antes de pagar, a desistência só diminui o valor; zerado, a cobrança é cancelada', function () {
    $p = feePayment(5000);
    $p->cardAttempted(ChargeOutcome::declined('pi_1', 'card_declined', 'Recusado.'), visa(), automatic: true, now: payNow());
    $p->reduce(Money::fromCents(2000));

    expect($p->amount->cents)->toBe(3000)->and($p->status)->toBe(PaymentStatus::Failed);

    $p->reduce(Money::fromCents(3000));
    expect($p->amount->cents)->toBe(0)
        ->and($p->status)->toBe(PaymentStatus::Canceled)
        ->and($p->isOverdue())->toBeFalse();
});

it('cobrança paga não aceita nova tentativa', function () {
    $p = feePayment();
    $p->cardAttempted(ChargeOutcome::paid('pi_1'), visa(), automatic: true, now: payNow());
    $p->cardAttempted(ChargeOutcome::paid('pi_1'), visa(), automatic: true, now: payNow());
})->throws(InvalidPayment::class);
