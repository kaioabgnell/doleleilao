<?php

declare(strict_types=1);

namespace DoleLeilao\Billing\Infrastructure\Stripe;

use Stripe\ApiRequestor;
use Stripe\HttpClient\CurlClient;

/**
 * Chaves da Stripe do modo em uso (D-77): `STRIPE_MODE=test` (sandbox, nenhum dinheiro de verdade)
 * ou `live` (cobrança real). As duas trincas de chaves ficam no `.env` da API; trocar o modo não
 * exige reconstruir o site, que recebe a chave publicável por `GET /auctioneer/billing/gateway`.
 *
 * Clientes, cartões e cobranças guardam o modo em que nasceram (`gateway_mode`): o que foi feito em
 * teste não vale no modo real (o cartão precisa ser cadastrado de novo e as cobranças de teste somem
 * do histórico).
 */
final readonly class StripeSettings
{
    public const string TEST = 'test';

    public const string LIVE = 'live';

    /** @param array<string, string> $webhookSecrets modo → whsec_… */
    public function __construct(
        public string $mode,
        public string $secret,
        public string $publishableKey,
        public array $webhookSecrets,
    ) {}

    public static function fromConfig(): self
    {
        $mode = self::currentMode();
        $keys = static fn (string $m, string $key): string => config()->string("services.stripe.keys.{$m}.{$key}", '');

        return new self(
            $mode,
            $keys($mode, 'secret'),
            $keys($mode, 'publishable'),
            array_filter([self::TEST => $keys(self::TEST, 'webhook_secret'), self::LIVE => $keys(self::LIVE, 'webhook_secret')]),
        );
    }

    /** O modo em uso: `live` só quando o `.env` diz exatamente isso. */
    public static function currentMode(): string
    {
        return config('services.stripe.mode') === self::LIVE ? self::LIVE : self::TEST;
    }

    /**
     * Rede local que não responde ao DNS do PHP de `.tools/` (o curl dele consulta o roteador direto):
     * com STRIPE_DNS_SERVERS, as chamadas à Stripe usam esses servidores. Vazio em produção.
     */
    public static function applyHttpOptions(): void
    {
        $dns = config()->string('services.stripe.dns_servers', '');
        if ($dns !== '') {
            ApiRequestor::setHttpClient(new CurlClient([\CURLOPT_DNS_SERVERS => $dns]));
        }
    }

    public function isTest(): bool
    {
        return $this->mode === self::TEST;
    }

    /**
     * Confere que as chaves são do modo escolhido (sk_test_ ou rk_test_ no teste; sk_live_ ou
     * rk_live_ no real): chave trocada cobraria de verdade num teste, ou o contrário.
     */
    public function assertValid(): void
    {
        if ($this->secret === '') {
            throw new \RuntimeException('Falta STRIPE_'.strtoupper($this->mode)."_SECRET no .env da API (STRIPE_MODE={$this->mode}).");
        }
        if (preg_match("/^(sk|rk)_{$this->mode}_/", $this->secret) !== 1) {
            throw new \RuntimeException('STRIPE_'.strtoupper($this->mode)."_SECRET não é uma chave de {$this->mode} (STRIPE_MODE={$this->mode}).");
        }
        if ($this->publishableKey !== '' && ! str_starts_with($this->publishableKey, "pk_{$this->mode}_")) {
            throw new \RuntimeException('STRIPE_'.strtoupper($this->mode)."_PUBLISHABLE_KEY não é uma chave de {$this->mode} (STRIPE_MODE={$this->mode}).");
        }
    }
}
