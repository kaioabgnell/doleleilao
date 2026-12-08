<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use App\Http\Resources\AuctionItemResource;
use DoleLeilao\Billing\Application\FeeExemptions;
use DoleLeilao\Billing\Application\Port\FeeTierRepository;
use DoleLeilao\Billing\Application\Port\PaymentCardRepository;
use DoleLeilao\Billing\Application\SavePaymentCard;
use DoleLeilao\Billing\Application\StartCardSetup;
use DoleLeilao\Billing\Domain\CreditCard;
use DoleLeilao\Billing\Domain\FeeTier;
use DoleLeilao\Billing\Domain\PaymentKind;
use DoleLeilao\Billing\Domain\PaymentStatus;
use DoleLeilao\Billing\Infrastructure\Eloquent\PaymentRecord;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Shared\Domain\Clock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Configurações → Pagamento (D-54, D-77): o cartão onde a taxa e o patrocínio são cobrados e as
 * faixas da taxa (D-47). O número e o CVV nunca chegam aqui: o navegador manda direto para a Stripe
 * (SetupIntent), e a API só confere o resultado e guarda bandeira, final, nome e validade.
 */
final class BillingController
{
    use ResolvesAuctioneerUser;

    public function __construct(
        private readonly PaymentCardRepository $cards,
        private readonly FeeTierRepository $tiers,
        private readonly FeeExemptions $exemptions,
        private readonly Clock $clock,
    ) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->body($this->currentUser($request)->auctioneer_id));
    }

    /**
     * Modo da Stripe em uso e a chave publicável dele (STRIPE_MODE): o site carrega os campos do
     * cartão com ela, então trocar o modo na API não exige reconstruir o site.
     */
    public function gateway(): JsonResponse
    {
        $stripe = StripeSettings::fromConfig();

        return response()->json(['mode' => $stripe->mode, 'publishable_key' => $stripe->publishableKey]);
    }

    /** Começa o cadastro do cartão: o segredo do SetupIntent, usado pelo navegador com a Stripe. */
    public function startCardSetup(Request $request, StartCardSetup $start): JsonResponse
    {
        return response()->json(['client_secret' => $start->handle($this->currentUser($request)->auctioneer_id)]);
    }

    /** `{setup_intent_id}`: o banco já aprovou o cartão no navegador; confere e guarda. */
    public function saveCard(Request $request, SavePaymentCard $save): JsonResponse
    {
        $request->validate(
            ['setup_intent_id' => ['required', 'string', 'max:80', 'starts_with:seti_']],
            ['setup_intent_id.*' => 'Confirme o cartão antes de salvar.'],
        );
        $auctioneerId = $this->currentUser($request)->auctioneer_id;
        $save->handle($auctioneerId, $request->string('setup_intent_id')->value());

        return response()->json($this->body($auctioneerId));
    }

    /** @return array<string, mixed> */
    private function body(int $auctioneerId): array
    {
        $schedule = $this->tiers->schedule();
        $card = $this->cards->findFor($auctioneerId);
        $now = $this->clock->now();
        $start = $schedule->startsAt();

        return [
            'card' => $card?->canBeCharged() === true ? self::card($card) : null,
            // Cartão de antes do gateway (D-54): precisa ser cadastrado de novo para cobrar.
            'legacy_card' => $card !== null && ! $card->canBeCharged() ? self::card($card) : null,
            // Stripe em modo de teste (sandbox): nada é cobrado de verdade.
            'test_mode' => StripeSettings::currentMode() === StripeSettings::TEST,
            'overdue_count' => PaymentRecord::withoutGlobalScope('tenant')->where('auctioneer_id', $auctioneerId)
                ->where('kind', PaymentKind::AuctionFee)->whereIn('status', [PaymentStatus::Failed, PaymentStatus::AwaitingPix])->count(),
            // Isento da taxa por item arrematado pela equipe Dole Leilão (D-83): agenda sem cartão.
            'fee_exempt' => $this->exemptions->isExempt($auctioneerId),
            'fees_start_at' => AuctionItemResource::iso($start),
            // Antes do início (D-47: até 30/11/2026), a plataforma é gratuita.
            'fees_started' => $start !== null && $start <= $now,
            'fee_tiers' => array_map(static fn (FeeTier $t): array => [
                'min_cents' => $t->from->cents,
                'max_cents' => $t->upTo?->cents,
                'rate_bps' => $t->rateBps,
                'valid_from' => AuctionItemResource::iso($t->validFrom),
            ], $schedule->inEffect($now)),
        ];
    }

    /** @return array{brand: string, brand_label: string, last4: string, holder_name: string, exp_month: int, exp_year: int} */
    private static function card(CreditCard $card): array
    {
        return [
            'brand' => $card->brand->value,
            'brand_label' => $card->brand->label(),
            'last4' => $card->last4,
            'holder_name' => $card->holderName,
            'exp_month' => $card->expMonth,
            'exp_year' => $card->expYear,
        ];
    }
}
