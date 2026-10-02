<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

$slugs = ['crm_staff','crm_manager','production_staff','production_manager'];
foreach (\App\Models\Role::with('permissions')->whereIn('slug', $slugs)->orderBy('slug')->get() as $role) {
    $count = $role->permissions->count();
    echo "\n=== {$role->name} ({$count} permissions) ===\n";
    foreach ($role->permissions->groupBy('module')->sortKeys() as $module => $perms) {
        echo "  [{$module}]\n";
        foreach ($perms->pluck('slug')->sort() as $slug) {
            echo "    - {$slug}\n";
        }
    }
}
