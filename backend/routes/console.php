<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('contracts:check-expiry')->dailyAt('00:01');
Schedule::command('crm:check-contract-expiry')->dailyAt('00:05');
Schedule::command('app:purge-deleted')->dailyAt('02:00');
Schedule::command('credits:auto-deduct')->monthlyOn(1, '00:05');
Schedule::command('notifications:todays-schedule')->dailyAt('07:00');
