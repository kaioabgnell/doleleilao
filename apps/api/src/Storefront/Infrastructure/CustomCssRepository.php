<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Infrastructure;

use DateTimeImmutable;
use DoleLeilao\Shared\Domain\Clock;
use DoleLeilao\Storefront\Domain\CustomCss;
use DoleLeilao\Storefront\Domain\StorefrontChanged;
use DoleLeilao\Storefront\Infrastructure\Eloquent\StorefrontSettingsRecord;
use Illuminate\Support\Carbon;

/** CSS customizado da loja (D-66), guardado em `storefront_settings` (nulo = sem CSS). */
final readonly class CustomCssRepository
{
    public function __construct(private Clock $clock) {}

    /** @return array{css: string, updated_at: DateTimeImmutable|null} */
    public function forAuctioneer(int $auctioneerId): array
    {
        $settings = $this->settings($auctioneerId);

        return [
            'css' => $settings->custom_css ?? '',
            'updated_at' => $settings->custom_css_updated_at?->toDateTimeImmutable(),
        ];
    }

    public function save(int $auctioneerId, CustomCss $css): void
    {
        $settings = $this->settings($auctioneerId);
        $settings->custom_css = $css->isEmpty() ? null : $css->css;
        $settings->custom_css_updated_at = Carbon::instance($this->clock->now());
        $settings->save();

        event(new StorefrontChanged($auctioneerId));
    }

    private function settings(int $auctioneerId): StorefrontSettingsRecord
    {
        return StorefrontSettingsRecord::query()->where('auctioneer_id', $auctioneerId)->firstOrFail();
    }
}
