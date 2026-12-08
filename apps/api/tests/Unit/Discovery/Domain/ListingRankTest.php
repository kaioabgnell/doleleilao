<?php

declare(strict_types=1);

use DoleLeilao\Discovery\Domain\ListingRank;
use DoleLeilao\Discovery\Domain\RankedAuction;
use DoleLeilao\Discovery\Domain\RankedAuctioneer;
use DoleLeilao\Discovery\Domain\SponsorshipTier;

/* Ordem das listas da página Ao vivo (specs/11-pagina-ao-vivo.md#ordenação). */

function rankAt(string $utc): DateTimeImmutable
{
    return new DateTimeImmutable($utc, new DateTimeZone('UTC'));
}

function rankedLot(string $key, string $startsAt, ?SponsorshipTier $tier = null, int $relevance = 0): RankedAuction
{
    return new RankedAuction($key, $tier, rankAt($startsAt), $relevance);
}

/** @param list<RankedAuction|RankedAuctioneer> $list */
function rankKeys(array $list): array
{
    return array_map(static fn (RankedAuction|RankedAuctioneer $r): string => $r->key, $list);
}

describe('Ao vivo agora', function () {
    it('Diamante, depois Ouro, depois o resto (Prata junto), cada grupo pelo horário de início', function () {
        $list = [
            rankedLot('prata-cedo', '2026-12-05 21:00', SponsorshipTier::Silver),
            rankedLot('sem', '2026-12-05 20:00'),
            rankedLot('ouro', '2026-12-05 22:00', SponsorshipTier::Gold),
            rankedLot('diamante-tarde', '2026-12-05 23:00', SponsorshipTier::Diamond),
            rankedLot('diamante-cedo', '2026-12-05 19:00', SponsorshipTier::Diamond),
        ];

        expect(rankKeys(ListingRank::live($list)))->toBe(['diamante-cedo', 'diamante-tarde', 'ouro', 'sem', 'prata-cedo']);
    });
});

describe('Próximos leilões', function () {
    it('agrupa pelo dia em Brasília; dentro do dia, o plano e depois o horário', function () {
        $brt = new DateTimeZone('America/Sao_Paulo');
        $list = [
            // 01:30 UTC de 07/12 ainda é dia 06 em Brasília (22:30).
            rankedLot('dia6-noite-sem', '2026-12-07 01:30'),
            rankedLot('dia7-diamante', '2026-12-07 23:00', SponsorshipTier::Diamond),
            rankedLot('dia6-ouro', '2026-12-06 23:00', SponsorshipTier::Gold),
            rankedLot('dia6-manha-sem', '2026-12-06 12:00'),
            rankedLot('dia7-sem', '2026-12-07 13:00'),
        ];

        expect(rankKeys(ListingRank::upcoming($list, $brt)))->toBe(['dia6-ouro', 'dia6-manha-sem', 'dia6-noite-sem', 'dia7-diamante', 'dia7-sem']);
    });
});

describe('Busca', function () {
    it('plano primeiro, depois o título que começa com o termo, depois o que contém, depois o horário', function () {
        $list = [
            rankedLot('contem-cedo', '2026-12-06 12:00', relevance: 1),
            rankedLot('comeca-tarde', '2026-12-07 12:00', relevance: 2),
            rankedLot('ouro-contem', '2026-12-08 12:00', SponsorshipTier::Gold, 1),
            rankedLot('diamante-contem', '2026-12-09 12:00', SponsorshipTier::Diamond, 1),
            rankedLot('comeca-cedo', '2026-12-06 13:00', relevance: 2),
        ];

        expect(rankKeys(ListingRank::search($list)))->toBe(['diamante-contem', 'ouro-contem', 'comeca-cedo', 'comeca-tarde', 'contem-cedo']);
    });

    it('relevância sem diferença de acento e maiúscula', function () {
        expect(ListingRank::relevance('Relógio Omega Speedmaster', 'relogio'))->toBe(2)
            ->and(ListingRank::relevance('Relógio Omega Speedmaster', 'OMEGA'))->toBe(1)
            ->and(ListingRank::relevance('Relógio Omega Speedmaster', 'relógio ome'))->toBe(2)
            ->and(ListingRank::relevance('Relógio Omega Speedmaster', 'rolex'))->toBe(0);
    });
});

describe('Anúncios patrocinados', function () {
    it('rodízio: a mesma semente dá a mesma ordem; outra semente embaralha; até o limite', function () {
        $list = [];
        foreach (range(1, 20) as $n) {
            $list[] = rankedLot("d{$n}", '2026-12-06 12:00', SponsorshipTier::Diamond);
        }

        $a = rankKeys(ListingRank::rotate($list, 1000));
        $b = rankKeys(ListingRank::rotate($list, 1000));
        $c = rankKeys(ListingRank::rotate($list, 1001));

        expect($a)->toBe($b)->toHaveCount(12)
            ->and($c)->not->toBe($a)
            ->and(rankKeys(ListingRank::rotate($list, 7, 30)))->toHaveCount(20);
    });

    it('a semente muda a cada 30 segundos, igual ao cache da página', function () {
        expect(ListingRank::seed(rankAt('2026-12-05 20:00:00')))->toBe(ListingRank::seed(rankAt('2026-12-05 20:00:29')))
            ->and(ListingRank::seed(rankAt('2026-12-05 20:00:30')))->not->toBe(ListingRank::seed(rankAt('2026-12-05 20:00:29')));
    });
});

describe('Leiloeiros', function () {
    it('quem está ao vivo, depois quem tem leilão marcado (o mais próximo), depois por leilões realizados', function () {
        $list = [
            new RankedAuctioneer('veterano', false, null, 40, 'Veterano'),
            new RankedAuctioneer('marcado-longe', false, rankAt('2026-12-20 23:00'), 1, 'Longe'),
            new RankedAuctioneer('ao-vivo', true, null, 2, 'Ao vivo'),
            new RankedAuctioneer('marcado-perto', false, rankAt('2026-12-06 23:00'), 0, 'Perto'),
            new RankedAuctioneer('novato', false, null, 3, 'Novato'),
        ];

        expect(rankKeys(ListingRank::auctioneers($list)))->toBe(['ao-vivo', 'marcado-perto', 'marcado-longe', 'veterano', 'novato']);
    });
});
