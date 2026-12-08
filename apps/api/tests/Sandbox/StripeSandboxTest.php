<?php

declare(strict_types=1);

use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Billing\Infrastructure\Stripe\StripePaymentGateway;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Stripe\Exception\CardException;
use Stripe\StripeClient;

/*
 * Cobrança de ponta a ponta contra a SANDBOX da Stripe (D-77 a D-80): as rotas reais da API, o
 * adaptador StripePaymentGateway e a API de teste da Stripe, no banco de testes. Fica fora do
 * `npm test` (chama a internet e leva ~1 min). Rodar com:
 *
 *   cd apps/api && ../../bin/php vendor/bin/pest tests/Sandbox
 *
 * Precisa de STRIPE_TEST_SECRET (sk_test_…) no .env. Só usa a chave de teste: nada é cobrado. O
 * navegador é simulado confirmando o SetupIntent pelo servidor com os cartões de teste da Stripe
 * (`pm_card_visa`…); a janela do banco (3DS) e o Pix pago só dá para testar na tela.
 */

beforeEach(function () {
    $secret = config()->string('services.stripe.keys.test.secret', '');
    if (! str_starts_with($secret, 'sk_test_') && ! str_starts_with($secret, 'rk_test_')) {
        $this->markTestSkipped('Sem STRIPE_TEST_SECRET (sk_test_…) no .env da API.');
    }
    config(['services.stripe.mode' => 'test']);
    StripeSettings::applyHttpOptions();
    $this->stripe = new StripeClient($secret);
    app()->instance(PaymentGateway::class, new StripePaymentGateway($this->stripe));
    $this->travelTo(new DateTimeImmutable('2026-12-04 12:00:00', new DateTimeZone('UTC')));
});

afterEach(function () {
    // Os clientes criados na sandbox saem de lá no fim de cada teste.
    if (isset($this->stripe)) {
        foreach (DB::table('billing_customers')->pluck('gateway_customer_id') as $customer) {
            rescue(fn () => $this->stripe->customers->delete((string) $customer), report: false);
        }
    }
});

/** O que o navegador faz com os campos da Stripe: confirma o SetupIntent com um cartão de teste e salva. */
function sandboxCard(array $auth, string $testCard): TestResponse
{
    $secret = (string) as_($auth['token'])->postJson('/api/v1/auctioneer/billing/card/setup')->assertOk()->json('client_secret');
    $setupIntent = explode('_secret_', $secret)[0];
    test()->stripe->setupIntents->confirm($setupIntent, ['payment_method' => $testCard]);

    return as_($auth['token'])->putJson('/api/v1/auctioneer/billing/card', ['setup_intent_id' => $setupIntent]);
}

/** Lote com um item vendido por `$cents` (taxa cobrada no fim, D-47). */
function sandboxSoldAuction(array $auth, int $cents): array
{
    $product = createProduct($auth, ['title' => 'Relógio Sandbox', 'starting_price_cents' => $cents, 'increment_cents' => 100]);
    $auction = draftAuction($auth, [$product], '2026-12-05T20:00:00-03:00', ['settings' => ['gap_s' => 10]]);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();
    $ana = eligibleBidder(1);
    test()->travelTo(new DateTimeImmutable('2026-12-05 23:00:00', new DateTimeZone('UTC')));
    tick();
    tick();
    bid($ana['token'], $auction['items'][0]['id'], $cents)->assertCreated();
    as_($auth['token'])->postJson("/api/v1/auctioneer/items/{$auction['items'][0]['id']}/close")->assertOk();
    test()->travel(11)->seconds();
    tick();
    as_($auth['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('status', 'finished');

    return $auction;
}

/** Lote agendado para patrocinar. */
function sandboxLot(array $auth): array
{
    $product = createProduct($auth, ['title' => 'Seiko Sandbox', 'starting_price_cents' => 10000, 'increment_cents' => 100]);
    $auction = draftAuction($auth, [$product], '2026-12-10T20:00:00-03:00', ['settings' => ['gap_s' => 10]]);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$auction['id']}/schedule")->assertOk();

    return $auction;
}

it('cadastro do cartão: o banco aprova o 4242 e recusa o cartão recusado', function () {
    $auth = liveStore();

    sandboxCard($auth, 'pm_card_visa')->assertOk()
        ->assertJsonPath('card.brand', 'visa')
        ->assertJsonPath('card.last4', '4242')
        ->assertJsonPath('test_mode', true);

    $secret = (string) as_($auth['token'])->postJson('/api/v1/auctioneer/billing/card/setup')->json('client_secret');
    $setupIntent = explode('_secret_', $secret)[0];
    expect(fn () => $this->stripe->setupIntents->confirm($setupIntent, ['payment_method' => 'pm_card_visa_chargeDeclined']))
        ->toThrow(CardException::class);
    as_($auth['token'])->putJson('/api/v1/auctioneer/billing/card', ['setup_intent_id' => $setupIntent])->assertUnprocessable();
    // O cartão aprovado continua salvo.
    as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('card.last4', '4242');
});

it('taxa cobrada no cartão no fim do leilão, e a desistência estorna na Stripe', function () {
    $auth = liveStore();
    sandboxCard($auth, 'pm_card_visa')->assertOk();
    sandboxSoldAuction($auth, 80000);

    $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
    expect($payment->status->value)->toBe('paid')->and($payment->amount)->toBeGreaterThan(0);
    $intent = $this->stripe->paymentIntents->retrieve((string) $payment->gateway_intent_id);
    expect($intent->status)->toBe('succeeded')
        ->and($intent->amount)->toBe($payment->amount)
        ->and($intent->currency)->toBe('brl');

    $award = as_($auth['token'])->getJson('/api/v1/auctioneer/awards')->json('data.0.id');
    as_($auth['token'])->patchJson("/api/v1/auctioneer/awards/{$award}", ['status' => 'withdrawn'])
        ->assertOk()->assertJsonPath('platform_fee_refunded', true);
    $refunds = $this->stripe->refunds->all(['payment_intent' => $intent->id])->data;
    expect($refunds)->toHaveCount(1)->and($refunds[0]->amount)->toBe($payment->amount);
    as_($auth['token'])->getJson('/api/v1/auctioneer/billing/payments')->assertJsonPath('data.0.status', 'refunded');
});

it('cartão recusado: bloqueia, gera o QR do Pix, e o cartão novo paga e libera', function () {
    $auth = liveStore();
    sandboxCard($auth, 'pm_card_chargeCustomerFail')->assertOk();
    sandboxSoldAuction($auth, 80000);

    $payment = PaymentRecord::withoutGlobalScope('tenant')->sole();
    expect($payment->status->value)->toBe('failed')->and($payment->failure_message)->toBeString();
    as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('overdue_count', 1);
    $draft = draftAuction($auth, [createProduct($auth, ['title' => 'Outro'])], '2026-12-20T20:00:00-03:00');
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$draft['id']}/schedule")->assertUnprocessable()->assertJsonValidationErrors('payment_overdue');

    $pix = as_($auth['token'])->postJson("/api/v1/auctioneer/billing/payments/{$payment->public_id}/pix")->assertOk();
    expect($pix->json('payment.status'))->toBe('awaiting_pix')
        ->and($pix->json('payment.pix.copy_paste'))->toBeString()->not->toBeEmpty()
        ->and($pix->json('payment.pix.image_url'))->toStartWith('https://');

    // Cartão novo cobra na hora o que estava em aberto, no mesmo PaymentIntent.
    sandboxCard($auth, 'pm_card_visa')->assertOk();
    expect($payment->refresh()->status->value)->toBe('paid')
        ->and($this->stripe->paymentIntents->retrieve((string) $payment->gateway_intent_id)->status)->toBe('succeeded');
    as_($auth['token'])->getJson('/api/v1/auctioneer/billing')->assertJsonPath('overdue_count', 0);
    as_($auth['token'])->postJson("/api/v1/auctioneer/auctions/{$draft['id']}/schedule")->assertOk();
});

it('patrocínio cobrado ao salvar, e trocar de plano antes do leilão estorna o anterior', function () {
    $auth = liveStore();
    sandboxCard($auth, 'pm_card_visa')->assertOk();
    $auction = sandboxLot($auth);

    as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => 'gold'])
        ->assertOk()->assertJsonPath('sponsorship.paid.card.last4', '4242');
    $gold = PaymentRecord::withoutGlobalScope('tenant')->where('kind', 'sponsorship')->sole();
    expect($this->stripe->paymentIntents->retrieve((string) $gold->gateway_intent_id)->status)->toBe('succeeded');

    as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => 'diamond'])
        ->assertOk()->assertJsonPath('sponsorship.plan', 'diamond');
    $refunds = $this->stripe->refunds->all(['payment_intent' => $gold->gateway_intent_id])->data;
    expect($refunds)->toHaveCount(1)->and($refunds[0]->amount)->toBe($gold->amount);
});

it('patrocínio com cartão recusado: não salva e oferece Pix com QR', function () {
    $auth = liveStore();
    sandboxCard($auth, 'pm_card_chargeCustomerFail')->assertOk();
    $auction = sandboxLot($auth);

    $declined = as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", ['plan' => 'silver'])
        ->assertUnprocessable()->assertJsonValidationErrors('payment_card');
    expect($declined->json('payment_id'))->toBeString();

    as_($auth['token'])->putJson("/api/v1/auctioneer/auctions/{$auction['id']}/sponsorship", [
        'plan' => 'silver', 'method' => 'pix', 'payment_id' => $declined->json('payment_id'),
    ])->assertStatus(202)
        ->assertJsonPath('sponsorship', null)
        ->assertJsonPath('payment.status', 'awaiting_pix');
    as_($auth['token'])->getJson("/api/v1/auctioneer/auctions/{$auction['id']}")->assertJsonPath('sponsorship', null);
});
