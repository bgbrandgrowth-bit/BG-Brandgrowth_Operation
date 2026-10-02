<?php
require __DIR__.'/vendor/autoload.php';
$app = require __DIR__.'/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

// Check pivot table
echo "=== role_user pivot (first 5) ===\n";
$rows = \DB::table('role_user')->limit(5)->get();
foreach ($rows as $r) {
    echo "  user_id={$r->user_id} role_id={$r->role_id}\n";
}

// Check what the auth/me endpoint returns for first user
$user = \App\Models\User::with('roles.permissions')->first();
echo "\nFirst user: {$user->name}\n";
$roles = $user->roles->pluck('name');
echo "Roles: " . $roles->join(', ') . "\n";
$perms = $user->roles->flatMap(fn($r) => $r->permissions->pluck('slug'))->unique();
$financePerms = $perms->filter(fn($p) => str_starts_with($p, 'finance'));
echo "Finance perms: " . $financePerms->join(', ') . "\n";
