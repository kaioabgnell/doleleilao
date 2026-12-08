<?php

declare(strict_types=1);

use DoleLeilao\Billing\Infrastructure\Eloquent\FeeChargeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Discovery\Infrastructure\EloquentDiscoverySource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;

/*
 * Página Ao vivo e destaques (D-67 a D-72, specs/11-pagina-ao-vivo.md): o que aparece (e o que nunca
 * aparece), a ordem com o patrocínio, as regras do patrocínio no painel, o débito do destaque no cartão,
 * a busca, "Procurados por você" e os cliques.
 */

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-12-05 12:00:00', new DateTimeZone('UTC')));
});

/** Loja no ar, com cartão, cadastrada com CPF (para várias lojas no mesmo teste). */
function discoveryStore(int $n, string $slug): array
{
    $auth = liveStore([
        'email' => "loja{$n}@exemplo.com",
        'document_type' => 'cpf',
        'document' => validCpf(900 + $n),
        'company_name' => 'Loja '.ucwords(str_replace('-', ' ', $slug)),
        'slug' => $slug,
    ]);
    withPaymentCard($auth);

    return $auth;
}

/**
 * Lote com um item por título; agendado, a não ser que `$schedule` seja falso.
 *
 * @param  list<string>  $titles
 * @return array<string, mixed>
 */
function discoveryLot(array $auth, string $name, string $startsAt, array $titles, array $extra = [], bool $schedule = true): array
{
    app('auth')->forgetGuards();
    $products = array_map(fn (string $t) => createProduct($auth, ['title' => $t, 'starting_price_cents' => 10000, 'increment_cents' => 100]), $titles);
    $auction = draftAuction($auth, $products, $startsAt, ['name' => $name, 'settings' => ['gap_s' => 10], ...$extra]);
    if ($schedule) {
        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
    }

    return $auction;
}

/** Inicia o lote na hora marcada e encerra cada item: vendido pelo valor de `$prices` ou sem lance. */
function runDiscoveryLot(array $auth, array $auction, string $startsAt, array $prices = []): void
{
    $buyer = $prices === [] ? null : eligibleBidder(1, (string) DB::table('auctioneers')->where('id', DB::table('auctions')->where('public_id', $auction['id'])->value('auctioneer_id'))->value('slug'));
    test()->travelTo((new DateTimeImmutable($startsAt))->setTimezone(new DateTimeZone('UTC')));
    tick();
    foreach ($auction['items'] as $i => $item) {
        tick();
        if (isset($prices[$i]) && $buyer !== null) {
            bid($buyer['token'], $item['id'], $prices[$i])->assertCreated();
        }
        as_($auth['token'])->postJson("/api/v1/auctioneer/items/{$item['id']}/close")->assertOk();
        test()->travel(11)->seconds();
    }
    tick();
}

/** @return list<string> */
function auctionNames(array $list): array
{
    return array_map(static fn (array $a): string => $a['name'], $list);
}

function sponsorLot(array $auth, array $auction, string $plan): TestResponse
{
    return as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => $plan]);
}

/** @return list<array{0: string, 1: int, 2: string}> plano, valor e situação de cada débito, na ordem */
function sponsorshipPayments(): array
{
    return DB::table('sponsorship_payments')->orderBy('id')->get()
        ->map(fn ($p) => [$p->plan_key, (int) $p->amount, $p->status])->all();
}

describe('quem aparece na página (RF-V02)', function () {
    it('só lotes agendados e ao vivo, visíveis, de lojas no ar e com a página ligada', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        discoveryLot($ze, 'Noite dos Automáticos', '2026-12-07T20:00:00-03:00', ['Seiko 5 Sports'], ['market_category' => 'relogios']);
        discoveryLot($ze, 'Rascunho Secreto', '2026-12-08T20:00:00-03:00', ['Omega Rascunho'], schedule: false);
        $cancelled = discoveryLot($ze, 'Leilão Cancelado', '2026-12-09T20:00:00-03:00', ['Tissot Cancelado']);
        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$cancelled['id']}/cancel")->assertOk();

        $hidden = discoveryStore(2, 'loja-escondida');
        discoveryLot($hidden, 'Leilão Escondido', '2026-12-07T21:00:00-03:00', ['Rolex Escondido']);
        as_($hidden['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => false])->assertOk();

        $suspended = discoveryStore(3, 'loja-suspensa');
        discoveryLot($suspended, 'Leilão Suspenso', '2026-12-07T22:00:00-03:00', ['Rolex Suspenso']);
        DB::table('auctioneers')->where('slug', 'loja-suspensa')->update(['status' => 'suspended']);

        $onlyDraft = discoveryStore(4, 'so-rascunho');
        discoveryLot($onlyDraft, 'Só Rascunho', '2026-12-07T20:00:00-03:00', ['Relógio Rascunho'], schedule: false);
        EloquentDiscoverySource::forgetCache();

        $api = test()->withoutToken();
        expect(auctionNames($api->getJson('/api/v1/discovery/auctions?status=upcoming')->assertOk()->json('data')))->toBe(['Noite dos Automáticos'])
            ->and($api->getJson('/api/v1/discovery/auctions?status=live')->json('data'))->toBe([]);
        $api->getJson('/api/v1/discovery/summary')
            ->assertJsonPath('counts', ['live' => 0, 'today' => 0, 'week' => 1, 'total' => 1])
            ->assertJsonPath('categories', [['key' => 'relogios', 'name' => 'Relógios', 'count' => 1]])
            ->assertJsonPath('next.name', 'Noite dos Automáticos');
        expect($api->getJson('/api/v1/discovery/auctioneers')->json('data.*.slug'))->toBe(['relogios-do-ze']);

        foreach (['rolex', 'secreto', 'cancelado', 'escondido', 'suspenso', 'rascunho'] as $term) {
            $api->getJson('/api/v1/discovery/search?q='.$term)->assertExactJson(['items' => [], 'auctions' => [], 'auctioneers' => []]);
        }
        expect($api->getJson('/api/v1/discovery/search?q=seiko')->json('items.*.title'))->toBe(['Seiko 5 Sports']);
    });

    it('a categoria do lote filtra a página; sem escolha, o lote fica em Outros', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        discoveryLot($ze, 'Relógios', '2026-12-07T20:00:00-03:00', ['Seiko'], ['market_category' => 'relogios']);
        discoveryLot($ze, 'Variedades', '2026-12-08T20:00:00-03:00', ['Panela']);

        expect(auctionNames(test()->getJson('/api/v1/discovery/auctions?status=upcoming&category=relogios')->json('data')))->toBe(['Relógios'])
            ->and(auctionNames(test()->getJson('/api/v1/discovery/auctions?status=upcoming&category=outros')->json('data')))->toBe(['Variedades']);
        test()->getJson('/api/v1/discovery/auctions?status=upcoming&category=nao-existe')->assertUnprocessable();
    });

    it('a loja modelo e quem desliga a página ficam fora; ligar de novo volta na hora', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        discoveryLot($ze, 'Noite dos Automáticos', '2026-12-07T20:00:00-03:00', ['Seiko']);
        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => false])->assertOk()->assertJsonPath('listed_in_discovery', false);
        expect(test()->withoutToken()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('total'))->toBe(0);

        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => true])->assertOk();
        expect(test()->withoutToken()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('total'))->toBe(1);
    });

    it('"aovivo" e "ao-vivo" não podem ser endereço de loja', function () {
        test()->postJson('/api/v1/auctioneers', auctioneerPayload(['slug' => 'aovivo']))->assertUnprocessable()->assertJsonValidationErrors('slug');
        test()->postJson('/api/v1/auctioneers', auctioneerPayload(['slug' => 'ao-vivo']))->assertUnprocessable()->assertJsonValidationErrors('slug');
    });
});

describe('card e leiloeiro (RF-V05, RF-V06)', function () {
    it('o card traz o lote, a loja, o selo e o histórico; a cidade só com o interruptor ligado', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        discoveryLot($ze, 'Noite dos Automáticos', '2026-12-07T20:00:00-03:00', ['Seiko', 'Tissot']);

        $card = test()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('data.0');
        expect($card)->toMatchArray([
            'name' => 'Noite dos Automáticos',
            'slug' => 'noite-dos-automaticos',
            'status' => 'scheduled',
            'items_count' => 2,
            'current_position' => null,
            'sponsorship' => null,
            'category' => ['key' => 'outros', 'name' => 'Outros'],
        ])->and($card['cover']['url'])->toBeString()
            ->and($card['store'])->toMatchArray(['slug' => 'relogios-do-ze', 'verified' => false, 'auctions_held' => 0, 'items_sold' => 0, 'member_since' => '2026-12', 'city' => null]);

        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['show_city' => true])->assertUnprocessable()->assertJsonValidationErrors('show_city');
        DB::table('storefront_settings')->update(['address_city' => 'Curitiba', 'address_state' => 'PR']);
        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['show_city' => true])->assertOk()->assertJsonPath('city', 'Curitiba/PR');

        expect(test()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('data.0.store.city'))->toBe('Curitiba/PR');
    });

    it('verificado depois do primeiro item arrematado; uma desistência sozinha tira o selo', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Primeiro Leilão', '2026-12-05T20:00:00-03:00', ['Seiko', 'Tissot']);
        runDiscoveryLot($ze, $auction, '2026-12-05T20:00:00-03:00', [15000]);

        test()->getJson('/api/v1/discovery/auctioneers')
            ->assertJsonPath('data.0.slug', 'relogios-do-ze')
            ->assertJsonPath('data.0.verified', true)
            ->assertJsonPath('data.0.auctions_held', 1)
            ->assertJsonPath('data.0.items_sold', 1)
            ->assertJsonPath('data.0.live', false);

        DB::table('awards')->update(['status' => 'withdrawn']);
        EloquentDiscoverySource::forgetCache();
        test()->getJson('/api/v1/discovery/auctioneers')->assertJsonPath('data.0.verified', false)->assertJsonPath('data.0.items_sold', 0);
    });

    it('lista de leiloeiros: ao vivo, depois quem tem leilão marcado, depois por leilões realizados', function () {
        $later = discoveryStore(1, 'marcado-depois');
        discoveryLot($later, 'Depois', '2026-12-20T20:00:00-03:00', ['Seiko']);
        $soon = discoveryStore(2, 'marcado-antes');
        discoveryLot($soon, 'Antes', '2026-12-06T20:00:00-03:00', ['Tissot']);
        $live = discoveryStore(3, 'ao-vivo-agora');
        discoveryLot($live, 'Agora', '2026-12-05T10:00:00-03:00', ['Mido']);
        tick(); // 12:00 UTC = 09:00 em Brasília: ainda não começou
        $this->travelTo(new DateTimeImmutable('2026-12-05 13:00:01', new DateTimeZone('UTC')));
        tick();

        expect(test()->getJson('/api/v1/discovery/auctioneers')->json('data.*.slug'))->toBe(['ao-vivo-agora', 'marcado-antes', 'marcado-depois']);
        test()->getJson('/api/v1/discovery/auctions?status=live')->assertJsonPath('data.0.name', 'Agora')->assertJsonPath('data.0.current_position', 1);
    });
});

describe('ordem e destaque na página (RF-S07, RF-S10)', function () {
    it('Diamante no carrossel e primeiro no dia; Ouro logo depois; Prata não muda a posição', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $cedo = discoveryLot($ze, 'Cedo sem destaque', '2026-12-07T18:00:00-03:00', ['Relógio Cedo']);
        $prata = discoveryLot($ze, 'Prata', '2026-12-07T19:00:00-03:00', ['Relógio Prata']);
        $ouro = discoveryLot($ze, 'Ouro', '2026-12-07T21:00:00-03:00', ['Relógio Ouro']);
        $diamante = discoveryLot($ze, 'Diamante', '2026-12-07T22:00:00-03:00', ['Relógio Diamante']);
        discoveryLot($ze, 'Outro dia', '2026-12-06T22:00:00-03:00', ['Relógio Outro Dia']);
        sponsorLot($ze, $prata, 'silver')->assertOk();
        sponsorLot($ze, $ouro, 'gold')->assertOk();
        sponsorLot($ze, $diamante, 'diamond')->assertOk();

        $upcoming = test()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('data');
        expect(auctionNames($upcoming))->toBe(['Outro dia', 'Diamante', 'Ouro', 'Cedo sem destaque', 'Prata'])
            ->and(array_column($upcoming, 'sponsorship'))->toBe([null, 'diamond', 'gold', null, 'silver'])
            ->and(auctionNames(test()->getJson('/api/v1/discovery/sponsored')->json('data')))->toBe(['Diamante'])
            ->and(test()->getJson('/api/v1/discovery/search?q=relogio')->json('items.*.title'))->toBe(['Relógio Diamante', 'Relógio Ouro', 'Relógio Outro Dia', 'Relógio Cedo', 'Relógio Prata']);
        unset($cedo);
    });

    it('o destaque vale na hora em que é salvo e sai quando é removido', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);
        expect(test()->getJson('/api/v1/discovery/sponsored')->json('data'))->toBe([]);

        sponsorLot($ze, $auction, 'diamond')->assertOk();
        expect(auctionNames(test()->getJson('/api/v1/discovery/sponsored')->json('data')))->toBe(['Noite']);

        as_($ze['token'])->deleteJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship")->assertOk()->assertJsonPath('sponsorship', null);
        expect(test()->getJson('/api/v1/discovery/sponsored')->json('data'))->toBe([]);
    });

    it('o carrossel de patrocinados traz o total de Diamante e aceita um limite para o "Ver todos"', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        foreach (['Lote um', 'Lote dois', 'Lote três'] as $i => $name) {
            sponsorLot($ze, discoveryLot($ze, $name, '2026-12-0'.(7 + $i).'T20:00:00-03:00', ["Relógio {$name}"]), 'diamond')->assertOk();
        }

        test()->getJson('/api/v1/discovery/sponsored?limit=2')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('total', 3);
        test()->getJson('/api/v1/discovery/sponsored')->assertJsonCount(3, 'data')->assertJsonPath('total', 3);
        test()->getJson('/api/v1/discovery/sponsored?limit=61')->assertUnprocessable();
    });
});

describe('patrocínio no painel (RF-S01 a RF-S09)', function () {
    it('mostra os planos da tabela, com a parcela e o recomendado', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');

        $plans = as_($ze['token'])->getJson('/api/v1/auctioneer/sponsorship-plans')->assertOk()->assertJsonPath('listed_in_discovery', true)->json('data');
        expect(array_map(fn ($p) => [$p['key'], $p['name'], $p['price_cents'], $p['installments'], $p['installment_cents'], $p['recommended'], $p['sold_out']], $plans))->toBe([
            ['diamond', 'Diamante', 9990, 3, 3330, true, false],
            ['gold', 'Ouro', 5990, 3, 1997, false, false],
            ['silver', 'Prata', 2990, 3, 997, false, false],
        ])->and($plans[0]['summary'])->toHaveCount(4)
            ->and($plans[0]['details'][0])->toBe(['title' => 'Anúncios patrocinados', 'body' => 'Seu leilão entra no carrossel do topo da página, o primeiro que as pessoas veem. Só leilões Diamante aparecem nele.']);

        DB::table('sponsorship_plans')->where('key', 'silver')->update(['active' => false, 'price_cents' => 3990]);
        expect(as_($ze['token'])->getJson('/api/v1/auctioneer/sponsorship-plans')->json('data.*.key'))->toBe(['diamond', 'gold']);
    });

    it('rascunho e agendado: escolhe, troca e remove; o preço fica congelado', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko'], schedule: false);

        sponsorLot($ze, $auction, 'gold')->assertOk()->assertJsonPath('sponsorship.plan', 'gold')->assertJsonPath('sponsorship.price_cents', 5990);
        DB::table('sponsorship_plans')->where('key', 'gold')->update(['price_cents' => 7990]);
        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")
            ->assertJsonPath('sponsorship.plan_name', 'Ouro')
            ->assertJsonPath('sponsorship.price_cents', 5990)
            ->assertJsonPath('discovery', ['listed' => true, 'clicks' => ['sponsored' => 0, 'organic' => 0]]);

        expect(test()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('total'))->toBe(0); // rascunho: guarda o plano, não aparece
        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
        expect(test()->getJson('/api/v1/discovery/auctions?status=upcoming')->json('data.0.sponsorship'))->toBe('gold');

        sponsorLot($ze, $auction, 'silver')->assertOk()->assertJsonPath('sponsorship.price_cents', 2990);
        as_($ze['token'])->deleteJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship")->assertOk();
        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('sponsorship', null);
    });

    it('ao vivo: só sobe de plano e não remove; encerrado e cancelado travam', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-05T20:00:00-03:00', ['Seiko', 'Tissot']);
        sponsorLot($ze, $auction, 'gold')->assertOk();
        $this->travelTo(new DateTimeImmutable('2026-12-05 23:00:01', new DateTimeZone('UTC')));
        tick();

        sponsorLot($ze, $auction, 'silver')->assertUnprocessable()->assertJsonValidationErrors(['plan' => 'só dá para subir de plano']);
        as_($ze['token'])->deleteJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship")->assertUnprocessable()->assertJsonValidationErrors('plan');
        sponsorLot($ze, $auction, 'diamond')->assertOk()->assertJsonPath('sponsorship.price_cents', 9990);

        $cancelled = discoveryLot($ze, 'Cancelado', '2026-12-09T20:00:00-03:00', ['Mido']);
        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$cancelled['id']}/cancel")->assertOk();
        sponsorLot($ze, $cancelled, 'gold')->assertUnprocessable()->assertJsonValidationErrors(['plan' => 'já terminou']);
    });

    it('com a página fora, não patrocina; com patrocínio ativo, a página não sai', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);
        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => false])->assertOk();
        sponsorLot($ze, $auction, 'gold')->assertUnprocessable()->assertJsonValidationErrors(['plan' => 'Mostrar minha página']);

        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => true])->assertOk();
        sponsorLot($ze, $auction, 'gold')->assertOk();
        as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => false])
            ->assertUnprocessable()->assertJsonValidationErrors('listed_in_discovery');
        as_($ze['token'])->getJson('/api/v1/auctioneer/storefront/discovery')->assertJsonPath('active_sponsorships', 1)->assertJsonPath('listed_in_discovery', true);
    });

    it('plano lotado aparece esgotado e é recusado (vagas de todas as lojas)', function () {
        DB::table('sponsorship_plans')->where('key', 'diamond')->update(['max_active' => 1]);
        $ze = discoveryStore(1, 'relogios-do-ze');
        $ana = discoveryStore(2, 'joias-da-ana');
        sponsorLot($ze, discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']), 'diamond')->assertOk();
        $other = discoveryLot($ana, 'Joias', '2026-12-08T20:00:00-03:00', ['Anel']);

        as_($ana['token'])->getJson('/api/v1/auctioneer/sponsorship-plans')->assertJsonPath('data.0.sold_out', true);
        sponsorLot($ana, $other, 'diamond')->assertUnprocessable()->assertJsonValidationErrors(['plan' => 'esgotado']);
        sponsorLot($ana, $other, 'gold')->assertOk();
    });

    it('cada loja só patrocina os próprios lotes', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $ana = discoveryStore(2, 'joias-da-ana');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);

        sponsorLot($ana, $auction, 'diamond')->assertNotFound();
        expect(DB::table('auction_sponsorships')->count())->toBe(0);
    });
});

describe('débito do destaque no cartão (RF-S08, D-73)', function () {
    it('sem cartão, recusa e pede o cartão; com cartão, debita na hora e mostra o cartão', function () {
        $ze = liveStore(['slug' => 'relogios-do-ze']);
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko'], schedule: false);

        as_($ze['token'])->getJson('/api/v1/auctioneer/sponsorship-plans')->assertJsonPath('card', null);
        sponsorLot($ze, $auction, 'gold')->assertUnprocessable()->assertJsonValidationErrors('payment_card');
        expect(DB::table('auction_sponsorships')->count())->toBe(0)->and(sponsorshipPayments())->toBe([]);

        withPaymentCard($ze);
        as_($ze['token'])->getJson('/api/v1/auctioneer/sponsorship-plans')->assertJsonPath('card', ['brand_label' => 'Visa', 'last4' => '4242']);
        sponsorLot($ze, $auction, 'gold')->assertOk()
            ->assertJsonPath('sponsorship.paid.amount_cents', 5990)
            ->assertJsonPath('sponsorship.paid.card', ['brand_label' => 'Visa', 'last4' => '4242']);
        expect(sponsorshipPayments())->toBe([['gold', 5990, 'charged']]);
        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('sponsorship.paid.amount_cents', 5990);
    });

    it('antes de começar: trocar estorna o anterior e cobra o novo inteiro; remover estorna', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);
        sponsorLot($ze, $auction, 'gold')->assertOk();

        sponsorLot($ze, $auction, 'silver')->assertOk()->assertJsonPath('sponsorship.paid.amount_cents', 2990);
        sponsorLot($ze, $auction, 'silver')->assertOk(); // mesmo plano: não cobra de novo
        expect(sponsorshipPayments())->toBe([['gold', 5990, 'refunded'], ['silver', 2990, 'charged']])
            ->and(fakeGateway()->refunds)->toHaveCount(1)
            ->and(fakeGateway()->refundedTotal())->toBe(5990);

        as_($ze['token'])->deleteJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship")->assertOk();
        expect(sponsorshipPayments())->toBe([['gold', 5990, 'refunded'], ['silver', 2990, 'refunded']])
            ->and(fakeGateway()->refundedTotal())->toBe(5990 + 2990)
            ->and(PaymentRecord::withoutGlobalScope('tenant')->pluck('refunded_amount')->all())->toBe([5990, 2990]);
    });

    it('ao vivo: subir de plano cobra só a diferença; o débito do lote fica só com as taxas', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite', '2026-12-05T20:00:00-03:00', ['Seiko', 'Tissot']);
        sponsorLot($ze, $auction, 'gold')->assertOk();
        $this->travelTo(new DateTimeImmutable('2026-12-05 23:00:01', new DateTimeZone('UTC')));
        tick();

        sponsorLot($ze, $auction, 'diamond')->assertOk()->assertJsonPath('sponsorship.paid.amount_cents', 9990);
        expect(sponsorshipPayments())->toBe([['gold', 5990, 'charged'], ['diamond', 4000, 'charged']]);

        runDiscoveryLot($ze, $auction, '2026-12-05T20:00:00-03:00', [10000, 20000]);
        expect(FeeChargeRecord::withoutGlobalScope('tenant')->sole()->amount)->toBe(750 + 1200)
            ->and(sponsorshipPayments())->toBe([['gold', 5990, 'charged'], ['diamond', 4000, 'charged']]);
    });

    it('cancelar o lote ou excluir o rascunho estorna; o débito guarda o nome do lote', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $cancelled = discoveryLot($ze, 'Cancelado', '2026-12-09T20:00:00-03:00', ['Mido']);
        sponsorLot($ze, $cancelled, 'diamond')->assertOk();
        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$cancelled['id']}/cancel")->assertOk();

        $draft = discoveryLot($ze, 'Rascunho', '2026-12-10T20:00:00-03:00', ['Orient'], schedule: false);
        sponsorLot($ze, $draft, 'silver')->assertOk();
        as_($ze['token'])->deleteJson("/api/v1/auctioneer/auctions/{$draft['id']}")->assertSuccessful();

        expect(sponsorshipPayments())->toBe([['diamond', 9990, 'refunded'], ['silver', 2990, 'refunded']])
            ->and(DB::table('sponsorship_payments')->where('plan_key', 'silver')->first())
            ->auction_id->toBeNull()->auction_name->toBe('Rascunho');
    });
});

describe('patrocínio recusado, Pix e confirmação do banco (D-77)', function () {
    it('cartão recusado: não grava o plano e devolve a cobrança para tentar com Pix; pago o Pix, o plano vale', function () {
        $ze = liveStore(['slug' => 'relogios-do-ze']);
        withPaymentCard($ze, 'seti_declined_charge');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);

        $declined = sponsorLot($ze, $auction, 'gold')->assertUnprocessable()
            ->assertJsonPath('errors.payment_card.0', 'Saldo ou limite insuficiente no cartão.');
        expect(DB::table('auction_sponsorships')->count())->toBe(0)->and(sponsorshipPayments())->toBe([]);

        $pix = as_($ze['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", [
            'plan' => 'gold', 'method' => 'pix', 'payment_id' => $declined->json('payment_id'),
        ])->assertStatus(202)->assertJsonPath('sponsorship', null)->assertJsonPath('payment.status', 'awaiting_pix');
        expect($pix->json('payment.id'))->toBe($declined->json('payment_id'))
            ->and($pix->json('payment.pix.copy_paste'))->toBeString()
            ->and(fakeGateway()->intents)->toHaveCount(1);

        $intent = (string) PaymentRecord::withoutGlobalScope('tenant')->sole()->gateway_intent_id;
        fakeGateway()->payPix($intent);
        as_($ze['token'])->postJson('/api/v1/auctioneer/billing/payments/'.$pix->json('payment.id').'/refresh')
            ->assertOk()->assertJsonPath('payment.status', 'paid');

        expect(sponsorshipPayments())->toBe([['gold', 5990, 'charged']])
            ->and(DB::table('sponsorship_payments')->value('card_last4'))->toBeNull();
        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")
            ->assertJsonPath('sponsorship.plan', 'gold')
            ->assertJsonPath('sponsorship.paid.card', null);
    });

    it('o banco pede confirmação: o site confirma e salva de novo com a cobrança', function () {
        $ze = liveStore(['slug' => 'relogios-do-ze']);
        withPaymentCard($ze, 'seti_3ds');
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);

        $pending = sponsorLot($ze, $auction, 'diamond')->assertStatus(202);
        expect($pending->json('payment.requires_action.client_secret'))->toBeString();
        expect(DB::table('auction_sponsorships')->count())->toBe(0);

        $intent = (string) PaymentRecord::withoutGlobalScope('tenant')->sole()->gateway_intent_id;
        fakeGateway()->completeAuthentication($intent);
        as_($ze['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => 'diamond', 'payment_id' => $pending->json('payment.id')])
            ->assertOk()->assertJsonPath('sponsorship.paid.amount_cents', 9990);
        // O aviso do webhook depois não aplica de novo.
        stripeWebhook('payment_intent.succeeded', $intent)->assertOk();
        expect(sponsorshipPayments())->toBe([['diamond', 9990, 'charged']])
            ->and(fakeGateway()->refunds)->toBe([]);
    });

    it('Pix pago quando o plano já não pode valer é estornado', function () {
        $ze = liveStore(['slug' => 'relogios-do-ze']);
        withPaymentCard($ze);
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);
        $pix = as_($ze['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => 'gold', 'method' => 'pix'])->assertStatus(202);
        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/cancel")->assertOk();

        $intent = (string) PaymentRecord::withoutGlobalScope('tenant')->sole()->gateway_intent_id;
        fakeGateway()->payPix($intent);
        stripeWebhook('payment_intent.succeeded', $intent)->assertOk();

        expect(sponsorshipPayments())->toBe([])
            ->and(fakeGateway()->refundedTotal())->toBe(5990)
            ->and(PaymentRecord::withoutGlobalScope('tenant')->sole()->refunded_amount)->toBe(5990);
        expect($pix->json('payment.id'))->toBeString();
    });

    it('com taxa recusada em aberto, não deixa patrocinar', function () {
        $ze = liveStore(['slug' => 'relogios-do-ze']);
        withPaymentCard($ze);
        $auction = discoveryLot($ze, 'Noite', '2026-12-07T20:00:00-03:00', ['Seiko']);
        DB::table('payments')->insert([
            'public_id' => strtolower((string) Str::ulid()), 'auctioneer_id' => DB::table('auctioneers')->value('id'), 'kind' => 'auction_fee',
            'auction_name' => 'Antigo', 'description' => 'Taxa de 1 item vendido', 'amount' => 750, 'status' => 'failed',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        sponsorLot($ze, $auction, 'gold')->assertUnprocessable()->assertJsonValidationErrors('payment_overdue');
    });
});

describe('busca, "Procurados por você" e cliques', function () {
    it('sugestões: até 3 de cada grupo, a partir de 2 letras', function () {
        $ze = discoveryStore(1, 'casa-do-ze');
        discoveryLot($ze, 'Relógios de Coleção', '2026-12-07T20:00:00-03:00', ['Relógio A', 'Relógio B', 'Relógio C', 'Relógio D']);

        $suggest = test()->getJson('/api/v1/discovery/suggest?q=relo')->assertOk()->json();
        expect($suggest['items'])->toHaveCount(3)
            ->and(auctionNames($suggest['auctions']))->toBe(['Relógios de Coleção'])
            ->and($suggest['auctioneers'])->toBe([])
            ->and($suggest['items'][0])->toHaveKeys(['id', 'title', 'product_slug', 'thumb', 'auction'])
            ->and(test()->getJson('/api/v1/discovery/suggest?q=r')->json('items'))->toBe([])
            ->and(test()->getJson('/api/v1/discovery/search?q=loja casa')->json('auctioneers.*.slug'))->toBe(['casa-do-ze']);
    });

    it('lookup devolve só os leilões e produtos que ainda estão agendados ou ao vivo', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $auction = discoveryLot($ze, 'Noite dos Automáticos', '2026-12-07T20:00:00-03:00', ['Seiko 5 Sports']);
        $product = DB::table('products')->where('title', 'Seiko 5 Sports')->value('slug');

        $found = test()->postJson('/api/v1/discovery/lookup', ['refs' => [
            ['kind' => 'auction', 'store' => 'relogios-do-ze', 'id' => 'noite-dos-automaticos'],
            ['kind' => 'product', 'store' => 'relogios-do-ze', 'id' => $product],
            ['kind' => 'auction', 'store' => 'relogios-do-ze', 'id' => 'nao-existe'],
            ['kind' => 'product', 'store' => 'outra-loja', 'id' => $product],
        ]])->assertOk()->json('data');

        expect(array_map(fn ($f) => [$f['kind'], $f['id'], $f['title']], $found))->toBe([
            ['auction', 'noite-dos-automaticos', 'Noite dos Automáticos'],
            ['product', $product, 'Seiko 5 Sports'],
        ])->and($found[1]['auction']['slug'])->toBe('noite-dos-automaticos');

        as_($ze['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/cancel")->assertOk();
        expect(test()->withoutToken()->postJson('/api/v1/discovery/lookup', ['refs' => [['kind' => 'auction', 'store' => 'relogios-do-ze', 'id' => 'noite-dos-automaticos']]])->json('data'))->toBe([]);
    });

    it('cliques: 1 por visitante e leilão a cada 30 min, separados em patrocinados e orgânicos', function () {
        $ze = discoveryStore(1, 'relogios-do-ze');
        $plain = discoveryLot($ze, 'Sem destaque', '2026-12-07T20:00:00-03:00', ['Seiko']);
        $sponsored = discoveryLot($ze, 'Com destaque', '2026-12-08T20:00:00-03:00', ['Tissot']);
        sponsorLot($ze, $sponsored, 'gold')->assertOk();

        $click = fn (array $a, string $source, string $viewer) => test()->withoutToken()->postJson('/api/v1/discovery/clicks', ['auction' => $a['id'], 'source' => $source], ['X-Viewer-Key' => $viewer])->assertNoContent();
        $click($plain, 'organic', 'ana');
        $click($plain, 'organic', 'ana');
        $click($plain, 'sponsored', 'bia'); // sem patrocínio: conta como orgânico
        $click($sponsored, 'sponsored', 'ana');
        $this->travel(31)->minutes();
        $click($plain, 'organic', 'ana');

        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$plain['id']}")->assertJsonPath('discovery.clicks', ['sponsored' => 0, 'organic' => 3]);
        as_($ze['token'])->getJson("/api/v1/auctioneer/auctions/{$sponsored['id']}")->assertJsonPath('discovery.clicks', ['sponsored' => 1, 'organic' => 0]);
    });
});

it('pede ao site para descartar o cache da página Ao vivo (tag aovivo) quando algo dela muda', function () {
    config(['doleleilao.revalidate_secret' => 'segredo']);
    Http::fake();
    $ze = discoveryStore(1, 'relogios-do-ze');
    Http::fake(); // zera o que o cadastro já pediu

    as_($ze['token'])->putJson('/api/v1/auctioneer/storefront/discovery', ['listed_in_discovery' => false])->assertOk();

    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/api/revalidate') && $request['tags'] === ['storefront:relogios-do-ze', 'aovivo']);
});
