<?php

declare(strict_types=1);

namespace DoleLeilao\Notification\Infrastructure;

use DoleLeilao\Identity\Infrastructure\BidderUser;
use DoleLeilao\Shared\Infrastructure\Mail\MailBrand;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Lote cancelado no banimento da loja (D-82), para quem já tinha arrematado: a arrematação não vale
 * mais. Vai com a marca da Dole Leilão, porque a loja saiu do ar (e o participante não entra nela).
 */
final class AuctionCancelledMail extends Notification implements ShouldQueue
{
    use Queueable;

    /** @param list<string> $items */
    public function __construct(
        public readonly string $auctionName,
        public readonly string $storeName,
        public readonly array $items,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(BidderUser $notifiable): MailMessage
    {
        $support = config()->string('doleleilao.support_email');
        $what = count($this->items) === 1 ? 'A arrematação de '.$this->items[0].' foi anulada' : 'As arrematações de '.implode(', ', $this->items).' foram anuladas';

        return MailBrand::platform()->apply((new MailMessage)
            ->subject("O leilão {$this->auctionName} foi cancelado")
            ->greeting("Olá, {$notifiable->nickname}!")
            ->line("A loja {$this->storeName} saiu do ar e o leilão {$this->auctionName} foi cancelado pela Dole Leilão.")
            ->line("{$what}: você não precisa pagar nada nem combinar a entrega.")
            ->line("Ficou com alguma dúvida? Escreva para {$support}.")
            ->salutation('Equipe Dole Leilão'));
    }
}
