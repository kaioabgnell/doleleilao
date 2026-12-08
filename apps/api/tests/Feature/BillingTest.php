<?php

declare(strict_types=1);

use DoleLeilao\Billing\Application\ChargeAuctionFees;
use DoleLeilao\Billing\Infrastructure\Eloquent\AwardFeeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\FeeChargeRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentCardRecord;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Billing\Infrastructure\PaymentFailedMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;

/*
 * Cobrança (D-47, D-54, D-77 a D-80): cartão do leiloeiro cadastrado pela Stripe, cartão exigido para
 * agendar, "quem paga a taxa" no lote, a cobrança da taxa quando o lote termina, recusa com novas
 * tentativas e bloqueio, Pix avulso, desistência e o histórico de cobranças. Gateway falso (FakePaymentGateway).
 */

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-11-20 12:00:00', new DateTimeZone('UTC')));
});

/**
 * Lote com um item por valor, todos arrematados pela mesma pessoa pelo valor inicial.
 *
 * @param  list<int>  $prices  em centavos
 * @return array{auth: array<string, mixed>, auction: array<string, mixed>}
 */
function soldAuction(array $prices, string $startsAt, array $settings = [], string $card = 'seti_ok'): array
{
    $auth = liveStore();
    withPaymentCard($auth, $card);
    $products = [];
    foreach ($prices as $i => $cents) {
        $products[] = createProduct($auth, ['title' => 'Produto '.chr(65 + $i), 'starting_price_cents' => $cents, 'increment_cents' => 100]);
    }
    $auction = draftAuction($auth, $products, $startsAt, ['settings' => ['gap_s' => 10, ...$settings]]);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
    $ana = eligibleBidder(1);

    test()->travelTo((new DateTimeImmutable($startsAt))->setTimezone(new DateTimeZone('UTC')));
    tick(); // o relógio inicia o lote na hora marcada (T-16)
    foreach ($auction['items'] as $i => $item) {
        tick();
        bid($ana['token'], $item['id'], $prices[$i])->assertCreated();
        as_($auth['token'])->postJson("/api/v1/auctioneer/items/{$item['id']}/close")->assertOk();
        test()->travel(11)->seconds();
    }
    tick();
    as_($auth['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('status', 'finished');

    return ['auth' => $auth, 'auction' => $auction];
}

/** Lote vendido depois de 01/12/2026, quando a taxa já é cobrada. */
function chargedAuction(array $prices = [80000], string $card = 'seti_ok'): array
{
    test()->travelTo(new DateTimeImmutable('2026-12-04 12:00:00', new DateTimeZone('UTC')));

    return soldAuction($prices, '2026-12-05T20:00:00-03:00', card: $card);
}

/** Um rascunho pronto para agendar. */
function readyDraft(array $auth): array
{
    return draftAuction($auth, [createProduct($auth, ['title' => 'Relógio novo'])], '2026-12-20T20:00:00-03:00');
}

describe('Configurações → Pagamento', function () {
    it('mostra as faixas da taxa e que ainda não há cartão', function () {
        $auth = liveStore();

        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')
            ->assertOk()
            ->assertJsonPath('card', null)
            ->assertJsonPath('legacy_card', null)
            ->assertJsonPath('overdue_count', 0)
            ->assertJsonPath('fees_start_at', '2026-12-01T03:00:00.000Z')
            ->assertJsonPath('fees_started', false)
            ->assertJsonPath('fee_tiers', [
                ['min_cents' => 0, 'max_cents' => 10000, 'rate_bps' => 750, 'valid_from' => '2026-12-01T03:00:00.000Z'],
                ['min_cents' => 10001, 'max_cents' => 50000, 'rate_bps' => 600, 'valid_from' => '2026-12-01T03:00:00.000Z'],
                ['min_cents' => 50001, 'max_cents' => 100000, 'rate_bps' => 500, 'valid_from' => '2026-12-01T03:00:00.000Z'],
                ['min_cents' => 100001, 'max_cents' => null, 'rate_bps' => 250, 'valid_from' => '2026-12-01T03:00:00.000Z'],
            ]);
    });

    it('abre o cadastro na Stripe e salva o cartão aprovado pelo banco, só com bandeira, final, nome e validade', function () {
        $auth = liveStore();

        as_($auth['token'])->postJson('/api/v1/auctioneer/billing/card/setup')->assertOk()->assertJsonStructure(['client_secret']);
        as_($auth['token'])->putJson('/api/v1/auctioneer/billing/card', ['setup_intent_id' => 'seti_ok'])
            ->assertOk()
            ->assertJsonPath('card', [
                'brand' => 'visa', 'brand_label' => 'Visa', 'last4' => '4242',
                'holder_name' => 'MARIA SILVA', 'exp_month' => 12, 'exp_year' => 2030,
            ]);

        $card = PaymentCardRecord::withoutGlobalScope('tenant')->sole();
        expect($card->gateway_payment_method_id)->toBe('pm_ok')
            ->and(DB::table('billing_customers')->count())->toBe(1)
            ->and(fakeGateway()->customers)->toHaveCount(1);
    });

    it('recusa o cartão que o banco não confirmou', function () {
        $auth = liveStore();

        as_($auth['token'])->putJson('/api/v1/auctioneer/billing/card', ['setup_intent_id' => 'seti_refused'])
            ->assertUnprocessable()
            ->assertJsonPath('errors.card.0', 'O banco não confirmou este cartão. Confira os dados ou use outro cartão.');
        as_($auth['token'])->putJson('/api/v1/auctioneer/billing/card', ['number' => '4111 1111 1111 1111'])
            ->assertUnprocessable()->assertJsonValidationErrors(['setup_intent_id']);
        expect(PaymentCardRecord::withoutGlobalScope('tenant')->count())->toBe(0);
    });

    it('trocar o cartão substitui o anterior', function () {
        $auth = liveStore();
        withPaymentCard($auth);
        withPaymentCard($auth, 'seti_declined_charge');

        expect(PaymentCardRecord::withoutGlobalScope('tenant')->count())->toBe(1);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('card.last4', '0341');
    });

    it('cada loja vê só o próprio cartão', function () {
        $auth = liveStore();
        withPaymentCard($auth);
        $other = liveStore(['email' => 'outro@x.com', 'slug' => 'outra-loja', 'document' => '04.252.011/0001-10', 'company_name' => 'Outra Loja']);

        as_($other['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('card', null);
    });

    it('cartão cadastrado antes da Stripe precisa ser cadastrado de novo para agendar', function () {
        $auth = liveStore();
        DB::table('payment_cards')->insert([
            'auctioneer_id' => DB::table('auctioneers')->value('id'), 'brand' => 'visa', 'last4' => '1111',
            'holder_name' => 'MARIA', 'exp_month' => 12, 'exp_year' => 2030, 'created_at' => now(), 'updated_at' => now(),
        ]);

        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')
            ->assertJsonPath('card', null)
            ->assertJsonPath('legacy_card.last4', '1111');
        as_($auth['token'])->postJson('/api/v1/auctioneer/auctions/'.readyDraft($auth)['id'].'/schedule')
            ->assertUnprocessable()->assertJsonValidationErrors(['payment_card']);
    });
});

describe('lote e taxa', function () {
    it('agendar exige o cartão de crédito cadastrado', function () {
        $auth = liveStore();
        $auction = draftAuction($auth, [createProduct($auth)]);

        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")
            ->assertUnprocessable()
            ->assertJsonPath('errors.payment_card.0', 'Cadastre um cartão de crédito em Configurações → Pagamento para agendar o leilão.');

        withPaymentCard($auth);
        as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk()->assertJsonPath('status', 'scheduled');
    });

    it('guarda quem paga a taxa: o leiloeiro assume por padrão ou repassa ao vencedor', function () {
        $auth = liveStore();
        $p = createProduct($auth);
        $auction = draftAuction($auth, [$p]);
        expect($auction['settings']['fee_payer'])->toBe('auctioneer');

        as_($auth['token'])->patchJson("/api/v1/auctioneer/auctions/{$auction['id']}", ['settings' => ['fee_payer' => 'bidder']])
            ->assertOk()->assertJsonPath('settings.fee_payer', 'bidder')->assertJsonPath('settings.chat_enabled', true);
        as_($auth['token'])->patchJson("/api/v1/auctioneer/auctions/{$auction['id']}", ['settings' => ['fee_payer' => 'ninguem']])
            ->assertUnprocessable()->assertJsonPath('errors', ['settings.fee_payer' => ['Escolha quem paga a taxa do leilão.']]);
    });
});

describe('cobrança da taxa quando o lote termina (D-47, D-54, D-77)', function () {
    it('cobra no cartão a taxa de cada item pela faixa do valor', function () {
        $this->travelTo(new DateTimeImmutable('2026-12-04 12:00:00', new DateTimeZone('UTC')));
        soldAuction([10000, 20000, 80000], '2026-12-05T20:00:00-03:00', ['fee_payer' => 'bidder']);

        $charge = FeeChargeRecord::withoutGlobalScope('tenant')->with(['fees' => fn ($q) => $q->withoutGlobalScope('tenant')])->sole();
        expect($charge->amount)->toBe(5950) // R$ 7,50 + R$ 12,00 + R$ 40,00
            ->and($charge->status->value)->toBe('paid')
            ->and($charge->charged_at)->not->toBeNull()
            ->and($charge->fee_payer->value)->toBe('bidder')
            ->and($charge->card_brand?->value)->toBe('visa')
            ->and($charge->card_last4)->toBe('4242')
            ->and($charge->auction_name)->toBe('Relógios de Coleção')
            ->and($charge->fees->map(fn (AwardFeeRecord $f) => [$f->item_title, $f->base_amount, $f->rate_bps, $f->fee_amount])->all())->toBe([
                ['Produto A', 10000, 750, 750],
                ['Produto B', 20000, 600, 1200],
                ['Produto C', 80000, 500, 4000],
            ]);

        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->status->value)->toBe('paid')
            ->and($payment->amount)->toBe(5950)
            ->and($payment->description)->toBe('Taxa de 3 itens vendidos')
            ->and($payment->attempts)->toBe(1)
            ->and(fakeGateway()->intents[$payment->gateway_intent_id]['amount'] ?? null)->toBe(5950);
    });

    it('não cobra nada no período gratuito (até 30/11/2026)', function () {
        soldAuction([10000, 80000], '2026-11-21T20:00:00-03:00');

        expect(FeeChargeRecord::withoutGlobalScope('tenant')->count())->toBe(0)
            ->and(PaymentRecord::withoutGlobalScope('tenant')->count())->toBe(0);
    });

    it('não duplica a cobrança se o encerramento for processado de novo', function () {
        chargedAuction([10000]);
        $auctionId = (int) DB::table('auctions')->value('id');

        app(ChargeAuctionFees::class)->handle($auctionId);

        expect(FeeChargeRecord::withoutGlobalScope('tenant')->count())->toBe(1)
            ->and(AwardFeeRecord::withoutGlobalScope('tenant')->count())->toBe(1)
            ->and(PaymentRecord::withoutGlobalScope('tenant')->count())->toBe(1)
            ->and(fakeGateway()->intents)->toHaveCount(1);
    });

    it('a cobrança continua registrada se o lote for apagado depois', function () {
        ['auth' => $auth, 'auction' => $auction] = chargedAuction();

        as_($auth['token'])->deleteJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertNoContent();

        $charge = FeeChargeRecord::withoutGlobalScope('tenant')->sole();
        expect($charge->auction_id)->toBeNull()
            ->and($charge->amount)->toBe(4000)
            ->and(AwardFeeRecord::withoutGlobalScope('tenant')->sole()->award_id)->toBeNull()
            ->and(PaymentRecord::withoutGlobalScope('tenant')->sole()->auction_name)->toBe('Relógios de Coleção');
    });
});

describe('cobrança recusada (D-78)', function () {
    it('guarda o motivo, avisa no sino e por e-mail e bloqueia agendar até pagar', function () {
        Notification::fake();
        ['auth' => $auth] = chargedAuction(card: 'seti_declined_charge');

        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->status->value)->toBe('failed')
            ->and($payment->failure_message)->toBe('Saldo ou limite insuficiente no cartão.')
            ->and($payment->next_attempt_at?->format('Y-m-d'))->toBe('2026-12-06')
            ->and(FeeChargeRecord::withoutGlobalScope('tenant')->sole()->status->value)->toBe('failed');
        Notification::assertSentTimes(PaymentFailedMail::class, 1);
        expect(DB::table('notifications')->where('kind', 'payment_failed')->count())->toBe(1);

        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('overdue_count', 1);
        as_($auth['token'])->postJson('/api/v1/auctioneer/auctions/'.readyDraft($auth)['id'].'/schedule')
            ->assertUnprocessable()
            ->assertJsonPath('errors.payment_overdue.0', 'Você tem uma cobrança em aberto. Pague em Configurações → Cobranças para agendar o leilão.');
    });

    it('tenta de novo sozinho quando chega a hora', function () {
        chargedAuction(card: 'seti_declined_charge');

        $this->artisan('billing:collect')->assertSuccessful();
        expect(PaymentRecord::withoutGlobalScope('tenant')->sole()->attempts)->toBe(1);

        $this->travel(1)->days();
        $this->artisan('billing:collect')->assertSuccessful();
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->attempts)->toBe(2)
            ->and($payment->status->value)->toBe('failed')
            // Mesmo PaymentIntent nas tentativas: nunca duas cobranças.
            ->and(fakeGateway()->intents)->toHaveCount(1);
    });

    it('o cartão novo paga na hora o que estava em aberto e libera o agendamento', function () {
        ['auth' => $auth] = chargedAuction(card: 'seti_declined_charge');

        withPaymentCard($auth, 'seti_ok');

        expect(PaymentRecord::withoutGlobalScope('tenant')->sole()->status->value)->toBe('paid');
        as_($auth['token'])->postJson('/api/v1/auctioneer/auctions/'.readyDraft($auth)['id'].'/schedule')->assertOk();
    });

    it('Pix gerado e não pago: o cartão novo cobra a taxa no lugar dele e libera', function () {
        ['auth' => $auth] = chargedAuction([10000], card: 'seti_declined_charge');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/pix")->assertOk()->assertJsonPath('payment.status', 'awaiting_pix');

        withPaymentCard($auth);

        expect($payment->refresh()->status->value)->toBe('paid')
            ->and($payment->method?->value)->toBe('card')
            ->and(fakeGateway()->intents)->toHaveCount(1);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('overdue_count', 0);
    });

    it('banco que pede confirmação: a cobrança automática fica em aberto e o leiloeiro confirma na tela', function () {
        ['auth' => $auth] = chargedAuction(card: 'seti_3ds');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->status->value)->toBe('failed')->and($payment->failure_code)->toBe('authentication_required');

        $response = as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/card")->assertOk();
        $secret = $response->json('requires_action.client_secret');
        expect($secret)->toBeString();

        fakeGateway()->completeAuthentication((string) $payment->gateway_intent_id);
        as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/refresh")
            ->assertOk()->assertJsonPath('payment.status', 'paid');
    });

    it('pagar na tela com o cartão recusado mostra o motivo', function () {
        ['auth' => $auth] = chargedAuction(card: 'seti_declined_charge');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();

        as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/card")
            ->assertUnprocessable()
            ->assertJsonPath('errors.payment_card.0', 'Saldo ou limite insuficiente no cartão.');
    });
});

describe('Pix avulso (D-77)', function () {
    it('emite o QR code e o webhook marca como paga, liberando o agendamento', function () {
        ['auth' => $auth] = chargedAuction(card: 'seti_declined_charge');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();

        $response = as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/pix")
            ->assertOk()
            ->assertJsonPath('payment.status', 'awaiting_pix')
            ->assertJsonPath('payment.method', 'pix');
        expect($response->json('payment.pix.copy_paste'))->toContain('br.gov.bcb.pix')
            ->and($response->json('payment.pix.image_url'))->toBeString();
        // Ainda em aberto enquanto o Pix não é pago.
        as_($auth['token'])->postJson('/api/v1/auctioneer/auctions/'.readyDraft($auth)['id'].'/schedule')->assertUnprocessable();

        $intent = (string) $payment->gateway_intent_id;
        fakeGateway()->payPix($intent);
        stripeWebhook('payment_intent.succeeded', $intent, 'evt_pago')->assertOk();
        stripeWebhook('payment_intent.succeeded', $intent, 'evt_pago')->assertOk();

        $payment->refresh();
        expect($payment->status->value)->toBe('paid')
            ->and($payment->method?->value)->toBe('pix')
            ->and($payment->pix_copy_paste)->toBeNull()
            ->and(DB::table('gateway_events')->count())->toBe(1)
            ->and(DB::table('gateway_events')->value('processed_at'))->not->toBeNull();
        as_($auth['token'])->postJson('/api/v1/auctioneer/auctions/'.readyDraft($auth)['id'].'/schedule')->assertOk();
    });

    it('Pix vencido volta a ficar em aberto', function () {
        ['auth' => $auth] = chargedAuction(card: 'seti_declined_charge');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/pix")->assertOk();

        fakeGateway()->expirePix((string) $payment->gateway_intent_id);
        stripeWebhook('payment_intent.payment_failed', (string) $payment->gateway_intent_id)->assertOk();

        expect($payment->refresh()->status->value)->toBe('failed')
            ->and($payment->failure_message)->toBe('O Pix venceu sem pagamento.');
    });

    it('o webhook recusa aviso sem a assinatura da Stripe', function () {
        config(['services.stripe.keys.test.webhook_secret' => 'whsec_teste']);

        $this->postJson('/api/v1/webhooks/stripe', ['type' => 'payment_intent.succeeded'], ['Stripe-Signature' => 't=1,v1=errada'])
            ->assertStatus(400);
        expect(DB::table('gateway_events')->count())->toBe(0);
    });
});

describe('desistência (D-79)', function () {
    it('estorna a taxa do item e cobra de novo se a desistência for desfeita', function () {
        ['auth' => $auth] = chargedAuction([10000, 80000]);
        $awards = as_($auth['token'])->getJson('/api/v1/auctioneer/awards')->json('data');
        $award = collect($awards)->firstWhere('item.title', 'Produto B');

        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['status' => 'withdrawn'])
            ->assertOk()->assertJsonPath('platform_fee_refunded', true);

        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->refunded_amount)->toBe(4000)
            ->and(fakeGateway()->refunds)->toBe([['intent' => $payment->gateway_intent_id, 'amount' => 4000, 'key' => "refund:{$payment->public_id}:award:".DB::table('awards')->where('public_id', $award['id'])->value('id')]]);
        as_($auth['token'])->getJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}")
            ->assertJsonPath('payment.status', 'partially_refunded')
            ->assertJsonPath('payment.lines.1.refunded', true);

        // Marcar de novo não estorna duas vezes.
        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['notes' => 'ligou de novo'])->assertOk();
        expect(fakeGateway()->refundedTotal())->toBe(4000);

        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['status' => 'negotiating'])->assertOk();
        $again = PaymentRecord::withoutGlobalScope('tenant')->whereNotNull('award_id')->sole();
        expect($again->amount)->toBe(4000)
            ->and($again->status->value)->toBe('paid')
            ->and($again->description)->toBe('Taxa de Produto B (desistência desfeita)');
    });

    it('antes de pagar, a desistência só tira a taxa do item da cobrança', function () {
        ['auth' => $auth] = chargedAuction([10000, 80000], card: 'seti_declined_charge');
        $award = collect(as_($auth['token'])->getJson('/api/v1/auctioneer/awards')->json('data'))->firstWhere('item.title', 'Produto B');

        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['status' => 'withdrawn'])->assertOk();

        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        expect($payment->amount)->toBe(750)
            ->and($payment->status->value)->toBe('failed')
            ->and(fakeGateway()->refunds)->toBe([]);
    });

    it('depois de 30 dias do leilão, a desistência não devolve mais a taxa', function () {
        ['auth' => $auth] = chargedAuction([10000, 80000]);
        $award = collect(as_($auth['token'])->getJson('/api/v1/auctioneer/awards')->json('data'))->firstWhere('item.title', 'Produto B');
        DB::table('fee_charges')->update(['created_at' => now()->subDays(31)]);

        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['status' => 'withdrawn'])
            ->assertOk()->assertJsonPath('platform_fee_refunded', false);
        expect(PaymentRecord::withoutGlobalScope('tenant')->sole()->refunded_amount)->toBe(0)
            ->and(fakeGateway()->refunds)->toBe([]);

        // Desfazer não cobra de novo o que não foi devolvido.
        as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award['id']}", ['status' => 'negotiating'])->assertOk();
        expect(PaymentRecord::withoutGlobalScope('tenant')->count())->toBe(1);
    });
});

describe('modo de teste e modo real da Stripe (STRIPE_MODE)', function () {
    it('o que foi feito no teste não vale no modo real: cartão de novo, cobranças de teste fora do histórico e sem bloqueio', function () {
        ['auth' => $auth] = chargedAuction([10000], card: 'seti_declined_charge');
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('overdue_count', 1)->assertJsonPath('test_mode', true);
        expect(PaymentRecord::withoutGlobalScope('tenant')->sole()->gateway_mode)->toBe('test');

        config(['services.stripe.mode' => 'live']);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')
            ->assertJsonPath('card', null)
            ->assertJsonPath('legacy_card.last4', '0341')
            ->assertJsonPath('overdue_count', 0)
            ->assertJsonPath('test_mode', false);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing/payments')->assertJsonPath('meta.total', 0);
        $this->travel(2)->days();
        $this->artisan('billing:collect')->assertSuccessful();
        expect(fakeGateway()->intents)->toHaveCount(1);

        // Cartão cadastrado no modo real vale no modo real, e um cliente novo é criado para ele.
        withPaymentCard($auth);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('card.last4', '4242');
        expect(DB::table('billing_customers')->pluck('gateway_mode')->sort()->values()->all())->toBe(['live', 'test']);
    });

    it('entrega ao site a chave publicável do modo em uso', function () {
        $auth = registerAuctioneer();
        config(['services.stripe.keys.test.publishable' => 'pk_test_abc', 'services.stripe.keys.live.publishable' => 'pk_live_xyz']);

        as_($auth['token'])->getJson('/api/v1/auctioneer/billing/gateway')->assertOk()->assertExactJson(['mode' => 'test', 'publishable_key' => 'pk_test_abc']);
        config(['services.stripe.mode' => 'live']);
        as_($auth['token'])->getJson('/api/v1/auctioneer/billing/gateway')->assertExactJson(['mode' => 'live', 'publishable_key' => 'pk_live_xyz']);
    });

    it('o webhook aceita o aviso do Dashboard real, mas só aplica o do modo em uso', function () {
        ['auth' => $auth] = chargedAuction([10000], card: 'seti_declined_charge');
        $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
        as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/pix")->assertOk();
        fakeGateway()->payPix((string) $payment->refresh()->gateway_intent_id);

        stripeWebhook('payment_intent.succeeded', (string) $payment->gateway_intent_id, live: true)->assertOk();
        expect($payment->refresh()->status->value)->toBe('awaiting_pix')
            ->and(DB::table('gateway_events')->count())->toBe(0);

        stripeWebhook('payment_intent.succeeded', (string) $payment->gateway_intent_id)->assertOk();
        expect($payment->refresh()->status->value)->toBe('paid');
    });
});

describe('histórico de cobranças (D-80)', function () {
    it('lista o valor e o leilão de cada cobrança, com o resumo e os filtros', function () {
        ['auth' => $auth, 'auction' => $auction] = chargedAuction([10000, 80000]);

        $response = as_($auth['token'])->getJson('/api/v1/auctioneer/billing/payments')->assertOk();
        $response->assertJsonPath('data.0.description', 'Taxa de 2 itens vendidos')
            ->assertJsonPath('data.0.auction', ['id' => $auction['id'], 'name' => 'Relógios de Coleção'])
            ->assertJsonPath('data.0.amount_cents', 4750)
            ->assertJsonPath('data.0.status', 'paid')
            ->assertJsonPath('data.0.card', ['brand_label' => 'Visa', 'last4' => '4242'])
            ->assertJsonPath('data.0.can_pay', false)
            ->assertJsonPath('summary.paid_this_month_cents', 4750)
            ->assertJsonPath('summary.open_cents', 0)
            ->assertJsonPath('counts', ['all' => 1, 'open' => 0, 'paid' => 1, 'refunded' => 0]);

        as_($auth['token'])->getJson('/api/v1/auctioneer/billing/payments?status=open')->assertJsonCount(0, 'data');
        $id = $response->json('data.0.id');
        as_($auth['token'])->getJson("/api/v1/auctioneer/billing/payments/{$id}")
            ->assertOk()
            ->assertJsonPath('payment.lines.0', ['item_title' => 'Produto A', 'base_cents' => 10000, 'rate_bps' => 750, 'fee_cents' => 750, 'refunded' => false]);
    });

    it('outra loja não vê nem paga a cobrança', function () {
        chargedAuction();
        $id = PaymentRecord::withoutGlobalScope('tenant')->sole()->public_id;
        $other = liveStore(['email' => 'outro@x.com', 'slug' => 'outra-loja', 'document' => '04.252.011/0001-10', 'company_name' => 'Outra Loja']);

        as_($other['token'])->getJson('/api/v1/auctioneer/billing/payments')->assertJsonCount(0, 'data');
        as_($other['token'])->getJson("/api/v1/auctioneer/billing/payments/{$id}")->assertNotFound();
        as_($other['token'])->postJson("/api/v1/auctioneer/billing/payments/{$id}/pix")->assertNotFound();
    });
});
