<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Role;
use App\Models\Permission;
use Illuminate\Support\Facades\DB;

echo "=== DEBUGGING PERMISSION ASSIGNMENT ===\n\n";

// Get Operation Director role
$opDir = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

echo "1. Operation Director Role ID: {$opDir->id}\n";
echo "   Role Slug: {$opDir->slug}\n";
echo "   Role Name: {$opDir->name}\n\n";

// Check if admin.roles.view permission exists
$permission = Permission::where('slug', 'admin.roles.view')->first();
echo "2. Permission 'admin.roles.view':\n";
if ($permission) {
    echo "   ✓ EXISTS (ID: {$permission->id})\n";
} else {
    echo "   ✗ NOT FOUND\n";
    exit(1);
}

// Check if permission is assigned to role via pivot table
$pivot = DB::table('permission_role')
    ->where('role_id', $opDir->id)
    ->where('permission_id', $permission->id)
    ->first();

echo "\n3. Pivot Table Entry (permission_role):\n";
if ($pivot) {
    echo "   ✓ EXISTS in pivot table\n";
    echo "   - role_id: {$pivot->role_id}\n";
    echo "   - permission_id: {$pivot->permission_id}\n";
} else {
    echo "   ✗ NOT FOUND in pivot table\n";
    echo "   This is the problem!\n";
    exit(1);
}

// Test the hasPermission check directly
echo "\n4. Testing Role::hasPermission() method:\n";
$hasPermViaRole = $opDir->permissions()
    ->where('slug', 'admin.roles.view')
    ->exists();
echo "   Result: " . ($hasPermViaRole ? '✓ YES' : '✗ NO') . "\n";

// Show all permissions for this role
echo "\n5. All Permissions for Operation Director:\n";
$allPerms = $opDir->permissions()
    ->where('slug', 'like', '%admin.roles%')
    ->pluck('permissions.slug', 'permissions.id');

foreach ($allPerms as $id => $slug) {
    echo "   ✓ $slug (ID: $id)\n";
}

// Count total
$totalCount = $opDir->permissions()->count();
echo "\n   Total: $totalCount permissions\n";

// Test User::hasPermission()
echo "\n6. Testing User::hasPermission() method:\n";
$user = \App\Models\User::where('email', 'chandara@bgdgm.com')->first();
if ($user) {
    auth()->setUser($user);
    $result = $user->hasPermission('admin.roles.view');
    echo "   User: {$user->name}\n";
    echo "   Result: " . ($result ? '✓ YES' : '✗ NO') . "\n";
    
    // Debug the query
    echo "\n   Raw Query Check:\n";
    $rolesWithPerm = $user->roles()
        ->whereHas('permissions', function ($q) {
            $q->where('slug', 'admin.roles.view');
        })
        ->get(['id', 'slug', 'name']);
    
    echo "   User's roles with this permission: {$rolesWithPerm->count()}\n";
    foreach ($rolesWithPerm as $role) {
        echo "     - {$role->name} ({$role->slug})\n";
    }
} else {
    echo "   ✗ User not found\n";
}

echo "\n✓ Debugging complete\n";
