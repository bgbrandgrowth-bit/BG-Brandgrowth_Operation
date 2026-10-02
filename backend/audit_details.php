<?php
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

echo "=== CREDIT_CATALOGUE COLUMNS & ROWS ===\n";
if (Schema::hasTable('credit_catalogue')) {
    echo "Columns: " . implode(', ', Schema::getColumnListing('credit_catalogue')) . "\n";
    foreach (DB::table('credit_catalogue')->get() as $r) {
        echo " - [{$r->id}] {$r->name} | category: " . ($r->category ?? 'null') . " | type: " . ($r->type ?? 'null') . "\n";
    }
}

echo "\n=== DELIVERABLE_TEMPLATES COLUMNS & ROWS ===\n";
if (Schema::hasTable('deliverable_templates')) {
    echo "Columns: " . implode(', ', Schema::getColumnListing('deliverable_templates')) . "\n";
    foreach (DB::table('deliverable_templates')->get() as $r) {
        echo " - [{$r->id}] {$r->name} | category: " . ($r->category ?? 'null') . " | type: " . ($r->type ?? 'null') . "\n";
    }
}

echo "\n=== SERVICES COLUMNS & ROWS ===\n";
if (Schema::hasTable('services')) {
    echo "Columns: " . implode(', ', Schema::getColumnListing('services')) . "\n";
    foreach (DB::table('services')->get() as $r) {
        echo " - [{$r->id}] {$r->name} | category_id: " . ($r->category_id ?? 'null') . " | slug: " . ($r->slug ?? 'null') . "\n";
    }
}
