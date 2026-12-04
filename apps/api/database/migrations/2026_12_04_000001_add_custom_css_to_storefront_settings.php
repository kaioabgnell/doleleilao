<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** CSS customizado da loja (D-66), escrito pelo leiloeiro em Configurações. Nulo = sem CSS. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('storefront_settings', function (Blueprint $table) {
            $table->mediumText('custom_css')->nullable();
            $table->dateTime('custom_css_updated_at', 6)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('storefront_settings', fn (Blueprint $t) => $t->dropColumn(['custom_css', 'custom_css_updated_at']));
    }
};
