<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/**
 * Situação de uma cobrança no gateway (D-77, D-78). `failed` é a cobrança recusada que ainda deve
 * ser paga (bloqueia agendar e patrocinar); `canceled` é a que deixou de existir (o Pix do
 * patrocínio expirou ou a desistência zerou a taxa).
 */
enum PaymentStatus: string
{
    case Pending = 'pending';
    case AwaitingPix = 'awaiting_pix';
    case Paid = 'paid';
    case Failed = 'failed';
    case Canceled = 'canceled';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Em processamento',
            self::AwaitingPix => 'Aguardando Pix',
            self::Paid => 'Paga',
            self::Failed => 'Recusada',
            self::Canceled => 'Cancelada',
        };
    }

    /** Ainda pode ser paga pelo leiloeiro (cartão ou Pix). */
    public function isOpen(): bool
    {
        return in_array($this, [self::Pending, self::AwaitingPix, self::Failed], true);
    }
}
