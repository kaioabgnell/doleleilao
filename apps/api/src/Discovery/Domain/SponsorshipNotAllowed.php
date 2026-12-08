<?php

declare(strict_types=1);

namespace DoleLeilao\Discovery\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

/** Escolher, trocar ou remover o plano não é permitido agora (422 no campo `plan`). */
final class SponsorshipNotAllowed extends RuleViolation
{
    public static function auctionOver(): self
    {
        return new self('plan', 'O leilão já terminou: o patrocínio não muda mais.');
    }

    public static function onlyUpgradeWhileLive(): self
    {
        return new self('plan', 'Durante o leilão ao vivo, só dá para subir de plano.');
    }

    public static function cannotRemoveWhileLive(): self
    {
        return new self('plan', 'Durante o leilão ao vivo, o patrocínio não pode ser removido.');
    }

    public static function notListed(): self
    {
        return new self('plan', 'Ligue "Mostrar minha página em Leilões ao vivo" em Configurações → Página Ao vivo para patrocinar.');
    }

    public static function soldOut(string $planName): self
    {
        return new self('plan', "O plano {$planName} está esgotado no momento. Escolha outro plano.");
    }

    public static function unavailable(string $planName): self
    {
        return new self('plan', "O plano {$planName} não está disponível.");
    }

    /** Sem cartão não há como debitar o destaque (D-73): o site abre o cadastro do cartão. */
    public static function cardRequired(): self
    {
        return new self('payment_card', 'Cadastre um cartão de crédito para patrocinar o leilão. O valor do plano é cobrado nele.');
    }

    /** Taxa recusada e não paga (D-78). */
    public static function paymentOverdue(): self
    {
        return new self('payment_overdue', 'Você tem uma cobrança em aberto. Pague em Configurações → Cobranças para patrocinar o leilão.');
    }

    public static function cannotUnlist(): self
    {
        return new self('listed_in_discovery', 'Você tem leilão patrocinado agendado ou ao vivo. A página só pode sair de Leilões ao vivo depois que ele terminar, ou depois de remover o patrocínio.');
    }
}
