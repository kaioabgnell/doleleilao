<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\BillingCustomers;
use DoleLeilao\Billing\Application\Port\PaymentGateway;
use DoleLeilao\Billing\Infrastructure\Stripe\StripeSettings;
use DoleLeilao\Identity\Infrastructure\AuctioneerUser;
use DoleLeilao\Shared\Infrastructure\Scalar;
use DoleLeilao\Storefront\Infrastructure\Eloquent\AuctioneerRecord;
use Illuminate\Support\Facades\DB;

/**
 * Cliente do leiloeiro no gateway (`billing_customers`), criado na primeira vez com o nome da empresa
 * e o e-mail do dono (a Stripe manda o recibo para ele). O CPF/CNPJ não sai daqui. Um por modo da
 * Stripe: o cliente de teste não existe no modo real.
 */
final readonly class GatewayBillingCustomers implements BillingCustomers
{
    public function __construct(private PaymentGateway $gateway) {}

    public function idFor(int $auctioneerId): string
    {
        $mode = StripeSettings::currentMode();
        $existing = DB::table('billing_customers')->where('auctioneer_id', $auctioneerId)->where('gateway_mode', $mode)->value('gateway_customer_id');
        if (is_string($existing)) {
            return $existing;
        }

        $auctioneer = AuctioneerRecord::query()->findOrFail($auctioneerId);
        $owner = AuctioneerUser::query()->where('auctioneer_id', $auctioneerId)->orderBy('id')->first();
        $id = $this->gateway->createCustomer($auctioneerId, $auctioneer->public_id, $auctioneer->company_name, $owner?->email);
        $now = now();
        // Duas requisições ao mesmo tempo: fica o primeiro cliente gravado.
        DB::table('billing_customers')->insertOrIgnore(['auctioneer_id' => $auctioneerId, 'gateway_mode' => $mode, 'gateway_customer_id' => $id, 'created_at' => $now, 'updated_at' => $now]);

        return Scalar::string(DB::table('billing_customers')->where('auctioneer_id', $auctioneerId)->where('gateway_mode', $mode)->value('gateway_customer_id'));
    }
}
