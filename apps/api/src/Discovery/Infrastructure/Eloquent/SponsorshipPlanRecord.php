<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Infrastructure\Eloquent;

use DoleLeilao\Shared\Infrastructure\Eloquent\MicrosecondTimestamps;
use Illuminate\Database\Eloquent\Model;

/**
 * Plano de destaque (RF-S01). Tabela da plataforma, sem loja e sem tela: muda-se a linha no banco.
 *
 * @property int $id
 * @property string $key
 * @property string $name
 * @property int $price_cents
 * @property int $installments
 * @property int $position
 * @property bool $recommended
 * @property bool $active
 * @property int|null $max_active
 * @property array<mixed> $summary lista de textos (JSON editado à mão no banco: conferido ao ler)
 * @property array<mixed> $details lista de {title, body}
 */
final class SponsorshipPlanRecord extends Model
{
    use MicrosecondTimestamps;

    protected $table = 'sponsorship_plans';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'price_cents' => 'integer',
            'installments' => 'integer',
            'position' => 'integer',
            'recommended' => 'boolean',
            'active' => 'boolean',
            'max_active' => 'integer',
            'summary' => 'array',
            'details' => 'array',
        ];
    }
}
