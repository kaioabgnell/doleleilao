<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Domain;

/** Operação que a cobrança não aceita no estado em que está (erro de programação, não do usuário). */
final class InvalidPayment extends \DomainException {}
