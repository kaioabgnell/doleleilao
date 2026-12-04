<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    Notification::fake();
    Http::fake();
});

it('a loja começa sem CSS', function () {
    $auth = liveStore();

    asAuctioneer($auth)->getJson('/api/v1/auctioneer/storefront/custom-css')->assertOk()
        ->assertJsonPath('css', '')
        ->assertJsonPath('updated_at', null)
        ->assertJsonPath('max', 50_000);
    $this->getJson('/api/v1/storefronts/leiloes-silva')->assertOk()->assertJsonPath('custom_css', null);
});

it('o leiloeiro salva o CSS, a loja pública recebe e o cache da loja é descartado', function () {
    $auth = liveStore();
    config(['doleleilao.revalidate_secret' => 'segredo']);

    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/custom-css', ['css' => ".sf-header {\r\n  border: 0;\r\n}\n"])->assertOk()
        ->assertJsonPath('css', ".sf-header {\n  border: 0;\n}");
    $this->getJson('/api/v1/storefronts/leiloes-silva')->assertJsonPath('custom_css', ".sf-header {\n  border: 0;\n}");
    Http::assertSent(fn ($request) => str_contains($request->url(), '/api/revalidate'));
    expect(asAuctioneer($auth)->getJson('/api/v1/auctioneer/storefront/custom-css')->json('updated_at'))->not->toBeNull();
});

it('texto vazio tira o CSS da loja', function () {
    $auth = liveStore();
    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/custom-css', ['css' => '.a { color: red }'])->assertOk();

    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/custom-css', ['css' => ''])->assertOk()->assertJsonPath('css', '');
    $this->getJson('/api/v1/storefronts/leiloes-silva')->assertJsonPath('custom_css', null);
});

it('recusa CSS que busca endereço de fora e mantém o anterior', function () {
    $auth = liveStore();
    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/custom-css', ['css' => '.a { color: red }'])->assertOk();

    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/custom-css', ['css' => 'input[value^="1"] { background: url(https://exemplo.com/1) }'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.css.0', fn (string $message) => str_contains($message, 'por endereço'));
    $this->getJson('/api/v1/storefronts/leiloes-silva')->assertJsonPath('custom_css', '.a { color: red }');
});

it('só o leiloeiro logado acessa', function () {
    $this->getJson('/api/v1/auctioneer/storefront/custom-css')->assertUnauthorized();
});
