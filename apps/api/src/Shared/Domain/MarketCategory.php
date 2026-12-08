<?php

declare(strict_types=1);

namespace DoleLeilao\Shared\Domain;

/**
 * Categoria da plataforma (D-69): lista fixa, escolhida por lote, que filtra a página Ao vivo.
 * Não é a categoria da loja (livre). O valor é o endereço usado em `/aovivo/{categoria}`.
 */
enum MarketCategory: string
{
    case Watches = 'relogios';
    case PhonesElectronics = 'celulares-eletronicos';
    case ClothingShoes = 'roupas-calcados';
    case Jewelry = 'joias';
    case HomeDecor = 'casa-decoracao';
    case Tools = 'ferramentas';
    case VehiclesParts = 'veiculos-pecas';
    case Collectibles = 'colecionaveis';
    case ArtAntiques = 'arte-antiguidades';
    case Sports = 'esportes';
    case ToysGames = 'brinquedos-games';
    case Other = 'outros';

    /** Lote sem categoria escolhida fica em "Outros". */
    public static function ofLot(?string $value): self
    {
        return $value === null ? self::Other : (self::tryFrom($value) ?? self::Other);
    }

    public function label(): string
    {
        return match ($this) {
            self::Watches => 'Relógios',
            self::PhonesElectronics => 'Celulares e eletrônicos',
            self::ClothingShoes => 'Roupas e calçados',
            self::Jewelry => 'Joias e bijuterias',
            self::HomeDecor => 'Casa e decoração',
            self::Tools => 'Ferramentas',
            self::VehiclesParts => 'Veículos e peças',
            self::Collectibles => 'Colecionáveis',
            self::ArtAntiques => 'Arte e antiguidades',
            self::Sports => 'Esportes',
            self::ToysGames => 'Brinquedos e games',
            self::Other => 'Outros',
        };
    }
}
