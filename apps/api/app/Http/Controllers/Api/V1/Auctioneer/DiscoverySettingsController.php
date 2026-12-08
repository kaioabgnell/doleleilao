<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Auctioneer;

use DoleLeilao\Discovery\Application\Port\SponsorshipRepository;
use DoleLeilao\Discovery\Domain\SponsorshipPolicy;
use DoleLeilao\Shared\Application\EventBus;
use DoleLeilao\Storefront\Domain\StorefrontChanged;
use DoleLeilao\Storefront\Infrastructure\Eloquent\StorefrontSettingsRecord;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Configurações → Página Ao vivo (RF-V03): "Mostrar minha página em Leilões ao vivo" (ligado por
 * padrão) e "Mostrar minha cidade" (desligado). Com lote patrocinado agendado ou ao vivo, a página não sai.
 */
final class DiscoverySettingsController
{
    use ResolvesAuctioneerUser;

    public function __construct(private readonly SponsorshipRepository $sponsorships, private readonly EventBus $events) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->body($this->settings($request)));
    }

    public function update(Request $request): JsonResponse
    {
        $request->validate(['listed_in_discovery' => ['sometimes', 'boolean'], 'show_city' => ['sometimes', 'boolean']]);
        $settings = $this->settings($request);

        if ($request->has('listed_in_discovery') && ! $request->boolean('listed_in_discovery') && $settings->listed_in_discovery) {
            SponsorshipPolicy::assertCanUnlist($this->sponsorships->countActiveFor($settings->auctioneer_id));
        }
        if ($request->boolean('show_city') && ! $this->hasCity($settings)) {
            throw ValidationException::withMessages(['show_city' => 'Cadastre o endereço em "Dados da empresa" para mostrar a cidade.']);
        }

        $changes = [];
        foreach (['listed_in_discovery', 'show_city'] as $key) {
            if ($request->has($key)) {
                $changes[$key] = $request->boolean($key);
            }
        }
        $settings->fill($changes);
        if ($settings->isDirty()) {
            $settings->save();
            $this->events->publish(new StorefrontChanged($settings->auctioneer_id));
        }

        return response()->json($this->body($settings));
    }

    /** @return array<string, mixed> */
    private function body(StorefrontSettingsRecord $s): array
    {
        $active = $this->sponsorships->countActiveFor($s->auctioneer_id);

        return [
            'listed_in_discovery' => $s->listed_in_discovery,
            'show_city' => $s->show_city && $this->hasCity($s),
            'city' => $this->hasCity($s) ? $s->address_city.($s->address_state ? '/'.$s->address_state : '') : null,
            'active_sponsorships' => $active,
            'is_public' => $s->template !== null,
        ];
    }

    private function hasCity(StorefrontSettingsRecord $s): bool
    {
        return is_string($s->address_city) && $s->address_city !== '';
    }

    private function settings(Request $request): StorefrontSettingsRecord
    {
        return StorefrontSettingsRecord::query()->where('auctioneer_id', $this->currentUser($request)->auctioneer_id)->firstOrFail();
    }
}
