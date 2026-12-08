<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\FeeExemptionRepository;
use DoleLeilao\Billing\Domain\FeeExemption;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Support\Facades\DB;

/** Tabela `fee_exemptions`. Lida fora do escopo da loja: a cobrança e o painel da equipe consultam. */
final class EloquentFeeExemptionRepository implements FeeExemptionRepository
{
    private const string FORMAT = 'Y-m-d H:i:s.u';

    public function periodsOf(int $auctioneerId): array
    {
        $utc = new \DateTimeZone('UTC');

        return array_values(DB::table('fee_exemptions')->where('auctioneer_id', $auctioneerId)->orderBy('starts_at')
            ->get(['starts_at', 'ends_at'])
            ->map(static fn (object $r): FeeExemption => new FeeExemption(
                new \DateTimeImmutable(Scalar::string($r->starts_at), $utc),
                $r->ends_at === null ? null : new \DateTimeImmutable(Scalar::string($r->ends_at), $utc),
            ))->all());
    }

    public function open(int $auctioneerId, \DateTimeImmutable $at, ?string $reason, ?int $grantedBy): void
    {
        DB::table('fee_exemptions')->insert([
            'auctioneer_id' => $auctioneerId,
            'starts_at' => $at->format(self::FORMAT),
            'reason' => $reason,
            'granted_by' => $grantedBy,
            'created_at' => $at->format(self::FORMAT),
            'updated_at' => $at->format(self::FORMAT),
        ]);
    }

    public function close(int $auctioneerId, \DateTimeImmutable $at): void
    {
        DB::table('fee_exemptions')->where('auctioneer_id', $auctioneerId)->whereNull('ends_at')
            ->update(['ends_at' => $at->format(self::FORMAT), 'updated_at' => $at->format(self::FORMAT)]);
    }
}
