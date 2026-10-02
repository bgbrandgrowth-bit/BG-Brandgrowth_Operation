<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

Auth::login(App\Models\User::find(7));
$ctrl = app(App\Http\Controllers\Api\Work\ProductionController::class);

$t0 = microtime(true);
$res1 = $ctrl->myDeliverables(new Illuminate\Http\Request());
$time1 = (microtime(true) - $t0) * 1000;

$t1 = microtime(true);
$res2 = $ctrl->myDeliverables(new Illuminate\Http\Request());
$time2 = (microtime(true) - $t1) * 1000;

echo "First call (populated cache): " . round($time1, 2) . "ms\n";
echo "Second call (from cache): " . round($time2, 2) . "ms\n";

unlink(__FILE__);
