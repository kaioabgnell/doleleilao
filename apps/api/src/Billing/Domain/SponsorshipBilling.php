<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

use DoleLeilao\Shared\Domain\Money;

/**
 * Quanto debitar e o que estornar quando o plano de destaque de um lote é escolhido ou trocado (D-73).
 *
 * - Antes de o leilão começar (rascunho ou agendado): estorna tudo o que foi pago pelo lote e debita
 *   o preço cheio do plano novo.
 * - Com o leilão ao vivo (só dá para subir de plano): nada é estornado; debita a diferença entre o
 *   preço do plano novo e o que já foi pago, para o total ficar igual ao preço do plano novo (RF-S08).
 */
final class SponsorshipBilling
{
    /**
     * @param  list<SponsorshipPayment>  $active  débitos do lote ainda não estornados
     * @return array{refund: list<SponsorshipPayment>, charge: Money}
     */
    public static function decide(array $active, Money $price, bool $started): array
    {
        if (! $started) {
            return ['refund' => $active, 'charge' => $price];
        }

        $paid = array_reduce($active, static fn (int $sum, SponsorshipPayment $p): int => $sum + $p->amount->cents, 0);

        return ['refund' => [], 'charge' => Money::fromCents(max(0, $price->cents - $paid))];
    }
}
