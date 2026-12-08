<?php

declare(strict_types=1);

use DoleLeilao\Shared\Domain\MarketCategory;

/* Categorias da plataforma (D-69): 12, fixas, com o endereço de /aovivo/{categoria}. */

it('são 12, com nome em português', function () {
    expect(MarketCategory::cases())->toHaveCount(12)
        ->and(MarketCategory::Watches->value)->toBe('relogios')
        ->and(MarketCategory::Watches->label())->toBe('Relógios')
        ->and(MarketCategory::ToysGames->label())->toBe('Brinquedos e games');
});

it('lote sem categoria (ou com uma que não existe mais) fica em Outros', function () {
    expect(MarketCategory::ofLot(null))->toBe(MarketCategory::Other)
        ->and(MarketCategory::ofLot('nao-existe'))->toBe(MarketCategory::Other)
        ->and(MarketCategory::ofLot('joias'))->toBe(MarketCategory::Jewelry);
});
