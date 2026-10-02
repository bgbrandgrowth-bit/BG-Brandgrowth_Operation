<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$fields = Illuminate\Support\Facades\DB::table('service_request_fields')
    ->orderBy('category')
    ->orderByRaw('COALESCE(service_id,0)')
    ->orderBy('sort_order')
    ->get();

echo '═══════════════════════════════════════════════════════════════════════════════════════════' . PHP_EOL;
echo 'REQUEST FORM TABLE - ALL ' . $fields->count() . ' FIELDS' . PHP_EOL;
echo '═══════════════════════════════════════════════════════════════════════════════════════════' . PHP_EOL . PHP_EOL;

$currentCategory = null;
$categoryCount = [];

foreach ($fields as $f) {
    if ($currentCategory !== $f->category) {
        $currentCategory = $f->category;
        $categoryCount[$currentCategory] = 0;
        echo PHP_EOL . '📋 CATEGORY: ' . strtoupper($f->category) . PHP_EOL;
        echo '─────────────────────────────────────────────────────────────────────────────────────────────' . PHP_EOL;
        echo sprintf('%-4s | %-20s | %-15s | %-25s | %-15s | %s', 'ID', 'Field Key', 'Field Type', 'Label', 'Service ID', 'Status') . PHP_EOL;
        echo '─────────────────────────────────────────────────────────────────────────────────────────────' . PHP_EOL;
    }
    $categoryCount[$currentCategory]++;
    $status = $f->is_active ? '✓ ACTIVE' : '✗ INACTIVE';
    $svc = $f->service_id ? (string)$f->service_id : 'Global';
    echo sprintf('%-4d | %-20s | %-15s | %-25s | %-15s | %s', $f->id, $f->field_key, $f->field_type, substr($f->label, 0, 25), $svc, $status) . PHP_EOL;
}

echo PHP_EOL . '═══════════════════════════════════════════════════════════════════════════════════════════' . PHP_EOL;
echo 'SUMMARY BY CATEGORY:' . PHP_EOL;
echo '─────────────────────────────────────────────────────────────────────────────────────────────' . PHP_EOL;
$totalFields = 0;
foreach ($categoryCount as $cat => $count) {
    echo sprintf('%-35s: %2d fields', $cat, $count) . PHP_EOL;
    $totalFields += $count;
}
echo '─────────────────────────────────────────────────────────────────────────────────────────────' . PHP_EOL;
echo sprintf('%-35s: %2d fields', 'TOTAL', $totalFields) . PHP_EOL;
echo '═══════════════════════════════════════════════════════════════════════════════════════════' . PHP_EOL;
