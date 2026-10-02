<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        $permissions = [
            ['name' => 'View Portal Dashboard',   'slug' => 'portal.dashboard.view',    'module' => 'client_portal'],
            ['name' => 'View Portal Contracts',   'slug' => 'portal.contracts.view',    'module' => 'client_portal'],
            ['name' => 'Download Documents',      'slug' => 'portal.documents.download','module' => 'client_portal'],
            ['name' => 'View Portal Invoices',    'slug' => 'portal.invoices.view',     'module' => 'client_portal'],
            ['name' => 'View Portal Projects',    'slug' => 'portal.projects.view',     'module' => 'client_portal'],
            ['name' => 'View Portal Reports',     'slug' => 'portal.reports.view',      'module' => 'client_portal'],
            ['name' => 'Submit Support Request',  'slug' => 'portal.support.create',    'module' => 'client_portal'],
            ['name' => 'View Notifications',      'slug' => 'portal.notifications.view','module' => 'client_portal'],
        ];

        foreach ($permissions as $data) {
            Permission::updateOrCreate(['slug' => $data['slug']], $data);
        }

        // Attach all client_portal permissions to the client role by default
        $clientRole = Role::where('slug', 'client')->first();
        if ($clientRole) {
            $ids = Permission::where('module', 'client_portal')->pluck('id');
            $clientRole->permissions()->syncWithoutDetaching($ids);
        }
    }

    public function down(): void
    {
        $ids = Permission::where('module', 'client_portal')->pluck('id');

        // Detach from all roles before deleting
        foreach (Role::all() as $role) {
            $role->permissions()->detach($ids);
        }

        Permission::where('module', 'client_portal')->delete();
    }
};
