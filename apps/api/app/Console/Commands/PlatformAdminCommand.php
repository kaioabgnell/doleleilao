<?php

declare(strict_types=1);

namespace App\Console\Commands;

use DoleLeilao\Platform\Infrastructure\PlatformAdminUser;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

/**
 * Cria a conta da equipe Dole Leilão no painel do dono (`/admin`, D-81) ou troca a senha (`--reset`).
 * A senha é gerada aqui, aparece uma única vez no terminal e só o hash é gravado.
 */
final class PlatformAdminCommand extends Command
{
    protected $signature = 'platform:admin {email} {--name= : Nome que aparece no painel} {--reset : Gera uma senha nova para a conta}';

    protected $description = 'Cria a conta de acesso ao painel do dono da plataforma (/admin) ou troca a senha';

    public function handle(): int
    {
        $email = mb_strtolower(trim($this->argument('email')));
        if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->error('E-mail inválido.');

            return self::FAILURE;
        }

        $admin = PlatformAdminUser::query()->where('email', $email)->first();
        if ($admin !== null && ! $this->option('reset')) {
            $this->error('Já existe uma conta com este e-mail. Use --reset para gerar uma senha nova.');

            return self::FAILURE;
        }
        if ($admin === null && $this->option('reset')) {
            $this->error('Não existe conta com este e-mail.');

            return self::FAILURE;
        }

        $password = Str::password(20);
        $name = is_string($this->option('name')) && trim($this->option('name')) !== '' ? trim($this->option('name')) : null;
        if ($admin === null) {
            PlatformAdminUser::query()->create(['name' => $name ?? Str::before($email, '@'), 'email' => $email, 'password' => $password]);
        } else {
            $admin->forceFill(['password' => $password] + ($name === null ? [] : ['name' => $name]))->save();
            $admin->tokens()->delete();
        }

        $this->info($admin === null ? 'Conta criada.' : 'Senha trocada. As sessões abertas foram encerradas.');
        $this->line("E-mail: {$email}");
        $this->line("Senha:  {$password}");
        $this->warn('Guarde a senha agora: ela não aparece de novo.');

        return self::SUCCESS;
    }
}
