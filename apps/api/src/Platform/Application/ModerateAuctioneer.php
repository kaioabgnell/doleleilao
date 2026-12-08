<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Application;

use DoleLeilao\Auction\Application\Actor;
use DoleLeilao\Auction\Application\CancelAuctionsOfAuctioneer;
use DoleLeilao\Billing\Application\FeeExemptions;
use DoleLeilao\Platform\Application\Port\AuctioneerAccounts;
use DoleLeilao\Platform\Application\Port\PlatformActionLog;
use DoleLeilao\Platform\Domain\ModeratedAuctioneer;
use DoleLeilao\Platform\Domain\PlatformAction;
use DoleLeilao\Shared\Application\EventBus;
use DoleLeilao\Shared\Application\TransactionManager;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Storefront\Domain\StorefrontChanged;

/**
 * O que a equipe Dole Leilão faz num leiloeiro pelo painel do dono (D-81): banir e reativar (D-82) e
 * ligar ou desligar a isenção da taxa por item arrematado (D-83). Tudo vai para o histórico.
 */
final readonly class ModerateAuctioneer
{
    public function __construct(
        private AuctioneerAccounts $accounts,
        private PlatformActionLog $log,
        private CancelAuctionsOfAuctioneer $cancelAuctions,
        private FeeExemptions $exemptions,
        private TransactionManager $tx,
        private EventBus $events,
        private Clock $clock,
    ) {}

    /**
     * Tira a loja e o painel do ar na hora e cancela os lotes em rascunho, agendados e ao vivo.
     *
     * @return int lotes cancelados
     */
    public function ban(int $auctioneerId, string $reason, int $adminId): int
    {
        $account = $this->find($auctioneerId);
        $reason = ModeratedAuctioneer::reason($reason);
        $status = $account->banned();

        $this->tx->run(function () use ($account, $status, $reason, $adminId): void {
            $this->accounts->changeStatus($account->id, $status);
            $this->accounts->revokeSessions($account->id);
            $this->log->record($adminId, $account->id, PlatformAction::Ban, $reason, $this->clock->now());
        });
        // Um lote por transação. Se o relógio iniciar um agendado no meio, ele é cancelado como ao vivo.
        $cancelled = $this->cancelAuctions->handle($account->id, Actor::platformAdmin($adminId));
        $this->events->publish(new StorefrontChanged($account->id));

        return $cancelled;
    }

    /** Devolve o acesso e a loja. Os lotes cancelados no banimento não voltam. */
    public function reactivate(int $auctioneerId, int $adminId): void
    {
        $account = $this->find($auctioneerId);
        $status = $account->reactivated();

        $this->tx->run(function () use ($account, $status, $adminId): void {
            $this->accounts->changeStatus($account->id, $status);
            $this->log->record($adminId, $account->id, PlatformAction::Reactivate, null, $this->clock->now());
        });
        $this->events->publish(new StorefrontChanged($account->id));
    }

    /** Liga ou desliga a isenção. Vale para os lotes cobrados daqui em diante; o patrocínio não muda. */
    public function setFeeExemption(int $auctioneerId, bool $exempt, ?string $reason, int $adminId): void
    {
        $account = $this->find($auctioneerId);
        $reason = $reason === null || trim($reason) === '' ? null : mb_substr(trim($reason), 0, ModeratedAuctioneer::REASON_MAX);

        $this->tx->run(function () use ($account, $exempt, $reason, $adminId): void {
            if ($this->exemptions->set($account->id, $exempt, $reason, $adminId)) {
                $this->log->record($adminId, $account->id, $exempt ? PlatformAction::ExemptOn : PlatformAction::ExemptOff, $reason, $this->clock->now());
            }
        });
        $this->events->publish(new StorefrontChanged($account->id));
    }

    private function find(int $auctioneerId): ModeratedAuctioneer
    {
        return $this->accounts->find($auctioneerId) ?? throw new AuctioneerNotFound;
    }
}
