<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;

$user = User::where('email', 'chandara@bgdgm.com')->first();
$user->load('roles.permissions');

$perms = $user->getAllPermissions()->pluck('slug')->sort()->values();

echo "=== /me ENDPOINT RESPONSE FOR CHANDARA ===\n\n";
echo "User: {$user->name}\n";
echo "Roles: " . $user->roles->pluck('slug')->join(', ') . "\n";
echo "Total permissions: {$perms->count()}\n\n";

// Check the specific permissions that matter for /admin/roles
$checking = [
    'users.roles',           // Navigation guard check (route-guard.tsx)
    'admin.roles.view',      // Backend middleware check
    'admin.roles.create',
    'admin.roles.update',
    'admin.roles.delete',
    'admin.roles.assign-permissions',
    'admin.roles.duplicate',
    'admin.roles.assign-privileged',
];

echo "Key permissions for /admin/roles:\n";
foreach ($checking as $slug) {
    $has = $perms->contains($slug);
    echo ($has ? "✓" : "✗") . " $slug\n";
}

echo "\nFrontend RouteGuard check for /admin/roles:\n";
echo "  Required: users.roles\n";
echo "  Has it: " . ($perms->contains('users.roles') ? "✓ YES — page will load" : "✗ NO — will redirect") . "\n";

echo "\nBackend middleware check for GET /api/admin/roles:\n";
echo "  Required: admin.roles.view\n";
echo "  Has it: " . ($perms->contains('admin.roles.view') ? "✓ YES — API will respond 200" : "✗ NO — API will return 403") . "\n";
