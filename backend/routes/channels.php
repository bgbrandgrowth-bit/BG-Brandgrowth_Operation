<?php

use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels
|--------------------------------------------------------------------------
| data-updates is a PUBLIC channel — no per-user authorization needed.
| Any authenticated session can listen to it.
*/

Broadcast::channel('data-updates', fn() => true);
