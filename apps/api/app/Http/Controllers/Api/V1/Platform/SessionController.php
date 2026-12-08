<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Platform;

use DoleLeilao\Platform\Infrastructure\PlatformAdminUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/** Login e logout da equipe Dole Leilão no painel do dono (D-81). Sem cadastro: `platform:admin`. */
final class SessionController
{
    use ResolvesPlatformAdmin;

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
        ]);
        $email = mb_strtolower($request->string('email')->trim()->value());
        $password = $request->string('password')->value();
        $admin = PlatformAdminUser::query()->where('email', $email)->first();

        if ($admin === null) {
            Hash::make($password); // mesmo custo de quando o e-mail existe
            throw ValidationException::withMessages(['email' => 'E-mail ou senha incorretos.']);
        }
        if (! Hash::check($password, $admin->password)) {
            throw ValidationException::withMessages(['email' => 'E-mail ou senha incorretos.']);
        }

        $expiresAt = now()->addMinutes(PlatformAdminUser::SESSION_MINUTES);
        $token = $admin->createToken('admin', [PlatformAdminUser::ABILITY], $expiresAt);
        $admin->forceFill(['last_login_at' => now()])->save();

        return response()->json([
            'token' => $token->plainTextToken,
            'expires_at' => $expiresAt->toIso8601ZuluString(),
            'admin' => ['name' => $admin->name, 'email' => $admin->email],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $admin = $this->currentAdmin($request);

        return response()->json(['admin' => ['name' => $admin->name, 'email' => $admin->email]]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $this->currentAdmin($request)->currentAccessToken()->delete();

        return response()->json(null, 204);
    }
}
