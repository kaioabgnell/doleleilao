<?php

declare(strict_types=1);

use DoleLeilao\Auction\Domain\AuctionSettings;

describe('quem pode dar lances (D-56)', function () {
    it('por padrão aceita quem ainda não confirmou o e-mail', function () {
        expect(AuctionSettings::defaults()->requireVerifiedEmail)->toBeFalse()
            ->and(AuctionSettings::defaults()->toArray()['require_verified_email'])->toBeFalse();
    });

    it('o leiloeiro pode exigir o e-mail confirmado', function () {
        $settings = AuctionSettings::fromArray(['require_verified_email' => true]);

        expect($settings->requireVerifiedEmail)->toBeTrue()
            ->and($settings->toArray()['require_verified_email'])->toBeTrue();
    });

    it('lote salvo antes da opção existir continua aceitando e-mail não confirmado', function () {
        $saved = ['item_duration_s' => 60, 'extend_window_s' => 15, 'extend_by_s' => 15, 'gap_s' => 10, 'chat_enabled' => true, 'chat_visibility' => 'everyone', 'chat_write' => 'logged_in', 'fee_payer' => 'auctioneer'];

        expect(AuctionSettings::fromArray($saved)->requireVerifiedEmail)->toBeFalse();
    });

    it('aceita o valor vindo de formulário ("1", "0")', function () {
        expect(AuctionSettings::fromArray(['require_verified_email' => '1'])->requireVerifiedEmail)->toBeTrue()
            ->and(AuctionSettings::fromArray(['require_verified_email' => '0'])->requireVerifiedEmail)->toBeFalse();
    });
});
