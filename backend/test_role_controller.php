<?php
require 'vendor/autoload.php';
$app = require_once 'bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Http\Controllers\Api\Admin\RoleController;
use App\Models\User;
use Illuminate\Http\Request;

echo "=== TESTING ROLECONTROLLER::INDEX RESPONSE ===\n\n";

// Get the Operation Director user
$user = User::where('email', 'chandara@bgdgm.com')->first();
if (!$user) {
    echo "❌ No user found\n";
    exit(1);
}

echo "User: {$user->name} ({$user->email})\n";
echo "Roles: " . $user->roles()->pluck('name')->join(', ') . "\n";
echo "Has admin.roles.view: " . ($user->hasPermission('admin.roles.view') ? 'YES' : 'NO') . "\n\n";

// Authenticate the user
auth()->setUser($user);

// Create a fake request
$request = new Request();

// Call the controller method directly
$controller = new RoleController();
$response = $controller->index();

// Get the response data
$responseData = $response->getData(true);

echo "Response Status: 200\n";
echo "Response Structure:\n";
echo json_encode($responseData, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n\n";

if ($responseData['success'] ?? false) {
    $roles = $responseData['data']['data'] ?? [];
    echo "✓ Response successful\n";
    echo "Roles count: " . count($roles) . "\n";
    if (!empty($roles)) {
        echo "\nFirst role:\n";
        echo json_encode($roles[0], JSON_PRETTY_PRINT) . "\n";
    }
} else {
    echo "❌ Response not successful\n";
}
