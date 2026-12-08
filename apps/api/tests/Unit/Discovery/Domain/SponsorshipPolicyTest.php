<?php

declare(strict_types=1);

use DoleLeilao\Auction\Domain\AuctionStatus;
use DoleLeilao\Discovery\Domain\SponsorshipNotAllowed;
use DoleLeilao\Discovery\Domain\SponsorshipPlan;
use DoleLeilao\Discovery\Domain\SponsorshipPolicy;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Shared\Domain\Money;

/*
 * Ciclo do patrocínio (D-71, specs/11-pagina-ao-vivo.md#ciclo-do-patrocínio): o que dá para fazer
 * com o plano de destaque de um lote em cada status.
 */

function tierPlan(SponsorshipTier $tier, bool $active = true, ?int $maxActive = null): SponsorshipPlan
{
    return new SponsorshipPlan($tier, ucfirst($tier->value), Money::fromCents(9990), 3, $tier === SponsorshipTier::Diamond, $active, $maxActive, [], []);
}

/** Tenta escolher `$to` num lote com `$from` (nulo = sem plano). */
function chooseTier(AuctionStatus $status, ?SponsorshipTier $from, SponsorshipTier $to, bool $listed = true, int $activeWithPlan = 0, bool $active = true, ?int $maxActive = null): void
{
    SponsorshipPolicy::assertCanChoose($status, $from, tierPlan($to, $active, $maxActive), $activeWithPlan, $listed);
}

describe('escolher e trocar de plano', function () {
    it('rascunho e agendado: escolhe, sobe e desce à vontade', function (AuctionStatus $status) {
        chooseTier($status, null, SponsorshipTier::Silver);
        chooseTier($status, SponsorshipTier::Silver, SponsorshipTier::Diamond);
        chooseTier($status, SponsorshipTier::Diamond, SponsorshipTier::Gold);
        expect(true)->toBeTrue();
    })->with([AuctionStatus::Draft, AuctionStatus::Scheduled]);

    it('ao vivo: escolhe se não tinha e só sobe de plano', function () {
        chooseTier(AuctionStatus::Live, null, SponsorshipTier::Gold);
        chooseTier(AuctionStatus::Live, SponsorshipTier::Silver, SponsorshipTier::Diamond);
        chooseTier(AuctionStatus::Live, SponsorshipTier::Gold, SponsorshipTier::Gold); // mesmo plano: nada muda

        expect(fn () => chooseTier(AuctionStatus::Live, SponsorshipTier::Diamond, SponsorshipTier::Gold))
            ->toThrow(SponsorshipNotAllowed::class, 'só dá para subir de plano');
    });

    it('encerrado e cancelado: travado', function (AuctionStatus $status) {
        expect(fn () => chooseTier($status, null, SponsorshipTier::Diamond))->toThrow(SponsorshipNotAllowed::class, 'já terminou')
            ->and(fn () => chooseTier($status, SponsorshipTier::Silver, SponsorshipTier::Diamond))->toThrow(SponsorshipNotAllowed::class);
    })->with([AuctionStatus::Finished, AuctionStatus::Cancelled]);

    it('com a página fora da página Ao vivo, não escolhe nem troca', function () {
        expect(fn () => chooseTier(AuctionStatus::Scheduled, null, SponsorshipTier::Diamond, listed: false))
            ->toThrow(SponsorshipNotAllowed::class, 'Mostrar minha página');
    });

    it('plano esgotado recusa escolher e subir para ele, mas não mexe em quem já tem', function () {
        expect(fn () => chooseTier(AuctionStatus::Scheduled, null, SponsorshipTier::Diamond, activeWithPlan: 5, maxActive: 5))
            ->toThrow(SponsorshipNotAllowed::class, 'esgotado')
            ->and(fn () => chooseTier(AuctionStatus::Live, SponsorshipTier::Gold, SponsorshipTier::Diamond, activeWithPlan: 5, maxActive: 5))
            ->toThrow(SponsorshipNotAllowed::class, 'esgotado');

        chooseTier(AuctionStatus::Scheduled, null, SponsorshipTier::Diamond, activeWithPlan: 4, maxActive: 5);
        chooseTier(AuctionStatus::Scheduled, SponsorshipTier::Diamond, SponsorshipTier::Diamond, activeWithPlan: 5, maxActive: 5);
        expect(true)->toBeTrue();
    });

    it('plano desligado não pode ser escolhido', function () {
        expect(fn () => chooseTier(AuctionStatus::Draft, null, SponsorshipTier::Silver, active: false))
            ->toThrow(SponsorshipNotAllowed::class, 'não está disponível');
    });

    it('o erro aponta o campo plan', function () {
        try {
            chooseTier(AuctionStatus::Finished, null, SponsorshipTier::Gold);
        } catch (SponsorshipNotAllowed $e) {
            expect($e->field)->toBe('plan');
        }
    });
});

describe('remover o plano', function () {
    it('só antes de o leilão começar', function () {
        SponsorshipPolicy::assertCanRemove(AuctionStatus::Draft);
        SponsorshipPolicy::assertCanRemove(AuctionStatus::Scheduled);

        expect(fn () => SponsorshipPolicy::assertCanRemove(AuctionStatus::Live))->toThrow(SponsorshipNotAllowed::class, 'ao vivo')
            ->and(fn () => SponsorshipPolicy::assertCanRemove(AuctionStatus::Finished))->toThrow(SponsorshipNotAllowed::class)
            ->and(fn () => SponsorshipPolicy::assertCanRemove(AuctionStatus::Cancelled))->toThrow(SponsorshipNotAllowed::class);
    });
});

describe('na página e no interruptor da loja', function () {
    it('o destaque vale na página com o lote agendado ou ao vivo', function () {
        expect(array_map(SponsorshipPolicy::showsOnPage(...), AuctionStatus::cases()))
            ->toBe([false, true, true, false, false]);
    });

    it('"Mostrar minha página" não desliga com lote patrocinado agendado ou ao vivo', function () {
        SponsorshipPolicy::assertCanUnlist(0);

        try {
            SponsorshipPolicy::assertCanUnlist(1);
            $this->fail('deveria recusar');
        } catch (SponsorshipNotAllowed $e) {
            expect($e->field)->toBe('listed_in_discovery')
                ->and($e->getMessage())->toContain('patrocinado');
        }
    });
});
