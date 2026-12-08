<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** O que a cobrança paga: a taxa dos itens vendidos de um lote (D-54) ou o patrocínio dele (D-73). */
enum PaymentKind: string
{
    case AuctionFee = 'auction_fee';
    case Sponsorship = 'sponsorship';
}
