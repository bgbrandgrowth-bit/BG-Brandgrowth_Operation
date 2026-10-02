<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\Permission;
use App\Models\Role;

return new class extends Migration
{
    public function up(): void
    {
        // ── 1. New permission ────────────────────────────────────────────────
        $perm = Permission::firstOrCreate(
            ['slug' => 'users.department'],
            [
                'name'        => 'Manage Department Users',
                'module'      => 'users',
                'description' => 'View and manage users within own department only',
            ]
        );

        // ── 2. New role: Department Manager ──────────────────────────────────
        $role = Role::firstOrCreate(
            ['slug' => 'dept_manager'],
            [
                'name'        => 'Department Manager',
                'description' => 'Manages staff within their own department only',
                'color'       => '#0369a1',   // sky-700
                'is_active'   => true,
            ]
        );

        // ── 3. Assign permissions ─────────────────────────────────────────────
        $slugs = [
            'dashboard.view',
            'work.myday',
            // department-scoped user management
            'users.department',
            // attendance & leave for their team
            'attendance.view',
            'attendance.manage',
            'leave.view',
            'leave.approve',
            'holidays.manage',
            // reports
            'reports.view',
            'people.reports.view',
            // tasks — manage team work
            'work.tasks.view',
            'work.tasks.create',
            'work.tasks.manage',
        ];

        $ids = Permission::whereIn('slug', $slugs)->pluck('id');
        $role->permissions()->sync($ids);
    }

    public function down(): void
    {
        $role = Role::where('slug', 'dept_manager')->first();
        if ($role) {
            $role->permissions()->detach();
            $role->delete();
        }

        Permission::where('slug', 'users.department')->delete();
    }
};
