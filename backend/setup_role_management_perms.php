<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Permission;
use App\Models\Role;

echo "=== ROLE MANAGEMENT PERMISSION SETUP ===\n\n";

// Define all role management permissions
$rolePermissions = [
    [
        'name' => 'View Roles',
        'slug' => 'admin.roles.view',
        'module' => 'admin',
        'description' => 'View and list roles',
    ],
    [
        'name' => 'Create Roles',
        'slug' => 'admin.roles.create',
        'module' => 'admin',
        'description' => 'Create new roles',
    ],
    [
        'name' => 'Update Roles',
        'slug' => 'admin.roles.update',
        'module' => 'admin',
        'description' => 'Update existing roles',
    ],
    [
        'name' => 'Delete Roles',
        'slug' => 'admin.roles.delete',
        'module' => 'admin',
        'description' => 'Delete non-system roles',
    ],
    [
        'name' => 'Assign Permissions to Roles',
        'slug' => 'admin.roles.assign-permissions',
        'module' => 'admin',
        'description' => 'Assign and sync permissions to roles',
    ],
    [
        'name' => 'Duplicate Roles',
        'slug' => 'admin.roles.duplicate',
        'module' => 'admin',
        'description' => 'Create a copy of existing roles',
    ],
    [
        'name' => 'Assign Privileged Roles',
        'slug' => 'admin.roles.assign-privileged',
        'module' => 'admin',
        'description' => 'Assign admin/super_admin roles to users',
    ],
];

echo "Creating/verifying role management permissions...\n";
$createdPermIds = [];

foreach ($rolePermissions as $permData) {
    $existing = Permission::where('slug', $permData['slug'])->first();
    if ($existing) {
        echo "✓ Permission '{$permData['slug']}' exists (ID: {$existing->id})\n";
        $createdPermIds[$permData['slug']] = $existing->id;
    } else {
        $permission = Permission::create($permData);
        echo "✓ Created permission '{$permData['slug']}' (ID: {$permission->id})\n";
        $createdPermIds[$permData['slug']] = $permission->id;
    }
}

echo "\n";

// Get Operation Director role
$operationDirector = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

if (!$operationDirector) {
    echo "❌ Operation Director role not found!\n";
    exit(1);
}

echo "Assigning role management permissions to Operation Director...\n";

foreach ($rolePermissions as $permData) {
    $permId = $createdPermIds[$permData['slug']];
    
    if ($operationDirector->permissions()->where('permission_id', $permId)->exists()) {
        echo "✓ '{$permData['slug']}' already assigned\n";
    } else {
        $operationDirector->permissions()->attach($permId);
        echo "✓ Assigned '{$permData['slug']}' to Operation Director\n";
    }
}

$totalPerms = $operationDirector->permissions()->count();
echo "\n✓ Complete! Operation Director now has $totalPerms permissions.\n\n";

echo "=== ROLE MANAGEMENT PERMISSIONS SUMMARY ===\n\n";
echo "These permissions control access to /admin/roles:\n\n";
echo "Route-Level Access:\n";
echo "  • GET    /api/admin/roles              → admin.roles.view\n";
echo "  • GET    /api/admin/roles/{id}         → admin.roles.view\n";
echo "  • POST   /api/admin/roles              → admin.roles.create\n";
echo "  • PUT    /api/admin/roles/{id}         → admin.roles.update\n";
echo "  • DELETE /api/admin/roles/{id}         → admin.roles.delete\n";
echo "  • POST   /api/admin/roles/{id}/permissions → admin.roles.assign-permissions\n";
echo "  • POST   /api/admin/roles/{id}/duplicate   → admin.roles.duplicate\n\n";

echo "User-Level Access:\n";
echo "  • assigning admin/super_admin roles to users → admin.roles.assign-privileged\n\n";

echo "Current Status:\n";
echo "  • All permissions created: ✓\n";
echo "  • All permissions assigned to Operation Director: ✓\n";
echo "  • Ready to update routes: Next step\n";
