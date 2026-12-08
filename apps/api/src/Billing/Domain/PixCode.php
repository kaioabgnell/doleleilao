<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** QR code do Pix avulso (D-77): o "copia e cola", a imagem, a página de instruções e a validade. */
final readonly class PixCode
{
    public function __construct(
        public string $copyPaste,
        public string $imageUrl,
        public ?string $instructionsUrl,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
