<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\Problem;
use App\Http\Resources\AuctionItemResource;
use App\Http\Resources\DiscoveryPresenter;
use DoleLeilao\Auction\Infrastructure\Eloquent\AuctionRecord;
use DoleLeilao\Billing\Application\PaySponsorship;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\SponsorshipPaid;
use DoleLeilao\Billing\Application\SponsorshipPaymentRequired;
use DoleLeilao\Billing\Application\StartSponsorshipPayment;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Billing\Domain\PaymentMethod;
use DoleLeilao\Discovery\Application\ChooseSponsorship;
use DoleLeilao\Discovery\Application\Port\SponsorshipPlanRepository;
use DoleLeilao\Discovery\Application\Port\SponsorshipRepository;
use DoleLeilao\Discovery\Application\RemoveSponsorship;
use DoleLeilao\Discovery\Domain\Sponsorship;
use DoleLeilao\Discovery\Domain\SponsorshipPlan;
use DoleLeilao\Discovery\Domain\SponsorshipTier;
use DoleLeilao\Storefront\Infrastructure\Eloquent\StorefrontSettingsRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * "Patrocinar leilão" no cadastro do lote (RF-S02 a RF-S05, RF-S09). O plano é cobrado na hora
 * (D-73, D-77) e só é gravado com a cobrança paga: no cartão cadastrado (o banco pode pedir
 * confirmação, 3DS) ou com Pix. Sem cartão, 422 em `payment_card` e o site abre o cadastro do cartão.
 */
final class SponsorshipController
{
    use ResolvesAuctioneerUser;

    public function __construct(
        private readonly SponsorshipPlanRepository $plans,
        private readonly SponsorshipRepository $sponsorships,
        private readonly PaySponsorship $payments,
    ) {}

    /** Planos ativos para o modal, com "esgotado", se a loja está na página Ao vivo e o cartão do débito. */
    public function plans(Request $request, PaymentCardRepository $cards): JsonResponse
    {
        $auctioneerId = $this->currentUser($request)->auctioneer_id;
        $settings = StorefrontSettingsRecord::query()->where('auctioneer_id', $auctioneerId)->first();
        $card = $cards->findFor($auctioneerId);
        $card = $card?->canBeCharged() === true ? $card : null;
        $plans = array_values(array_filter($this->plans->all(), static fn (SponsorshipPlan $p): bool => $p->active));

        return response()->json([
            'data' => array_map(fn (SponsorshipPlan $p): array => DiscoveryPresenter::plan($p, $p->isSoldOut($this->sponsorships->countActive($p->tier, 0))), $plans),
            'listed_in_discovery' => $settings === null || $settings->listed_in_discovery,
            'card' => $card === null ? null : ['brand_label' => $card->brand->label(), 'last4' => $card->last4],
        ]);
    }

    /**
     * `{plan, method?: card|pix, payment_id?}`: escolhe ou troca o plano do lote, pelas regras do ciclo
     * (422 em `plan`). Com valor a cobrar, cobra antes de gravar:
     * - cartão aprovado: grava e devolve `sponsorship`;
     * - o banco pediu confirmação: 202 com `payment.requires_action.client_secret`; o site confirma e
     *   manda de novo com `payment_id`;
     * - Pix: 202 com `payment.pix` (QR code); o plano vale quando o Pix for pago;
     * - recusado: 422 em `payment_card`, com `payment_id` para tentar com Pix na mesma cobrança.
     */
    public function update(Request $request, string $auction, ChooseSponsorship $choose, StartSponsorshipPayment $start): JsonResponse
    {
        $request->validate([
            'plan' => ['required', Rule::enum(SponsorshipTier::class)],
            'method' => ['nullable', Rule::enum(PaymentMethod::class)],
            'payment_id' => ['nullable', 'string', 'size:26'],
        ], ['plan.required' => 'Escolha um plano.']);
        $record = $this->find($auction);
        $tier = SponsorshipTier::from($request->string('plan')->value());
        $paymentId = $request->filled('payment_id') ? $request->string('payment_id')->value() : null;

        try {
            $sponsorship = $choose->handle($record->id, $tier, paidWith: $paymentId);
        } catch (SponsorshipPaymentRequired $required) {
            $plan = $this->plans->find($tier) ?? abort(422);
            $method = $request->enum('method', PaymentMethod::class) ?? PaymentMethod::Card;
            ['payment' => $payment, 'outcome' => $outcome] = $start->handle(
                $record->id, $record->auctioneer_id, $record->name, $tier->value, $plan->name, $required->amount, $method,
                config()->integer('services.stripe.sponsorship_pix_expires_seconds'), retry: $paymentId,
            );
            if ($outcome === null || $outcome->requiresAuthentication()) {
                return response()->json(['sponsorship' => null, 'payment' => self::pending($payment, $outcome?->clientSecret)], 202);
            }
            if (! $outcome->paid) {
                return Problem::make(422, (string) $outcome->failureMessage, [
                    'errors' => ['payment_card' => [(string) $outcome->failureMessage]],
                    'payment_id' => $payment->publicId,
                ]);
            }
            try {
                $sponsorship = $choose->handle($record->id, $tier, paidWith: $payment->publicId);
            } catch (\Throwable $e) {
                $this->payments->refundUnused($payment->publicId);
                throw $e;
            }
        }

        return response()->json(['sponsorship' => self::present($sponsorship, $this->payments->paid($record->id))]);
    }

    /** @return array<string, mixed> */
    private static function pending(Payment $payment, ?string $clientSecret): array
    {
        return [
            'id' => $payment->publicId,
            'amount_cents' => $payment->amount->cents,
            'status' => $payment->status->value,
            'requires_action' => $clientSecret === null ? null : ['client_secret' => $clientSecret],
            'pix' => $payment->pix === null ? null : [
                'copy_paste' => $payment->pix->copyPaste,
                'image_url' => $payment->pix->imageUrl,
                'instructions_url' => $payment->pix->instructionsUrl,
                'expires_at' => AuctionItemResource::iso($payment->pix->expiresAt),
            ],
        ];
    }

    /** Remove o patrocínio: só antes de o leilão começar. */
    public function destroy(string $auction, RemoveSponsorship $remove): JsonResponse
    {
        $remove->handle($this->find($auction)->id);

        return response()->json(['sponsorship' => null]);
    }

    /**
     * O plano do lote e o que já foi pago por ele (`paid`: soma dos débitos não estornados).
     *
     * @return array<string, mixed>|null
     */
    public static function present(?Sponsorship $s, ?SponsorshipPaid $paid = null): ?array
    {
        return $s === null ? null : [
            'plan' => $s->tier->value,
            'plan_name' => $s->planName,
            'price_cents' => $s->price->cents,
            'installments' => $s->installments,
            'chosen_at' => AuctionItemResource::iso($s->chosenAt),
            'paid' => $paid === null ? null : [
                'amount_cents' => $paid->amount->cents,
                'card' => $paid->cardBrand === null ? null : ['brand_label' => $paid->cardBrand->label(), 'last4' => $paid->cardLast4],
                'paid_at' => AuctionItemResource::iso($paid->paidAt),
            ],
        ];
    }

    private function find(string $publicId): AuctionRecord
    {
        return AuctionRecord::query()->where('public_id', $publicId)->firstOrFail();
    }
}
