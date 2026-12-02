<?php

declare(strict_types=1);

use DoleLeilao\Shared\Infrastructure\Tenancy\CurrentTenant;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

/**
 * GET /api/v1/storefronts/{slug}/logo.png: a logo da loja em PNG, para a prévia do link no WhatsApp
 * (o site monta a imagem da prévia e o gerador dele não desenha WebP).
 */
beforeEach(function () {
    Notification::fake();
    Storage::fake('public');
});

function leaveSession(): void
{
    app('auth')->forgetGuards();
    app(CurrentTenant::class)->clear();
}

it('entrega a logo enviada em PNG, com transparência e o mesmo tamanho', function () {
    $auth = liveStore();
    asAuctioneer($auth)->post('/api/v1/auctioneer/storefront/logo', [
        'logo' => UploadedFile::fake()->image('logo.png', 1600, 600),
    ], ['Accept' => 'application/json'])->assertCreated();
    leaveSession();

    $response = $this->withoutToken()->get('/api/v1/storefronts/leiloes-silva/logo.png')->assertOk();

    expect($response->headers->get('Content-Type'))->toBe('image/png')
        ->and($response->headers->get('Cache-Control'))->toContain('public');
    $info = getimagesizefromstring((string) $response->getContent());
    expect($info)->not->toBeFalse()
        ->and($info['mime'] ?? null)->toBe('image/png')
        ->and([$info[0] ?? 0, $info[1] ?? 0])->toBe([800, 300]);
});

it('não tem PNG quando a loja não tem logo, quando a logo é SVG ou quando a loja não existe', function () {
    $auth = liveStore();
    leaveSession();
    $this->withoutToken()->get('/api/v1/storefronts/leiloes-silva/logo.png')->assertNotFound();

    $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    asAuctioneer($auth)->post('/api/v1/auctioneer/storefront/logo', [
        'logo' => UploadedFile::fake()->createWithContent('logo.svg', $svg),
    ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('kind', 'svg');
    leaveSession();
    $this->withoutToken()->get('/api/v1/storefronts/leiloes-silva/logo.png')->assertNotFound();

    $this->get('/api/v1/storefronts/nao-existe/logo.png')->assertNotFound();
});

it('endereço antigo redireciona para o PNG no endereço novo', function () {
    $auth = liveStore();
    asAuctioneer($auth)->putJson('/api/v1/auctioneer/storefront/slug', ['slug' => 'casa-silva'])->assertOk();
    leaveSession();

    $this->withoutToken()->get('/api/v1/storefronts/leiloes-silva/logo.png')
        ->assertStatus(301)
        ->assertHeader('Location', '/api/v1/storefronts/casa-silva/logo.png');
});
