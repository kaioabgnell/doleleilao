<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Eloquent;

use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Shared\Infrastructure\Eloquent\HasPublicId;
use DoleLeilao\Shared\Infrastructure\Eloquent\MicrosecondTimestamps;
use DoleLeilao\Shared\Infrastructure\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Cobrança no gateway (D-77), listada no histórico de cobranças (D-80).
 *
 * @property int $id
 * @property string $public_id
 * @property int $auctioneer_id
 * @property string $gateway_mode test ou live (StripeSettings)
 * @property PaymentKind $kind
 * @property int|null $fee_charge_id
 * @property int|null $award_id
 * @property int|null $sponsorship_payment_id
 * @property int|null $auction_id
 * @property string $auction_name
 * @property string $description
 * @property string|null $plan_key
 * @property int $amount
 * @property int $refunded_amount
 * @property PaymentStatus $status
 * @property PaymentMethod|null $method
 * @property CardBrand|null $card_brand
 * @property string|null $card_last4
 * @property string|null $gateway_intent_id
 * @property int $attempts
 * @property \DateTimeImmutable|null $next_attempt_at
 * @property string|null $failure_code
 * @property string|null $failure_message
 * @property string|null $pix_copy_paste
 * @property string|null $pix_image_url
 * @property string|null $pix_instructions_url
 * @property \DateTimeImmutable|null $pix_expires_at
 * @property \DateTimeImmutable|null $paid_at
 * @property \DateTimeImmutable $created_at
 * @property-read FeeChargeRecord|null $feeCharge
 */
final class PaymentRecord extends Model
{
    use BelongsToTenant;
    use HasPublicId;
    use MicrosecondTimestamps;

    protected $table = 'payments';

    protected $guarded = ['id'];

    /**
     * Só as cobranças do modo da Stripe em uso (STRIPE_MODE): as de teste não aparecem, não bloqueiam
     * nem são cobradas de novo no modo real, e vice-versa. Toda cobrança nova nasce no modo em uso.
     */
    protected static function booted(): void
    {
        self::addGlobalScope('gateway_mode', static fn (Builder $q) => $q->where($q->qualifyColumn('gateway_mode'), StripeSettings::currentMode()));
        self::creating(static function (self $payment): void {
            $payment->gateway_mode = StripeSettings::currentMode();
        });
    }

    protected function casts(): array
    {
        return [
            'kind' => PaymentKind::class,
            'status' => PaymentStatus::class,
            'method' => PaymentMethod::class,
            'card_brand' => CardBrand::class,
            'amount' => 'integer',
            'refunded_amount' => 'integer',
            'attempts' => 'integer',
            'next_attempt_at' => 'immutable_datetime',
            'pix_expires_at' => 'immutable_datetime',
            'paid_at' => 'immutable_datetime',
            'created_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<FeeChargeRecord, $this> */
    public function feeCharge(): BelongsTo
    {
        return $this->belongsTo(FeeChargeRecord::class, 'fee_charge_id');
    }
}
