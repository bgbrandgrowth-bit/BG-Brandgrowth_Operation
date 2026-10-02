<?php
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

echo "=== CREDIT_CATALOGUE ===\n";
if (Schema::hasTable('credit_catalogue')) {
    $rows = DB::table('credit_catalogue')->get();
    foreach ($rows as $r) {
        echo json_encode($r) . "\n";
    }
}

echo "\n=== SERVICES ===\n";
if (Schema::hasTable('services')) {
    $rows = DB::table('services')->get();
    foreach ($rows as $r) {
        echo json_encode($r) . "\n";
    }
}

echo "\n=== SERVICE_CATEGORIES ===\n";
if (Schema::hasTable('service_categories')) {
    $rows = DB::table('service_categories')->get();
    foreach ($rows as $r) {
        echo json_encode($r) . "\n";
    }
}

echo "\n=== SERVICE_DELIVERABLES ===\n";
if (Schema::hasTable('service_deliverables')) {
    $rows = DB::table('service_deliverables')->get();
    foreach ($rows as $r) {
        echo json_encode($r) . "\n";
    }
}
