<?php
require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

// Find Dara's account
$user = App\Models\User::where('email', 'bg@bgdgm.com')->first();

if (!$user) {
    echo "User bg@bgdgm.com not found!\n";
    // List all users with no roles to catch the right account
    $noRoleUsers = App\Models\User::doesntHave('roles')->get(['id', 'name', 'email']);
    echo "Users with NO roles:\n";
    foreach ($noRoleUsers as $u) {
        echo "  ID={$u->id}  {$u->name}  <{$u->email}>\n";
    }
    exit;
}

$currentRoles = $user->roles->pluck('slug')->toArray();
echo "Found user: {$user->name} <{$user->email}>, current roles: " . implode(', ', $currentRoles) . "\n";

// Check if client role exists
$clientRole = App\Models\Role::where('slug', 'client')->first();
if (!$clientRole) {
    echo "ERROR: 'client' role does not exist in roles table!\n";
    echo "Available roles:\n";
    App\Models\Role::all(['id', 'name', 'slug'])->each(fn($r) => print("  {$r->id}: {$r->slug} ({$r->name})\n"));
    exit;
}

echo "Client role found: ID={$clientRole->id}, slug={$clientRole->slug}\n";

if (!in_array('client', $currentRoles)) {
    $user->roles()->attach($clientRole);
    echo "SUCCESS: Assigned 'client' role to {$user->name}\n";
} else {
    echo "User already has 'client' role.\n";
}
