<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application\Port;

use DoleLeilao\Billing\Application\SponsorshipPaymentRequired;
use DoleLeilao\Discovery\Domain\Sponsorship;

/** Pagamento do patrocínio no gateway (contexto Cobrança, D-73, D-77). */
interface SponsorshipPayments
{
    public function hasCard(int $auctioneerId): bool;

    /** Cobrança da taxa recusada e não paga: não deixa patrocinar (D-78). */
    public function hasOverdue(int $auctioneerId): bool;

    /**
     * Grava o plano pago: preço cheio antes do leilão (estornando o anterior), a diferença ao vivo.
     * Com valor a cobrar, `paidWith` precisa ser a cobrança já paga deste plano; sem ela, a Cobrança
     * pede o pagamento e nada é gravado.
     *
     * @throws SponsorshipPaymentRequired
     */
    public function pay(Sponsorship $sponsorship, string $auctionName, bool $started, ?string $paidWith = null): void;

    /** Estorna o que foi pago pelo patrocínio do lote. */
    public function refund(int $auctionId): void;
}
