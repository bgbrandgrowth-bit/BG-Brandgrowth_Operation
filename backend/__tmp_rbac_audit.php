<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;

echo 'service_request_fields=' . DB::table('service_request_fields')->count() . PHP_EOL;
echo 'services=' . DB::table('services')->count() . PHP_EOL;
echo 'service_categories=' . DB::table('service_categories')->count() . PHP_EOL;
echo 'task_templates=' . DB::table('task_templates')->count() . PHP_EOL;

$role = DB::table('roles')->where('slug', 'production_manager')->first();
echo 'production_manager_role=' . ($role ? 'yes' : 'no') . PHP_EOL;

if ($role) {
    $perms = DB::table('permission_role')
        ->join('permissions', 'permissions.id', '=', 'permission_role.permission_id')
        ->where('permission_role.role_id', $role->id)
        ->orderBy('permissions.slug')
        ->pluck('permissions.slug')
        ->all();

    $must = [
        'admin.services.view',
        'admin.services.manage',
        'admin.templates.manage',
        'admin.notifications.view',
        'admin.notifications.manage',
        'admin.reminders.view',
        'admin.reminders.manage',
    ];

    echo 'required_permissions:' . PHP_EOL;
    foreach ($must as $m) {
        echo '  ' . $m . '=' . (in_array($m, $perms, true) ? 'yes' : 'no') . PHP_EOL;
    }

    echo 'total_permissions=' . count($perms) . PHP_EOL;
}

$prodUsers = DB::table('users as u')
    ->join('role_user as ur', 'ur.user_id', '=', 'u.id')
    ->join('roles as r', 'r.id', '=', 'ur.role_id')
    ->where('r.slug', 'production_manager')
    ->select('u.id', 'u.name', 'u.email')
    ->get();

echo 'production_manager_users=' . $prodUsers->count() . PHP_EOL;
foreach ($prodUsers as $u) {
    echo '  user=' . $u->id . '|' . $u->name . '|' . $u->email . PHP_EOL;
}
