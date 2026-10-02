<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    private function ensurePermissions(array $list): void
    {
        foreach ($list as $data) {
            Permission::updateOrCreate(['slug' => $data['slug']], $data);
        }
    }

    private function grantToRole(string $roleSlug, array $permSlugs): void
    {
        $role = Role::where('slug', $roleSlug)->first();
        if (!$role) {
            return;
        }

        $ids = Permission::whereIn('slug', $permSlugs)->pluck('id');
        $role->permissions()->syncWithoutDetaching($ids);
    }

    public function up(): void
    {
        $this->ensurePermissions([
            ['name' => 'View Operations Strategy', 'slug' => 'work.strategy.view', 'module' => 'work'],
            ['name' => 'Manage Operations Strategy', 'slug' => 'work.strategy.manage', 'module' => 'work'],
        ]);

        $adminRole = Role::where('slug', 'admin')->first();
        if ($adminRole) {
            $adminRole->permissions()->syncWithoutDetaching(Permission::pluck('id'));
        }

        $this->grantToRole('manager', ['work.strategy.view', 'work.strategy.manage']);
        $this->grantToRole('production_manager', ['work.strategy.view', 'work.strategy.manage']);
        $this->grantToRole('crm_manager', ['work.strategy.view', 'work.strategy.manage']);
    }

    public function down(): void
    {
        $slugs = ['work.strategy.view', 'work.strategy.manage'];
        $ids = Permission::whereIn('slug', $slugs)->pluck('id');

        foreach (Role::all() as $role) {
            $role->permissions()->detach($ids);
        }

        Permission::whereIn('slug', $slugs)->delete();
    }
};
