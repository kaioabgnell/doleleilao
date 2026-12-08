<?php

declare(strict_types=1);

use DoleLeilao\Discovery\Domain\AuctioneerReputation;

/* Selo "Verificado" e histórico do leiloeiro (D-68). */

function reputationOf(bool $emailVerified = true, int $auctionsHeld = 3, int $itemsSold = 12): AuctioneerReputation
{
    return new AuctioneerReputation($emailVerified, $auctionsHeld, $itemsSold, new DateTimeImmutable('2026-11-08 12:00:00', new DateTimeZone('UTC')));
}

it('verificado: e-mail confirmado e pelo menos 1 item arrematado (sem contar desistências)', function () {
    expect(reputationOf()->isVerified())->toBeTrue()
        ->and(reputationOf(itemsSold: 1)->isVerified())->toBeTrue()
        ->and(reputationOf(itemsSold: 0)->isVerified())->toBeFalse()
        ->and(reputationOf(emailVerified: false)->isVerified())->toBeFalse();
});

it('guarda o histórico que a página mostra', function () {
    $r = reputationOf(auctionsHeld: 7, itemsSold: 90);

    expect($r->auctionsHeld)->toBe(7)
        ->and($r->itemsSold)->toBe(90)
        ->and($r->memberSince->format('Y-m'))->toBe('2026-11');
});
