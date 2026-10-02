<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

/**
 * Comprehensive permissions audit — adds all missing slugs and syncs role assignments
 * to match every menu, route, form, and page in the application.
 *
 * Module coverage after this migration:
 *  admin        → settings.view/manage, audit.view, contracts.view/manage,
 *                 services.view/manage, notifications.manage, reminders.manage,
 *                 knowledge.manage, templates.manage, users.view (already in 'users' module)
 *  client_portal → already added in previous migration
 *  crm          → clients.view/manage, leads.view/manage,
 *                 contracts.view/manage, billing.view/manage,
 *                 commission.view/manage
 *  dashboard    → view
 *  people       → attendance.view/manage, leave.view/create/approve,
 *                 holidays.manage, reports.view/export
 *  reports      → view, export   (task reports / insights)
 *  studio       → view/create/manage/publish/delete
 *  training     → view/manage/knowledge.share (KPI)
 *  users        → view/create/edit/delete/roles
 *  work         → myday, tasks.view/create/manage/delete,
 *                 projects.view/create/manage,
 *                 deliver.view/manage, recycle-bin, approve
 */
return new class extends Migration
{
    // ── helpers ──────────────────────────────────────────────────────────────

    private function perm(string $slug): ?Permission
    {
        return Permission::where('slug', $slug)->first();
    }

    private function ensurePermissions(array $list): void
    {
        foreach ($list as $data) {
            Permission::updateOrCreate(['slug' => $data['slug']], $data);
        }
    }

    // ─────────────────────────────────────────────────────────────────────────

    public function up(): void
    {
        // ── 1. Add missing permissions ────────────────────────────────────────

        $this->ensurePermissions([

            // admin — extra admin-panel feature gates
            ['name' => 'View Admin Contracts',      'slug' => 'admin.contracts.view',       'module' => 'admin'],
            ['name' => 'Manage Admin Contracts',    'slug' => 'admin.contracts.manage',     'module' => 'admin'],
            ['name' => 'View Service Catalog',      'slug' => 'admin.services.view',        'module' => 'admin'],
            ['name' => 'Manage Service Catalog',    'slug' => 'admin.services.manage',      'module' => 'admin'],
            ['name' => 'Manage Notifications',      'slug' => 'admin.notifications.manage', 'module' => 'admin'],
            ['name' => 'Manage Reminders',          'slug' => 'admin.reminders.manage',     'module' => 'admin'],
            ['name' => 'Manage Knowledge KPI',      'slug' => 'admin.knowledge.manage',     'module' => 'admin'],
            ['name' => 'Manage Task Templates',     'slug' => 'admin.templates.manage',     'module' => 'admin'],

            // crm — clients were missing
            ['name' => 'View CRM Clients',          'slug' => 'crm.clients.view',           'module' => 'crm'],
            ['name' => 'Manage CRM Clients',        'slug' => 'crm.clients.manage',         'module' => 'crm'],

            // people — reports were missing
            ['name' => 'View HR Reports',           'slug' => 'people.reports.view',        'module' => 'people'],
            ['name' => 'Export HR Reports',         'slug' => 'people.reports.export',      'module' => 'people'],

            // work — My Day, deliverables, recycle-bin, task delete
            ['name' => 'Access My Day',             'slug' => 'work.myday',                 'module' => 'work'],
            ['name' => 'View Deliverables',         'slug' => 'work.deliver.view',          'module' => 'work'],
            ['name' => 'Manage Deliverables',       'slug' => 'work.deliver.manage',        'module' => 'work'],
            ['name' => 'Access Recycle Bin',        'slug' => 'work.recycle-bin',           'module' => 'work'],
            ['name' => 'Delete Tasks',              'slug' => 'work.tasks.delete',          'module' => 'work'],

            // studio — delete content
            ['name' => 'Delete Content',            'slug' => 'studio.delete',              'module' => 'studio'],

            // training — knowledge share KPI
            ['name' => 'Share Knowledge',           'slug' => 'training.knowledge.share',   'module' => 'training'],
        ]);

        // ── 2. Re-sync role assignments ───────────────────────────────────────

        /// 2a. ADMIN — always gets every permission
        $adminRole = Role::where('slug', 'admin')->first();
        if ($adminRole) {
            $adminRole->permissions()->sync(Permission::pluck('id'));
        }

        /// 2b. MANAGER
        $managerRole = Role::where('slug', 'manager')->first();
        if ($managerRole) {
            $managerSlugs = [
                // dashboard
                'dashboard.view',
                // users (read access only)
                'users.view',
                // people / HR
                'attendance.view', 'attendance.manage',
                'leave.view', 'leave.create', 'leave.approve',
                'holidays.manage',
                'people.reports.view', 'people.reports.export',
                // crm
                'crm.clients.view', 'crm.clients.manage',
                'crm.leads.view',   'crm.leads.manage',
                'crm.contracts.view', 'crm.contracts.manage',
                'crm.billing.view',   'crm.billing.manage',
                'crm.commission.view',
                // work
                'work.myday',
                'work.projects.view', 'work.projects.create', 'work.projects.manage',
                'work.tasks.view',    'work.tasks.create',    'work.tasks.manage', 'work.tasks.delete',
                'work.deliver.view',  'work.deliver.manage',
                'work.approve',
                'work.recycle-bin',
                // studio
                'studio.view', 'studio.create', 'studio.manage', 'studio.publish', 'studio.delete',
                // training
                'training.view', 'training.manage', 'training.knowledge.share',
                // reports
                'reports.view', 'reports.export',
                // admin (limited: no user management / role management)
                'admin.contracts.view', 'admin.contracts.manage',
                'admin.services.view',
                'admin.reminders.manage',
                'admin.knowledge.manage',
                'admin.templates.manage',
            ];
            $managerIds = Permission::whereIn('slug', $managerSlugs)->pluck('id');
            $managerRole->permissions()->sync($managerIds);
        }

        /// 2c. EMPLOYEE
        $employeeRole = Role::where('slug', 'employee')->first();
        if ($employeeRole) {
            $employeeSlugs = [
                // dashboard
                'dashboard.view',
                // people
                'attendance.view',
                'leave.view', 'leave.create',
                // crm (read)
                'crm.clients.view',
                'crm.leads.view',
                'crm.contracts.view',
                // work
                'work.myday',
                'work.projects.view',
                'work.tasks.view', 'work.tasks.create',
                'work.deliver.view',
                // studio
                'studio.view', 'studio.create',
                // training
                'training.view', 'training.knowledge.share',
                // reports
                'reports.view',
            ];
            $employeeIds = Permission::whereIn('slug', $employeeSlugs)->pluck('id');
            $employeeRole->permissions()->sync($employeeIds);
        }

        /// 2d. CLIENT — only client_portal permissions (no staff-system perms)
        $clientRole = Role::where('slug', 'client')->first();
        if ($clientRole) {
            $clientIds = Permission::where('module', 'client_portal')->pluck('id');
            $clientRole->permissions()->sync($clientIds);
        }
    }

    public function down(): void
    {
        $newSlugs = [
            'admin.contracts.view', 'admin.contracts.manage',
            'admin.services.view',  'admin.services.manage',
            'admin.notifications.manage',
            'admin.reminders.manage',
            'admin.knowledge.manage',
            'admin.templates.manage',
            'crm.clients.view',     'crm.clients.manage',
            'people.reports.view',  'people.reports.export',
            'work.myday',
            'work.deliver.view',    'work.deliver.manage',
            'work.recycle-bin',     'work.tasks.delete',
            'studio.delete',
            'training.knowledge.share',
        ];

        $ids = Permission::whereIn('slug', $newSlugs)->pluck('id');
        foreach (Role::all() as $role) {
            $role->permissions()->detach($ids);
        }
        Permission::whereIn('slug', $newSlugs)->delete();
    }
};
