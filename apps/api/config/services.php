<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Cobrança (D-77). Chaves só no .env, nunca no git. STRIPE_MODE escolhe qual trinca vale:
    // test (sandbox, nada é cobrado de verdade) ou live (cobrança real). Ver StripeSettings.
    'stripe' => [
        'mode' => env('STRIPE_MODE', 'test'),
        'keys' => [
            'test' => [
                'secret' => env('STRIPE_TEST_SECRET', ''),
                'publishable' => env('STRIPE_TEST_PUBLISHABLE_KEY', ''),
                'webhook_secret' => env('STRIPE_TEST_WEBHOOK_SECRET', ''),
            ],
            'live' => [
                'secret' => env('STRIPE_LIVE_SECRET', ''),
                'publishable' => env('STRIPE_LIVE_PUBLISHABLE_KEY', ''),
                'webhook_secret' => env('STRIPE_LIVE_WEBHOOK_SECRET', ''),
            ],
        ],
        // Só no local, se a rede não responder ao DNS do PHP de .tools/ ("Could not resolve host:
        // api.stripe.com"): servidores DNS para as chamadas à Stripe, ex.: "1.1.1.1,8.8.8.8".
        'dns_servers' => env('STRIPE_DNS_SERVERS', ''),
        // Validade do QR code do Pix: cobrança em aberto (24 h) e patrocínio, pago na hora (30 min).
        'pix_expires_seconds' => (int) env('STRIPE_PIX_EXPIRES_SECONDS', 86400),
        'sponsorship_pix_expires_seconds' => (int) env('STRIPE_SPONSORSHIP_PIX_EXPIRES_SECONDS', 1800),
    ],

];
