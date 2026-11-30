<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * IP do visitante vindo do site (BFF) quando ele não chega pelo proxy local: na Hostinger o site
 * fala com a API pela CDN, e todo pedido chegaria com o mesmo IP, juntando os limites de
 * requisição de todo mundo. Só vale com o segredo compartilhado (`doleleilao.bff_secret`).
 */
final class TrustBffVisitorIp
{
    public function handle(Request $request, Closure $next): Response
    {
        $secret = config()->string('doleleilao.bff_secret', '');
        $ip = $request->headers->get('X-Visitor-Ip');
        $given = $request->headers->get('X-Bff-Secret');

        if ($secret !== '' && is_string($given) && hash_equals($secret, $given)
            && is_string($ip) && filter_var($ip, FILTER_VALIDATE_IP) !== false) {
            $request->server->set('REMOTE_ADDR', $ip);
            $request->headers->remove('X-Forwarded-For');
        }
        $request->headers->remove('X-Bff-Secret');

        /** @var Response */
        return $next($request);
    }
}
