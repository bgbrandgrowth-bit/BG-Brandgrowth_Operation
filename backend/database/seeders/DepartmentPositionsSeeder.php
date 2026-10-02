<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Department;
use App\Models\Position;

class DepartmentPositionsSeeder extends Seeder
{
    /**
     * Seed 5 default positions for every existing department
     * that does not already have them. Safe to run multiple times.
     */
    public function run(): void
    {
        $defaultPositions = [
            ['name' => 'Intern',            'level' => 'junior'],
            ['name' => 'Officer',           'level' => 'mid'],
            ['name' => 'Senior Officer',    'level' => 'senior'],
            ['name' => 'Assistant Manager', 'level' => 'lead'],
            ['name' => 'Manager',           'level' => 'manager'],
        ];

        $departments = Department::all();

        foreach ($departments as $department) {
            $deptSlug = \Illuminate\Support\Str::slug($department->name);

            foreach ($defaultPositions as $pos) {
                // Skip if this position already exists for this department
                $exists = Position::where('department_id', $department->id)
                    ->where('name', $pos['name'])
                    ->exists();

                if (!$exists) {
                    Position::create([
                        'name'          => $pos['name'],
                        'slug'          => $deptSlug . '-' . \Illuminate\Support\Str::slug($pos['name']),
                        'department_id' => $department->id,
                        'level'         => $pos['level'],
                        'is_active'     => true,
                    ]);
                }
            }

            $this->command->info("✓ {$department->name}");
        }

        $this->command->info('Done — default positions seeded for all departments.');
    }
}
