<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;
use Illuminate\Http\Request;
use App\Http\Middleware\CheckRole;
use App\Http\Middleware\CheckPermission;

echo "=== FULL ACCESS TRACE FOR CHANDARA ===\n\n";

$user = User::where('email', 'chandara@bgdgm.com')->with('roles')->first();
if (!$user) { echo "❌ User not found\n"; exit(1); }

echo "User: {$user->name} ({$user->email})\n";
echo "Roles in DB:\n";
foreach ($user->roles as $role) {
    echo "  ID:{$role->id} slug:'{$role->slug}' name:'{$role->name}'\n";
}

echo "\n=== STEP 1: CheckRole middleware (outer group) ===\n";
echo "Allowed: admin, manager, operation-director, operation_director\n";
$allowed = ['admin', 'manager', 'operation-director', 'operation_director'];
$hasRole = $user->hasAnyRole($allowed);
echo "hasAnyRole() result: " . ($hasRole ? '✓ PASS' : '✗ FAIL') . "\n";

// Show what slug is being checked
foreach ($user->roles as $role) {
    $match = in_array(strtolower($role->slug), array_map('strtolower', $allowed));
    echo "  slug '{$role->slug}' in allowed list: " . ($match ? 'YES' : 'NO') . "\n";
}

echo "\n=== STEP 2: CheckPermission middleware (inner route) ===\n";
echo "Required: admin.roles.view\n";
$hasPerm = $user->hasPermission('admin.roles.view');
echo "hasPermission() result: " . ($hasPerm ? '✓ PASS' : '✗ FAIL') . "\n";

echo "\n=== STEP 3: Simulate full middleware chain ===\n";

$request = Request::create('/api/admin/roles', 'GET');
$request->setUserResolver(fn() => $user);
auth()->setUser($user);

// Step 1: CheckRole
$checkRole = new CheckRole();
$step1Passed = false;
$step1Response = $checkRole->handle($request, function($req) use (&$step1Passed) {
    $step1Passed = true;
    return response()->json(['passed' => true]);
}, 'admin', 'manager', 'operation-director', 'operation_director');

echo "CheckRole result: " . ($step1Passed ? '✓ PASS' : "✗ FAIL (HTTP {$step1Response->getStatusCode()})") . "\n";

if ($step1Passed) {
    // Step 2: CheckPermission
    $checkPerm = new CheckPermission();
    $step2Passed = false;
    $step2Response = $checkPerm->handle($request, function($req) use (&$step2Passed) {
        $step2Passed = true;
        return response()->json(['passed' => true]);
    }, 'admin.roles.view');

    echo "CheckPermission result: " . ($step2Passed ? '✓ PASS' : "✗ FAIL (HTTP {$step2Response->getStatusCode()})") . "\n";
    
    if (!$step2Passed) {
        $data = json_decode($step2Response->getContent(), true);
        echo "  Message: " . ($data['message'] ?? 'N/A') . "\n";
    }
}

echo "\n=== CONCLUSION ===\n";
if ($step1Passed && ($step2Passed ?? false)) {
    echo "✓ Both middleware layers PASS. Request should succeed.\n";
    echo "  If still getting 403, try logging out and back in to get a fresh token.\n";
} else {
    echo "✗ Middleware is BLOCKING the request.\n";
}
