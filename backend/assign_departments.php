<?php

use App\Models\User;
use App\Models\Department;

$departments = Department::all()->pluck('id', 'name')->toArray();

// Assign random departments to users
$users = User::all();
foreach ($users as $user) {
    if (empty($user->department_id)) {
        $deptId = $departments[array_rand($departments)];
        $user->update(['department_id' => $deptId]);
        echo "Assigned user {$user->name} to department ID {$deptId}\n";
    }
}

echo "Updated " . User::whereNotNull('department_id')->count() . " users with departments\n";
