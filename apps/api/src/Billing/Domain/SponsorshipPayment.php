<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\Money;

/**
 * Débito do destaque da página Ao vivo no cartão do leiloeiro (D-73), feito na hora em que o plano é
 * salvo. Guarda o nome do lote, o plano e o cartão daquele momento: o lote pode ser apagado e o
 * cartão trocado depois. Sem gateway, "debitar" e "estornar" são registros (P-10).
 */
final readonly class SponsorshipPayment
{
    public function __construct(
        public ?int $id,
        public int $auctionId,
        public int $auctioneerId,
        public string $auctionName,
        public string $planKey,
        public string $planName,
        public Money $amount,
        public ?CardBrand $cardBrand,
        public ?string $cardLast4,
        public SponsorshipPaymentStatus $status,
        public \DateTimeImmutable $chargedAt,
        public ?\DateTimeImmutable $refundedAt = null,
    ) {}

    /** Bandeira e final nulos: pago com Pix (D-77). */
    public static function charge(int $auctionId, int $auctioneerId, string $auctionName, string $planKey, string $planName, Money $amount, ?CardBrand $cardBrand, ?string $cardLast4, \DateTimeImmutable $now): self
    {
        return new self(null, $auctionId, $auctioneerId, $auctionName, $planKey, $planName, $amount, $cardBrand, $cardLast4, SponsorshipPaymentStatus::Charged, $now);
    }

    public function refund(\DateTimeImmutable $now): self
    {
        return new self($this->id, $this->auctionId, $this->auctioneerId, $this->auctionName, $this->planKey, $this->planName, $this->amount, $this->cardBrand, $this->cardLast4, SponsorshipPaymentStatus::Refunded, $this->chargedAt, $now);
    }
}
