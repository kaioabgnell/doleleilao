<?php

declare(strict_types=1);

use DoleLeilao\Billing\Domain\FeeExemption;

/* Isenção da taxa por leiloeiro (D-83): vale na hora da cobrança, pelos períodos em que esteve ligada. */

$utc = new DateTimeZone('UTC');
$start = new DateTimeImmutable('2026-12-10 12:00:00', $utc);
$end = new DateTimeImmutable('2026-12-20 12:00:00', $utc);

it('período aberto vale do início em diante', function () use ($start) {
    $open = new FeeExemption($start, null);

    expect($open->covers($start))->toBeTrue()
        ->and($open->covers($start->modify('+1 year')))->toBeTrue()
        ->and($open->covers($start->modify('-1 second')))->toBeFalse()
        ->and($open->isOpen())->toBeTrue();
});

it('período fechado não vale a partir do fim', function () use ($start, $end) {
    $closed = new FeeExemption($start, $end);

    expect($closed->covers($end->modify('-1 second')))->toBeTrue()
        ->and($closed->covers($end))->toBeFalse()
        ->and($closed->isOpen())->toBeFalse();
});

it('basta um período cobrir a hora da cobrança', function () use ($start, $end) {
    $periods = [new FeeExemption($start, $end), new FeeExemption($end->modify('+5 days'), null)];

    expect(FeeExemption::anyCovers($periods, $start->modify('+1 day')))->toBeTrue()
        ->and(FeeExemption::anyCovers($periods, $end->modify('+1 day')))->toBeFalse()
        ->and(FeeExemption::anyCovers($periods, $end->modify('+6 days')))->toBeTrue()
        ->and(FeeExemption::anyCovers([], $start))->toBeFalse();
});
