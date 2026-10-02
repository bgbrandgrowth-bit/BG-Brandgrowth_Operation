<?php

namespace Database\Seeders;

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Schema;

class RolesAndPermissionsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $hasRoleColorColumn = Schema::hasColumn('roles', 'color');

        // Delete obsolete permissions
        Permission::whereIn('module', ['studio', 'dev-ai', 'insights', 'it-support'])->delete();
        Permission::whereIn('slug', [
            'work.strategy.view',
            'work.strategy.manage',
            'work.approve',
            'admin.hr-dashboard.view'
        ])->delete();

        // Create Permissions
        $permissions = [
            // ── Dashboard ────────────────────────────────────────────────────
            ['name' => 'View Dashboard',            'slug' => 'dashboard.view',                'module' => 'dashboard'],

            // ── Users Management ─────────────────────────────────────────────
            ['name' => 'View Users',                'slug' => 'users.view',                    'module' => 'users'],
            ['name' => 'Create Users',              'slug' => 'users.create',                  'module' => 'users'],
            ['name' => 'Edit Users',                'slug' => 'users.edit',                    'module' => 'users'],
            ['name' => 'Delete Users',              'slug' => 'users.delete',                  'module' => 'users'],
            ['name' => 'Manage Roles',              'slug' => 'users.roles',                   'module' => 'users'],
            ['name' => 'View Departments & Teams',  'slug' => 'users.department',              'module' => 'users'],

            // ── People / HR ───────────────────────────────────────────────────
            ['name' => 'View Attendance',           'slug' => 'attendance.view',               'module' => 'people'],
            ['name' => 'Manage Attendance',         'slug' => 'attendance.manage',             'module' => 'people'],
            ['name' => 'View Leave Requests',       'slug' => 'leave.view',                    'module' => 'people'],
            ['name' => 'Create Leave Requests',     'slug' => 'leave.create',                  'module' => 'people'],
            ['name' => 'Approve Leave Requests',    'slug' => 'leave.approve',                 'module' => 'people'],
            ['name' => 'Manage Holidays',           'slug' => 'holidays.manage',               'module' => 'people'],
            ['name' => 'View HR Reports',           'slug' => 'people.reports.view',           'module' => 'people'],
            ['name' => 'Export HR Reports',         'slug' => 'people.reports.export',         'module' => 'people'],

            // ── CRM / Sales ───────────────────────────────────────────────────
            ['name' => 'View CRM Clients',          'slug' => 'crm.clients.view',              'module' => 'crm'],
            ['name' => 'Manage CRM Clients',        'slug' => 'crm.clients.manage',            'module' => 'crm'],
            ['name' => 'View Leads',                'slug' => 'crm.leads.view',                'module' => 'crm'],
            ['name' => 'Manage Leads',              'slug' => 'crm.leads.manage',              'module' => 'crm'],
            ['name' => 'View Contracts',            'slug' => 'crm.contracts.view',            'module' => 'crm'],
            ['name' => 'Manage Contracts',          'slug' => 'crm.contracts.manage',          'module' => 'crm'],
            ['name' => 'View Billing',              'slug' => 'crm.billing.view',              'module' => 'crm'],
            ['name' => 'Manage Billing',            'slug' => 'crm.billing.manage',            'module' => 'crm'],
            ['name' => 'View Commission',           'slug' => 'crm.commission.view',           'module' => 'crm'],
            ['name' => 'Manage Commission',         'slug' => 'crm.commission.manage',         'module' => 'crm'],

            // ── Work / Delivery ───────────────────────────────────────────────
            ['name' => 'Access My Day',                          'slug' => 'work.myday',                    'module' => 'work'],
            ['name' => 'View Work Contracts',                    'slug' => 'work.contracts.view',          'module' => 'work'],
            ['name' => 'Manage Work Contracts',                  'slug' => 'work.contracts.manage',        'module' => 'work'],
            ['name' => 'View Contract Milestones',               'slug' => 'work.milestones.view',         'module' => 'work'],
            ['name' => 'Manage Contract Milestones',             'slug' => 'work.milestones.manage',       'module' => 'work'],
            ['name' => 'View Request Inbox',                     'slug' => 'work.inbox.view',              'module' => 'work'],
            ['name' => 'Manage Request Inbox',                   'slug' => 'work.inbox.manage',            'module' => 'work'],
            ['name' => 'View Projects',                          'slug' => 'work.projects.view',            'module' => 'work'],
            ['name' => 'Create Projects',                        'slug' => 'work.projects.create',          'module' => 'work'],
            ['name' => 'Manage Projects',                        'slug' => 'work.projects.manage',          'module' => 'work'],
            ['name' => 'View Tasks',                             'slug' => 'work.tasks.view',               'module' => 'work'],
            ['name' => 'Create Tasks',                           'slug' => 'work.tasks.create',             'module' => 'work'],
            ['name' => 'Manage Tasks',                           'slug' => 'work.tasks.manage',             'module' => 'work'],
            ['name' => 'Delete Tasks',                           'slug' => 'work.tasks.delete',             'module' => 'work'],
            ['name' => 'View Deliverables',                      'slug' => 'work.deliver.view',             'module' => 'work'],
            ['name' => 'Manage Deliverables',                    'slug' => 'work.deliver.manage',           'module' => 'work'],
            ['name' => 'Access Task Comments',                   'slug' => 'work.comments',                 'module' => 'work'],
            ['name' => 'Log & View Time on Tasks',               'slug' => 'work.timelogs',                 'module' => 'work'],
            ['name' => 'Upload & View Attachments',              'slug' => 'work.attachments',              'module' => 'work'],

            // ── Training ──────────────────────────────────────────────────────
            ['name' => 'View Training',             'slug' => 'training.view',                 'module' => 'training'],
            ['name' => 'Manage Training',           'slug' => 'training.manage',               'module' => 'training'],
            ['name' => 'Share Knowledge',           'slug' => 'training.knowledge.share',      'module' => 'training'],
            ['name' => 'Enroll in Training',        'slug' => 'training.enroll',               'module' => 'training'],
            ['name' => 'View Consulting Sessions',  'slug' => 'training.consulting.view',      'module' => 'training'],
            ['name' => 'Manage Consulting Sessions','slug' => 'training.consulting.manage',    'module' => 'training'],

            // ── Finance ───────────────────────────────────────────────────────
            ['name' => 'View Finance Dashboard',    'slug' => 'finance.dashboard.view',        'module' => 'finance'],
            ['name' => 'View Income',               'slug' => 'finance.income.view',           'module' => 'finance'],
            ['name' => 'Create Income',             'slug' => 'finance.income.create',         'module' => 'finance'],
            ['name' => 'Edit Income',               'slug' => 'finance.income.edit',           'module' => 'finance'],
            ['name' => 'Delete Income',             'slug' => 'finance.income.delete',         'module' => 'finance'],
            ['name' => 'View Expenses & Payroll',   'slug' => 'finance.expense.view',          'module' => 'finance'],
            ['name' => 'Create Expense',            'slug' => 'finance.expense.create',        'module' => 'finance'],
            ['name' => 'Edit Expense',              'slug' => 'finance.expense.edit',          'module' => 'finance'],
            ['name' => 'Delete Expense',            'slug' => 'finance.expense.delete',        'module' => 'finance'],
            ['name' => 'View Receivables',          'slug' => 'finance.receivables.view',      'module' => 'finance'],
            ['name' => 'View Payables',             'slug' => 'finance.payables.view',         'module' => 'finance'],
            ['name' => 'Manage Payables',           'slug' => 'finance.payables.edit',         'module' => 'finance'],
            ['name' => 'Manage Finance Categories', 'slug' => 'finance.categories.manage',      'module' => 'finance'],
            ['name' => 'View Finance Reports',      'slug' => 'finance.reports.view',           'module' => 'finance'],
            ['name' => 'Generate Finance Reports',  'slug' => 'finance.reports.generate',       'module' => 'finance'],
            ['name' => 'Finalize Finance Reports',  'slug' => 'finance.reports.finalize',       'module' => 'finance'],
            ['name' => 'Approve Finance Reports',   'slug' => 'finance.reports.approve',        'module' => 'finance'],

            // ── Reports ───────────────────────────────────────────────────────
            ['name' => 'View Reports',              'slug' => 'reports.view',                  'module' => 'reports'],
            ['name' => 'Export Reports',            'slug' => 'reports.export',                'module' => 'reports'],
            ['name' => 'View Team Reports',         'slug' => 'reports.team.view',             'module' => 'reports'],
            ['name' => 'Approve Reports',           'slug' => 'reports.approve',               'module' => 'reports'],
            ['name' => 'View Ops Reports',          'slug' => 'reports.ops.view',              'module' => 'reports'],
            ['name' => 'View Director Reports',     'slug' => 'reports.director.view',         'module' => 'reports'],

            // ── Admin ─────────────────────────────────────────────────────────
            ['name' => 'View Settings',             'slug' => 'admin.settings.view',           'module' => 'admin'],
            ['name' => 'Manage Settings',           'slug' => 'admin.settings.manage',         'module' => 'admin'],
            ['name' => 'View Audit Log',            'slug' => 'admin.audit.view',              'module' => 'admin'],
            ['name' => 'View Staff Contracts',      'slug' => 'admin.contracts.view',          'module' => 'admin'],
            ['name' => 'Manage Staff Contracts',    'slug' => 'admin.contracts.manage',        'module' => 'admin'],
            ['name' => 'View Service Catalog',      'slug' => 'admin.services.view',           'module' => 'admin'],
            ['name' => 'Manage Service Catalog',    'slug' => 'admin.services.manage',         'module' => 'admin'],
            ['name' => 'View Credit Catalogue',     'slug' => 'admin.credit.view',             'module' => 'admin'],
            ['name' => 'Manage Credit Catalogue',   'slug' => 'admin.credit.manage',           'module' => 'admin'],
            ['name' => 'View Notification Center',  'slug' => 'admin.notifications.view',      'module' => 'admin'],
            ['name' => 'Manage Notifications',      'slug' => 'admin.notifications.manage',    'module' => 'admin'],
            ['name' => 'View Reminders & SLA',      'slug' => 'admin.reminders.view',          'module' => 'admin'],
            ['name' => 'Manage Reminders',          'slug' => 'admin.reminders.manage',        'module' => 'admin'],
            ['name' => 'View Task Templates',       'slug' => 'admin.templates.view',          'module' => 'admin'],
            ['name' => 'Manage Task Templates',     'slug' => 'admin.templates.manage',        'module' => 'admin'],
            ['name' => 'View Knowledge KPI',        'slug' => 'admin.knowledge.view',          'module' => 'admin'],
            ['name' => 'Manage Knowledge KPI',      'slug' => 'admin.knowledge.manage',        'module' => 'admin'],
            ['name' => 'Access Recycle Bin',        'slug' => 'work.recycle-bin',              'module' => 'admin'],
            ['name' => 'View Roles',                'slug' => 'admin.roles.view',              'module' => 'admin'],
            ['name' => 'Create Roles',              'slug' => 'admin.roles.create',            'module' => 'admin'],
            ['name' => 'Update Roles',              'slug' => 'admin.roles.update',            'module' => 'admin'],
            ['name' => 'Delete Roles',              'slug' => 'admin.roles.delete',            'module' => 'admin'],
            ['name' => 'Assign Permissions to Roles','slug' => 'admin.roles.assign-permissions','module' => 'admin'],
            ['name' => 'Duplicate Roles',           'slug' => 'admin.roles.duplicate',         'module' => 'admin'],
            ['name' => 'Create Permissions',        'slug' => 'admin.permissions.create',      'module' => 'admin'],
            ['name' => 'Update Permissions',        'slug' => 'admin.permissions.update',      'module' => 'admin'],
            ['name' => 'Delete Permissions',        'slug' => 'admin.permissions.delete',      'module' => 'admin'],
            ['name' => 'Sync Permissions',          'slug' => 'admin.permissions.sync',        'module' => 'admin'],

            // ── Client Portal (portal users only) ─────────────────────────────
            ['name' => 'View Portal Dashboard',     'slug' => 'portal.dashboard.view',         'module' => 'client_portal'],
            ['name' => 'View Portal Contracts',     'slug' => 'portal.contracts.view',         'module' => 'client_portal'],
            ['name' => 'Download Documents',        'slug' => 'portal.documents.download',     'module' => 'client_portal'],
            ['name' => 'View Portal Invoices',      'slug' => 'portal.invoices.view',          'module' => 'client_portal'],
            ['name' => 'View Portal Projects',      'slug' => 'portal.projects.view',          'module' => 'client_portal'],
            ['name' => 'View Portal Reports',       'slug' => 'portal.reports.view',           'module' => 'client_portal'],
            ['name' => 'Submit Support Request',    'slug' => 'portal.support.create',         'module' => 'client_portal'],
            ['name' => 'View Notifications',        'slug' => 'portal.notifications.view',     'module' => 'client_portal'],
        ];

        foreach ($permissions as $permission) {
            Permission::updateOrCreate(
                ['slug' => $permission['slug']],
                [
                    'name' => $permission['name'],
                    'module' => $permission['module'],
                    'description' => $permission['description'] ?? null,
                ]
            );
        }

        // Create Roles
        $adminRole = Role::updateOrCreate([
            'slug' => 'admin',
        ], [
            'name' => 'Administrator',
            'description' => 'Full system access with all permissions',
            'is_active' => true,
        ]);

        $managerRole = Role::updateOrCreate([
            'slug' => 'manager',
        ], [
            'name' => 'Manager',
            'description' => 'Can manage team and approve requests',
            'is_active' => true,
        ]);

        $employeeRole = Role::updateOrCreate([
            'slug' => 'employee',
        ], [
            'name' => 'Employee',
            'description' => 'Standard employee access',
            'is_active' => true,
        ]);

        $clientRole = Role::updateOrCreate([
            'slug' => 'client',
        ], [
            'name' => 'Client',
            'description' => 'Client portal access',
            'is_active' => true,
        ]);

        // ── Admin: all permissions ────────────────────────────────────────
        $adminRole->permissions()->sync(Permission::pluck('id'));

        // ── Manager permissions ───────────────────────────────────────────
        $managerPermissions = Permission::whereIn('slug', [
            'dashboard.view',
            // users
            'users.view', 'users.department',
            // people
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
            'work.contracts.view', 'work.contracts.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.inbox.view', 'work.inbox.manage',
            'work.projects.view', 'work.projects.create', 'work.projects.manage',
            'work.tasks.view',    'work.tasks.create',    'work.tasks.manage', 'work.tasks.delete',
            'work.deliver.view',  'work.deliver.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            // finance
            'finance.dashboard.view',
            'finance.income.view', 'finance.expense.view',
            'finance.receivables.view', 'finance.payables.view',
            'finance.categories.manage', 'finance.reports.view',
            // training
            'training.view', 'training.manage', 'training.knowledge.share',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            // reports
            'reports.view', 'reports.export',
            'reports.team.view', 'reports.approve', 'reports.ops.view', 'reports.director.view',
            // admin (limited)
            'admin.contracts.view', 'admin.contracts.manage',
            'admin.services.view',
            'admin.notifications.view',
            'admin.reminders.view',
            'admin.knowledge.view',
            'admin.templates.view',
            'admin.reminders.manage',
            'admin.knowledge.manage',
            'admin.templates.manage',
            'admin.credit.view', 'admin.credit.manage',
            'work.recycle-bin',
        ])->pluck('id');
        $managerRole->permissions()->sync($managerPermissions);

        // ── Employee permissions ──────────────────────────────────────────────
        $employeePermissions = Permission::whereIn('slug', [
            'dashboard.view',
            // people
            'attendance.view',
            'leave.view', 'leave.create',
            // crm (read only)
            'crm.clients.view',
            'crm.leads.view',
            'crm.contracts.view',
            // work
            'work.myday',
            'work.contracts.view',
            'work.milestones.view',
            'work.inbox.view',
            'work.projects.view',
            'work.tasks.view', 'work.tasks.create',
            'work.deliver.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            // finance (read only)
            'finance.dashboard.view',
            'finance.income.view', 'finance.expense.view',
            'finance.reports.view',
            // training
            'training.view', 'training.knowledge.share',
            'training.enroll', 'training.consulting.view',
            // reports
            'reports.view',
        ])->pluck('id');
        $employeeRole->permissions()->sync($employeePermissions);

        // ── Client permissions (portal only) ──────────────────────────────────
        $clientPermissions = Permission::where('module', 'client_portal')->pluck('id');
        $clientRole->permissions()->sync($clientPermissions);

        // ── CRM Staff ─────────────────────────────────────────────────────────
        $crmStaffRole = Role::updateOrCreate([
            'slug'        => 'crm_staff',
        ], array_merge([
            'name'        => 'CRM Staff',
            'description' => 'Sales & account management — owns lead pipeline and client records',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#0ea5e9'] : []));
        $crmStaffRole->permissions()->sync(Permission::whereIn('slug', [
            'dashboard.view',
            'users.department',
            'work.myday', 'work.tasks.view', 'work.tasks.create',
            'crm.clients.view', 'crm.clients.manage',
            'crm.leads.view',   'crm.leads.manage',
            'crm.contracts.view',
            'crm.billing.view',
            'crm.commission.view',
            'admin.services.view',
            'training.view', 'training.knowledge.share', 'training.enroll',
            'reports.view',
            'work.milestones.view', 'work.comments', 'work.inbox.view',
            // finance (read-only CRM-relevant)
            'finance.dashboard.view', 'finance.income.view', 'finance.receivables.view',
        ])->pluck('id'));

        // ── CRM Manager ───────────────────────────────────────────────────────
        $crmManagerRole = Role::updateOrCreate([
            'slug'        => 'crm_manager',
        ], array_merge([
            'name'        => 'CRM Manager',
            'description' => 'Sales team lead — manages contracts, billing, commissions and team performance',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#0284c7'] : []));
        $crmManagerRole->permissions()->sync(Permission::whereIn('slug', [
            'dashboard.view',
            'users.view', 'users.department',
            'work.myday', 'work.tasks.view', 'work.tasks.create', 'work.tasks.manage',
            'crm.clients.view', 'crm.clients.manage',
            'crm.leads.view',   'crm.leads.manage',
            'crm.contracts.view', 'crm.contracts.manage',
            'crm.billing.view',   'crm.billing.manage',
            'crm.commission.view','crm.commission.manage',
            'admin.services.view','admin.services.manage',
            'admin.contracts.view','admin.contracts.manage',
            'admin.credit.view', 'admin.credit.manage',
            'training.view', 'training.knowledge.share', 'training.enroll',
            'training.consulting.view', 'training.consulting.manage',
            'reports.view', 'reports.export',
            'people.reports.view',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.inbox.view', 'work.inbox.manage',
            // finance (full CRM-finance view)
            'finance.dashboard.view', 'finance.income.view',
            'finance.receivables.view', 'finance.payables.view',
            'finance.reports.view',
        ])->pluck('id'));

        // ── Production Staff ──────────────────────────────────────────────────
        $prodStaffRole = Role::updateOrCreate([
            'slug'        => 'production_staff',
        ], array_merge([
            'name'        => 'Production Staff',
            'description' => 'Delivery team member — creates deliverables, tasks and delivery assets',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#16a34a'] : []));
        $prodStaffRole->permissions()->sync(Permission::whereIn('slug', [
            'dashboard.view',
            'work.myday',
            'work.contracts.view',
            'work.projects.view',
            'work.tasks.view', 'work.tasks.create',
            'work.deliver.view', 'work.deliver.manage',
            'work.milestones.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view',
            'training.view', 'training.knowledge.share', 'training.enroll',
            'training.consulting.view',
            'reports.view',
        ])->pluck('id'));

        // ── Production Manager ────────────────────────────────────────────────
        $prodManagerRole = Role::updateOrCreate([
            'slug'        => 'production_manager',
        ], array_merge([
            'name'        => 'Production Manager',
            'description' => 'Delivery team lead — manages projects, contracts, deliverables and team tasks',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#15803d'] : []));
        $prodManagerRole->permissions()->sync(Permission::whereIn('slug', [
            'dashboard.view',
            'users.department',
            'work.myday',
            'work.contracts.view', 'work.contracts.manage',
            'work.projects.view', 'work.projects.create', 'work.projects.manage',
            'work.tasks.view',    'work.tasks.create',    'work.tasks.manage', 'work.tasks.delete',
            'work.deliver.view',  'work.deliver.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            // finance (production budget view)
            'finance.dashboard.view', 'finance.expense.view', 'finance.reports.view',
            'training.view', 'training.manage', 'training.knowledge.share',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            'admin.services.view',
            'admin.services.manage',
            'admin.templates.view',
            'admin.templates.manage',
            'admin.notifications.view',
            'admin.notifications.manage',
            'admin.reminders.view',
            'admin.reminders.manage',
            'admin.knowledge.manage',
            'admin.credit.view',
            'work.recycle-bin',
            'reports.view', 'reports.export',
            'reports.team.view', 'reports.approve', 'reports.ops.view',
            'people.reports.view',
        ])->pluck('id'));

    }
}
