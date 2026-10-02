<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\Role;

$opDir = Role::where('slug', 'operation-director')->with('permissions')->first();

if (!$opDir) {
    echo "Operation Director role not found\n";
    exit(1);
}

echo "═════════════════════════════════════════════════════\n";
echo "OPERATION DIRECTOR PERMISSIONS\n";
echo "═════════════════════════════════════════════════════\n\n";

$permsByModule = $opDir->permissions->groupBy('module');

foreach ($permsByModule->sort() as $module => $perms) {
    echo "📦 $module (" . count($perms) . " permissions)\n";
    foreach ($perms->sortBy('slug') as $perm) {
        echo "   ✓ {$perm->slug}\n";
    }
    echo "\n";
}

echo "════════════════════════════════════════════\n";
echo "TOTAL: " . $opDir->permissions->count() . " permissions assigned\n";
echo "════════════════════════════════════════════\n\n";

echo "KEY: Does Operation Director have these critical permissions?\n";
$critical = [
    'admin.settings.view',
    'admin.settings.manage',
    'admin.services.view',
    'admin.services.manage',
];

foreach ($critical as $slug) {
    $has = $opDir->permissions()->where('slug', $slug)->exists();
    $status = $has ? '✅' : '❌';
    echo "$status $slug\n";
}
