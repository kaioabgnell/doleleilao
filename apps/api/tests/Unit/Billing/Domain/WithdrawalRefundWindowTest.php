<?php

declare(strict_types=1);

use DoleLeilao\Billing\Domain\WithdrawalRefundWindow;

/* Desistência devolve a taxa do item só até 30 dias depois da cobrança (D-79). */

$charged = new DateTimeImmutable('2026-12-01 23:30:00', new DateTimeZone('UTC'));

it('devolve até 30 dias depois da cobrança, inclusive o último instante', function () use ($charged) {
    expect(WithdrawalRefundWindow::allows($charged, $charged))->toBeTrue()
        ->and(WithdrawalRefundWindow::allows($charged, $charged->modify('+29 days')))->toBeTrue()
        ->and(WithdrawalRefundWindow::allows($charged, $charged->modify('+30 days')))->toBeTrue();
});

it('depois de 30 dias não devolve mais', function () use ($charged) {
    expect(WithdrawalRefundWindow::allows($charged, $charged->modify('+30 days +1 second')))->toBeFalse()
        ->and(WithdrawalRefundWindow::allows($charged, $charged->modify('+90 days')))->toBeFalse();
});

it('diz até quando dá para devolver', function () use ($charged) {
    expect(WithdrawalRefundWindow::until($charged)->format('Y-m-d H:i:s'))->toBe('2026-12-31 23:30:00');
});
