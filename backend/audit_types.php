<?php
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

echo "=== TABLES ===\n";
$tables = DB::select('SHOW TABLES');
foreach ($tables as $t) {
    foreach ((array)$t as $name) {
        if (preg_match('/(type|deliverable|catalogue|template|prod|task|service)/i', $name)) {
            echo " - {$name}\n";
        }
    }
}

echo "\n=== PROD_DELIVERABLES COLUMNS ===\n";
$cols = Schema::getColumnListing('prod_deliverables');
echo implode(', ', $cols) . "\n";

echo "\n=== PROD_TASKS COLUMNS ===\n";
$cols = Schema::getColumnListing('prod_tasks');
echo implode(', ', $cols) . "\n";

echo "\n=== CREDIT_CATALOGUES (if exists) ===\n";
if (Schema::hasTable('credit_catalogues')) {
    $cats = DB::table('credit_catalogues')->get();
    foreach ($cats as $c) {
        echo json_encode($c) . "\n";
    }
}

echo "\n=== DELIVERABLE_TEMPLATES (if exists) ===\n";
if (Schema::hasTable('deliverable_templates')) {
    $tmpls = DB::table('deliverable_templates')->get();
    foreach ($tmpls as $tm) {
        echo json_encode($tm) . "\n";
    }
}

echo "\n=== PROD_DELIVERABLE_TYPES (if exists) ===\n";
if (Schema::hasTable('prod_deliverable_types')) {
    $types = DB::table('prod_deliverable_types')->get();
    foreach ($types as $ty) {
        echo json_encode($ty) . "\n";
    }
}

echo "\n=== PROD_DELIVERABLES DISTINCT TYPES AND EXAMPLES ===\n";
$typeCounts = DB::table('prod_deliverables')
    ->select('type', DB::raw('count(*) as count'))
    ->groupBy('type')
    ->get();

foreach ($typeCounts as $tc) {
    $sample = DB::table('prod_deliverables')->where('type', $tc->type)->first(['id', 'name', 'crm_contract_id', 'catalogue_id', 'deliverable_template_id']);
    echo sprintf("%-30s : count=%-4d (sample #%d: '%s', cat_id=%s, tmpl_id=%s)\n", 
        $tc->type, 
        $tc->count, 
        $sample->id ?? 0, 
        substr($sample->name ?? '', 0, 35), 
        $sample->catalogue_id ?? 'null',
        $sample->deliverable_template_id ?? 'null'
    );
}

echo "\n=== PROD_TASKS DISTINCT TYPES ===\n";
$taskTypes = DB::table('prod_tasks')
    ->select('type', DB::raw('count(*) as count'))
    ->groupBy('type')
    ->get();
foreach ($taskTypes as $tt) {
    echo sprintf("%-30s : count=%d\n", $tt->type ?? 'NULL', $tt->count);
}
