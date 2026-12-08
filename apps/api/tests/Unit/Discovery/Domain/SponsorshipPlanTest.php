<?php

declare(strict_types=1);

use DoleLeilao\Discovery\Domain\Sponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipPlan;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\Money;

/* Planos de destaque (D-71): preço por lote, parcela só para exibir e preço congelado ao salvar. */

function goldPlanAt(int $cents, int $installments = 3, ?int $maxActive = null): SponsorshipPlan
{
    return new SponsorshipPlan(SponsorshipTier::Gold, 'Ouro', Money::fromCents($cents), $installments, false, true, $maxActive, ['Selo Destaque'], [['title' => 'Selo', 'body' => 'Um selo.']]);
}

it('a parcela é o preço dividido, arredondada para cima no centavo', function () {
    expect(goldPlanAt(9990)->installment()->cents)->toBe(3330)
        ->and(goldPlanAt(5990)->installment()->cents)->toBe(1997)
        ->and(goldPlanAt(2990)->installment()->cents)->toBe(997)
        ->and(goldPlanAt(2990, 1)->installment()->cents)->toBe(2990);
});

it('esgota quando as vagas do plano estão todas ocupadas (vazio = sem limite)', function () {
    expect(goldPlanAt(9990)->isSoldOut(500))->toBeFalse()
        ->and(goldPlanAt(9990, maxActive: 3)->isSoldOut(2))->toBeFalse()
        ->and(goldPlanAt(9990, maxActive: 3)->isSoldOut(3))->toBeTrue();
});

it('o patrocínio congela nome, preço e parcelas do plano na hora em que é salvo', function () {
    $now = new DateTimeImmutable('2026-12-05 15:00:00', new DateTimeZone('UTC'));
    $sponsorship = Sponsorship::choose(10, 7, goldPlanAt(5990), $now);

    expect($sponsorship->tier)->toBe(SponsorshipTier::Gold)
        ->and($sponsorship->planName)->toBe('Ouro')
        ->and($sponsorship->price->cents)->toBe(5990)
        ->and($sponsorship->installments)->toBe(3)
        ->and($sponsorship->chosenAt)->toBe($now);
});

it('a ordem dos planos: Diamante acima de Ouro acima de Prata; Prata não muda a posição na lista', function () {
    expect(SponsorshipTier::Diamond->isAbove(SponsorshipTier::Gold))->toBeTrue()
        ->and(SponsorshipTier::Gold->isAbove(SponsorshipTier::Silver))->toBeTrue()
        ->and(SponsorshipTier::Silver->isAbove(SponsorshipTier::Gold))->toBeFalse()
        ->and(SponsorshipTier::Silver->listingLevel())->toBe(0)
        ->and(SponsorshipTier::Gold->listingLevel())->toBe(1)
        ->and(SponsorshipTier::Diamond->listingLevel())->toBe(2);
});
