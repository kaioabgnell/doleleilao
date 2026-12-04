<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Domain;

/**
 * CSS que o leiloeiro escreve para ajustar o visual da loja (D-66). Vai para uma tag de estilo nas
 * páginas da loja, onde o participante digita CPF e senha. Por isso nada pode buscar um endereço
 * (url(), image-set(), src(), @import): um seletor como `input[value^="1"]` com imagem de fundo num
 * site de fora mandaria o que a pessoa digita para lá. Só valem imagens embutidas (`data:`) e
 * referências dentro da própria página (`#id`). "</" também é recusado: fecharia a tag de estilo.
 * As verificações rodam sem comentários, com os escapes do CSS decodificados e em minúsculas, que é
 * como o navegador lê.
 */
final readonly class CustomCss
{
    public const int MAX = 50_000;

    /** @var array<string, string> trecho (já normalizado) => nome mostrado no erro */
    private const array LEGACY = [
        'expression(' => 'expression()',
        'javascript:' => 'javascript:',
        '-moz-binding' => '-moz-binding',
    ];

    private function __construct(public string $css) {}

    public static function from(string $css): self
    {
        $css = trim(str_replace(["\r\n", "\r"], "\n", $css));
        if (mb_strlen($css) > self::MAX) {
            throw InvalidCustomCss::because('O CSS pode ter até 50.000 caracteres.');
        }
        if (str_contains($css, '</')) {
            throw InvalidCustomCss::because('O CSS não pode ter “</”. Escreva só regras de estilo, sem HTML.');
        }

        $plain = self::plain($css);
        if (str_contains($plain, '@import')) {
            throw InvalidCustomCss::because('@import não é aceito. Escreva todo o CSS aqui.');
        }
        foreach (self::LEGACY as $needle => $name) {
            if (str_contains($plain, $needle)) {
                throw InvalidCustomCss::because("“{$name}” não é aceito no CSS da loja.");
            }
        }
        if (preg_match('/(?<![a-z0-9_-])behavior\s*:/', $plain) === 1) {
            throw InvalidCustomCss::because('“behavior” não é aceito no CSS da loja.');
        }
        if (self::fetchesSomething($plain)) {
            throw InvalidCustomCss::because(
                'Imagens e fontes por endereço (url, image-set, src) não são aceitas: elas poderiam mandar o que '
                .'o participante digita para outro site. Use uma imagem embutida (url(data:image/…)) ou as fotos e as fontes da loja.',
            );
        }
        self::checkBraces($css);

        return new self($css);
    }

    public function isEmpty(): bool
    {
        return $this->css === '';
    }

    /** Sem comentários, com os escapes decodificados (`\75 rl` = `url`) e em minúsculas. */
    private static function plain(string $css): string
    {
        $css = (string) preg_replace('~/\*.*?(?:\*/|$)~s', '', $css);
        $css = (string) preg_replace_callback(
            '/\\\\([0-9a-fA-F]{1,6})[ \t\n\f]?|\\\\(.)/s',
            static function (array $m): string {
                if ($m[1] === '') {
                    return $m[2];
                }
                // Como o navegador: zero, metade de par substituto ou acima de U+10FFFF viram U+FFFD.
                $code = (int) hexdec($m[1]);
                $valid = $code > 0 && $code <= 0x10FFFF && ($code < 0xD800 || $code > 0xDFFF);

                return $valid ? mb_chr($code, 'UTF-8') : "\u{FFFD}";
            },
            $css,
        );

        return strtolower($css);
    }

    /** url() fora de `data:` e `#`, image-set() (aceita endereço em texto) e src(). */
    private static function fetchesSomething(string $plain): bool
    {
        return preg_match('/url\s*+\(\s*+["\']?+\s*+(?!data:|#)/', $plain) === 1
            || preg_match('/image-set\s*\(/', $plain) === 1
            || preg_match('/(?<![a-z0-9_-])src\s*\(/', $plain) === 1;
    }

    /** Conta as chaves fora de textos e comentários, para avisar de uma regra sem fechar. */
    private static function checkBraces(string $css): void
    {
        $depth = 0;
        $quote = null;
        $length = strlen($css);
        for ($i = 0; $i < $length; $i++) {
            $char = $css[$i];
            if ($quote !== null) {
                if ($char === '\\') {
                    $i++;
                } elseif ($char === $quote || $char === "\n") {
                    $quote = null;
                }

                continue;
            }
            if ($char === '/' && ($css[$i + 1] ?? '') === '*') {
                $end = strpos($css, '*/', $i + 2);
                if ($end === false) {
                    break;
                }
                $i = $end + 1;

                continue;
            }
            if ($char === '\\') {
                $i++;
            } elseif ($char === '"' || $char === "'") {
                $quote = $char;
            } elseif ($char === '{') {
                $depth++;
            } elseif ($char === '}' && --$depth < 0) {
                throw InvalidCustomCss::because('Confira as chaves: há uma } sobrando.');
            }
        }
        if ($depth > 0) {
            throw InvalidCustomCss::because('Confira as chaves: falta fechar uma { com }.');
        }
    }
}
