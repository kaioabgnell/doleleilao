<?php

declare(strict_types=1);

use DoleLeilao\Storefront\Domain\CustomCss;
use DoleLeilao\Storefront\Domain\InvalidCustomCss;

it('aceita CSS comum e normaliza quebras de linha e espaços nas pontas', function () {
    $css = CustomCss::from("  .sf-header {\r\n  border-bottom: 1px solid #eee;\r\n}\n\n");

    expect($css->css)->toBe(".sf-header {\n  border-bottom: 1px solid #eee;\n}")
        ->and($css->isEmpty())->toBeFalse();
});

it('vazio é a loja sem CSS', function () {
    expect(CustomCss::from("  \n ")->isEmpty())->toBeTrue();
});

it('aceita seletores e consultas que usam > e <', function () {
    $css = ".sf-card > img { border-radius: 0 }\n@media (width < 640px) { .sf-hero { padding: 0 } }";

    expect(CustomCss::from($css)->css)->toBe($css);
});

it('aceita imagem embutida (data:) e referência dentro da própria página (#)', function () {
    $css = '.sf-hero { background-image: url("data:image/svg+xml,%3Csvg%3E%3C/svg%3E") } .x { filter: url( #sombra ) }';

    expect(CustomCss::from($css)->css)->toBe($css);
});

it('recusa o que fecharia a tag de estilo da página', function (string $css) {
    expect(fn () => CustomCss::from($css))->toThrow(InvalidCustomCss::class, 'sem HTML');
})->with([
    ['.a{color:red}</style><script>alert(1)</script>'],
    ['.a{color:red}</STYLE>'],
]);

it('recusa endereços externos, que poderiam enviar dados dos participantes para fora', function (string $css) {
    expect(fn () => CustomCss::from($css))->toThrow(InvalidCustomCss::class, 'endereço');
})->with([
    'url simples' => ['input[value^="1"] { background: url(https://exemplo.com/1) }'],
    'url com aspas e espaço' => ['.a { background: url( "//exemplo.com/a.png" ) }'],
    'url relativa' => ['.a { cursor: url(/x.cur), auto }'],
    'url com escape' => ['.a { background: \75 rl(https://exemplo.com) }'],
    'url com escape curto' => ['.a { background: u\rl(https://exemplo.com) }'],
    'url com comentário no meio' => ['.a { background: u/**/rl(https://exemplo.com) }'],
    'url em maiúsculas' => ['.a { background: URL(https://exemplo.com) }'],
    'fonte externa' => ['@font-face { font-family: X; src: url(https://exemplo.com/x.woff2) }'],
    'image-set com texto' => ['.a { background: image-set("https://exemplo.com/a.png" 1x) }'],
    'image-set com prefixo' => ['.a { background: -webkit-image-set("https://exemplo.com/a.png" 1x) }'],
    'src()' => ['.a { background: src("https://exemplo.com/a.png") }'],
]);

it('recusa @import', function (string $css) {
    expect(fn () => CustomCss::from($css))->toThrow(InvalidCustomCss::class, '@import');
})->with([
    ['@import "https://exemplo.com/a.css";'],
    ['@IMPORT url(a.css);'],
    ['@\69mport "a.css";'],
]);

it('recusa recursos antigos que rodam código', function (string $css) {
    expect(fn () => CustomCss::from($css))->toThrow(InvalidCustomCss::class, 'não é aceito');
})->with([
    ['.a { width: expression(alert(1)) }'],
    ['.a { behavior: url-less.htc }'],
    ['.a { -moz-binding: none }'],
    ['.a { background: "javascript:alert(1)" }'],
]);

it('recusa chaves sem par', function (string $css, string $message) {
    expect(fn () => CustomCss::from($css))->toThrow(InvalidCustomCss::class, $message);
})->with([
    ['.a { color: red', 'falta fechar'],
    ['.a { color: red } }', 'sobrando'],
]);

it('chaves dentro de texto e de comentário não contam', function () {
    $css = ".a::after { content: \"{\" } /* } */ .b { content: '}' }";

    expect(CustomCss::from($css)->css)->toBe($css);
});

it('recusa CSS longo demais', function () {
    expect(fn () => CustomCss::from(str_repeat('a', CustomCss::MAX + 1)))->toThrow(InvalidCustomCss::class, 'até 50.000 caracteres');
});

it('escape fora do Unicode vira caractere de substituição, sem erro', function () {
    expect(CustomCss::from('.a::after { content: "\FFFFFF\D800\0" }')->css)->toBe('.a::after { content: "\FFFFFF\D800\0" }');
});
