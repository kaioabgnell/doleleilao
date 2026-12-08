<?php

declare(strict_types=1);

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\CreditCard;

/* Bandeira e nome do cartão vindos da Stripe (D-77). */

it('reconhece as bandeiras que a Stripe informa', function (?string $gateway, CardBrand $brand) {
    expect(CardBrand::fromGateway($gateway))->toBe($brand);
})->with([
    ['visa', CardBrand::Visa],
    ['mastercard', CardBrand::Mastercard],
    ['amex', CardBrand::Amex],
    ['american_express', CardBrand::Amex],
    ['elo', CardBrand::Elo],
    ['diners', CardBrand::Diners],
    ['Hipercard', CardBrand::Hipercard],
    ['jcb', CardBrand::Other],
    [null, CardBrand::Other],
]);

it('guarda o nome do cartão em maiúsculas, sem espaços repetidos', function () {
    expect(CreditCard::normalizeHolder('  maria   da  silva '))->toBe('MARIA DA SILVA')
        ->and(CreditCard::normalizeHolder(null))->toBe('');
});

it('cartão cadastrado antes do gateway não serve para cobrar', function () {
    expect((new CreditCard(CardBrand::Visa, '1111', 'ZE', 12, 2030))->canBeCharged())->toBeFalse()
        ->and((new CreditCard(CardBrand::Visa, '4242', 'ZE', 12, 2030, 'pm_1'))->canBeCharged())->toBeTrue();
});
