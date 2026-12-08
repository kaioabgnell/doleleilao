<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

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

/**
 * Gateway falso dos testes, em memória. O cadastro do cartão decide o comportamento dele:
 * `seti_ok` (Visa 4242, aprova), `seti_declined_charge` (cadastra, mas recusa a cobrança),
 * `seti_3ds` (pede confirmação do banco) e `seti_refused` (o banco não aprova o cadastro).
 */
final class FakePaymentGateway implements PaymentGateway
{
    private const array CARDS = [
        'seti_ok' => ['pm_ok', CardBrand::Visa, '4242'],
        'seti_declined_charge' => ['pm_declined', CardBrand::Mastercard, '0341'],
        'seti_3ds' => ['pm_3ds', CardBrand::Visa, '3155'],
    ];

    /** @var array<string, array{amount: int, status: string, method: ?PaymentMethod, card: ?CreditCard, payment: ?string}> */
    public array $intents = [];

    /** @var list<array{intent: string, amount: int, key: string}> */
    public array $refunds = [];

    /** @var list<string> */
    public array $customers = [];

    /** @var array<string, ChargeOutcome|IssuedPix> */
    private array $idempotent = [];

    private int $sequence = 0;

    public function createCustomer(int $auctioneerId, string $reference, string $name, ?string $email): string
    {
        // Como na Stripe, cada cliente criado tem um id novo (ex.: um no modo de teste, outro no real).
        return $this->customers[] = "cus_{$auctioneerId}_".(count($this->customers) + 1);
    }

    public function startCardSetup(string $customerId): string
    {
        return "seti_secret_{$customerId}";
    }

    public function finishCardSetup(string $customerId, string $setupIntentId): CreditCard
    {
        $card = self::CARDS[$setupIntentId] ?? null;
        if ($card === null) {
            throw new InvalidCard('card', 'O banco não confirmou este cartão. Confira os dados ou use outro cartão.');
        }

        return new CreditCard($card[1], $card[2], 'MARIA SILVA', 12, 2030, $card[0]);
    }

    public function chargeCard(ChargeRequest $request, CreditCard $card, bool $offSession): ChargeOutcome
    {
        if (isset($this->idempotent[$request->idempotencyKey]) && $this->idempotent[$request->idempotencyKey] instanceof ChargeOutcome) {
            return $this->idempotent[$request->idempotencyKey];
        }
        $id = $this->intent($request);
        if ($this->intents[$id]['status'] === 'succeeded') {
            return ChargeOutcome::paid($id);
        }
        $this->update($id, card: $card, method: PaymentMethod::Card);
        $outcome = match ($card->paymentMethodId) {
            'pm_ok' => ChargeOutcome::paid($id),
            'pm_3ds' => $offSession
                ? ChargeOutcome::declined($id, 'authentication_required', 'O banco pediu para você confirmar esta cobrança. Pague em Configurações → Cobranças.')
                : ChargeOutcome::requiresAction($id, "{$id}_secret"),
            default => ChargeOutcome::declined($id, 'insufficient_funds', 'Saldo ou limite insuficiente no cartão.'),
        };
        $this->update($id, status: match (true) {
            $outcome->paid => 'succeeded',
            $outcome->requiresAuthentication() => 'requires_action',
            default => 'requires_payment_method',
        });

        return $this->idempotent[$request->idempotencyKey] = $outcome;
    }

    public function startPix(ChargeRequest $request, int $expiresInSeconds): IssuedPix
    {
        if (isset($this->idempotent[$request->idempotencyKey]) && $this->idempotent[$request->idempotencyKey] instanceof IssuedPix) {
            return $this->idempotent[$request->idempotencyKey];
        }
        $id = $this->intent($request);
        $this->update($id, status: 'requires_action', method: PaymentMethod::Pix);

        return $this->idempotent[$request->idempotencyKey] = new IssuedPix($id, new PixCode(
            "00020101021226850014br.gov.bcb.pix{$id}",
            "https://qr.stripe.test/{$id}.png",
            "https://payments.stripe.test/qr/{$id}",
            (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->modify("+{$expiresInSeconds} seconds"),
        ));
    }

    public function retrieve(string $intentId): GatewayPayment
    {
        $intent = $this->intents[$intentId] ?? throw new \RuntimeException("PaymentIntent {$intentId} não existe.");
        $card = $intent['method'] === PaymentMethod::Card ? $intent['card'] : null;

        return new GatewayPayment(
            $intentId,
            Money::fromCents($intent['amount']),
            $intent['status'] === 'succeeded',
            in_array($intent['status'], ['requires_payment_method', 'canceled'], true),
            $intent['status'] === 'succeeded' ? $intent['method'] : null,
            $card?->brand,
            $card?->last4,
            $intent['payment'],
        );
    }

    public function refund(string $intentId, Money $amount, string $idempotencyKey): void
    {
        foreach ($this->refunds as $refund) {
            if ($refund['key'] === $idempotencyKey) {
                return;
            }
        }
        $this->refunds[] = ['intent' => $intentId, 'amount' => $amount->cents, 'key' => $idempotencyKey];
    }

    /** O leiloeiro pagou o Pix no app do banco. */
    public function payPix(string $intentId): void
    {
        $this->update($intentId, status: 'succeeded', method: PaymentMethod::Pix);
    }

    public function expirePix(string $intentId): void
    {
        $this->update($intentId, status: 'requires_payment_method');
    }

    /** O leiloeiro confirmou a cobrança no app do banco (3DS). */
    public function completeAuthentication(string $intentId): void
    {
        $this->update($intentId, status: 'succeeded');
    }

    public function refundedTotal(): int
    {
        return array_sum(array_column($this->refunds, 'amount'));
    }

    private function intent(ChargeRequest $request): string
    {
        $id = $request->intentId ?? 'pi_fake_'.(++$this->sequence);
        $this->intents[$id] ??= ['amount' => $request->amount->cents, 'status' => 'requires_payment_method', 'method' => null, 'card' => null, 'payment' => $request->metadata['payment_public_id'] ?? null];
        $this->update($id, amount: $request->amount->cents);

        return $id;
    }

    private function update(string $id, ?int $amount = null, ?string $status = null, ?PaymentMethod $method = null, ?CreditCard $card = null): void
    {
        $intent = $this->intents[$id] ?? throw new \RuntimeException("PaymentIntent {$id} não existe.");
        $this->intents[$id] = [
            'amount' => $amount ?? $intent['amount'],
            'status' => $status ?? $intent['status'],
            'method' => $method ?? $intent['method'],
            'card' => $card ?? $intent['card'],
            'payment' => $intent['payment'],
        ];
    }
}
