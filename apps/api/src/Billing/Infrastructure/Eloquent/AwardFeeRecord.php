<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Eloquent;

use DoleLeilao\Shared\Infrastructure\Eloquent\MicrosecondTimestamps;
use DoleLeilao\Shared\Infrastructure\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Taxa de um item arrematado, com a faixa aplicada (cópia).
 *
 * @property int $id
 * @property int $auctioneer_id
 * @property int $fee_charge_id
 * @property int|null $award_id
 * @property string $item_title
 * @property int $base_amount
 * @property int $rate_bps
 * @property int $fee_amount
 * @property \DateTimeImmutable|null $refunded_at
 * @property-read FeeChargeRecord $charge
 */
final class AwardFeeRecord extends Model
{
    use BelongsToTenant;
    use MicrosecondTimestamps;

    protected $table = 'award_fees';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['base_amount' => 'integer', 'rate_bps' => 'integer', 'fee_amount' => 'integer', 'refunded_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<FeeChargeRecord, $this> */
    public function charge(): BelongsTo
    {
        return $this->belongsTo(FeeChargeRecord::class, 'fee_charge_id');
    }
}
