<?php

declare(strict_types=1);

namespace App\Http\Payments;

use App\Http\Resources\AuctionItemResource;
use DoleLeilao\Auction\Infrastructure\Eloquent\AuctionRecord;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Infrastructure\Eloquent\AwardFeeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Billing\Infrastructure\EloquentPaymentRepository;
use Illuminate\Database\Eloquent\Builder;

/**
 * Histórico do que a plataforma cobrou de um leiloeiro (D-80): taxa dos itens vendidos e patrocínio.
 * Usado em Configurações → Cobranças do leiloeiro e no painel do dono (D-81). Para o leiloeiro,
 * tentativas de patrocínio recusadas ou com o Pix vencido não são cobranças e ficam fora; o dono vê tudo.
 */
final class PaymentHistory
{
    public const int PER_PAGE = 20;

    /** @var list<PaymentStatus> */
    public const array OPEN = [PaymentStatus::Pending, PaymentStatus::AwaitingPix, PaymentStatus::Failed];

    /** @return Builder<PaymentRecord> */
    public static function listed(int $auctioneerId, bool $everything = false): Builder
    {
        $query = PaymentRecord::withoutGlobalScope('tenant')->where('auctioneer_id', $auctioneerId);

        return $everything ? $query : $query
            ->where(fn (Builder $q) => $q->where('kind', PaymentKind::AuctionFee)
                ->orWhere(fn (Builder $q) => $q->where('kind', PaymentKind::Sponsorship)->where('status', PaymentStatus::Paid))
                ->orWhere(fn (Builder $q) => $q->where('kind', PaymentKind::Sponsorship)->where('status', PaymentStatus::AwaitingPix)));
    }

    /**
     * Uma página da lista, com o filtro `open|paid|refunded` (vazio = todas) e a contagem de cada aba.
     *
     * @return array{data: list<array<string, mixed>>, meta: array{page: int, last_page: int, total: int}, counts: array<string, int>}
     */
    public static function page(int $auctioneerId, string $status, bool $everything = false): array
    {
        $base = fn (): Builder => self::listed($auctioneerId, $everything);
        $page = self::filter($base(), $status)->orderByDesc('created_at')->orderByDesc('id')->paginate(self::PER_PAGE);
        $records = $page->getCollection();
        $auctions = self::auctionIds(array_values(array_unique(array_filter($records->map(static fn (PaymentRecord $r): ?int => $r->auction_id)->all()))));

        return [
            'data' => array_values($records->map(fn (PaymentRecord $r): array => self::present($r, $auctions))->all()),
            'meta' => ['page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
            'counts' => [
                'all' => $base()->count(),
                'open' => self::filter($base(), 'open')->count(),
                'paid' => self::filter($base(), 'paid')->count(),
                'refunded' => self::filter($base(), 'refunded')->count(),
            ],
        ];
    }

    /**
     * @param  Builder<PaymentRecord>  $query
     * @return Builder<PaymentRecord>
     */
    public static function filter(Builder $query, string $status): Builder
    {
        return match ($status) {
            'open' => $query->whereIn('status', self::OPEN),
            'paid' => $query->where('status', PaymentStatus::Paid)->whereColumn('refunded_amount', '<', 'amount'),
            'refunded' => $query->where('refunded_amount', '>', 0),
            default => $query,
        };
    }

    /**
     * @param  list<int>  $ids
     * @return array<int, string> id do lote → public_id (para o link; lote apagado fica sem)
     */
    public static function auctionIds(array $ids): array
    {
        /** @var array<int, string> */
        return $ids === [] ? [] : AuctionRecord::withoutGlobalScope('tenant')->whereIn('id', $ids)->pluck('public_id', 'id')->all();
    }

    /**
     * Detalhe: os itens da taxa (com a desistência estornada) ou o plano do patrocínio.
     *
     * @return array<string, mixed>
     */
    public static function detail(PaymentRecord $record): array
    {
        $body = self::present($record, self::auctionIds($record->auction_id === null ? [] : [$record->auction_id]));
        $fees = AwardFeeRecord::withoutGlobalScope('tenant')
            ->where('fee_charge_id', $record->fee_charge_id ?? 0)
            ->when($record->award_id !== null, fn (Builder $q) => $q->where('award_id', $record->award_id))
            ->orderBy('id')->get();
        $body['lines'] = array_values($fees->map(static fn (AwardFeeRecord $f): array => [
            'item_title' => $f->item_title,
            'base_cents' => $f->base_amount,
            'rate_bps' => $f->rate_bps,
            'fee_cents' => $f->fee_amount,
            'refunded' => $f->refunded_at !== null,
        ])->all());

        return $body;
    }

    /**
     * @param  array<int, string>  $auctions
     * @return array<string, mixed>
     */
    public static function present(PaymentRecord $r, array $auctions): array
    {
        $p = EloquentPaymentRepository::toDomain($r);
        $status = match (true) {
            $p->isFullyRefunded() => 'refunded',
            $p->refunded->cents > 0 => 'partially_refunded',
            default => $p->status->value,
        };

        return [
            'id' => $r->public_id,
            'kind' => $p->kind->value,
            'description' => $p->description,
            'auction' => [
                'id' => $r->auction_id === null ? null : ($auctions[$r->auction_id] ?? null),
                'name' => $p->auctionName,
            ],
            'amount_cents' => $p->amount->cents,
            'refunded_cents' => $p->refunded->cents,
            'status' => $status,
            'method' => $p->method?->value,
            'card' => $p->cardBrand === null ? null : ['brand_label' => $p->cardBrand->label(), 'last4' => $p->cardLast4],
            'failure_message' => $p->status === PaymentStatus::Failed ? $p->failureMessage : null,
            'next_attempt_at' => AuctionItemResource::iso($p->nextAttemptAt),
            'attempts' => $p->attempts,
            'can_pay' => $p->kind === PaymentKind::AuctionFee && $p->status->isOpen(),
            'pix' => $p->status === PaymentStatus::AwaitingPix && $p->pix !== null ? [
                'copy_paste' => $p->pix->copyPaste,
                'image_url' => $p->pix->imageUrl,
                'instructions_url' => $p->pix->instructionsUrl,
                'expires_at' => AuctionItemResource::iso($p->pix->expiresAt),
            ] : null,
            'paid_at' => AuctionItemResource::iso($p->paidAt),
            'created_at' => AuctionItemResource::iso($p->createdAt),
        ];
    }
}
