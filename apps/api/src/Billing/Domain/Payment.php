<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\Money;

/**
 * Uma cobrança no gateway (D-77): a taxa dos itens vendidos de um lote ou um pagamento do
 * patrocínio. É o que aparece no histórico de cobranças (D-80). Um PaymentIntent por cobrança,
 * reaproveitado nas novas tentativas e no Pix, para nunca cobrar duas vezes. Guarda o nome do lote
 * e a descrição: o lote pode ser apagado depois.
 */
final class Payment
{
    /** Cobrança "em processamento" parada há mais que isso volta para a fila (o job pode ter se perdido). */
    private const string STUCK_AFTER = '+10 minutes';

    public function __construct(
        public readonly ?int $id,
        public readonly string $publicId,
        public readonly int $auctioneerId,
        public readonly PaymentKind $kind,
        public readonly ?int $feeChargeId,
        public readonly ?int $auctionId,
        public readonly string $auctionName,
        public readonly string $description,
        public readonly ?string $planKey,
        public readonly \DateTimeImmutable $createdAt,
        public private(set) Money $amount,
        public private(set) Money $refunded,
        public private(set) PaymentStatus $status,
        public private(set) ?PaymentMethod $method = null,
        public private(set) ?CardBrand $cardBrand = null,
        public private(set) ?string $cardLast4 = null,
        public private(set) ?string $intentId = null,
        public private(set) int $attempts = 0,
        public private(set) ?\DateTimeImmutable $nextAttemptAt = null,
        public private(set) ?string $failureCode = null,
        public private(set) ?string $failureMessage = null,
        public private(set) ?PixCode $pix = null,
        public private(set) ?\DateTimeImmutable $paidAt = null,
        public private(set) ?int $sponsorshipPaymentId = null,
    ) {}

    public static function forFeeCharge(string $publicId, int $auctioneerId, int $feeChargeId, ?int $auctionId, string $auctionName, string $description, Money $amount, \DateTimeImmutable $now): self
    {
        return new self(null, $publicId, $auctioneerId, PaymentKind::AuctionFee, $feeChargeId, $auctionId, $auctionName, $description, null, $now, $amount, Money::zero(), PaymentStatus::Pending);
    }

    /** `planKey` é o plano escolhido, aplicado quando a cobrança for paga (cartão com 3DS ou Pix). */
    public static function forSponsorship(string $publicId, int $auctioneerId, int $auctionId, string $auctionName, string $description, Money $amount, string $planKey, \DateTimeImmutable $now): self
    {
        return new self(null, $publicId, $auctioneerId, PaymentKind::Sponsorship, null, $auctionId, $auctionName, $description, $planKey, $now, $amount, Money::zero(), PaymentStatus::Pending);
    }

    /**
     * Resultado de uma cobrança no cartão. `automatic` (a cobrança do fim do lote e as novas
     * tentativas) conta para a regra de tentativas (D-78); o pagamento feito pelo leiloeiro na tela não.
     */
    public function cardAttempted(ChargeOutcome $outcome, CreditCard $card, bool $automatic, \DateTimeImmutable $now): void
    {
        $this->assertOpen();
        $this->intentId = $outcome->intentId;
        $this->method = PaymentMethod::Card;
        $this->cardBrand = $card->brand;
        $this->cardLast4 = $card->last4;
        $this->pix = null;
        if ($automatic) {
            $this->attempts++;
        }
        if ($outcome->paid) {
            $this->markPaid($now);

            return;
        }
        $this->fail($outcome->failureCode, $outcome->failureMessage ?? 'O banco recusou a cobrança.', $automatic, $now);
    }

    /** Tentativa automática sem cartão válido (cartão antigo, sem cadastro no gateway). */
    public function cardMissing(\DateTimeImmutable $now): void
    {
        $this->assertOpen();
        $this->attempts++;
        $this->fail('card_missing', 'Cadastre um cartão de crédito em Configurações → Pagamento ou pague com Pix.', true, $now);
    }

    public function pixIssued(string $intentId, PixCode $pix): void
    {
        $this->assertOpen();
        $this->intentId = $intentId;
        $this->method = PaymentMethod::Pix;
        $this->status = PaymentStatus::AwaitingPix;
        $this->pix = $pix;
    }

    public function pixExpired(): void
    {
        if ($this->status !== PaymentStatus::AwaitingPix) {
            return;
        }
        $this->pix = null;
        if ($this->kind === PaymentKind::Sponsorship) {
            $this->status = PaymentStatus::Canceled;

            return;
        }
        $this->status = PaymentStatus::Failed;
        $this->failureCode = 'pix_expired';
        $this->failureMessage = 'O Pix venceu sem pagamento.';
    }

    /** Confirmação do gateway (webhook). Devolve falso se já estava paga: o aviso chega repetido. */
    public function confirmPaid(PaymentMethod $method, ?CardBrand $brand, ?string $last4, \DateTimeImmutable $now): bool
    {
        if ($this->status === PaymentStatus::Paid) {
            return false;
        }
        $this->method = $method;
        if ($method === PaymentMethod::Card) {
            $this->cardBrand = $brand ?? $this->cardBrand;
            $this->cardLast4 = $last4 ?? $this->cardLast4;
        }
        $this->markPaid($now);

        return true;
    }

    /**
     * Estorna até `amount`, sem passar do que foi pago e ainda não estornado.
     * Devolve quanto foi estornado de fato (zero se não sobrou nada).
     */
    public function refund(Money $amount): Money
    {
        if ($this->status !== PaymentStatus::Paid) {
            throw new InvalidPayment('Só uma cobrança paga pode ser estornada.');
        }
        $cents = min($amount->cents, $this->amount->cents - $this->refunded->cents);
        $this->refunded = Money::fromCents($this->refunded->cents + $cents);

        return Money::fromCents($cents);
    }

    /** Desistência antes de pagar (D-79): a cobrança diminui; zerada, deixa de existir. */
    public function reduce(Money $by): void
    {
        $this->assertOpen();
        $this->amount = Money::fromCents(max(0, $this->amount->cents - $by->cents));
        if ($this->amount->cents === 0) {
            $this->status = PaymentStatus::Canceled;
            $this->nextAttemptAt = null;
            $this->pix = null;
        }
    }

    public function linkSponsorshipPayment(int $sponsorshipPaymentId): void
    {
        $this->sponsorshipPaymentId = $sponsorshipPaymentId;
    }

    /** Taxa recusada e não paga: bloqueia agendar e patrocinar (D-78). O patrocínio nunca bloqueia. */
    public function isOverdue(): bool
    {
        return $this->kind === PaymentKind::AuctionFee
            && in_array($this->status, [PaymentStatus::Failed, PaymentStatus::AwaitingPix], true);
    }

    /** Hora de cobrar no cartão: tentativa agendada que venceu, ou processamento esquecido. */
    public function isDueForAttempt(\DateTimeImmutable $now): bool
    {
        return match ($this->status) {
            PaymentStatus::Failed => $this->nextAttemptAt !== null && $this->nextAttemptAt <= $now,
            PaymentStatus::Pending => $this->createdAt->modify(self::STUCK_AFTER) <= $now,
            default => false,
        };
    }

    public function isFullyRefunded(): bool
    {
        return $this->refunded->cents > 0 && $this->refunded->cents >= $this->amount->cents;
    }

    private function markPaid(\DateTimeImmutable $now): void
    {
        $this->status = PaymentStatus::Paid;
        $this->paidAt = $now;
        $this->nextAttemptAt = null;
        $this->failureCode = null;
        $this->failureMessage = null;
        $this->pix = null;
    }

    private function fail(?string $code, string $message, bool $automatic, \DateTimeImmutable $now): void
    {
        $this->status = PaymentStatus::Failed;
        $this->failureCode = $code;
        $this->failureMessage = $message;
        if ($automatic) {
            $this->nextAttemptAt = RetryPolicy::nextAttemptAt($this->attempts, $now);
        }
    }

    private function assertOpen(): void
    {
        if (! $this->status->isOpen()) {
            throw new InvalidPayment("A cobrança {$this->publicId} não está em aberto.");
        }
    }
}
