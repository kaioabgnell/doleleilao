<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Application\Port;

use DoleLeilao\Platform\Domain\PlatformAction;

/** Histórico do que a equipe Dole Leilão fez em cada leiloeiro (tabela `platform_actions`). */
interface PlatformActionLog
{
    public function record(?int $adminId, int $auctioneerId, PlatformAction $action, ?string $reason, \DateTimeImmutable $at): void;
}
