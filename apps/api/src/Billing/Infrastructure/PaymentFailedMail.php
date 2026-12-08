<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Shared\Infrastructure\Mail\MailBrand;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** "Não conseguimos cobrar a taxa" (D-78), para o dono da conta, com o link para pagar. */
final class PaymentFailedMail extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public readonly string $description,
        public readonly string $auctionName,
        public readonly string $amount,
        public readonly string $reason,
        public readonly ?string $nextAttempt,
        public readonly string $url,
    ) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject("Não conseguimos cobrar {$this->amount} no seu cartão")
            ->greeting('Olá!')
            ->line("Tentamos cobrar {$this->amount} ({$this->description} do leilão {$this->auctionName}), mas não deu certo.")
            ->line("Motivo: {$this->reason}");
        $message = $this->nextAttempt === null
            ? $message->line('Não vamos tentar de novo sozinhos. Pague com o cartão ou com Pix pelo painel.')
            : $message->line("Vamos tentar de novo em {$this->nextAttempt}. Se preferir, pague agora com o cartão ou com Pix.");

        return MailBrand::platform()->apply($message
            ->line('Enquanto a cobrança estiver em aberto, você não consegue agendar leilões nem patrocinar. Os leilões já agendados continuam.')
            ->action('Ver minhas cobranças', $this->url));
    }
}
