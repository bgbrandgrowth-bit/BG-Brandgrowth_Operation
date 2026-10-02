<?php
require __DIR__.'/vendor/autoload.php';
$app = require_once __DIR__.'/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

// Grab a department
$dept = \App\Models\Department::first();
if (!$dept) {
    echo "No departments exist.\n";
    exit;
}

// Check role fillables
$roleModel = new \App\Models\Role();
echo "Role fillables: " . implode(', ', $roleModel->getFillable()) . "\n";

// Get role
$role = \App\Models\Role::firstOrCreate(['slug' => 'test-dept-role'], [
    'name' => 'Test Dept Role',
    'is_active' => true,
]);
echo "Before update department_id: " . var_export($role->department_id, true) . "\n";

// Update it
$role->update(['department_id' => $dept->id]);
$role->refresh();

echo "After update department_id: " . var_export($role->department_id, true) . "\n";
