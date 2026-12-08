<?php

declare(strict_types=1);

namespace DoleLeilao\Platform\Infrastructure;

use DoleLeilao\Shared\Infrastructure\Eloquent\MicrosecondTimestamps;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * Conta da equipe Dole Leilão no painel do dono da plataforma (`/admin`, D-81). Sem cadastro nem
 * "esqueci a senha": a conta é criada e a senha trocada pelo comando `platform:admin`.
 *
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string $password
 * @property Carbon|null $last_login_at
 */
final class PlatformAdminUser extends Authenticatable
{
    use HasApiTokens;
    use MicrosecondTimestamps;

    /** Escopo do token do painel do dono. Não passa nas rotas do leiloeiro nem do participante. */
    public const string ABILITY = 'platform';

    /** Validade da sessão, em minutos (mais curta que a do leiloeiro). */
    public const int SESSION_MINUTES = 12 * 60;

    protected $table = 'platform_admins';

    protected $guarded = ['id'];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'last_login_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
