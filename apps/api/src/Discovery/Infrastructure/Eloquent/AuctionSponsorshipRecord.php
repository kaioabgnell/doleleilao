<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure\Eloquent;

use DoleLeilao\Shared\Infrastructure\Eloquent\HasPublicId;
use DoleLeilao\Shared\Infrastructure\Eloquent\MicrosecondTimestamps;
use DoleLeilao\Shared\Infrastructure\Tenancy\BelongsToTenant;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Patrocínio de um lote (D-71): um por lote, com nome, preço e parcelas congelados.
 *
 * @property int $id
 * @property string $public_id
 * @property int $auctioneer_id
 * @property int $auction_id
 * @property string $plan_key
 * @property string $plan_name
 * @property int $price_cents
 * @property int $installments
 * @property Carbon $chosen_at
 */
final class AuctionSponsorshipRecord extends Model
{
    use BelongsToTenant;
    use HasPublicId;
    use MicrosecondTimestamps;

    protected $table = 'auction_sponsorships';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'price_cents' => 'integer',
            'installments' => 'integer',
            'chosen_at' => 'immutable_datetime',
        ];
    }
}
