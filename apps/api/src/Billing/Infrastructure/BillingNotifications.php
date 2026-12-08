<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure;

use DoleLeilao\Billing\Application\Port\BillingNotifier;
use DoleLeilao\Billing\Domain\Payment;
use DoleLeilao\Identity\Infrastructure\AuctioneerUser;
use DoleLeilao\Notification\Application\SendNotification;
use DoleLeilao\Notification\Domain\Notification;
use DoleLeilao\Notification\Domain\Recipient;

/** Cobrança recusada (D-78): aviso no sino para as contas da loja e e-mail para o dono. */
final readonly class BillingNotifications implements BillingNotifier
{
    public function __construct(private SendNotification $send) {}

    public function paymentFailed(Payment $payment): void
    {
        $users = AuctioneerUser::query()->where('auctioneer_id', $payment->auctioneerId)->orderBy('id')->get();
        $reason = (string) $payment->failureMessage;
        foreach ($users as $user) {
            $this->send->handle(Notification::paymentFailed(
                Recipient::auctioneerUser($user->id, $payment->auctioneerId),
                $payment->description,
                $payment->auctionName,
                $payment->amount,
                $reason,
                "{$payment->publicId}:{$payment->attempts}",
            ));
        }

        $owner = $users->first();
        $next = $payment->nextAttemptAt?->setTimezone(new \DateTimeZone('America/Sao_Paulo'))->format('d/m/Y');
        $owner?->notify(new PaymentFailedMail(
            $payment->description,
            $payment->auctionName,
            $payment->amount->format(),
            $reason,
            $next,
            rtrim(config()->string('doleleilao.frontend_url'), '/').'/painel/configuracoes/cobrancas',
        ));
    }
}
