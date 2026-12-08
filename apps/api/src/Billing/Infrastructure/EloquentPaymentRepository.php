<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\PaymentRepository;
use DoleLeilao\Billing\Domain\FeeChargeStatus;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Domain\PixCode;
use DoleLeilao\Billing\Infrastructure\Eloquent\FeeChargeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Shared\Domain\Money;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/** Tabela `payments`, sempre sem a loja atual: roda na fila, no agendador e no webhook. */
final class EloquentPaymentRepository implements PaymentRepository
{
    public function nextPublicId(): string
    {
        return strtolower((string) Str::ulid());
    }

    public function save(Payment $payment, ?int $awardId = null): void
    {
        $values = [
            'auctioneer_id' => $payment->auctioneerId,
            'kind' => $payment->kind,
            'fee_charge_id' => $payment->feeChargeId,
            'sponsorship_payment_id' => $payment->sponsorshipPaymentId,
            'auction_id' => $payment->auctionId,
            'auction_name' => mb_substr($payment->auctionName, 0, 80),
            'description' => mb_substr($payment->description, 0, 120),
            'plan_key' => $payment->planKey,
            'amount' => $payment->amount->cents,
            'refunded_amount' => $payment->refunded->cents,
            'status' => $payment->status,
            'method' => $payment->method,
            'card_brand' => $payment->cardBrand,
            'card_last4' => $payment->cardLast4,
            'gateway_intent_id' => $payment->intentId,
            'attempts' => $payment->attempts,
            'next_attempt_at' => $payment->nextAttemptAt,
            'failure_code' => $payment->failureCode === null ? null : mb_substr($payment->failureCode, 0, 40),
            'failure_message' => $payment->failureMessage === null ? null : mb_substr($payment->failureMessage, 0, 255),
            'pix_copy_paste' => $payment->pix?->copyPaste,
            'pix_image_url' => $payment->pix?->imageUrl,
            'pix_instructions_url' => $payment->pix?->instructionsUrl,
            'pix_expires_at' => $payment->pix?->expiresAt,
            'paid_at' => $payment->paidAt,
        ];
        $record = self::query()->firstWhere('public_id', $payment->publicId);
        if ($record === null) {
            self::query()->create([...$values, 'public_id' => $payment->publicId, 'award_id' => $awardId, 'created_at' => $payment->createdAt]);
        } else {
            $record->update($values);
        }

        $this->syncFeeCharge($payment);
    }

    public function find(string $publicId): ?Payment
    {
        $record = self::query()->firstWhere('public_id', $publicId);

        return $record === null ? null : self::toDomain($record);
    }

    public function lock(string $publicId): ?Payment
    {
        $record = self::query()->where('public_id', $publicId)->lockForUpdate()->first();

        return $record === null ? null : self::toDomain($record);
    }

    public function findByIntent(string $intentId): ?Payment
    {
        $record = self::query()->firstWhere('gateway_intent_id', $intentId);

        return $record === null ? null : self::toDomain($record);
    }

    public function forFeeCharge(int $feeChargeId): ?Payment
    {
        $record = self::query()->where('fee_charge_id', $feeChargeId)->whereNull('award_id')->orderBy('id')->first();

        return $record === null ? null : self::toDomain($record);
    }

    public function forSponsorshipPayment(int $sponsorshipPaymentId): ?Payment
    {
        $record = self::query()->firstWhere('sponsorship_payment_id', $sponsorshipPaymentId);

        return $record === null ? null : self::toDomain($record);
    }

    public function forAward(int $awardId): ?Payment
    {
        $record = self::query()->where('award_id', $awardId)
            ->where('status', '!=', PaymentStatus::Canceled)
            ->whereColumn('refunded_amount', '<', 'amount')
            ->orderByDesc('id')
            ->first();

        return $record === null ? null : self::toDomain($record);
    }

    public function dueForAttempt(\DateTimeImmutable $now, int $limit = 100): array
    {
        return array_values(self::query()
            ->where(fn (Builder $q) => $q
                ->where(fn (Builder $q) => $q->where('status', PaymentStatus::Failed)->whereNotNull('next_attempt_at')->where('next_attempt_at', '<=', $now))
                ->orWhere(fn (Builder $q) => $q->where('status', PaymentStatus::Pending)->where('kind', PaymentKind::AuctionFee)->where('created_at', '<=', $now->modify('-10 minutes'))))
            ->orderBy('id')
            ->limit($limit)
            ->pluck('public_id')
            ->map(static fn (mixed $id): string => Scalar::string($id))
            ->all());
    }

    public function failedFor(int $auctioneerId): array
    {
        return array_values(self::query()
            ->where('auctioneer_id', $auctioneerId)
            ->where('kind', PaymentKind::AuctionFee)
            ->whereIn('status', [PaymentStatus::Failed, PaymentStatus::AwaitingPix])
            ->pluck('public_id')
            ->map(static fn (mixed $id): string => Scalar::string($id))
            ->all());
    }

    public function hasOverdue(int $auctioneerId): bool
    {
        return self::query()
            ->where('auctioneer_id', $auctioneerId)
            ->where('kind', PaymentKind::AuctionFee)
            ->whereIn('status', [PaymentStatus::Failed, PaymentStatus::AwaitingPix])
            ->exists();
    }

    /** O débito do lote (`fee_charges`) acompanha a cobrança da taxa. */
    private function syncFeeCharge(Payment $payment): void
    {
        if ($payment->feeChargeId === null || $payment->kind !== PaymentKind::AuctionFee) {
            return;
        }
        $status = match ($payment->status) {
            PaymentStatus::Paid => FeeChargeStatus::Paid,
            PaymentStatus::Failed => FeeChargeStatus::Failed,
            default => FeeChargeStatus::Pending,
        };
        $charge = FeeChargeRecord::withoutGlobalScope('tenant')->find($payment->feeChargeId);
        // A cobrança de um item com a desistência desfeita não muda o débito do lote já pago.
        if ($charge === null || ($charge->status === FeeChargeStatus::Paid && $status !== FeeChargeStatus::Paid)) {
            return;
        }
        $charge->update([
            'status' => $status,
            'card_brand' => $payment->cardBrand ?? $charge->card_brand,
            'card_last4' => $payment->cardLast4 ?? $charge->card_last4,
            'charged_at' => $payment->paidAt ?? $charge->charged_at,
        ]);
    }

    /** @return Builder<PaymentRecord> */
    private static function query(): Builder
    {
        return PaymentRecord::withoutGlobalScope('tenant');
    }

    public static function toDomain(PaymentRecord $r): Payment
    {
        $pix = $r->pix_copy_paste === null || $r->pix_expires_at === null ? null
            : new PixCode($r->pix_copy_paste, (string) $r->pix_image_url, $r->pix_instructions_url, $r->pix_expires_at);

        return new Payment(
            id: $r->id,
            publicId: $r->public_id,
            auctioneerId: $r->auctioneer_id,
            kind: $r->kind,
            feeChargeId: $r->fee_charge_id,
            auctionId: $r->auction_id,
            auctionName: $r->auction_name,
            description: $r->description,
            planKey: $r->plan_key,
            createdAt: $r->created_at,
            amount: Money::fromCents($r->amount),
            refunded: Money::fromCents($r->refunded_amount),
            status: $r->status,
            method: $r->method,
            cardBrand: $r->card_brand,
            cardLast4: $r->card_last4,
            intentId: $r->gateway_intent_id,
            attempts: $r->attempts,
            nextAttemptAt: $r->next_attempt_at,
            failureCode: $r->failure_code,
            failureMessage: $r->failure_message,
            pix: $pix,
            paidAt: $r->paid_at,
            sponsorshipPaymentId: $r->sponsorship_payment_id,
        );
    }
}
