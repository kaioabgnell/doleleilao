<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Redis;
use Illuminate\Testing\TestResponse;

/*
 * Pessoas na loja agora (RF-G03 simplificado, D-60): cada aba aberta e visível manda um sinal a
 * cada 5 min; conta quem mandou nos últimos 6 min (5 + 1 de folga). Só Redis, nada no MySQL.
 */

beforeEach(function () {
    // Banco 6 do Redis: só dos testes (phpunit.xml).
    Redis::connection()->flushdb();
    $this->travelTo(new DateTimeImmutable('2026-11-20 12:00:00', new DateTimeZone('UTC')));
});

function beat(string $slug, ?string $visitor): TestResponse
{
    return test()->withoutToken()->withHeaders($visitor === null ? [] : ['X-Viewer-Key' => $visitor])
        ->postJson("/api/v1/storefronts/{$slug}/presence");
}

it('conta cada visitante uma vez e só na loja dele', function () {
    $auth = liveStore();
    liveStore(['email' => 'outro@x.com', 'slug' => 'outra-loja', 'document' => '04.252.011/0001-10', 'company_name' => 'Outra Loja']);

    beat('leiloes-silva', 'visitante-aaaaaaaaaaaa')->assertNoContent();
    beat('leiloes-silva', 'visitante-aaaaaaaaaaaa')->assertNoContent();
    beat('leiloes-silva', 'visitante-bbbbbbbbbbbb')->assertNoContent();
    beat('outra-loja', 'visitante-cccccccccccc')->assertNoContent();

    as_($auth['token'])->getJson('/api/v1/auctioneer/analytics/online')->assertOk()
        ->assertJsonPath('online', 2)
        ->assertJsonPath('window_minutes', 5)
        ->assertJsonPath('measured_at', '2026-11-20T12:00:00.000Z');
});

it('quem para de mandar sinal sai da contagem depois de 6 minutos', function () {
    $auth = liveStore();
    beat('leiloes-silva', 'visitante-aaaaaaaaaaaa');
    beat('leiloes-silva', 'visitante-bbbbbbbbbbbb');

    // 5 min depois, só o "b" continua com a aba aberta (manda o sinal de novo).
    $this->travel(5)->minutes();
    beat('leiloes-silva', 'visitante-bbbbbbbbbbbb');
    as_($auth['token'])->getJson('/api/v1/auctioneer/analytics/online')->assertJsonPath('online', 2);

    $this->travel(2)->minutes();
    as_($auth['token'])->getJson('/api/v1/auctioneer/analytics/online')->assertJsonPath('online', 1);
});

it('recusa o sinal sem a chave do visitante e de loja que não existe', function () {
    liveStore();

    beat('leiloes-silva', null)->assertUnprocessable();
    beat('nao-existe', 'visitante-aaaaaaaaaaaa')->assertNotFound();
});
