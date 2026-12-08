<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\DiscoveryPresenter;
use DoleLeilao\Discovery\Application\DiscoveryAuction;
use DoleLeilao\Discovery\Application\DiscoveryAuctioneer;
use DoleLeilao\Discovery\Application\DiscoveryItem;
use DoleLeilao\Discovery\Application\ListDiscoveryAuctions;
use DoleLeilao\Discovery\Application\LookupSeen;
use DoleLeilao\Discovery\Application\RecordDiscoveryClick;
use DoleLeilao\Discovery\Application\SearchDiscovery;
use DoleLeilao\Shared\Domain\MarketCategory;
use DoleLeilao\Shared\Infrastructure\Scalar;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Página Ao vivo (D-67, specs/11-pagina-ao-vivo.md), pública e sem login. O site guarda as respostas
 * por 30 s (tag `aovivo`) e a API guarda o retrato dos lotes pelo mesmo tempo.
 */
final class DiscoveryController
{
    private const int AUCTIONS_PAGE = 20;

    private const int SPONSORED_MAX = 60;

    private const int AUCTIONEERS_PAGE = 24;

    public function __construct(private readonly ListDiscoveryAuctions $list) {}

    /** Contadores dos chips, categorias com leilão e o próximo leilão (para "nenhum ao vivo agora"). */
    public function summary(): JsonResponse
    {
        $summary = $this->list->summary();

        return response()->json([
            'counts' => ['live' => $summary['live'], 'today' => $summary['today'], 'week' => $summary['week'], 'total' => $summary['total']],
            'categories' => array_map(static fn (array $c): array => ['key' => $c['category']->value, 'name' => $c['category']->label(), 'count' => $c['count']], $summary['categories']),
            'next' => $summary['next'] === null ? null : DiscoveryPresenter::auction($summary['next']),
        ]);
    }

    /** "Anúncios patrocinados": só Diamante, em rodízio. `limit` até 60 (a página "Ver todos"); padrão 12. */
    public function sponsored(Request $request): JsonResponse
    {
        $request->validate([
            'category' => ['nullable', Rule::enum(MarketCategory::class)],
            'limit' => ['nullable', 'integer', 'min:1', 'max:'.self::SPONSORED_MAX],
        ]);
        $result = $this->list->sponsored($this->category($request), $request->integer('limit', 12));

        return response()->json(['data' => array_map(DiscoveryPresenter::auction(...), $result['data']), 'total' => $result['total']]);
    }

    /** "Ao vivo agora" (`status=live`) ou "Próximos leilões" (`status=upcoming`), 20 por vez. */
    public function auctions(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['required', 'in:live,upcoming'],
            'when' => ['nullable', 'in:today,week'],
            'category' => ['nullable', Rule::enum(MarketCategory::class)],
            'cursor' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:'.self::AUCTIONS_PAGE],
        ]);
        $offset = $request->integer('cursor');
        $limit = $request->integer('limit', self::AUCTIONS_PAGE);
        /** @var 'live'|'upcoming' $status */
        $status = $request->string('status')->value();
        /** @var 'today'|'week'|null $when */
        $when = $request->filled('when') ? $request->string('when')->value() : null;

        $page = $this->list->auctions($status, $when, $this->category($request), $offset, $limit);

        return response()->json([
            'data' => array_map(DiscoveryPresenter::auction(...), $page['data']),
            'total' => $page['total'],
            'next_cursor' => $offset + $limit < $page['total'] ? (string) ($offset + $limit) : null,
        ]);
    }

    /** Leiloeiros listados (RF-V14), 24 por vez. */
    public function auctioneers(Request $request): JsonResponse
    {
        $request->validate([
            'cursor' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:'.self::AUCTIONEERS_PAGE],
        ]);
        $offset = $request->integer('cursor');
        $limit = $request->integer('limit', self::AUCTIONEERS_PAGE);
        $page = $this->list->auctioneers($offset, $limit);

        return response()->json([
            'data' => array_map(DiscoveryPresenter::auctioneer(...), $page['data']),
            'total' => $page['total'],
            'next_cursor' => $offset + $limit < $page['total'] ? (string) ($offset + $limit) : null,
        ]);
    }

    /** Resultados da busca (RF-V08). */
    public function search(Request $request, SearchDiscovery $search): JsonResponse
    {
        $request->validate(['q' => ['required', 'string', 'max:80']]);

        return response()->json($this->results($search->search($request->string('q')->value())));
    }

    /** Sugestões enquanto digita (RF-V07): até 3 de cada grupo, a partir de 2 letras. */
    public function suggest(Request $request, SearchDiscovery $search): JsonResponse
    {
        $request->validate(['q' => ['required', 'string', 'max:80']]);

        return response()->json($this->results($search->search($request->string('q')->value(), 3, 3, 3)));
    }

    /** "Procurados por você" (T-45): quais dos leilões e produtos abertos no aparelho ainda estão ativos. */
    public function lookup(Request $request, LookupSeen $lookup): JsonResponse
    {
        $request->validate([
            'refs' => ['present', 'array', 'max:'.LookupSeen::MAX_REFS],
            'refs.*.kind' => ['required', 'in:auction,product'],
            'refs.*.store' => ['required', 'string', 'regex:/^[a-z0-9-]{1,60}$/'],
            'refs.*.id' => ['required', 'string', 'regex:/^[a-z0-9-]{1,140}$/'],
        ]);
        $refs = [];
        foreach ((array) $request->input('refs', []) as $ref) {
            $ref = (array) $ref;
            $refs[] = ['kind' => ($ref['kind'] ?? null) === 'product' ? 'product' : 'auction', 'store' => Scalar::string($ref['store'] ?? ''), 'id' => Scalar::string($ref['id'] ?? '')];
        }

        return response()->json(['data' => array_map(static fn (array $found): array => [
            'kind' => $found['ref']['kind'],
            'store' => $found['ref']['store'],
            'id' => $found['ref']['id'],
            'title' => $found['item'] !== null ? $found['item']->title : $found['auction']->name,
            'thumb' => $found['item'] !== null ? $found['item']->thumbUrl : $found['auction']->coverThumbUrl,
            'auction' => DiscoveryPresenter::auction($found['auction']),
        ], $lookup->handle($refs))]);
    }

    /** Clique num card (T-46), enviado por sendBeacon. Sem resposta útil: sempre 204. */
    public function click(Request $request, RecordDiscoveryClick $record): Response
    {
        $request->validate(['auction' => ['required', 'string', 'size:26'], 'source' => ['required', 'in:sponsored,organic']]);
        $viewer = 'v'.substr(hash('sha256', (string) $request->header('X-Viewer-Key', (string) $request->ip())), 0, 32);
        $record->handle($request->string('auction')->value(), $request->string('source')->value() === 'sponsored', $viewer);

        return response()->noContent();
    }

    private function category(Request $request): ?MarketCategory
    {
        return $request->filled('category') ? MarketCategory::from($request->string('category')->value()) : null;
    }

    /**
     * @param  array{items: list<DiscoveryItem>, auctions: list<DiscoveryAuction>, auctioneers: list<DiscoveryAuctioneer>}  $results
     * @return array<string, list<array<string, mixed>>>
     */
    private function results(array $results): array
    {
        return [
            'items' => array_map(DiscoveryPresenter::item(...), $results['items']),
            'auctions' => array_map(DiscoveryPresenter::auction(...), $results['auctions']),
            'auctioneers' => array_map(DiscoveryPresenter::auctioneer(...), $results['auctioneers']),
        ];
    }
}
