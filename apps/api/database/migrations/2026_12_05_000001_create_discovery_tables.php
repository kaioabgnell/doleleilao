<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Página Ao vivo e destaques (D-67 a D-72, specs/11-pagina-ao-vivo.md): interruptores da loja,
 * categoria da plataforma no lote, planos de destaque, patrocínio do lote e cliques vindos da página.
 * O pagamento do destaque fica em `sponsorship_payments` (D-73). Valores em centavos; datas em UTC.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('storefront_settings', function (Blueprint $table) {
            $table->boolean('listed_in_discovery')->default(true);
            $table->boolean('show_city')->default(false);
        });

        Schema::table('auctions', function (Blueprint $table) {
            // Chave de MarketCategory; nulo = Outros.
            $table->string('market_category', 32)->nullable();
            $table->index(['status', 'market_category']);
        });

        // Tabela da plataforma, sem auctioneer_id e sem tela: mudar preço ou texto é editar a linha (RF-S01).
        Schema::create('sponsorship_plans', function (Blueprint $table) {
            $table->id();
            $table->string('key', 16)->unique();
            $table->string('name', 40);
            $table->unsignedBigInteger('price_cents');
            $table->unsignedTinyInteger('installments')->default(3);
            $table->unsignedTinyInteger('position');
            $table->boolean('recommended')->default(false);
            $table->boolean('active')->default(true);
            $table->unsignedInteger('max_active')->nullable(); // nulo = sem limite de vagas
            $table->json('summary');
            $table->json('details');
            $table->timestamps(6);
        });

        $now = now('UTC');
        $plans = [
            [
                'key' => 'diamond', 'name' => 'Diamante', 'price_cents' => 9990, 'position' => 1, 'recommended' => true,
                'summary' => [
                    'Vaga em Anúncios patrocinados, no topo da página',
                    'Primeiro em Ao vivo agora e no dia do seu leilão',
                    'Topo da busca, com o rótulo Patrocinado',
                    'Selo Destaque e card maior',
                ],
                'details' => [
                    ['title' => 'Anúncios patrocinados', 'body' => 'Seu leilão entra no carrossel do topo da página, o primeiro que as pessoas veem. Só leilões Diamante aparecem nele.'],
                    ['title' => 'Primeiro da lista', 'body' => 'Na lista de leilões ao vivo e na agenda do dia do seu leilão, ele aparece antes dos outros.'],
                    ['title' => 'Topo da busca', 'body' => 'Quando alguém busca um item do seu leilão, ele aparece primeiro, com o rótulo Patrocinado.'],
                    ['title' => 'Selo Destaque', 'body' => 'Um selo no card mostra que o seu leilão está em destaque, e o card fica maior.'],
                ],
            ],
            [
                'key' => 'gold', 'name' => 'Ouro', 'price_cents' => 5990, 'position' => 2, 'recommended' => false,
                'summary' => [
                    'Logo depois dos Diamante em Ao vivo agora e na agenda',
                    'Na frente dos leilões sem destaque na busca',
                    'Selo Destaque',
                ],
                'details' => [
                    ['title' => 'Mais perto do topo', 'body' => 'Na lista de leilões ao vivo e na agenda do dia, seu leilão aparece logo depois dos Diamante.'],
                    ['title' => 'Na frente na busca', 'body' => 'Quando alguém busca um item do seu leilão, ele aparece antes dos leilões sem destaque.'],
                    ['title' => 'Selo Destaque', 'body' => 'Um selo no card mostra que o seu leilão está em destaque.'],
                ],
            ],
            [
                'key' => 'silver', 'name' => 'Prata', 'price_cents' => 2990, 'position' => 3, 'recommended' => false,
                'summary' => ['Selo Destaque', 'Card realçado na lista'],
                'details' => [
                    ['title' => 'Selo Destaque', 'body' => 'Um selo no card mostra que o seu leilão está em destaque.'],
                    ['title' => 'Card realçado', 'body' => 'O card do seu leilão ganha uma borda e um fundo que chamam a atenção na lista.'],
                ],
            ],
        ];
        foreach ($plans as $plan) {
            DB::table('sponsorship_plans')->insert([
                ...$plan,
                'installments' => 3,
                'active' => true,
                'max_active' => null,
                'summary' => json_encode($plan['summary'], JSON_UNESCAPED_UNICODE),
                'details' => json_encode($plan['details'], JSON_UNESCAPED_UNICODE),
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        // Um patrocínio por lote; nome, preço e parcelas congelados na hora em que foi salvo.
        Schema::create('auction_sponsorships', function (Blueprint $table) {
            $table->id();
            $table->char('public_id', 26)->unique();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('auction_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('plan_key', 16);
            $table->string('plan_name', 40);
            $table->unsignedBigInteger('price_cents');
            $table->unsignedTinyInteger('installments');
            $table->dateTime('chosen_at', 6);
            $table->timestamps(6);

            $table->index('plan_key');
        });

        // Cliques nos cards da página Ao vivo, por dia (Brasília). A desduplicação fica no cache.
        Schema::create('discovery_clicks_daily', function (Blueprint $table) {
            $table->id();
            $table->foreignId('auction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('auctioneer_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->string('source', 10); // sponsored | organic
            $table->unsignedInteger('clicks')->default(0);

            $table->unique(['auction_id', 'date', 'source']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('discovery_clicks_daily');
        Schema::dropIfExists('auction_sponsorships');
        Schema::dropIfExists('sponsorship_plans');
        Schema::table('auctions', function (Blueprint $table) {
            $table->dropIndex(['status', 'market_category']);
            $table->dropColumn('market_category');
        });
        Schema::table('storefront_settings', fn (Blueprint $t) => $t->dropColumn(['listed_in_discovery', 'show_city']));
    }
};
