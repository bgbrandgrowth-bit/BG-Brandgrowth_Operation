<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Role;
use App\Models\User;

// Check Operation Director
$opDir = Role::where('slug', 'operation-director')
    ->orWhere('slug', 'operation_director')
    ->first();

echo "=== OPERATION DIRECTOR CHECK ===\n";
echo "Operation Director ID: {$opDir->id}\n";
echo "Total Permissions: {$opDir->permissions()->count()}\n";
echo "Has admin.roles.view: " . ($opDir->hasPermission('admin.roles.view') ? 'YES' : 'NO') . "\n";
echo "Has users.view: " . ($opDir->hasPermission('users.view') ? 'YES' : 'NO') . "\n\n";

// Check if there's a user with Operation Director role
$opDirUsers = User::whereHas('roles', function($q) use ($opDir) {
    $q->where('role_id', $opDir->id);
})->get();

echo "Users with Operation Director role: {$opDirUsers->count()}\n";
if ($opDirUsers->isNotEmpty()) {
    foreach ($opDirUsers as $user) {
        echo "  - {$user->name} ({$user->email})\n";
        echo "    Has admin.roles.view: " . ($user->hasPermission('admin.roles.view') ? 'YES' : 'NO') . "\n";
        echo "    Has users.view: " . ($user->hasPermission('users.view') ? 'YES' : 'NO') . "\n";
    }
}

echo "\n=== FIRST 5 ROLES ===\n";
$roles = Role::limit(5)->get();
foreach ($roles as $role) {
    echo "- {$role->name} ({$role->slug})\n";
}

echo "\n✓ Check complete\n";
