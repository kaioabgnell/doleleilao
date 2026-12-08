<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Domain;

use DoleLeilao\Storefront\Domain\AuctioneerStatus;

/**
 * Leiloeiro visto pela equipe Dole Leilão (D-81). Banir (D-82) usa o status `suspended`; reativar
 * devolve a loja ao ar, ou a deixa pendente se o dono nunca confirmou o e-mail.
 */
final readonly class ModeratedAuctioneer
{
    public const int REASON_MIN = 3;

    public const int REASON_MAX = 500;

    public function __construct(
        public int $id,
        public string $publicId,
        public AuctioneerStatus $status,
        public bool $emailVerified,
    ) {}

    public function isBanned(): bool
    {
        return $this->status === AuctioneerStatus::Suspended;
    }

    /** Status depois de banir. */
    public function banned(): AuctioneerStatus
    {
        if ($this->isBanned()) {
            throw new InvalidModeration('status', 'Este leiloeiro já está banido.');
        }

        return AuctioneerStatus::Suspended;
    }

    /** Status depois de reativar. */
    public function reactivated(): AuctioneerStatus
    {
        if (! $this->isBanned()) {
            throw new InvalidModeration('status', 'Este leiloeiro não está banido.');
        }

        return $this->emailVerified ? AuctioneerStatus::Active : AuctioneerStatus::Pending;
    }

    /** Motivo obrigatório do banimento (fica no histórico de ações). */
    public static function reason(string $reason): string
    {
        $reason = trim($reason);
        if (mb_strlen($reason) < self::REASON_MIN) {
            throw new InvalidModeration('reason', 'Informe o motivo.');
        }
        if (mb_strlen($reason) > self::REASON_MAX) {
            throw new InvalidModeration('reason', 'O motivo pode ter até 500 caracteres.');
        }

        return $reason;
    }
}
