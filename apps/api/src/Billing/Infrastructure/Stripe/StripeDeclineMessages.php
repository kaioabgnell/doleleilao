<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Stripe;

/**
 * Motivo da recusa do cartão em português, a partir do `decline_code` (ou `code`) da Stripe.
 * Perda, roubo e suspeita de fraude aparecem como recusa genérica, como a Stripe recomenda.
 */
final class StripeDeclineMessages
{
    private const string GENERIC = 'O banco recusou a cobrança. Fale com o banco ou use outro cartão.';

    public static function for(?string $code): string
    {
        return match ($code) {
            'insufficient_funds' => 'Saldo ou limite insuficiente no cartão.',
            'expired_card' => 'O cartão está vencido. Cadastre outro em Configurações → Pagamento.',
            'incorrect_cvc', 'invalid_cvc' => 'O código de segurança do cartão está incorreto.',
            'incorrect_number', 'invalid_number' => 'O número do cartão está incorreto.',
            'invalid_expiry_month', 'invalid_expiry_year' => 'A validade do cartão está incorreta.',
            'card_not_supported', 'transaction_not_allowed' => 'Este cartão não aceita este tipo de cobrança. Use outro cartão ou pague com Pix.',
            'currency_not_supported' => 'Este cartão não aceita cobranças em reais.',
            'card_velocity_exceeded', 'withdrawal_count_limit_exceeded' => 'O cartão passou do limite de uso. Tente mais tarde, use outro cartão ou pague com Pix.',
            'authentication_required' => 'O banco pediu para você confirmar esta cobrança. Pague em Configurações → Cobranças.',
            'processing_error' => 'Houve um erro ao processar o cartão. Tente de novo em alguns minutos.',
            'try_again_later' => 'O banco não respondeu. Tente de novo em alguns minutos.',
            default => self::GENERIC,
        };
    }
}
