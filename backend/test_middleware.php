<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;
use Illuminate\Http\Request;
use App\Http\Middleware\CheckPermission;
use Closure;

echo "=== TESTING MIDDLEWARE EXECUTION ===\n\n";

// Get user
$user = User::with('roles.permissions')->where('email', 'chandara@bgdgm.com')->first();
if (!$user) {
    echo "❌ User not found\n";
    exit(1);
}

echo "User: {$user->name}\n";
echo "Roles: " . $user->roles()->pluck('name')->join(', ') . "\n";
echo "Has admin.roles.view: " . ($user->hasPermission('admin.roles.view') ? 'YES✓' : 'NO✗') . "\n\n";

// Simulate the middleware check
echo "=== MIDDLEWARE CHECK SIMULATION ===\n";
auth()->setUser($user);

// Create a fake request
$request = Request::create('/api/admin/roles', 'GET');
$request->setUserResolver(function () use ($user) {
    return $user;
});

// Test the permission check
echo "Request user: " . ($request->user() ? $request->user()->name : 'NULL') . "\n";
echo "Permission check result: " . ($request->user()->hasPermission('admin.roles.view') ? '✓ PASS' : '✗ FAIL') . "\n\n";

// Simulate middleware execution
$middleware = new CheckPermission();
$called = false;
$response = $middleware->handle($request, function() use (&$called) {
    $called = true;
    return response()->json(['success' => true]);
}, 'admin.roles.view');

echo "Middleware result:\n";
if ($called) {
    echo "✓ Middleware PASSED (called next())\n";
    echo "Response: 200 OK\n";
} else {
    echo "✗ Middleware BLOCKED\n";
    echo "Response Status: " . $response->getStatusCode() . "\n";
    $data = json_decode($response->getContent(), true);
    echo "Message: " . ($data['message'] ?? 'N/A') . "\n";
}

echo "\n✓ Test complete\n";
