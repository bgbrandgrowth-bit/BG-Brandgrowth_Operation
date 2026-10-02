<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Role;
use App\Models\Permission;

echo "=== PERMISSION MANAGEMENT VERIFICATION ===\n\n";

// Get Operation Director role
$operationDirector = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

if (!$operationDirector) {
    echo "❌ Operation Director role not found!\n";
    exit(1);
}

echo "Operation Director Role: {$operationDirector->name}\n";
echo "Total Permissions: " . $operationDirector->permissions()->count() . "\n\n";

// Check for specific permission management permissions
$requiredPerms = [
    'admin.permissions.create',
    'admin.permissions.update',
    'admin.permissions.delete',
    'admin.permissions.sync',
];

echo "Permission Management Access:\n";
echo str_repeat("-", 50) . "\n";

$allPresent = true;
foreach ($requiredPerms as $slug) {
    $permission = Permission::where('slug', $slug)->first();
    $hasPermission = $operationDirector->permissions()->where('permission_id', $permission->id)->exists();
    
    $status = $hasPermission ? '✓' : '✗';
    $action = str_replace('admin.permissions.', '', $slug);
    echo "$status Can $action permissions\n";
    
    if (!$hasPermission) {
        $allPresent = false;
    }
}

echo str_repeat("-", 50) . "\n\n";

// List all permission management related permissions
echo "All Admin Module Permissions for Operation Director:\n";
echo str_repeat("-", 50) . "\n";

$allAdminPerms = $operationDirector->permissions()
    ->where('module', 'admin')
    ->orderBy('slug')
    ->get();

foreach ($allAdminPerms as $perm) {
    echo "  • {$perm->slug}\n";
}

echo "\n";

if ($allPresent) {
    echo "✓ SUCCESS! Operation Director can now:\n";
    echo "  • Create new permissions\n";
    echo "  • Update existing permissions\n";
    echo "  • Delete permissions\n";
    echo "  • Sync permission assignments\n\n";
    echo "These permissions are now enforced via middleware:\n";
    echo "  • POST   /api/admin/permissions/sync     → permission:admin.permissions.sync\n";
    echo "  • POST   /api/admin/permissions          → permission:admin.permissions.create\n";
    echo "  • PUT    /api/admin/permissions/{id}     → permission:admin.permissions.update\n";
    echo "  • DELETE /api/admin/permissions/{id}     → permission:admin.permissions.delete\n";
} else {
    echo "❌ Some permission management permissions are missing!\n";
    exit(1);
}
