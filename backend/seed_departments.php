<?php

use App\Models\Department;
use Illuminate\Support\Str;

$departments = [
    ['name' => 'Engineering', 'description' => 'Software development and IT'],
    ['name' => 'Marketing', 'description' => 'Marketing and communications'],
    ['name' => 'Sales', 'description' => 'Sales and business development'],
    ['name' => 'Design', 'description' => 'Creative and design team'],
    ['name' => 'Content', 'description' => 'Content creation and management'],
    ['name' => 'Management', 'description' => 'Executive management'],
];

foreach ($departments as $dept) {
    Department::firstOrCreate(
        ['slug' => Str::slug($dept['name'])],
        [
            'name' => $dept['name'],
            'description' => $dept['description'],
            'is_active' => true,
        ]
    );
}

echo "Created/verified " . Department::count() . " departments\n";
