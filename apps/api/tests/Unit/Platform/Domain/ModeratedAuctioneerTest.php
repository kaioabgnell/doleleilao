<?php

declare(strict_types=1);

use DoleLeilao\Platform\Domain\InvalidModeration;
use DoleLeilao\Platform\Domain\ModeratedAuctioneer;
use DoleLeilao\Storefront\Domain\AuctioneerStatus;

/* Banir e reativar um leiloeiro pelo painel do dono da plataforma (D-81, D-82). */

function moderated(AuctioneerStatus $status, bool $emailVerified = true): ModeratedAuctioneer
{
    return new ModeratedAuctioneer(7, '01LOJA', $status, $emailVerified);
}

it('bane loja ativa ou com e-mail pendente', function (AuctioneerStatus $status) {
    expect(moderated($status)->banned())->toBe(AuctioneerStatus::Suspended);
})->with([AuctioneerStatus::Active, AuctioneerStatus::Pending]);

it('não bane quem já está banido', function () {
    moderated(AuctioneerStatus::Suspended)->banned();
})->throws(InvalidModeration::class, 'já está banido');

it('reativa como ativo, ou pendente se o e-mail nunca foi confirmado', function () {
    expect(moderated(AuctioneerStatus::Suspended)->reactivated())->toBe(AuctioneerStatus::Active)
        ->and(moderated(AuctioneerStatus::Suspended, emailVerified: false)->reactivated())->toBe(AuctioneerStatus::Pending);
});

it('só reativa quem está banido', function () {
    moderated(AuctioneerStatus::Active)->reactivated();
})->throws(InvalidModeration::class, 'não está banido');

it('exige o motivo do banimento', function (string $reason) {
    ModeratedAuctioneer::reason($reason);
})->with(['', '  ab  '])->throws(InvalidModeration::class, 'motivo');

it('limpa o motivo e limita o tamanho', function () {
    expect(ModeratedAuctioneer::reason('  Fraude nos lances  '))->toBe('Fraude nos lances');
    ModeratedAuctioneer::reason(str_repeat('a', 501));
})->throws(InvalidModeration::class, '500');
