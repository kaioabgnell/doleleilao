<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Application\Port;

/** Quem está com a loja aberta: um sinal por visitante, guardado fora do banco (RF-G03, D-60). */
interface VisitorPresence
{
    /** Marca o visitante (chave anônima) como presente na loja agora; esquece quem passou de `$forgetBefore`. */
    public function touch(int $auctioneerId, string $visitorKey, \DateTimeImmutable $at, \DateTimeImmutable $forgetBefore): void;

    /** Quantos visitantes diferentes mandaram sinal desde `$since`. */
    public function countSince(int $auctioneerId, \DateTimeImmutable $since): int;
}
