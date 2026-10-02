<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\Role;
use App\Models\Department;
use Illuminate\Support\Facades\Hash;

class UsersSeeder extends Seeder
{
    /**
     * Seeds the single system administrator account.
     * Additional users should be created through the admin UI after deployment.
     */
    public function run(): void
    {
        $adminRole   = Role::where('slug', 'admin')->first();
        $departments = Department::all()->keyBy('name');

        $admin = User::updateOrCreate(
            ['email' => 'admin@bgdgm.com'],
            [
                'name'          => 'Administrator',
                'password'      => Hash::make('Admin@2026!'),
                'phone'         => null,
                'position'      => 'System Administrator',
                'department'    => 'Management',
                'department_id' => $departments['Management']->id ?? null,
                'is_active'     => true,
            ]
        );

        if ($adminRole && !$admin->roles()->where('slug', 'admin')->exists()) {
            $admin->roles()->attach($adminRole->id);
        }

        $this->command->info('Admin account ready: admin@bgdgm.com');
    }
}

