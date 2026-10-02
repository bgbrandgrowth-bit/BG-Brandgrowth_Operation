<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Support\Facades\DB;

echo "Creating permission management permissions...\n";

// Create permissions for permission management
$permissionsToCreate = [
    [
        'name' => 'Create Permissions',
        'slug' => 'admin.permissions.create',
        'module' => 'admin',
        'description' => 'Create new permissions',
    ],
    [
        'name' => 'Update Permissions',
        'slug' => 'admin.permissions.update',
        'module' => 'admin',
        'description' => 'Update existing permissions',
    ],
    [
        'name' => 'Delete Permissions',
        'slug' => 'admin.permissions.delete',
        'module' => 'admin',
        'description' => 'Delete permissions',
    ],
    [
        'name' => 'Sync Permissions',
        'slug' => 'admin.permissions.sync',
        'module' => 'admin',
        'description' => 'Sync and manage permission assignments',
    ],
];

$createdPermissions = [];
foreach ($permissionsToCreate as $permData) {
    $existing = Permission::where('slug', $permData['slug'])->first();
    if ($existing) {
        echo "Permission '{$permData['slug']}' already exists (ID: {$existing->id})\n";
        $createdPermissions[] = $existing->id;
    } else {
        $permission = Permission::create($permData);
        echo "✓ Created permission '{$permData['name']}' (ID: {$permission->id})\n";
        $createdPermissions[] = $permission->id;
    }
}

// Get Operation Director role
$operationDirector = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

if (!$operationDirector) {
    echo "❌ Operation Director role not found!\n";
    exit(1);
}

echo "\nAssigning new permissions to Operation Director role...\n";

// Attach permissions to Operation Director role
foreach ($createdPermissions as $permId) {
    $permission = Permission::find($permId);
    
    // Check if already assigned
    if ($operationDirector->permissions()->where('permission_id', $permId)->exists()) {
        echo "Permission '{$permission->slug}' already assigned to Operation Director\n";
    } else {
        $operationDirector->permissions()->attach($permId);
        echo "✓ Assigned permission '{$permission->slug}' to Operation Director\n";
    }
}

$totalPerms = $operationDirector->permissions()->count();
echo "\n✓ Complete! Operation Director now has $totalPerms permissions total.\n";
echo "New permissions are now ready to be used in routes via middleware('permission:...')\n";
