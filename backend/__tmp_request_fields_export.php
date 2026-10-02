<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$rows = Illuminate\Support\Facades\DB::table('service_request_fields')
    ->orderBy('category')
    ->orderByRaw('COALESCE(service_id,0)')
    ->orderBy('sort_order')
    ->orderBy('id')
    ->get(['id','category','service_id','field_key','label','field_type','placeholder','options','is_active','sort_order']);

$path = dirname(__DIR__) . '/CURRENT_REQUEST_FIELDS_EXPORT.csv';
$fp = fopen($path, 'w');
fputcsv($fp, ['id','category','service_id','field_key','label','field_type','placeholder','options','is_active','sort_order']);

foreach ($rows as $r) {
    fputcsv($fp, [
        $r->id,
        $r->category,
        $r->service_id,
        $r->field_key,
        $r->label,
        $r->field_type,
        $r->placeholder,
        $r->options,
        $r->is_active,
        $r->sort_order,
    ]);
}

fclose($fp);
echo 'count=' . $rows->count() . PHP_EOL;
echo 'export=' . $path . PHP_EOL;
foreach ($rows as $r) {
    echo implode(' | ', [
        $r->id,
        $r->category,
        $r->service_id ?? 'null',
        $r->field_key,
        $r->label,
        $r->field_type,
        $r->is_active,
        $r->sort_order,
    ]) . PHP_EOL;
}
