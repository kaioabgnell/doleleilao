<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Stripe;

use DoleLeilao\Billing\Application\ChargeRequest;
use DoleLeilao\Billing\Application\GatewayPayment;
use DoleLeilao\Billing\Application\IssuedPix;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Domain\CardBrand;
use DoleLeilao\Billing\Domain\ChargeOutcome;
use DoleLeilao\Billing\Domain\CreditCard;
use DoleLeilao\Billing\Domain\InvalidCard;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Billing\Domain\PixCode;
use DoleLeilao\Shared\Domain\Money;
use Stripe\Charge;
use Stripe\Exception\CardException;
use Stripe\PaymentIntent;
use Stripe\PaymentMethod as StripePaymentMethod;
use Stripe\StripeClient;

/**
 * Stripe (D-77, T-47). As formas de pagamento (cartão e Pix) vêm das configurações do Dashboard
 * (`automatic_payment_methods`, sem redirecionamento). Um PaymentIntent por cobrança: a nova
 * tentativa e o Pix depois do cartão recusado confirmam o mesmo PaymentIntent. Toda criação leva
 * uma chave de idempotência: repetir o pedido devolve a mesma resposta, sem cobrar de novo.
 */
final readonly class StripePaymentGateway implements PaymentGateway
{
    private const string CURRENCY = 'brl';

    private const string DESCRIPTOR = 'DOLELEILAO';

    private const array AUTOMATIC = ['enabled' => true, 'allow_redirects' => 'never'];

    public function __construct(private StripeClient $stripe) {}

    public function createCustomer(int $auctioneerId, string $reference, string $name, ?string $email): string
    {
        return $this->stripe->customers->create(array_filter([
            'name' => $name,
            'email' => $email,
            'preferred_locales' => ['pt-BR'],
            'metadata' => ['auctioneer_id' => (string) $auctioneerId, 'auctioneer_public_id' => $reference],
        ]), ['idempotency_key' => "customer:{$reference}"])->id;
    }

    public function startCardSetup(string $customerId): string
    {
        $intent = $this->stripe->setupIntents->create([
            'customer' => $customerId,
            'usage' => 'off_session',
            'automatic_payment_methods' => self::AUTOMATIC,
        ]);

        return (string) $intent->client_secret;
    }

    public function finishCardSetup(string $customerId, string $setupIntentId): CreditCard
    {
        $intent = $this->stripe->setupIntents->retrieve($setupIntentId, ['expand' => ['payment_method']]);
        $method = $intent->payment_method;
        if ($intent->customer !== $customerId || $intent->status !== 'succeeded' || ! $method instanceof StripePaymentMethod || $method->card === null) {
            throw new InvalidCard('card', 'O banco não confirmou este cartão. Confira os dados ou use outro cartão.');
        }
        $this->stripe->customers->update($customerId, ['invoice_settings' => ['default_payment_method' => $method->id]]);
        $card = $method->card;

        return new CreditCard(
            CardBrand::fromGateway($card->display_brand ?? $card->brand),
            (string) $card->last4,
            CreditCard::normalizeHolder($method->billing_details->name ?? null),
            (int) $card->exp_month,
            (int) $card->exp_year,
            $method->id,
        );
    }

    public function chargeCard(ChargeRequest $request, CreditCard $card, bool $offSession): ChargeOutcome
    {
        $options = ['idempotency_key' => $request->idempotencyKey];

        try {
            if ($request->intentId !== null) {
                $intent = $this->reusable($request);
                if ($intent->status === PaymentIntent::STATUS_SUCCEEDED) {
                    return ChargeOutcome::paid($intent->id);
                }
                $intent = $this->stripe->paymentIntents->confirm($intent->id, $offSession
                    ? ['payment_method' => (string) $card->paymentMethodId, 'off_session' => true]
                    : ['payment_method' => (string) $card->paymentMethodId], $options);
            } else {
                $intent = $this->stripe->paymentIntents->create([
                    'amount' => $request->amount->cents,
                    'currency' => self::CURRENCY,
                    'customer' => $request->customerId,
                    'description' => $request->description,
                    'metadata' => $request->metadata,
                    'statement_descriptor_suffix' => self::DESCRIPTOR,
                    'automatic_payment_methods' => self::AUTOMATIC,
                    'payment_method' => (string) $card->paymentMethodId,
                    'off_session' => $offSession,
                    'confirm' => true,
                ], $options);
            }
        } catch (CardException $e) {
            $error = $e->getError();
            $code = $e->getDeclineCode() ?? $e->getStripeCode() ?? 'card_declined';

            return ChargeOutcome::declined($error->payment_intent->id ?? $request->intentId ?? '', $code, StripeDeclineMessages::for($code));
        }

        $lastError = $intent->last_payment_error;
        $code = $lastError->decline_code ?? $lastError->code ?? 'card_declined';

        return match ($intent->status) {
            PaymentIntent::STATUS_SUCCEEDED => ChargeOutcome::paid($intent->id),
            PaymentIntent::STATUS_REQUIRES_ACTION => $offSession
                ? ChargeOutcome::declined($intent->id, 'authentication_required', StripeDeclineMessages::for('authentication_required'))
                : ChargeOutcome::requiresAction($intent->id, (string) $intent->client_secret),
            // Raro no cartão: o aviso do webhook confirma depois.
            PaymentIntent::STATUS_PROCESSING => ChargeOutcome::declined($intent->id, 'processing', 'O banco ainda está processando a cobrança.'),
            default => ChargeOutcome::declined($intent->id, $code, StripeDeclineMessages::for($code)),
        };
    }

    public function startPix(ChargeRequest $request, int $expiresInSeconds): IssuedPix
    {
        $data = ['type' => 'pix'];
        $pixOptions = ['pix' => ['expires_after_seconds' => $expiresInSeconds]];
        $options = ['idempotency_key' => $request->idempotencyKey];
        $intent = $request->intentId !== null
            ? $this->stripe->paymentIntents->confirm($this->reusable($request)->id, ['payment_method_data' => $data, 'payment_method_options' => $pixOptions], $options)
            : $this->stripe->paymentIntents->create([
                'amount' => $request->amount->cents,
                'currency' => self::CURRENCY,
                'customer' => $request->customerId,
                'description' => $request->description,
                'metadata' => $request->metadata,
                'automatic_payment_methods' => self::AUTOMATIC,
                'payment_method_data' => $data,
                'payment_method_options' => $pixOptions,
                'confirm' => true,
            ], $options);

        $code = $intent->next_action?->toArray()['pix_display_qr_code'] ?? null;
        if (! is_array($code) || ! is_string($code['data'] ?? null) || ! is_string($code['image_url_png'] ?? null) || ! is_int($code['expires_at'] ?? null)) {
            throw new \RuntimeException("A Stripe não devolveu o QR code do Pix ({$intent->id}).");
        }
        $instructions = $code['hosted_instructions_url'] ?? null;

        return new IssuedPix($intent->id, new PixCode(
            $code['data'],
            $code['image_url_png'],
            is_string($instructions) ? $instructions : null,
            (new \DateTimeImmutable('@'.$code['expires_at']))->setTimezone(new \DateTimeZone('UTC')),
        ));
    }

    public function retrieve(string $intentId): GatewayPayment
    {
        $intent = $this->stripe->paymentIntents->retrieve($intentId, ['expand' => ['latest_charge']]);
        $details = $intent->latest_charge instanceof Charge ? $intent->latest_charge->payment_method_details?->toArray() : null;
        $type = $details['type'] ?? null;
        $card = $type === 'card' && is_array($details['card'] ?? null) ? $details['card'] : null;
        $brand = $card['display_brand'] ?? $card['brand'] ?? null;
        $last4 = $card['last4'] ?? null;
        $publicId = $intent->metadata->toArray()['payment_public_id'] ?? null;

        return new GatewayPayment(
            $intent->id,
            Money::fromCents($intent->amount),
            $intent->status === PaymentIntent::STATUS_SUCCEEDED,
            in_array($intent->status, [PaymentIntent::STATUS_REQUIRES_PAYMENT_METHOD, PaymentIntent::STATUS_CANCELED], true),
            match ($type) {
                'card' => PaymentMethod::Card,
                'pix' => PaymentMethod::Pix,
                default => null,
            },
            $card === null ? null : CardBrand::fromGateway(is_string($brand) ? $brand : null),
            is_string($last4) ? $last4 : null,
            is_string($publicId) ? $publicId : null,
        );
    }

    public function refund(string $intentId, Money $amount, string $idempotencyKey): void
    {
        $this->stripe->refunds->create(['payment_intent' => $intentId, 'amount' => $amount->cents], ['idempotency_key' => $idempotencyKey]);
    }

    /** O PaymentIntent da cobrança, com o valor acertado se a desistência mudou a cobrança (D-79). */
    private function reusable(ChargeRequest $request): PaymentIntent
    {
        $intent = $this->stripe->paymentIntents->retrieve((string) $request->intentId);
        if ($intent->status !== PaymentIntent::STATUS_SUCCEEDED && (int) $intent->amount !== $request->amount->cents) {
            $intent = $this->stripe->paymentIntents->update($intent->id, ['amount' => $request->amount->cents]);
        }

        return $intent;
    }
}
