<?php

declare(strict_types=1);

use DoleLeilao\Billing\Infrastructure\Eloquent\FeeChargeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Identity\Infrastructure\AuctioneerUser;
use DoleLeilao\Identity\Infrastructure\BidderUser;
use DoleLeilao\Notification\Infrastructure\AuctionCancelledMail;
use DoleLeilao\Platform\Infrastructure\PlatformAdminUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\PersonalAccessToken;

/*
 * Painel do dono da plataforma (D-81): login da equipe Dole Leilão, lista e resumo dos leiloeiros,
 * banir e reativar (D-82) e a isenção da taxa por item arrematado (D-83).
 */

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-12-04 12:00:00', new DateTimeZone('UTC')));
});

/** Entra no painel do dono (cria a conta na primeira vez). A sessão vale 12 h: entre depois das viagens no tempo. */
function platformAdmin(): string
{
    PlatformAdminUser::query()->firstOrCreate(['email' => 'kaio.gomes@doleleilao.com.br'], ['name' => 'Kaio Gomes', 'password' => 'senha-do-dono-123']);
    app('auth')->forgetGuards();

    return (string) test()->withoutToken()->postJson('/api/v1/platform/sessions', [
        'email' => 'kaio.gomes@doleleilao.com.br',
        'password' => 'senha-do-dono-123',
    ])->assertOk()->json('token');
}

function auctioneerPublicId(array $auth): string
{
    return (string) DB::table('auctioneers')->where('id', $auth['user']->auctioneer_id)->value('public_id');
}

/**
 * Lote ao vivo: o primeiro item vendido para a Ana pelo valor inicial e o segundo em pregão.
 *
 * @return array{auth: array<string, mixed>, auction: array<string, mixed>, ana: array{token: string, id: string}, products: list<array<string, mixed>>}
 */
function liveAuctionWithSale(): array
{
    $auth = liveStore();
    withPaymentCard($auth);
    $p1 = createProduct($auth, ['title' => 'Rolex Datejust', 'starting_price_cents' => 80000, 'increment_cents' => 100]);
    $p2 = createProduct($auth, ['title' => 'Omega Speedmaster', 'starting_price_cents' => 50000, 'increment_cents' => 100]);
    $auction = draftAuction($auth, [$p1, $p2], '2026-12-05T20:00:00-03:00', ['settings' => ['gap_s' => 10]]);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
    $ana = eligibleBidder(1);

    test()->travelTo(new DateTimeImmutable('2026-12-05 23:00:00', new DateTimeZone('UTC')));
    tick();
    tick();
    bid($ana['token'], $auction['items'][0]['id'], 80000)->assertCreated();
    as_($auth['token'])->postJson("/api/v1/auctioneer/items/{$auction['items'][0]['id']}/close")->assertOk();
    test()->travel(11)->seconds();
    tick();

    return ['auth' => $auth, 'auction' => $auction, 'ana' => $ana, 'products' => [$p1, $p2]];
}

/** Lote do leiloeiro com um item vendido pelo valor inicial, do início ao fim. */
function runSoldAuction(array $auth, string $title, int $cents, string $startsAt): array
{
    app('auth')->forgetGuards();
    $product = createProduct($auth, ['title' => $title, 'starting_price_cents' => $cents, 'increment_cents' => 100]);
    $auction = draftAuction($auth, [$product], $startsAt, ['name' => "Lote {$title}", 'settings' => ['gap_s' => 10, 'fee_payer' => 'bidder']]);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
    $buyer = eligibleBidder(crc32($title) % 1000);

    test()->travelTo((new DateTimeImmutable($startsAt))->setTimezone(new DateTimeZone('UTC')));
    tick();
    tick();
    bid($buyer['token'], $auction['items'][0]['id'], $cents)->assertCreated();
    as_($auth['token'])->postJson("/api/v1/auctioneer/items/{$auction['items'][0]['id']}/close")->assertOk();
    test()->travel(11)->seconds();
    tick();
    as_($auth['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('status', 'finished');

    return ['auction' => $auction, 'buyer' => $buyer];
}

describe('acesso da equipe Dole Leilão', function () {
    it('entra com e-mail e senha e recusa a senha errada', function () {
        platformAdmin();

        test()->withoutToken()->postJson('/api/v1/platform/sessions', ['email' => 'kaio.gomes@doleleilao.com.br', 'password' => 'errada-123'])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', 'E-mail ou senha incorretos.');
        test()->withoutToken()->postJson('/api/v1/platform/sessions', ['email' => 'ninguem@doleleilao.com.br', 'password' => 'errada-123'])
            ->assertUnprocessable()->assertJsonPath('errors.email.0', 'E-mail ou senha incorretos.');
    });

    it('limita as tentativas de login', function () {
        platformAdmin();
        foreach (range(1, 4) as $_) {
            test()->withoutToken()->postJson('/api/v1/platform/sessions', ['email' => 'kaio.gomes@doleleilao.com.br', 'password' => 'errada-123'])->assertUnprocessable();
        }

        test()->withoutToken()->postJson('/api/v1/platform/sessions', ['email' => 'kaio.gomes@doleleilao.com.br', 'password' => 'errada-123'])->assertTooManyRequests();
    });

    it('a sessão do dono vale 12 horas e sai com o logout', function () {
        $token = platformAdmin();
        as_($token)->getJson('/api/v1/platform/me')->assertOk()->assertJsonPath('admin.email', 'kaio.gomes@doleleilao.com.br');

        as_($token)->deleteJson('/api/v1/platform/sessions/current')->assertNoContent();
        as_($token)->getJson('/api/v1/platform/me')->assertUnauthorized();
        expect(PersonalAccessToken::query()->count())->toBe(0);
    });

    it('token de leiloeiro ou de participante não abre o painel do dono, e o do dono não abre os outros', function () {
        $token = platformAdmin();
        $auth = liveStore();
        $bidder = eligibleBidder(1);

        as_($auth['token'])->getJson('/api/v1/platform/auctioneers')->assertForbidden();
        as_($bidder['token'])->getJson('/api/v1/platform/auctioneers')->assertForbidden();
        app('auth')->forgetGuards();
        test()->withoutToken()->getJson('/api/v1/platform/auctioneers')->assertUnauthorized();
        as_($token)->getJson('/api/v1/auctioneer/me')->assertForbidden();
        expect(as_($token)->getJson('/api/v1/bidders/me')->status())->toBeIn([401, 403]);
    });

    it('o comando cria a conta com senha aleatória e troca a senha com --reset', function () {
        $this->artisan('platform:admin', ['email' => 'Kaio.Gomes@doleleilao.com.br', '--name' => 'Kaio Gomes'])
            ->expectsOutputToContain('Conta criada.')
            ->assertSuccessful();
        $admin = PlatformAdminUser::query()->where('email', 'kaio.gomes@doleleilao.com.br')->firstOrFail();
        $hash = $admin->password;

        $this->artisan('platform:admin', ['email' => 'kaio.gomes@doleleilao.com.br'])->assertFailed();
        $this->artisan('platform:admin', ['email' => 'kaio.gomes@doleleilao.com.br', '--reset' => true])->assertSuccessful();
        expect($admin->refresh()->password)->not->toBe($hash)->and($admin->name)->toBe('Kaio Gomes');
    });
});

describe('leiloeiros', function () {
    it('lista todos os leiloeiros com status, leilões e o total pago, com busca e abas', function () {
        $token = platformAdmin();
        $silva = liveStore();
        registerAuctioneer([
            'email' => 'ze@exemplo.com', 'document_type' => 'cpf', 'document' => validCpf(901),
            'company_name' => 'Relógios do Zé', 'slug' => 'relogios-do-ze',
        ]);
        withPaymentCard($silva);
        $auction = draftAuction($silva, [createProduct($silva)], '2026-12-10T20:00:00-03:00');
        as_($silva['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();

        $list = as_($token)->getJson('/api/v1/platform/auctioneers')->assertOk();
        expect($list->json('meta.total'))->toBe(2)
            ->and($list->json('counts'))->toBe(['all' => 2, 'active' => 1, 'pending' => 1, 'banned' => 0, 'exempt' => 0]);
        $row = collect($list->json('data'))->firstWhere('slug', 'leiloes-silva');
        expect($row['status'])->toBe('active')
            ->and($row['owner_email'])->toBe('maria@leiloessilva.com.br')
            ->and($row['scheduled_count'])->toBe(1)
            ->and($row['live_count'])->toBe(0)
            ->and($row['fee_exempt'])->toBeFalse();

        expect(as_($token)->getJson('/api/v1/platform/auctioneers?q=ZE@EXEMPLO')->json('data.*.slug'))->toBe(['relogios-do-ze'])
            ->and(as_($token)->getJson('/api/v1/platform/auctioneers?status=pending')->json('data.*.slug'))->toBe(['relogios-do-ze']);
    });

    it('resume quanto o leiloeiro pagou, o que está em aberto e o histórico de cobranças', function () {
        $auth = liveStore();
        withPaymentCard($auth);
        runSoldAuction($auth, 'Rolex', 100000, '2026-12-05T20:00:00-03:00'); // 5% = R$ 50,00, paga
        $id = auctioneerPublicId($auth);
        $token = platformAdmin();

        $detail = as_($token)->getJson("/api/v1/platform/auctioneers/{$id}")->assertOk();
        expect($detail->json('auctioneer.summary'))->toBe([
            'paid_cents' => 5000,
            'paid_fees_cents' => 5000,
            'paid_sponsorships_cents' => 0,
            'refunded_cents' => 0,
            'open_cents' => 0,
            'overdue_count' => 0,
        ])->and($detail->json('auctioneer.auctions.finished'))->toBe(1)
            ->and($detail->json('auctioneer.owner.email'))->toBe('maria@leiloessilva.com.br');

        $payments = as_($token)->getJson("/api/v1/platform/auctioneers/{$id}/payments")->assertOk();
        expect($payments->json('data'))->toHaveCount(1)
            ->and($payments->json('data.0.status'))->toBe('paid')
            ->and($payments->json('data.0.amount_cents'))->toBe(5000);
        as_($token)->getJson("/api/v1/platform/auctioneers/{$id}/payments/{$payments->json('data.0.id')}")
            ->assertOk()->assertJsonPath('payment.lines.0.fee_cents', 5000);
        as_($token)->getJson('/api/v1/platform/auctioneers/01JNAOEXISTE00000000000000')->assertNotFound();
    });
});

describe('banir e reativar (D-82)', function () {
    it('cancela agendados e ao vivo, anula o que já foi arrematado, sem taxa nem estorno do patrocínio', function () {
        Notification::fake();
        $live = liveAuctionWithSale();
        $token = platformAdmin();
        $auth = $live['auth'];
        $later = draftAuction($auth, [createProduct($auth, ['title' => 'Seiko'])], '2026-12-20T20:00:00-03:00', ['name' => 'Semana que vem']);
        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$later['id']}/schedule")->assertOk();
        as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$later['id']}/sponsorship", ['plan' => 'gold'])->assertOk();
        $id = auctioneerPublicId($auth);

        as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/ban", ['reason' => ''])->assertUnprocessable();
        $ban = as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/ban", ['reason' => 'Lances combinados com parentes'])->assertOk();

        expect($ban->json('cancelled_auctions'))->toBe(2)
            ->and($ban->json('auctioneer.status'))->toBe('banned')
            ->and($ban->json('auctioneer.actions.0.label'))->toBe('Banido')
            ->and($ban->json('auctioneer.actions.0.reason'))->toBe('Lances combinados com parentes')
            ->and(DB::table('auctions')->where('auctioneer_id', $auth['user']->auctioneer_id)->pluck('status')->unique()->values()->all())->toBe(['cancelled'])
            ->and(DB::table('auction_items')->where('auction_id', DB::table('auctions')->where('public_id', $live['auction']['id'])->value('id'))->pluck('status')->all())->toBe(['closed_sold', 'skipped'])
            ->and(DB::table('products')->whereIn('public_id', array_column($live['products'], 'id'))->pluck('status')->unique()->values()->all())->toBe(['available'])
            ->and(FeeChargeRecord::withoutGlobalScope('tenant')->count())->toBe(0)
            ->and(PaymentRecord::withoutGlobalScope('tenant')->where('kind', 'sponsorship')->value('refunded_amount'))->toBe(0)
            ->and(DB::table('auction_audit_log')->where('action', 'auction_cancelled_by_platform')->count())->toBe(2);

        // O relógio não mexe mais no lote cancelado.
        test()->travel(5)->minutes();
        tick();
        expect(DB::table('auctions')->where('public_id', $live['auction']['id'])->value('status'))->toBe('cancelled');

        // A Ana tinha arrematado: recebe o e-mail, e a arrematação some das listas.
        Notification::assertSentTo(BidderUser::query()->where('public_id', $live['ana']['id'])->firstOrFail(), AuctionCancelledMail::class);

        // Loja e painel fora do ar, com o contato do suporte.
        test()->withoutToken()->getJson('/api/v1/storefronts/leiloes-silva/status')
            ->assertOk()->assertJsonPath('state', 'suspended')->assertJsonPath('support_email', 'suporte@doleleilao.com.br');
        test()->withoutToken()->getJson('/api/v1/storefronts/leiloes-silva')->assertNotFound();
        expect(PersonalAccessToken::query()->where('tokenable_type', AuctioneerUser::class)->count())->toBe(0);
        test()->withoutToken()->postJson('/api/v1/auctioneer/sessions', ['email' => 'maria@leiloessilva.com.br', 'password' => 'senha-forte-123'])
            ->assertForbidden()->assertJsonPath('detail', 'Esta conta está suspensa. Fale com a Dole Leilão: suporte@doleleilao.com.br.');

        as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/ban", ['reason' => 'De novo'])->assertUnprocessable();
    });

    it('reativa a loja e o painel, sem trazer os leilões de volta', function () {
        $live = liveAuctionWithSale();
        $token = platformAdmin();
        $id = auctioneerPublicId($live['auth']);
        as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/ban", ['reason' => 'Denúncia de golpe'])->assertOk();

        as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/reactivate")->assertOk()
            ->assertJsonPath('auctioneer.status', 'active')
            ->assertJsonPath('auctioneer.actions.0.label', 'Reativado');
        test()->withoutToken()->getJson('/api/v1/storefronts/leiloes-silva/status')->assertJsonPath('state', 'live');

        $login = test()->withoutToken()->postJson('/api/v1/auctioneer/sessions', ['email' => 'maria@leiloessilva.com.br', 'password' => 'senha-forte-123'])->assertOk();
        as_((string) $login->json('token'))->getJson("/api/v1/auctioneer/auctions/{$live['auction']['id']}")->assertJsonPath('status', 'cancelled');
        // A arrematação anulada não volta para as listas.
        as_((string) $login->json('token'))->getJson('/api/v1/auctioneer/awards')->assertOk()->assertJsonCount(0, 'data');
        as_($live['ana']['token'])->getJson('/api/v1/bidders/me/awards')->assertOk()->assertJsonCount(0, 'data');

        as_($token)->postJson("/api/v1/platform/auctioneers/{$id}/reactivate")->assertUnprocessable();
    });
});

describe('isenção de taxas (D-83)', function () {
    it('leilão encerrado com a isenção ligada não gera cobrança nem taxa para quem arrematou; desligada, volta a cobrar', function () {
        $token = platformAdmin();
        $auth = liveStore();
        withPaymentCard($auth);
        $id = auctioneerPublicId($auth);

        as_($token)->putJson("/api/v1/platform/auctioneers/{$id}/fee-exemption", ['exempt' => true, 'reason' => 'Parceiro de lançamento'])
            ->assertOk()
            ->assertJsonPath('auctioneer.fee_exemption.reason', 'Parceiro de lançamento')
            ->assertJsonPath('auctioneer.actions.0.label', 'Isenção de taxas ligada');
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('fee_exempt', true);

        $free = runSoldAuction($auth, 'Rolex', 100000, '2026-12-05T20:00:00-03:00');
        expect(FeeChargeRecord::withoutGlobalScope('tenant')->count())->toBe(0);
        $token = platformAdmin();
        // Lote com "quem arrematou paga a taxa": nada a repassar.
        as_($free['buyer']['token'])->getJson('/api/v1/bidders/me/awards')->assertJsonPath('data.0.fee', null);

        as_($token)->putJson("/api/v1/platform/auctioneers/{$id}/fee-exemption", ['exempt' => false])
            ->assertOk()->assertJsonPath('auctioneer.fee_exemption', null);
        runSoldAuction($auth, 'Omega', 100000, '2026-12-08T20:00:00-03:00');
        $token = platformAdmin();
        expect(FeeChargeRecord::withoutGlobalScope('tenant')->count())->toBe(1)
            ->and(as_($token)->getJson('/api/v1/platform/auctioneers?status=exempt')->json('meta.total'))->toBe(0);
    });

    it('isento agenda sem cartão, e o patrocínio continua cobrado', function () {
        $token = platformAdmin();
        $auth = liveStore();
        $draft = draftAuction($auth, [createProduct($auth)], '2026-12-10T20:00:00-03:00');
        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$draft['id']}/schedule")->assertUnprocessable();

        as_($token)->putJson('/api/v1/platform/auctioneers/'.auctioneerPublicId($auth).'/fee-exemption', ['exempt' => true])->assertOk();
        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$draft['id']}/schedule")->assertOk();
        as_($auth['token'])->getJson('/api/v1/auctioneer/onboarding')->assertOk();

        withPaymentCard($auth);
        as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$draft['id']}/sponsorship", ['plan' => 'silver'])->assertOk();
        expect(PaymentRecord::withoutGlobalScope('tenant')->where('kind', 'sponsorship')->value('status')?->value)->toBe('paid');
    });
});
