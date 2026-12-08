<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Application;

/** Item de um lote listado, na busca e em "Procurados por você". Leva à página do produto na loja. */
final readonly class DiscoveryItem
{
    public function __construct(
        public string $publicId,
        public string $title,
        public ?string $productSlug,
        public ?string $thumbUrl,
        public DiscoveryAuction $auction,
    ) {}
}
