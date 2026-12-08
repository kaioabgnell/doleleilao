<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Domain\CreditCard;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentCardRecord;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;

/** Sempre pelo `auctioneer_id` informado: também é lido na fila, fora de uma loja definida. */
final class EloquentPaymentCardRepository implements PaymentCardRepository
{
    public function findFor(int $auctioneerId): ?CreditCard
    {
        $record = PaymentCardRecord::withoutGlobalScope('tenant')->where('auctioneer_id', $auctioneerId)->first();

        return $record === null ? null : self::toDomain($record);
    }

    public function save(int $auctioneerId, CreditCard $card): void
    {
        PaymentCardRecord::withoutGlobalScope('tenant')->updateOrCreate(['auctioneer_id' => $auctioneerId], [
            'brand' => $card->brand,
            'last4' => $card->last4,
            'holder_name' => $card->holderName,
            'exp_month' => $card->expMonth,
            'exp_year' => $card->expYear,
            'gateway_payment_method_id' => $card->paymentMethodId,
            'gateway_mode' => $card->paymentMethodId === null ? null : StripeSettings::currentMode(),
        ]);
    }

    /** Cartão de outro modo da Stripe (cadastrado no teste, e agora é real) fica sem o id: precisa ser cadastrado de novo. */
    public static function toDomain(PaymentCardRecord $record): CreditCard
    {
        $paymentMethod = $record->gateway_mode === StripeSettings::currentMode() ? $record->gateway_payment_method_id : null;

        return new CreditCard($record->brand, $record->last4, $record->holder_name, $record->exp_month, $record->exp_year, $paymentMethod);
    }
}
