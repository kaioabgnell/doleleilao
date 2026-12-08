<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Infrastructure;

use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Platform\Domain\PlatformAction;
use DoleLeilao\Shared\Infrastructure\Scalar;
use DoleLeilao\Storefront\Domain\AuctioneerStatus;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Leitura do painel do dono (D-81), de todas as lojas: a lista de leiloeiros e o resumo de um
 * leiloeiro (quanto pagou à plataforma, leilões ao vivo e a realizar, histórico de ações). Os valores
 * pagos são os do modo da Stripe em uso, como no resto da cobrança.
 */
final class AuctioneerOverview
{
    public const int PER_PAGE = 20;

    /**
     * `status`: active | pending | banned | exempt (vazio = todos). `q`: nome, endereço ou e-mail.
     *
     * @return array{data: list<array<string, mixed>>, meta: array{page: int, last_page: int, total: int}, counts: array<string, int>}
     */
    public function list(string $q, string $status, int $page): array
    {
        $query = $this->filter(DB::table('auctioneers as a'), $status);
        $q = trim($q);
        if ($q !== '') {
            $like = '%'.addcslashes(mb_strtolower($q), '%_\\').'%';
            $query->where(fn (Builder $w) => $w->whereRaw('LOWER(a.display_name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(a.company_name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(a.slug) LIKE ?', [$like])
                ->orWhereExists(fn (Builder $e) => $e->selectRaw('1')->from('auctioneer_users as u')
                    ->whereColumn('u.auctioneer_id', 'a.id')->whereRaw('LOWER(u.email) LIKE ?', [$like])));
        }

        $total = (clone $query)->count();
        $lastPage = max(1, (int) ceil($total / self::PER_PAGE));
        $page = min(max(1, $page), $lastPage);
        $rows = $query
            ->select(['a.id', 'a.public_id', 'a.display_name', 'a.company_name', 'a.slug', 'a.status', 'a.created_at'])
            ->selectSub($this->ownerEmail(), 'owner_email')
            ->selectSub($this->auctionCount('live'), 'live_count')
            ->selectSub($this->auctionCount('scheduled'), 'scheduled_count')
            ->selectSub($this->paidTotal(), 'paid_cents')
            ->selectSub($this->openExemption(), 'exempt')
            ->orderByDesc('a.created_at')->orderByDesc('a.id')
            ->forPage($page, self::PER_PAGE)
            ->get();

        return [
            'data' => array_values($rows->map(fn (object $r): array => [
                'id' => Scalar::string($r->public_id),
                'display_name' => Scalar::string($r->display_name),
                'company_name' => Scalar::string($r->company_name),
                'slug' => Scalar::string($r->slug),
                'owner_email' => is_string($r->owner_email) ? $r->owner_email : null,
                'status' => self::status(Scalar::string($r->status)),
                'fee_exempt' => (bool) $r->exempt,
                'live_count' => Scalar::int($r->live_count),
                'scheduled_count' => Scalar::int($r->scheduled_count),
                'paid_cents' => Scalar::int($r->paid_cents ?? 0),
                'created_at' => self::iso($r->created_at),
            ])->all()),
            'meta' => ['page' => $page, 'last_page' => $lastPage, 'total' => $total],
            'counts' => [
                'all' => DB::table('auctioneers')->count(),
                'active' => $this->filter(DB::table('auctioneers as a'), 'active')->count(),
                'pending' => $this->filter(DB::table('auctioneers as a'), 'pending')->count(),
                'banned' => $this->filter(DB::table('auctioneers as a'), 'banned')->count(),
                'exempt' => $this->filter(DB::table('auctioneers as a'), 'exempt')->count(),
            ],
        ];
    }

    public function idOf(string $publicId): ?int
    {
        $id = DB::table('auctioneers')->where('public_id', $publicId)->value('id');

        return is_numeric($id) ? (int) $id : null;
    }

    /** @return array<string, mixed> */
    public function detail(int $auctioneerId): array
    {
        $a = DB::table('auctioneers')->where('id', $auctioneerId)->first() ?? throw new \LogicException('Leiloeiro não existe.');
        $owner = DB::table('auctioneer_users')->where('auctioneer_id', $auctioneerId)->where('role', 'owner')->first(['name', 'email', 'phone', 'email_verified_at']);
        $payments = fn (): Builder => DB::table('payments')->where('auctioneer_id', $auctioneerId)->where('gateway_mode', StripeSettings::currentMode());
        $sum = static fn (Builder $q, string $column): int => Scalar::int($q->selectRaw(match ($column) {
            'net' => 'CAST(COALESCE(SUM(amount - refunded_amount), 0) AS SIGNED) as total',
            'refunded' => 'CAST(COALESCE(SUM(refunded_amount), 0) AS SIGNED) as total',
            default => 'CAST(COALESCE(SUM(amount), 0) AS SIGNED) as total',
        })->value('total'));
        $exemption = DB::table('fee_exemptions')->where('auctioneer_id', $auctioneerId)->whereNull('ends_at')->orderByDesc('starts_at')->first(['starts_at', 'reason']);
        $counts = DB::table('auctions')->where('auctioneer_id', $auctioneerId)->groupBy('status')->selectRaw('status, count(*) as total')->pluck('total', 'status');

        return [
            'id' => Scalar::string($a->public_id),
            'display_name' => Scalar::string($a->display_name),
            'company_name' => Scalar::string($a->company_name),
            'slug' => Scalar::string($a->slug),
            'status' => self::status(Scalar::string($a->status)),
            'created_at' => self::iso($a->created_at),
            'owner' => $owner === null ? null : [
                'name' => Scalar::string($owner->name),
                'email' => Scalar::string($owner->email),
                'phone' => is_string($owner->phone) ? $owner->phone : null,
                'email_verified' => $owner->email_verified_at !== null,
            ],
            'fee_exemption' => $exemption === null ? null : [
                'since' => self::iso($exemption->starts_at),
                'reason' => is_string($exemption->reason) ? $exemption->reason : null,
            ],
            'summary' => [
                'paid_cents' => $sum($payments()->where('status', 'paid'), 'net'),
                'paid_fees_cents' => $sum($payments()->where('status', 'paid')->where('kind', 'auction_fee'), 'net'),
                'paid_sponsorships_cents' => $sum($payments()->where('status', 'paid')->where('kind', 'sponsorship'), 'net'),
                'refunded_cents' => $sum($payments(), 'refunded'),
                'open_cents' => $sum($payments()->where('kind', 'auction_fee')->whereIn('status', ['pending', 'awaiting_pix', 'failed']), 'amount'),
                'overdue_count' => $payments()->where('kind', 'auction_fee')->whereIn('status', ['failed', 'awaiting_pix'])->count(),
            ],
            'auctions' => [
                'live' => Scalar::int($counts['live'] ?? 0),
                'scheduled' => Scalar::int($counts['scheduled'] ?? 0),
                'draft' => Scalar::int($counts['draft'] ?? 0),
                'finished' => Scalar::int($counts['finished'] ?? 0),
                'cancelled' => Scalar::int($counts['cancelled'] ?? 0),
            ],
            'upcoming' => array_values(DB::table('auctions')->where('auctioneer_id', $auctioneerId)->whereIn('status', ['live', 'scheduled'])
                ->orderByRaw("status = 'live' desc")->orderBy('starts_at')
                ->select(['id', 'public_id', 'name', 'slug', 'status', 'starts_at'])
                ->selectSub(DB::table('auction_items as ai')->selectRaw('count(*)')->whereColumn('ai.auction_id', 'auctions.id'), 'items_count')
                ->get()
                ->map(fn (object $r): array => [
                    'id' => Scalar::string($r->public_id),
                    'name' => Scalar::string($r->name),
                    'url' => '/'.Scalar::string($a->slug).'/leilao/'.Scalar::string($r->slug),
                    'status' => Scalar::string($r->status),
                    'starts_at' => self::iso($r->starts_at),
                    'items_count' => Scalar::int($r->items_count),
                ])->all()),
            'actions' => array_values(DB::table('platform_actions as p')->leftJoin('platform_admins as ad', 'ad.id', '=', 'p.platform_admin_id')
                ->where('p.auctioneer_id', $auctioneerId)->orderByDesc('p.created_at')->orderByDesc('p.id')->limit(50)
                ->get(['p.action', 'p.reason', 'p.created_at', 'ad.name as admin_name'])
                ->map(fn (object $r): array => [
                    'action' => Scalar::string($r->action),
                    'label' => PlatformAction::from(Scalar::string($r->action))->label(),
                    'reason' => is_string($r->reason) ? $r->reason : null,
                    'admin' => is_string($r->admin_name) ? $r->admin_name : null,
                    'at' => self::iso($r->created_at),
                ])->all()),
        ];
    }

    private function filter(Builder $query, string $status): Builder
    {
        return match ($status) {
            'active' => $query->where('a.status', AuctioneerStatus::Active->value),
            'pending' => $query->where('a.status', AuctioneerStatus::Pending->value),
            'banned' => $query->where('a.status', AuctioneerStatus::Suspended->value),
            'exempt' => $query->whereExists(DB::table('fee_exemptions as fe')->selectRaw('1')->whereColumn('fe.auctioneer_id', 'a.id')->whereNull('fe.ends_at')),
            default => $query,
        };
    }

    private function ownerEmail(): Builder
    {
        return DB::table('auctioneer_users as u')->select('u.email')->whereColumn('u.auctioneer_id', 'a.id')->where('u.role', 'owner')->limit(1);
    }

    private function auctionCount(string $status): Builder
    {
        return DB::table('auctions as au')->selectRaw('count(*)')->whereColumn('au.auctioneer_id', 'a.id')->where('au.status', $status);
    }

    private function paidTotal(): Builder
    {
        return DB::table('payments as p')->selectRaw('CAST(COALESCE(SUM(p.amount - p.refunded_amount), 0) AS SIGNED)')
            ->whereColumn('p.auctioneer_id', 'a.id')->where('p.status', 'paid')->where('p.gateway_mode', StripeSettings::currentMode());
    }

    private function openExemption(): Builder
    {
        return DB::table('fee_exemptions as fe')->selectRaw('count(*) > 0')->whereColumn('fe.auctioneer_id', 'a.id')->whereNull('fe.ends_at');
    }

    /** O banimento usa o status `suspended` no banco; no painel ele se chama "banido". */
    private static function status(string $status): string
    {
        return $status === AuctioneerStatus::Suspended->value ? 'banned' : $status;
    }

    private static function iso(mixed $value): ?string
    {
        return is_string($value) ? Carbon::parse($value, 'UTC')->toIso8601ZuluString() : null;
    }
}
