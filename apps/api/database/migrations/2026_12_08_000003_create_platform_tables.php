<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Painel do dono da plataforma (D-81): contas de acesso da equipe Dole Leilão, o registro do que
 * ela fez em cada leiloeiro (banir, reativar, isentar) e os períodos de isenção de taxa (D-83).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_admins', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->string('email')->unique();
            $table->string('password');
            $table->dateTime('last_login_at', 6)->nullable();
            $table->timestamps(6);
        });

        Schema::create('platform_actions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('platform_admin_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->string('action', 16);
            $table->string('reason', 500)->nullable();
            $table->dateTime('created_at', 6);

            $table->index(['auctioneer_id', 'created_at']);
        });

        // Isenção da taxa por item arrematado (D-83): ligar abre um período, desligar fecha.
        Schema::create('fee_exemptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->dateTime('starts_at', 6);
            $table->dateTime('ends_at', 6)->nullable();
            $table->string('reason', 500)->nullable();
            $table->foreignId('granted_by')->nullable()->constrained('platform_admins')->nullOnDelete();
            $table->timestamps(6);

            $table->index(['auctioneer_id', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fee_exemptions');
        Schema::dropIfExists('platform_actions');
        Schema::dropIfExists('platform_admins');
    }
};
