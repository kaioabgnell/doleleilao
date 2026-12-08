<?php

return [
    /*
    | Endereço do site (Next.js). Usado nos links dos e-mails, nos redirecionamentos depois da
    | validação de e-mail e no link público da loja (doleleilao.com.br/{slug}).
    */
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),

    /*
    | Contato da equipe Dole Leilão nos avisos de loja banida (D-82).
    */
    'support_email' => 'suporte@doleleilao.com.br',

    /*
    | Catálogo de temas das lojas, gerado pelo pacote design-tokens.
    */
    /*
    | Segredo compartilhado com o site para descartar o cache das lojas (POST /api/revalidate).
    | Vazio = não avisa o site (testes).
    */
    'revalidate_secret' => env('REVALIDATE_SECRET', ''),

    /*
    | Segredo compartilhado com o site (BFF) para informar o IP do visitante (X-Visitor-Ip +
    | X-Bff-Secret). Necessário quando o site chega à API por fora (CDN da Hostinger) e não pelo
    | proxy local. Vazio = desligado: vale o X-Forwarded-For do proxy local (desenvolvimento).
    */
    'bff_secret' => env('BFF_SECRET', ''),

    /*
    | Onde guardar a presença na loja (D-60): `redis` (padrão, conjunto ordenado) ou o nome de um
    | store do cache (ex.: `file` na hospedagem compartilhada, que não tem Redis).
    */
    'presence_store' => env('PRESENCE_STORE', 'redis'),

    'theme_catalog' => resource_path('design/theme-catalog.json'),

    /*
    | Primeiros passos (D-42, D-55). Os passos que ainda não existem aparecem como "em breve".
    */
    'onboarding' => [
        'available_steps' => ['company', 'products', 'payment', 'auction'],
    ],
];
