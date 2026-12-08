<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** Bandeira do cartão do leiloeiro, como o gateway informa (D-77). Outra bandeira vira `Other`. */
enum CardBrand: string
{
    case Visa = 'visa';
    case Mastercard = 'mastercard';
    case Elo = 'elo';
    case Amex = 'amex';
    case Hipercard = 'hipercard';
    case Diners = 'diners';
    case Other = 'other';

    /** `display_brand` da Stripe ("visa", "mastercard", "american_express", "elo"…) ou `brand` ("amex"). */
    public static function fromGateway(?string $brand): self
    {
        return match (strtolower(str_replace([' ', '-'], '_', (string) $brand))) {
            'visa' => self::Visa,
            'mastercard' => self::Mastercard,
            'elo' => self::Elo,
            'amex', 'american_express' => self::Amex,
            'hipercard' => self::Hipercard,
            'diners', 'diners_club' => self::Diners,
            default => self::Other,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Visa => 'Visa',
            self::Mastercard => 'Mastercard',
            self::Elo => 'Elo',
            self::Amex => 'American Express',
            self::Hipercard => 'Hipercard',
            self::Diners => 'Diners Club',
            self::Other => 'Cartão',
        };
    }
}
