<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

use DoleLeilao\Auction\Domain\AuctionStatus;

/**
 * Ciclo do patrocínio (D-71, specs/11-pagina-ao-vivo.md#ciclo-do-patrocínio):
 * rascunho e agendado mudam à vontade; ao vivo só escolhe ou sobe; encerrado e cancelado travam.
 */
final class SponsorshipPolicy
{
    /**
     * @param  int  $activeWithPlan  outros lotes agendados e ao vivo que já usam `$plan`
     *
     * @throws SponsorshipNotAllowed
     */
    public static function assertCanChoose(AuctionStatus $status, ?SponsorshipTier $current, SponsorshipPlan $plan, int $activeWithPlan, bool $listed): void
    {
        if ($status === AuctionStatus::Finished || $status === AuctionStatus::Cancelled) {
            throw SponsorshipNotAllowed::auctionOver();
        }
        if ($current === $plan->tier) {
            return; // mesmo plano: nada muda
        }
        if (! $listed) {
            throw SponsorshipNotAllowed::notListed();
        }
        if ($status === AuctionStatus::Live && $current !== null && ! $plan->tier->isAbove($current)) {
            throw SponsorshipNotAllowed::onlyUpgradeWhileLive();
        }
        if (! $plan->active) {
            throw SponsorshipNotAllowed::unavailable($plan->name);
        }
        if ($plan->isSoldOut($activeWithPlan)) {
            throw SponsorshipNotAllowed::soldOut($plan->name);
        }
    }

    /** @throws SponsorshipNotAllowed */
    public static function assertCanRemove(AuctionStatus $status): void
    {
        match ($status) {
            AuctionStatus::Draft, AuctionStatus::Scheduled => null,
            AuctionStatus::Live => throw SponsorshipNotAllowed::cannotRemoveWhileLive(),
            AuctionStatus::Finished, AuctionStatus::Cancelled => throw SponsorshipNotAllowed::auctionOver(),
        };
    }

    /** O destaque aparece na página (e ocupa vaga do plano) com o lote agendado ou ao vivo. */
    public static function showsOnPage(AuctionStatus $status): bool
    {
        return $status === AuctionStatus::Scheduled || $status === AuctionStatus::Live;
    }

    /**
     * "Mostrar minha página" não desliga com lote patrocinado agendado ou ao vivo: ninguém paga por
     * um destaque que não aparece (RF-V03).
     *
     * @throws SponsorshipNotAllowed
     */
    public static function assertCanUnlist(int $activeSponsorships): void
    {
        if ($activeSponsorships > 0) {
            throw SponsorshipNotAllowed::cannotUnlist();
        }
    }
}
