<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     *
     * This runs only the essential structural data needed for a clean new system:
     *   - Roles & permissions (RBAC)
     *   - Departments
     *   - Single admin user
     *   - Public holidays (Cambodia)
     *
     * Do NOT add test/demo data here (fake users, attendance, leave requests,
     * sample services, etc.). Use dedicated test seeders for local development.
     */
    public function run(): void
    {
        $this->call([
            RolesAndPermissionsSeeder::class,
            DepartmentSeeder::class,
            UsersSeeder::class,
            HolidaySeeder::class,
        ]);
    }
}
