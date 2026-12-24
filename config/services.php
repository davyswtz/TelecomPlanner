<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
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

    'erp' => [
        // A consulta ao ERP é simulada (app/Services/Erp/ErpService.php).
        /*
         | Chat ERP (paralelo ao webhook Google Chat).
         | IDs das conversas por região, via .env:
         |   ERP_CHAT_CONVERSAS={"Centro":1234,"Norte":5678,"Teste":9012}
         | Aliases (CENTRO, Cidade Centro, Sul, Backup…) são resolvidos
         | em ErpChatNotificacaoService.
         */
        'chat_enabled' => filter_var(env('ERP_CHAT_ENABLED', false), FILTER_VALIDATE_BOOL),
        'chat_conversa_id' => (int) env('ERP_CHAT_CONVERSA_ID', 0),
        'chat_conversas' => array_map('intval', json_decode(env('ERP_CHAT_CONVERSAS', '{}'), true) ?: []),
        'cidades' => [
            1 => 'Cidade Centro',
            2 => 'Cidade Norte',
        ],
        'regiao_cidade' => [
            'Centro' => 1,
            'Norte' => 2,
        ],
    ],

    /*
    | Nominatim (OpenStreetMap) exige um contato no User-Agent.
    */
    'nominatim' => [
        'contato' => env('NOMINATIM_CONTATO', env('MAIL_FROM_ADDRESS')),
    ],

    /*
    | Telegram Bot (paralelo ao Google Chat / ERP).
    | Post no CANAL + comentários no grupo de discussão vinculado, por região:
    |   TELEGRAM_CHAT_IDS={"Centro":-100…,"Norte":-100…,"Teste":-100…}
    |   TELEGRAM_DISCUSSION_CHAT_IDS={"Centro":-100…,"Norte":-100…,"Teste":-100…}
    | Aliases de região são resolvidos em TelegramChatNotificacaoService.
    */
    'telegram' => [
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
        'api_base' => rtrim(env('TELEGRAM_API_BASE', 'https://api.telegram.org'), '/'),
        'timeout' => (int) env('TELEGRAM_TIMEOUT', 30),
        'chat_enabled' => filter_var(env('TELEGRAM_CHAT_ENABLED', false), FILTER_VALIDATE_BOOL),
        'chat_id' => env('TELEGRAM_CHAT_ID'),
        'discussion_chat_id' => env('TELEGRAM_DISCUSSION_CHAT_ID'),
        'chat_ids' => array_map(
            static fn ($v) => is_numeric($v) ? (int) $v : $v,
            json_decode(env('TELEGRAM_CHAT_IDS', '{}'), true) ?: []
        ),
        'discussion_chat_ids' => array_map(
            static fn ($v) => is_numeric($v) ? (int) $v : $v,
            json_decode(env('TELEGRAM_DISCUSSION_CHAT_IDS', '{}'), true) ?: []
        ),
    ],

    /*
    | Verificação SSL do cliente HTTP (Google Chat, ERP, etc.).
    | Em local no Windows, defina HTTP_VERIFY_SSL=false se aparecer cURL error 60.
    */
    'http_verify_ssl' => filter_var(
        env('HTTP_VERIFY_SSL', env('APP_ENV') === 'production'),
        FILTER_VALIDATE_BOOL
    ),

];
