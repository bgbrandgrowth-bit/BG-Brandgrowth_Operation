<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use App\Models\Role;

return new class extends Migration
{
    public function up(): void
    {
        DB::transaction(function () {
            $deptManagerRole = Role::where('slug', 'dept_manager')->first();
            if (! $deptManagerRole) {
                return;
            }

            $employeeRole = Role::where('slug', 'employee')->first();

            $userIds = $deptManagerRole->users()->pluck('users.id');
            foreach ($userIds as $userId) {
                DB::table('user_roles')
                    ->where('user_id', $userId)
                    ->where('role_id', $deptManagerRole->id)
                    ->delete();

                if ($employeeRole) {
                    $hasEmployee = DB::table('user_roles')
                        ->where('user_id', $userId)
                        ->where('role_id', $employeeRole->id)
                        ->exists();

                    if (! $hasEmployee) {
                        DB::table('user_roles')->insert([
                            'user_id' => $userId,
                            'role_id' => $employeeRole->id,
                        ]);
                    }
                }
            }

            $deptManagerRole->permissions()->detach();
            $deptManagerRole->delete();
        });
    }

    public function down(): void
    {
        $role = Role::firstOrCreate(
            ['slug' => 'dept_manager'],
            [
                'name' => 'Department Manager',
                'description' => 'Manages staff within their own department only',
                'color' => '#0369a1',
                'is_active' => true,
            ]
        );

        $permissionIds = DB::table('permissions')
            ->whereIn('slug', [
                'dashboard.view',
                'work.myday',
                'users.department',
                'attendance.view',
                'attendance.manage',
                'leave.view',
                'leave.approve',
                'holidays.manage',
                'reports.view',
                'people.reports.view',
                'work.tasks.view',
                'work.tasks.create',
                'work.tasks.manage',
            ])
            ->pluck('id')
            ->all();

        if (! empty($permissionIds)) {
            $role->permissions()->sync($permissionIds);
        }
    }
};
