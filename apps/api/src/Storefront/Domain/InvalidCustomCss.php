<?php

declare(strict_types=1);

namespace DoleLeilao\Storefront\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

final class InvalidCustomCss extends RuleViolation
{
    public static function because(string $message): self
    {
        return new self('css', $message);
    }
}
