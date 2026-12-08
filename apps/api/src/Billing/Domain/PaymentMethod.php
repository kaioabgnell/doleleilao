<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** Como a cobrança foi paga (D-77): o cartão cadastrado ou um Pix avulso. */
enum PaymentMethod: string
{
    case Card = 'card';
    case Pix = 'pix';
}
