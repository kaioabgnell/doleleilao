<?php

declare(strict_types=1);

use DoleLeilao\Shared\Infrastructure\Tenancy\CurrentTenant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

/**
 * GET /api/v1/storefronts/{slug}/products/{product}/share.jpg: a prévia do link do produto (WhatsApp,
 * redes). A primeira foto inteira, centralizada num quadro de 1200 x 630 com o fundo da loja, em JPEG.
 */
beforeEach(function () {
    Notification::fake();
    Storage::fake('public');
});

function leaveAsVisitor(): void
{
    app('auth')->forgetGuards();
    app(CurrentTenant::class)->clear();
}

it('entrega a primeira foto num JPEG de 1200 x 630, no fundo pedido', function () {
    $auth = liveStore();
    $product = createProduct($auth);
    leaveAsVisitor();

    $response = test()->withoutToken()->get("/api/v1/storefronts/leiloes-silva/products/{$product['slug']}/share.jpg?fundo=1F1A17")->assertOk();

    expect($response->headers->get('Content-Type'))->toBe('image/jpeg')
        ->and($response->headers->get('Cache-Control'))->toContain('public');
    $bytes = (string) $response->getContent();
    $info = getimagesizefromstring($bytes);
    expect($info)->not->toBeFalse()
        ->and($info['mime'] ?? null)->toBe('image/jpeg')
        ->and([$info[0] ?? 0, $info[1] ?? 0])->toBe([1200, 630])
        ->and(strlen($bytes))->toBeLessThan(300_000); // acima disso o WhatsApp costuma não mostrar a prévia

    // a foto (4:3) ocupa a altura toda e fica no meio: o canto é o fundo pedido
    $image = imagecreatefromstring($bytes);
    expect($image)->not->toBeFalse();
    $rgb = imagecolorat($image, 5, 5);
    expect([($rgb >> 16) & 0xFF, ($rgb >> 8) & 0xFF, $rgb & 0xFF])->each->toBeLessThan(0x30);
});

it('sem fundo pedido (ou com um valor inválido), o fundo é branco', function () {
    $auth = liveStore();
    $product = createProduct($auth);
    leaveAsVisitor();

    $bytes = (string) test()->withoutToken()->get("/api/v1/storefronts/leiloes-silva/products/{$product['slug']}/share.jpg?fundo=url(x)")->assertOk()->getContent();

    $image = imagecreatefromstring($bytes);
    expect($image)->not->toBeFalse();
    $rgb = imagecolorat($image, 5, 5);
    expect([($rgb >> 16) & 0xFF, ($rgb >> 8) & 0xFF, $rgb & 0xFF])->each->toBeGreaterThan(0xF0);
});

it('não tem prévia para rascunho, produto que não existe ou loja que não existe', function () {
    $auth = liveStore();
    $draft = createProduct($auth, available: false);
    leaveAsVisitor();

    test()->withoutToken()->get("/api/v1/storefronts/leiloes-silva/products/{$draft['slug']}/share.jpg")->assertNotFound();
    test()->get('/api/v1/storefronts/leiloes-silva/products/nao-existe/share.jpg')->assertNotFound();
    test()->get("/api/v1/storefronts/nao-existe/products/{$draft['slug']}/share.jpg")->assertNotFound();
});

it('produto sem foto pronta não tem prévia (o site usa a da loja)', function () {
    $auth = liveStore();
    $product = createProduct($auth);
    DB::table('product_photos')->update(['status' => 'processing']);
    leaveAsVisitor();

    test()->withoutToken()->get("/api/v1/storefronts/leiloes-silva/products/{$product['slug']}/share.jpg")->assertNotFound();
});
