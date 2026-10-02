<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $roleId = DB::table('roles')->where('slug', 'production_manager')->value('id');
        if (!$roleId) {
            return;
        }

        $slugs = [
            'admin.services.view',
            'admin.services.manage',
            'admin.templates.view',
            'admin.notifications.view',
            'admin.notifications.manage',
            'admin.reminders.view',
            'admin.reminders.manage',
        ];

        $permissionIds = DB::table('permissions')
            ->whereIn('slug', $slugs)
            ->pluck('id')
            ->all();

        foreach ($permissionIds as $permissionId) {
            $exists = DB::table('permission_role')
                ->where('permission_id', $permissionId)
                ->where('role_id', $roleId)
                ->exists();

            if (!$exists) {
                DB::table('permission_role')->insert([
                    'permission_id' => $permissionId,
                    'role_id' => $roleId,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }
    }

    public function down(): void
    {
        $roleId = DB::table('roles')->where('slug', 'production_manager')->value('id');
        if (!$roleId) {
            return;
        }

        $permissionIds = DB::table('permissions')
            ->whereIn('slug', [
                'admin.services.view',
                'admin.services.manage',
                'admin.templates.view',
                'admin.notifications.view',
                'admin.notifications.manage',
                'admin.reminders.view',
                'admin.reminders.manage',
            ])
            ->pluck('id')
            ->all();

        if (empty($permissionIds)) {
            return;
        }

        DB::table('permission_role')
            ->where('role_id', $roleId)
            ->whereIn('permission_id', $permissionIds)
            ->delete();
    }
};
