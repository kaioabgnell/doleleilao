<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Modo da Stripe em que cada coisa nasceu (`test` ou `live`, STRIPE_MODE): o cliente, o cartão e as
 * cobranças de teste não valem no modo real. Um cliente por loja e por modo. O que já existe veio
 * das chaves de teste.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('billing_customers', function (Blueprint $table) {
            $table->string('gateway_mode', 4)->default('test')->after('auctioneer_id');
        });
        Schema::table('billing_customers', function (Blueprint $table) {
            $table->dropForeign(['auctioneer_id']);
            $table->dropUnique(['auctioneer_id']);
            $table->unique(['auctioneer_id', 'gateway_mode']);
            $table->foreign('auctioneer_id')->references('id')->on('auctioneers')->cascadeOnDelete();
        });

        Schema::table('payment_cards', function (Blueprint $table) {
            $table->string('gateway_mode', 4)->nullable()->after('gateway_payment_method_id');
        });
        DB::table('payment_cards')->whereNotNull('gateway_payment_method_id')->update(['gateway_mode' => 'test']);

        Schema::table('payments', function (Blueprint $table) {
            $table->string('gateway_mode', 4)->default('test')->after('auctioneer_id');
            $table->index(['gateway_mode', 'status', 'next_attempt_at']);
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropIndex(['gateway_mode', 'status', 'next_attempt_at']);
            $table->dropColumn('gateway_mode');
        });
        Schema::table('payment_cards', fn (Blueprint $t) => $t->dropColumn('gateway_mode'));
        Schema::table('billing_customers', function (Blueprint $table) {
            $table->dropForeign(['auctioneer_id']);
            $table->dropUnique(['auctioneer_id', 'gateway_mode']);
            $table->unique('auctioneer_id');
            $table->foreign('auctioneer_id')->references('id')->on('auctioneers')->cascadeOnDelete();
            $table->dropColumn('gateway_mode');
        });
    }
};
