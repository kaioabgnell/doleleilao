<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Application\Port;

use DoleLeilao\Billing\Domain\SponsorshipPayment;

/** Débitos do destaque (`sponsorship_payments`, D-73). Sempre pelo lote informado, fora da loja atual. */
interface SponsorshipPaymentRepository
{
    /** @return list<SponsorshipPayment> débitos do lote ainda não estornados, do mais antigo ao mais novo */
    public function activeFor(int $auctionId): array;

    /** Devolve o id do débito gravado. */
    public function add(SponsorshipPayment $payment): int;

    /** Grava o estorno de um débito já salvo (`id` preenchido). */
    public function markRefunded(SponsorshipPayment $payment): void;
}
