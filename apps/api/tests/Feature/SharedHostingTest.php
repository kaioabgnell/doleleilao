<?php

declare(strict_types=1);

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
 * Produção em hospedagem compartilhada (infra/hostinger/README.md): sem Redis, sem Reverb e sem
 * processo contínuo. O site chega à API pela CDN e informa o IP do visitante com um segredo.
 */

describe('IP do visitante informado pelo site (BFF)', function () {
    beforeEach(function () {
        Route::get('/api/v1/_teste/ip', fn (Request $request) => ['ip' => $request->ip()]);
    });

    $headers = fn (string $secret): array => ['X-Visitor-Ip' => '200.150.10.20', 'X-Bff-Secret' => $secret];

    it('usa o IP do cabeçalho quando o segredo confere', function () use ($headers) {
        config(['doleleilao.bff_secret' => 'segredo-do-site']);

        $this->withHeaders($headers('segredo-do-site'))->getJson('/api/v1/_teste/ip')
            ->assertJsonPath('ip', '200.150.10.20');
    });

    it('ignora o cabeçalho com segredo errado ou sem segredo configurado', function () use ($headers) {
        config(['doleleilao.bff_secret' => 'segredo-do-site']);
        $this->withHeaders($headers('chute'))->getJson('/api/v1/_teste/ip')->assertJsonPath('ip', '127.0.0.1');

        config(['doleleilao.bff_secret' => '']);
        $this->withHeaders($headers(''))->getJson('/api/v1/_teste/ip')->assertJsonPath('ip', '127.0.0.1');
    });

    it('ignora IP inválido mesmo com o segredo certo', function () {
        config(['doleleilao.bff_secret' => 'segredo-do-site']);

        $this->withHeaders(['X-Visitor-Ip' => '1.2.3', 'X-Bff-Secret' => 'segredo-do-site'])->getJson('/api/v1/_teste/ip')
            ->assertJsonPath('ip', '127.0.0.1');
    });

    it('os limites de requisição contam por visitante, não pelo IP do site', function () {
        config(['doleleilao.bff_secret' => 's']);
        $login = fn (string $ip) => $this->withHeaders(['X-Visitor-Ip' => $ip, 'X-Bff-Secret' => 's'])
            ->postJson('/api/v1/auctioneer/sessions', ['email' => 'ninguem@exemplo.com', 'password' => 'senha-errada-1']);

        foreach (range(1, 5) as $_) {
            $login('200.150.10.20')->assertStatus(422);
        }
        $login('200.150.10.20')->assertStatus(429);
        $login('200.150.10.21')->assertStatus(422);
    });
});

it('assina os canais privados com as credenciais do Pusher quando ele é o servidor do WebSocket', function () {
    liveStore();
    $ana = registerBidder();
    config([
        'broadcasting.default' => 'pusher',
        'broadcasting.connections.pusher.key' => 'pk',
        'broadcasting.connections.pusher.secret' => 'ps',
    ]);
    $channel = "private-bidder.{$ana['bidder']['id']}";

    as_($ana['token'])->postJson('/api/v1/broadcasting/auth', ['socket_id' => '1.2', 'channel_name' => $channel])
        ->assertOk()->assertJsonPath('auth', 'pk:'.hash_hmac('sha256', "1.2:{$channel}", 'ps'));
});

it('sem Redis, a presença na loja fica num store do cache e conta igual (D-60)', function () {
    config(['doleleilao.presence_store' => 'array']);
    $this->travelTo(new DateTimeImmutable('2026-11-20 12:00:00', new DateTimeZone('UTC')));
    $auth = liveStore();
    $beat = fn (string $visitor) => $this->withoutToken()->withHeaders(['X-Viewer-Key' => $visitor])
        ->postJson('/api/v1/storefronts/leiloes-silva/presence')->assertNoContent();
    $online = fn () => as_($auth['token'])->getJson('/api/v1/auctioneer/analytics/online')->json('online');

    $beat('visitante-aaaaaaaaaaaa');
    $beat('visitante-aaaaaaaaaaaa');
    $beat('visitante-bbbbbbbbbbbb');
    expect($online())->toBe(2);

    $this->travel(5)->minutes();
    $beat('visitante-bbbbbbbbbbbb');
    $this->travel(2)->minutes();
    expect($online())->toBe(1);
});

it('o health check não cobra o Redis quando nada usa o Redis', function () {
    config(['doleleilao.presence_store' => 'file']);

    $this->getJson('/api/v1/health')->assertOk()
        ->assertJsonPath('status', 'ok')
        ->assertJsonPath('checks.database', true)
        ->assertJsonMissingPath('checks.redis');
});

it('o relógio para sozinho depois de --max-seconds (cron da hospedagem compartilhada)', function () {
    $started = microtime(true);

    $this->artisan('auction:clock', ['--max-seconds' => 1, '--interval' => 50])->assertSuccessful();

    expect(microtime(true) - $started)->toBeGreaterThanOrEqual(1.0)->toBeLessThan(5.0);
});
