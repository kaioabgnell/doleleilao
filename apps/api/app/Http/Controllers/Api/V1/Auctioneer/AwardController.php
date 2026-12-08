<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\BidderFee;
use App\Http\Problem;
use App\Http\Resources\AuctionItemResource;
use DoleLeilao\Auction\Domain\AwardStatus;
use DoleLeilao\Auction\Domain\WinnerMessageTemplate;
use DoleLeilao\Auction\Infrastructure\Eloquent\AuctionRecord;
use DoleLeilao\Auction\Infrastructure\Eloquent\AwardRecord;
use DoleLeilao\Auction\Infrastructure\Eloquent\WinnerMessageRecord;
use DoleLeilao\Auction\Infrastructure\WinnerMessages;
use DoleLeilao\Billing\Application\AdjustFeeForWithdrawal;
use DoleLeilao\Catalog\Domain\ProductStatus;
use DoleLeilao\Catalog\Infrastructure\Eloquent\ProductPhotoRecord;
use DoleLeilao\Identity\Infrastructure\BidderBans;
use DoleLeilao\Identity\Infrastructure\BidderUser;
use DoleLeilao\Shared\Domain\Phone;
use DoleLeilao\Shared\Infrastructure\Media\MediaStorage;
use DoleLeilao\Shared\Infrastructure\Scalar;
use DoleLeilao\Storefront\Domain\StorefrontChanged;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Arrematações no painel (RF-E08, RF-G05, RF-G06): status, observações, mensagem ao vencedor
 * (e-mail + WhatsApp, D-25) e exportação CSV por lote.
 */
final class AwardController
{
    use ResolvesAuctioneerUser;

    /** Motivo gravado no bloqueio quando o leiloeiro bloqueia na desistência. */
    public const string WITHDRAWAL_BAN_REASON = 'Desistência da arrematação (não pagamento)';

    use ResolvesAuctioneerUser;

    public function __construct(private readonly WinnerMessages $messages, private readonly BidderFee $fees) {}

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'auction' => ['nullable', 'string', 'size:26'],
            'status' => ['nullable', 'string', 'in:'.implode(',', array_column(AwardStatus::cases(), 'value')).',open'],
            'q' => ['nullable', 'string', 'max:120'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:500'],
        ]);
        $awards = $this->query($request)->with(['bidder', 'item.auction', 'item.product.photos', 'messages'])->orderByDesc('awarded_at')
            ->limit($request->integer('limit', 500))->get();
        $banned = self::bannedAmong(array_values($awards->map(fn (AwardRecord $a): int => $a->bidder_id)->all()));

        return response()->json([
            'data' => $awards->map(fn (AwardRecord $a) => $this->present($a, $banned))->values(),
            'counts' => AwardRecord::query()
                ->when($request->filled('auction'), fn ($q) => $this->whereAuction($q, $request->string('auction')->value()))
                ->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
            'auctions' => AuctionRecord::query()->whereHas('items', fn ($q) => $q->whereIn('status', ['closed_sold']))
                ->orderByDesc('starts_at')->limit(100)->get(['public_id', 'name', 'starts_at'])
                ->map(fn (AuctionRecord $a) => ['id' => $a->public_id, 'name' => $a->name, 'starts_at' => AuctionItemResource::iso($a->starts_at)]),
            'statuses' => array_map(fn (AwardStatus $s) => ['value' => $s->value, 'label' => $s->label()], AwardStatus::cases()),
        ]);
    }

    /**
     * Status e observações. Desistência: o produto volta ao catálogo ("Disponível", pronto para outro
     * lote) e, com `ban`, o cliente é bloqueado na loja pelo não pagamento. Desfazer a desistência
     * devolve o produto a "Vendido", desde que ele ainda não esteja em outro lote.
     */
    public function update(Request $request, string $award, BidderBans $bans, AdjustFeeForWithdrawal $fees): JsonResponse
    {
        $request->validate([
            'status' => ['sometimes', 'string', 'in:'.implode(',', array_column(AwardStatus::cases(), 'value'))],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'ban' => ['sometimes', 'boolean'],
        ], [], ['notes' => 'as observações']);
        $record = $this->find($award);
        $before = $record->status;
        $after = $request->has('status') ? AwardStatus::from($request->string('status')->value()) : $before;

        $feeRefunded = null;
        $productChanged = DB::transaction(function () use ($record, $request, $before, $after, $fees, &$feeRefunded): bool {
            $changed = false;
            // A taxa do item acompanha a desistência (D-79): estornada ao marcar (até 30 dias depois do
            // leilão), cobrada de novo ao desfazer.
            if ($after !== $before && $after === AwardStatus::Withdrawn) {
                $changed = $this->releaseProduct($record);
                $feeRefunded = $fees->withdrawn($record->id);
            } elseif ($after !== $before && $before === AwardStatus::Withdrawn) {
                $changed = $this->reclaimProduct($record);
                $fees->reinstated($record->id);
            }
            $record->status = $after;
            if ($request->has('notes')) {
                $notes = $request->string('notes')->trim()->value();
                $record->notes = $notes === '' ? null : $notes;
            }
            $record->save();

            return $changed;
        });

        if ($after === AwardStatus::Withdrawn && $request->boolean('ban')) {
            $bans->ban($record->bidder, self::WITHDRAWAL_BAN_REASON, $this->currentUser($request)->id);
        }
        if ($productChanged) {
            event(new StorefrontChanged($record->auctioneer_id));
        }

        $body = $this->present($record->load(['bidder', 'item.auction', 'item.product.photos', 'messages']));
        // Só na resposta da desistência: a taxa da Dole Leilão deste item foi devolvida? (nulo: sem taxa)
        if ($feeRefunded !== null) {
            $body['platform_fee_refunded'] = $feeRefunded;
        }

        return response()->json($body);
    }

    /** Desistência: o produto vendido volta a "Disponível". Devolve se mudou. */
    private function releaseProduct(AwardRecord $award): bool
    {
        $product = $award->item->product;
        if ($product === null || $product->status !== ProductStatus::Sold) {
            return false;
        }
        $product->status = ProductStatus::Available;
        $product->save();

        return true;
    }

    /** Desfazer a desistência: o produto volta a "Vendido", se ainda não entrou em outro lote. */
    private function reclaimProduct(AwardRecord $award): bool
    {
        $product = $award->item->product;
        if ($product === null || $product->status === ProductStatus::Sold) {
            return false;
        }
        if ($product->status !== ProductStatus::Available) {
            abort(Problem::make(409, 'O produto já está em outro lote. Tire-o de lá antes de desfazer a desistência.'));
        }
        $product->status = ProductStatus::Sold;
        $product->save();

        return true;
    }

    /** Texto pronto (modelo da loja preenchido) para a tela de mensagem. */
    public function draft(string $award): JsonResponse
    {
        $record = $this->find($award);

        return response()->json(['body' => $this->messages->draft($record)]);
    }

    /** `channels`: email e/ou whatsapp. A resposta traz o link do WhatsApp com o texto pronto. */
    public function message(Request $request, string $award): JsonResponse
    {
        $request->validate(['body' => ['required', 'string', 'max:4000'], 'channels' => ['required', 'array'], 'channels.*' => ['string']], [], ['body' => 'a mensagem']);
        $record = $this->find($award);
        /** @var list<string> $channels */
        $channels = array_values(array_filter((array) $request->input('channels'), 'is_string'));
        $result = $this->messages->send($record, $request->string('body')->value(), $channels, $this->currentUser($request)->id);

        return response()->json([
            'message' => self::message_($result['message']),
            'whatsapp_url' => $result['whatsapp_url'],
        ], 201);
    }

    public function template(Request $request): JsonResponse
    {
        $auctioneerId = $this->currentUser($request)->auctioneer_id;

        return response()->json($this->templateBody($this->messages->template($auctioneerId)));
    }

    /** `template` nulo volta ao texto padrão. */
    public function saveTemplate(Request $request): JsonResponse
    {
        $request->validate(['template' => ['present', 'nullable', 'string', 'max:4000']]);
        $text = $request->input('template');
        $template = $this->messages->saveTemplate($this->currentUser($request)->auctioneer_id, is_string($text) ? $text : null);

        return response()->json($this->templateBody($template));
    }

    /** CSV para planilha (RF-G06): separador ";" e BOM para o Excel em português abrir certo. */
    public function export(Request $request): StreamedResponse
    {
        $request->validate(['auction' => ['nullable', 'string', 'size:26']]);
        $awards = $this->query($request)->with(['bidder', 'item.auction'])->orderBy('awarded_at')->get();
        $name = $request->filled('auction') ? ($awards->first()->item->auction->slug ?? 'lote') : 'todas';

        return response()->streamDownload(function () use ($awards): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Leilão', 'Data', 'Item', 'Posição', 'Comprador', 'Apelido', 'CPF', 'E-mail', 'Telefone', 'Valor (R$)', 'Taxa de quem arrematou (R$)', 'Total com a taxa (R$)', 'Status', 'Observações'], ';', '"', '');
            foreach ($awards as $a) {
                $fee = $this->fees->forAward($a->item->auction->settings, $a->amount, $a->awarded_at, $a->item->auction->auctioneer_id);
                fputcsv($out, [
                    $a->item->auction->name,
                    $a->awarded_at->setTimezone('America/Sao_Paulo')->format('d/m/Y H:i'),
                    $a->item->title,
                    $a->item->position,
                    $a->bidder->name,
                    $a->bidder->nickname,
                    $a->bidder->cpf()->formatted(),
                    $a->bidder->email,
                    Phone::fromString($a->bidder->phone)->formatted(),
                    number_format($a->amount / 100, 2, ',', '.'),
                    $fee === null ? '' : number_format($fee['fee_cents'] / 100, 2, ',', '.'),
                    number_format(($fee['total_cents'] ?? $a->amount) / 100, 2, ',', '.'),
                    $a->status->label(),
                    $a->notes ?? '',
                ], ';', '"', '');
            }
            fclose($out);
        }, "arrematacoes-{$name}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** @return Builder<AwardRecord> */
    private function query(Request $request): Builder
    {
        $status = $request->string('status')->value();

        return AwardRecord::query()
            ->when($request->filled('auction'), fn ($q) => $this->whereAuction($q, $request->string('auction')->value()))
            ->when($status === 'open', fn ($q) => $q->whereIn('status', [AwardStatus::AwaitingContact, AwardStatus::Negotiating, AwardStatus::Paid]))
            ->when($status !== '' && $status !== 'open', fn ($q) => $q->where('status', $status))
            ->when($request->filled('q'), function ($q) use ($request) {
                $term = '%'.addcslashes($request->string('q')->value(), '%_').'%';
                $q->where(fn ($w) => $w->whereHas('bidder', fn ($b) => $b->where('name', 'like', $term)->orWhere('nickname', 'like', $term))
                    ->orWhereHas('item', fn ($i) => $i->where('title', 'like', $term)));
            });
    }

    /** @param Builder<AwardRecord> $q */
    private function whereAuction(Builder $q, string $auction): void
    {
        $q->whereHas('item.auction', fn ($a) => $a->where('public_id', $auction));
    }

    private function find(string $publicId): AwardRecord
    {
        return AwardRecord::query()->where('public_id', $publicId)->with(['bidder', 'item.auction'])->firstOrFail();
    }

    /**
     * @param  list<int>|null  $banned  participantes bloqueados (a listagem busca de uma vez)
     * @return array<string, mixed>
     */
    private function present(AwardRecord $a, ?array $banned = null): array
    {
        $banned ??= self::bannedAmong([$a->bidder_id]);
        $photo = $a->item->product?->photos->first(fn (ProductPhotoRecord $p) => $p->status === 'ready');

        return [
            'id' => $a->public_id,
            'amount_cents' => $a->amount,
            // Taxa repassada a quem arrematou (% + valor + total); nulo se o leiloeiro assume (D-59).
            'fee' => $this->fees->forAward($a->item->auction->settings, $a->amount, $a->awarded_at, $a->item->auction->auctioneer_id),
            'awarded_at' => AuctionItemResource::iso($a->awarded_at),
            'status' => $a->status->value,
            'status_label' => $a->status->label(),
            'notes' => $a->notes,
            'item' => [
                'id' => $a->item->public_id,
                'title' => $a->item->title,
                'position' => $a->item->position,
                'thumb' => $photo === null ? null : app(MediaStorage::class)->url($photo->variants['thumb']['webp'] ?? null),
            ],
            'auction' => ['id' => $a->item->auction->public_id, 'name' => $a->item->auction->name, 'slug' => $a->item->auction->slug],
            'bidder' => [
                'id' => $a->bidder->public_id,
                'name' => $a->bidder->name,
                'nickname' => $a->bidder->nickname,
                'email' => $a->bidder->email,
                'phone' => Phone::fromString($a->bidder->phone)->formatted(),
                'cpf_masked' => $a->bidder->cpf()->masked(),
                'email_verified' => $a->bidder->hasVerifiedEmail(),
                'banned' => in_array($a->bidder_id, $banned, true),
            ],
            'runner_up' => $a->status === AwardStatus::Withdrawn ? self::runnerUp($a) : null,
            'messages' => $a->messages->map(fn (WinnerMessageRecord $m) => self::message_($m))->values(),
        ];
    }

    /**
     * Segundo colocado: quem deu o maior lance válido no item, fora o desistente (a quem oferecer o
     * item depois da desistência).
     *
     * @return array<string, mixed>|null
     */
    private static function runnerUp(AwardRecord $a): ?array
    {
        $bid = DB::table('bids')
            ->where('auction_item_id', $a->auction_item_id)
            ->whereNull('voided_at')
            ->where('bidder_id', '!=', $a->bidder_id)
            ->orderByDesc('amount')->orderByDesc('id')
            ->first(['bidder_id', 'amount', 'placed_at']);
        $bidder = $bid === null ? null : BidderUser::query()->whereKey(Scalar::int($bid->bidder_id))->first();
        if ($bid === null || $bidder === null) {
            return null;
        }
        $phone = Phone::fromString($bidder->phone);

        return [
            'id' => $bidder->public_id,
            'name' => $bidder->name,
            'nickname' => $bidder->nickname,
            'phone' => $phone->formatted(),
            'whatsapp_url' => 'https://wa.me/'.$phone->whatsappNumber(),
            'email' => $bidder->email,
            'amount_cents' => Scalar::int($bid->amount),
            'placed_at' => AuctionItemResource::iso(new \DateTimeImmutable(Scalar::string($bid->placed_at), new \DateTimeZone('UTC'))),
            'banned' => self::bannedAmong([$bidder->id]) !== [],
        ];
    }

    /**
     * @param  list<int>  $bidderIds
     * @return list<int>
     */
    private static function bannedAmong(array $bidderIds): array
    {
        return $bidderIds === [] ? [] : array_values(array_unique(Scalar::ints(
            DB::table('bans')->whereIn('bidder_id', $bidderIds)->whereNull('lifted_at')->pluck('bidder_id'),
        )));
    }

    /** @return array{id: string, body: string, channels: list<string>, sent_at: string|null} */
    public static function message_(WinnerMessageRecord $m): array
    {
        return ['id' => $m->public_id, 'body' => $m->body, 'channels' => $m->channels, 'sent_at' => AuctionItemResource::iso($m->sent_at)];
    }

    /** @return array<string, mixed> */
    private function templateBody(WinnerMessageTemplate $template): array
    {
        return [
            'template' => $template->text,
            'is_default' => $template->text === WinnerMessageTemplate::default()->text,
            'fields' => collect(WinnerMessageTemplate::FIELDS)->map(fn (string $label, string $key) => ['key' => $key, 'label' => $label])->values(),
        ];
    }
}
