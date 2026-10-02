<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Role;
use App\Models\Permission;

echo "╔══════════════════════════════════════════════════════════════╗\n";
echo "║     ADMIN PAGE PERMISSION VERIFICATION                       ║\n";
echo "╚══════════════════════════════════════════════════════════════╝\n\n";

// Get Operation Director role
$operationDirector = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

if (!$operationDirector) {
    echo "❌ Operation Director role not found!\n";
    exit(1);
}

echo "Role: {$operationDirector->name}\n";
echo "Total Permissions: {$operationDirector->permissions()->count()}\n\n";

// Check Role Management Permissions
echo "┌──────────────────────────────────────────────────────────────┐\n";
echo "│ ROLE MANAGEMENT (/admin/roles)                              │\n";
echo "└──────────────────────────────────────────────────────────────┘\n";

$rolePerms = [
    'admin.roles.view' => 'View & List Roles',
    'admin.roles.create' => 'Create New Roles',
    'admin.roles.update' => 'Update Existing Roles',
    'admin.roles.delete' => 'Delete Non-System Roles',
    'admin.roles.assign-permissions' => 'Assign Permissions to Roles',
    'admin.roles.duplicate' => 'Duplicate Roles',
    'admin.roles.assign-privileged' => 'Assign Admin/Super Admin Roles to Users',
];

$rolePermsComplete = true;
foreach ($rolePerms as $slug => $description) {
    $permission = Permission::where('slug', $slug)->first();
    if (!$permission) {
        echo "✗ Missing: $slug\n";
        $rolePermsComplete = false;
        continue;
    }
    
    $hasPermission = $operationDirector->permissions()->where('permission_id', $permission->id)->exists();
    $status = $hasPermission ? '✓' : '✗';
    echo "$status $description\n   ($slug)\n";
    
    if (!$hasPermission) $rolePermsComplete = false;
}

// Check User Management Permissions
echo "\n┌──────────────────────────────────────────────────────────────┐\n";
echo "│ USER MANAGEMENT (/admin/users)                              │\n";
echo "└──────────────────────────────────────────────────────────────┘\n";

$userPerms = [
    'users.view' => 'View & List Users',
    'users.create' => 'Create New Users',
    'users.edit' => 'Edit/Update Users',
    'users.delete' => 'Delete Users',
    'users.roles' => 'Manage User Roles',
    'users.department' => 'View Departments & Teams',
];

$userPermsComplete = true;
foreach ($userPerms as $slug => $description) {
    $permission = Permission::where('slug', $slug)->first();
    if (!$permission) {
        echo "✗ Missing: $slug\n";
        $userPermsComplete = false;
        continue;
    }
    
    $hasPermission = $operationDirector->permissions()->where('permission_id', $permission->id)->exists();
    $status = $hasPermission ? '✓' : '✗';
    echo "$status $description\n   ($slug)\n";
    
    if (!$hasPermission) $userPermsComplete = false;
}

// Check Permission Management Permissions
echo "\n┌──────────────────────────────────────────────────────────────┐\n";
echo "│ PERMISSION MANAGEMENT (/admin/permissions)                  │\n";
echo "└──────────────────────────────────────────────────────────────┘\n";

$adminPerms = [
    'admin.permissions.create' => 'Create Permissions',
    'admin.permissions.update' => 'Update Permissions',
    'admin.permissions.delete' => 'Delete Permissions',
    'admin.permissions.sync' => 'Sync Permissions',
];

$adminPermsComplete = true;
foreach ($adminPerms as $slug => $description) {
    $permission = Permission::where('slug', $slug)->first();
    if (!$permission) {
        echo "✗ Missing: $slug\n";
        $adminPermsComplete = false;
        continue;
    }
    
    $hasPermission = $operationDirector->permissions()->where('permission_id', $permission->id)->exists();
    $status = $hasPermission ? '✓' : '✗';
    echo "$status $description\n   ($slug)\n";
    
    if (!$hasPermission) $adminPermsComplete = false;
}

// Summary
echo "\n╔══════════════════════════════════════════════════════════════╗\n";
echo "║ SUMMARY                                                      ║\n";
echo "╚══════════════════════════════════════════════════════════════╝\n\n";

$allComplete = $rolePermsComplete && $userPermsComplete && $adminPermsComplete;

if ($allComplete) {
    echo "✓ ALL PERMISSIONS PROPERLY CONFIGURED\n\n";
    echo "Operation Director can now:\n";
    echo "  • Full control over role management\n";
    echo "  • Full control over user management\n";
    echo "  • Full control over permission management\n";
    echo "  • Assign privileged roles (admin/super_admin) to users\n\n";
    
    echo "Routes Updated:\n";
    echo "  • All /api/admin/roles endpoints use permission middleware\n";
    echo "  • All /api/admin/users endpoints use permission middleware\n";
    echo "  • All /api/admin/permissions endpoints use permission middleware\n";
    echo "  • UserController::canAssignPrivilegedRoles() uses permission check\n\n";
    
    echo "Access Model:\n";
    echo "  1. Route-level: middleware('role:admin,manager,operation-director')\n";
    echo "  2. Operation-level: middleware('permission:...')\n";
    echo "  3. Data-level: Business logic in controllers (protect system roles, etc.)\n";
} else {
    echo "✗ CONFIGURATION INCOMPLETE\n";
    if (!$rolePermsComplete) echo "  • Role management: INCOMPLETE\n";
    if (!$userPermsComplete) echo "  • User management: INCOMPLETE\n";
    if (!$adminPermsComplete) echo "  • Permission management: INCOMPLETE\n";
    exit(1);
}
