<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Broadcaster
    |--------------------------------------------------------------------------
    | Uses Laravel Reverb — the official self-hosted WebSocket server.
    | Run:  php artisan reverb:start
    */

    'default' => env('BROADCAST_CONNECTION', 'reverb'),

    /*
    |--------------------------------------------------------------------------
    | Broadcast Connections
    |--------------------------------------------------------------------------
    */

    'connections' => [

        'reverb' => [
            'driver'  => 'reverb',
            'key'     => env('REVERB_APP_KEY'),
            'secret'  => env('REVERB_APP_SECRET'),
            'app_id'  => env('REVERB_APP_ID'),
            'options' => [
                'host'      => env('REVERB_HOST', '127.0.0.1'),  // always localhost — Laravel and Reverb run on same machine
                'port'      => (int) env('REVERB_PORT', 8080),
                'scheme'    => env('REVERB_SCHEME', 'http'),
                'useTLS'    => env('REVERB_SCHEME', 'http') === 'https',
            ],
        ],

        'log'  => ['driver' => 'log'],

        'null' => ['driver' => 'null'],

    ],

];
