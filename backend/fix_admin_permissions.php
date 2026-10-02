<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Role;
use App\Models\Permission;

echo "=== FIXING ADMIN/MANAGER/SUPER_ADMIN PERMISSIONS ===\n\n";

// Get all admin-level roles
$adminRoles = Role::whereIn('slug', ['admin', 'super_admin', 'manager'])
    ->get();

echo "Admin-level roles found: {$adminRoles->count()}\n";
foreach ($adminRoles as $role) {
    echo "  - {$role->name} ({$role->slug})\n";
}

// All permission slugs that should be assigned
$requiredPerms = [
    // Role management
    'admin.roles.view',
    'admin.roles.create',
    'admin.roles.update',
    'admin.roles.delete',
    'admin.roles.assign-permissions',
    'admin.roles.duplicate',
    'admin.roles.assign-privileged',
    // User management
    'users.view',
    'users.create',
    'users.edit',
    'users.delete',
    'users.roles',
    'users.department',
    // Permission management
    'admin.permissions.create',
    'admin.permissions.update',
    'admin.permissions.delete',
    'admin.permissions.sync',
];

echo "\nPermissions to assign: " . count($requiredPerms) . "\n";

// Get permission IDs
$permissions = Permission::whereIn('slug', $requiredPerms)->pluck('id')->toArray();
echo "Permissions found: " . count($permissions) . "\n\n";

// Assign to each admin role
foreach ($adminRoles as $role) {
    echo "Assigning to {$role->name}...\n";
    
    $current = $role->permissions()->pluck('permission_id')->toArray();
    $toAdd = array_diff($permissions, $current);
    
    if (!empty($toAdd)) {
        $role->permissions()->attach($toAdd);
        echo "  ✓ Added " . count($toAdd) . " permissions\n";
    } else {
        echo "  ✓ Already has all permissions\n";
    }
    
    $total = $role->permissions()->count();
    echo "  Total permissions: $total\n\n";
}

echo "✓ Complete! Admin, Super Admin, and Manager now have all admin-level permissions.\n";
