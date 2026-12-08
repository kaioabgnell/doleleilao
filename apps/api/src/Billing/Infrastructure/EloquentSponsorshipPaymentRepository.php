<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\SponsorshipPaymentRepository;
use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\SponsorshipPayment;
use DoleLeilao\Billing\Domain\SponsorshipPaymentStatus;
use DoleLeilao\Shared\Domain\Money;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Tabela `sponsorship_payments`, sempre pelo lote informado (também roda fora de uma loja definida). */
final class EloquentSponsorshipPaymentRepository implements SponsorshipPaymentRepository
{
    public function activeFor(int $auctionId): array
    {
        return array_values(DB::table('sponsorship_payments')
            ->where('auction_id', $auctionId)
            ->where('status', SponsorshipPaymentStatus::Charged->value)
            ->orderBy('id')
            ->get()
            ->map(static fn (object $row): SponsorshipPayment => new SponsorshipPayment(
                Scalar::int($row->id),
                Scalar::int($row->auction_id),
                Scalar::int($row->auctioneer_id),
                Scalar::string($row->auction_name),
                Scalar::string($row->plan_key),
                Scalar::string($row->plan_name),
                Money::fromCents(Scalar::int($row->amount)),
                $row->card_brand === null ? null : CardBrand::from(Scalar::string($row->card_brand)),
                $row->card_last4 === null ? null : Scalar::string($row->card_last4),
                SponsorshipPaymentStatus::from(Scalar::string($row->status)),
                new \DateTimeImmutable(Scalar::string($row->charged_at), new \DateTimeZone('UTC')),
            ))
            ->all());
    }

    public function add(SponsorshipPayment $payment): int
    {
        return (int) DB::table('sponsorship_payments')->insertGetId([
            'public_id' => strtolower((string) Str::ulid()),
            'auctioneer_id' => $payment->auctioneerId,
            'auction_id' => $payment->auctionId,
            'auction_name' => $payment->auctionName,
            'plan_key' => $payment->planKey,
            'plan_name' => $payment->planName,
            'amount' => $payment->amount->cents,
            'card_brand' => $payment->cardBrand?->value,
            'card_last4' => $payment->cardLast4,
            'status' => $payment->status->value,
            'charged_at' => $payment->chargedAt->format('Y-m-d H:i:s.u'),
            'created_at' => $payment->chargedAt->format('Y-m-d H:i:s.u'),
            'updated_at' => $payment->chargedAt->format('Y-m-d H:i:s.u'),
        ]);
    }

    public function markRefunded(SponsorshipPayment $payment): void
    {
        if ($payment->id === null) {
            return;
        }
        $at = $payment->refundedAt?->format('Y-m-d H:i:s.u');
        DB::table('sponsorship_payments')->where('id', $payment->id)->update([
            'status' => $payment->status->value,
            'refunded_at' => $at,
            'updated_at' => $at,
        ]);
    }
}
