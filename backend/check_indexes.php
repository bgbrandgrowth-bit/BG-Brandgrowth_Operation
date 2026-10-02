<?php

require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

$tables = ['tasks', 'attendance_records', 'users'];

foreach ($tables as $table) {
    echo "$table indexes:\n";
    $indexes = DB::select("SHOW INDEX FROM $table");
    foreach ($indexes as $idx) {
        echo "  - {$idx->Key_name}: {$idx->Column_name}\n";
    }
    echo "\n";
}
