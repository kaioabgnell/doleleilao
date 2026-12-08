<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Cobrança de verdade pela Stripe (D-77). `payments` é cada cobrança no gateway (a taxa de um lote,
 * um pagamento do patrocínio ou a taxa de um item com a desistência desfeita), listada no histórico
 * (D-80). `billing_customers` liga o leiloeiro ao cliente na Stripe; `gateway_events` guarda os avisos
 * do webhook já recebidos (a Stripe pode mandar o mesmo aviso mais de uma vez).
 * Valores em centavos; datas em UTC. Nunca o número do cartão nem o CVV.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('billing_customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('auctioneer_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('gateway_customer_id', 64)->unique();
            $table->timestamps(6);
        });

        Schema::table('payment_cards', function (Blueprint $table) {
            // Cartão sem este id foi cadastrado antes do gateway e não serve para cobrar (D-54).
            $table->string('gateway_payment_method_id', 64)->nullable()->after('exp_year');
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 16);
            $table->foreignId('fee_charge_id')->nullable()->constrained()->nullOnDelete();
            // Só na cobrança da taxa de um item cuja desistência foi desfeita (D-79).
            $table->foreignId('award_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('sponsorship_payment_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('auction_id')->nullable()->constrained()->nullOnDelete();
            $table->string('auction_name', 80);
            $table->string('description', 120);
            $table->string('plan_key', 16)->nullable();
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('refunded_amount')->default(0);
            $table->string('status', 16)->default('pending');
            $table->string('method', 8)->nullable();
            $table->string('card_brand', 16)->nullable();
            $table->char('card_last4', 4)->nullable();
            $table->string('gateway_intent_id', 64)->nullable()->unique();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->dateTime('next_attempt_at', 6)->nullable();
            $table->string('failure_code', 40)->nullable();
            $table->string('failure_message', 255)->nullable();
            $table->text('pix_copy_paste')->nullable();
            $table->string('pix_image_url', 500)->nullable();
            $table->string('pix_instructions_url', 500)->nullable();
            $table->dateTime('pix_expires_at', 6)->nullable();
            $table->dateTime('paid_at', 6)->nullable();
            $table->timestamps(6);

            $table->index(['auctioneer_id', 'created_at']);
            $table->index(['auctioneer_id', 'status']);
            $table->index(['status', 'next_attempt_at']);
        });

        Schema::create('gateway_events', function (Blueprint $table) {
            $table->id();
            $table->string('event_id', 80)->unique();
            $table->string('type', 80);
            $table->string('intent_id', 64)->nullable()->index();
            $table->dateTime('processed_at', 6)->nullable();
            $table->timestamps(6);
        });

        // Pago com Pix não tem cartão.
        Schema::table('sponsorship_payments', function (Blueprint $table) {
            $table->string('card_brand', 16)->nullable()->change();
            $table->char('card_last4', 4)->nullable()->change();
        });

        // Desistência estorna a taxa do item (D-79).
        Schema::table('award_fees', function (Blueprint $table) {
            $table->dateTime('refunded_at', 6)->nullable()->after('fee_amount');
        });
    }

    public function down(): void
    {
        Schema::table('award_fees', fn (Blueprint $t) => $t->dropColumn('refunded_at'));
        Schema::dropIfExists('gateway_events');
        Schema::dropIfExists('payments');
        Schema::table('payment_cards', fn (Blueprint $t) => $t->dropColumn('gateway_payment_method_id'));
        Schema::dropIfExists('billing_customers');
    }
};
