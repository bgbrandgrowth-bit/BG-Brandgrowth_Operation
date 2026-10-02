<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;
use App\Models\Role;

echo "=== API ENDPOINT TEST ===\n\n";

// Get the Operation Director user
$user = User::where('email', 'chandara@bgdgm.com')->first();
if (!$user) {
    echo "No user found with email chandara@bgdgm.com\n";
    exit(1);
}

echo "Testing as: {$user->name} ({$user->email})\n\n";

// Simulate authentication
auth()->setUser($user);

// Test the permission
echo "User has admin.roles.view: " . ($user->hasPermission('admin.roles.view') ? 'YES' : 'NO') . "\n";
echo "User roles: " . $user->roles()->pluck('name')->join(', ') . "\n\n";

// Test the API endpoint
echo "=== SIMULATING API REQUEST ===\n";
echo "GET /api/admin/roles\n";
echo "Permission Required: admin.roles.view\n";

// Test CheckPermission middleware behavior
$permissions = ['admin.roles.view'];
$hasAccess = false;

foreach ($permissions as $permission) {
    if ($user->hasPermission($permission)) {
        $hasAccess = true;
        echo "✓ User has permission: $permission\n";
        break;
    }
}

if (!$hasAccess) {
    echo "✗ User does NOT have required permission\n";
    exit(1);
}

// Query roles as this user would
$roles = Role::with('permissions')
    ->where('is_active', true)
    ->get();

echo "\n✓ Can access API\n";
echo "Roles available: {$roles->count()}\n";
foreach ($roles as $role) {
    echo "  - {$role->name} ({$role->permissions()->count()} permissions)\n";
}

echo "\n✓ API endpoint should work correctly\n";
