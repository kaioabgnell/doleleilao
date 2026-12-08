<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Destaque da página Ao vivo pago na hora em que é escolhido (D-73): um débito por pagamento, com o
 * cartão e o plano daquele momento, e o estorno. O lote pode ser apagado depois (fica o nome).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sponsorship_payments', function (Blueprint $table) {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('auction_id')->nullable()->constrained()->nullOnDelete();
            $table->string('auction_name', 80);
            $table->string('plan_key', 16);
            $table->string('plan_name', 40);
            $table->unsignedBigInteger('amount');
            $table->string('card_brand', 16);
            $table->char('card_last4', 4);
            $table->string('status', 12)->default('charged');
            $table->dateTime('charged_at', 6);
            $table->dateTime('refunded_at', 6)->nullable();
            $table->timestamps(6);

            $table->index(['auction_id', 'status']);
            $table->index(['auctioneer_id', 'charged_at']);
        });

        // O destaque deixou de entrar no débito do lote (D-73). Bancos que rodaram a primeira versão
        // da migração da página Ao vivo têm estas colunas.
        if (Schema::hasColumn('fee_charges', 'sponsorship_cents')) {
            Schema::table('fee_charges', fn (Blueprint $t) => $t->dropColumn(['sponsorship_plan', 'sponsorship_cents']));
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('sponsorship_payments');
    }
};
