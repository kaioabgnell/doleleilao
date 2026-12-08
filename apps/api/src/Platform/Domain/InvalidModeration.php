<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Domain;

use DoleLeilao\Shared\Domain\RuleViolation;

/** Ação da equipe Dole Leilão sobre um leiloeiro que não vale no estado atual (D-81). */
final class InvalidModeration extends RuleViolation {}
