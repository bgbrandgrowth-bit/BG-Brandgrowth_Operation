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
            ['name' => 'View Work Contracts  [/work/contracts]', 'slug' => 'work.contracts.view',          'module' => 'work'],
            ['name' => 'Manage Work Contracts  [/work/contracts]','slug' => 'work.contracts.manage',       'module' => 'work'],
            ['name' => 'View Projects',                          'slug' => 'work.projects.view',            'module' => 'work'],
            ['name' => 'Create Projects',                        'slug' => 'work.projects.create',          'module' => 'work'],
            ['name' => 'Manage Projects',                        'slug' => 'work.projects.manage',          'module' => 'work'],
            ['name' => 'View Tasks  [/work/my-work & boards]',   'slug' => 'work.tasks.view',               'module' => 'work'],
            ['name' => 'Create Tasks  [/work/my-work access]',   'slug' => 'work.tasks.create',             'module' => 'work'],
            ['name' => 'Manage Tasks',                           'slug' => 'work.tasks.manage',             'module' => 'work'],
            ['name' => 'Delete Tasks',                           'slug' => 'work.tasks.delete',             'module' => 'work'],
            ['name' => 'View Deliverables  [/work/deliverables]','slug' => 'work.deliver.view',             'module' => 'work'],
            ['name' => 'Manage Deliverables  [/work/deliverables]','slug' => 'work.deliver.manage',         'module' => 'work'],
            ['name' => 'Approve Deliverables  [/work/approvals]','slug' => 'work.approve',                  'module' => 'work'],
            ['name' => 'Access Recycle Bin',                     'slug' => 'work.recycle-bin',              'module' => 'work'],
            ['name' => 'View Ops Strategy  [/work/strategy]',    'slug' => 'work.strategy.view',            'module' => 'work'],
            ['name' => 'Manage Ops Strategy  [/work/strategy]',  'slug' => 'work.strategy.manage',          'module' => 'work'],

            // ── Content Studio ─────────────────────────────────────────────────
            ['name' => 'View Content',              'slug' => 'studio.view',                   'module' => 'studio'],
            ['name' => 'Create Content',            'slug' => 'studio.create',                 'module' => 'studio'],
            ['name' => 'Manage Content',            'slug' => 'studio.manage',                 'module' => 'studio'],
            ['name' => 'Publish Content',           'slug' => 'studio.publish',                'module' => 'studio'],
            ['name' => 'Delete Content',            'slug' => 'studio.delete',                 'module' => 'studio'],
            ['name' => 'View Video Productions',    'slug' => 'studio.productions.view',       'module' => 'studio'],
            ['name' => 'Manage Video Productions',  'slug' => 'studio.productions.manage',     'module' => 'studio'],
            ['name' => 'View Studio Analytics',     'slug' => 'studio.analytics.view',         'module' => 'studio'],
            ['name' => 'Access Script Lab',         'slug' => 'studio.script-lab',             'module' => 'studio'],
            ['name' => 'Manage Studio Calendar',    'slug' => 'studio.calendar.manage',        'module' => 'studio'],
            ['name' => 'Manage Studio Assets',      'slug' => 'studio.assets.manage',          'module' => 'studio'],

            // ── Training ──────────────────────────────────────────────────────
            ['name' => 'View Training',             'slug' => 'training.view',                 'module' => 'training'],
            ['name' => 'Manage Training',           'slug' => 'training.manage',               'module' => 'training'],
            ['name' => 'Share Knowledge',           'slug' => 'training.knowledge.share',      'module' => 'training'],
            ['name' => 'Enroll in Training',        'slug' => 'training.enroll',               'module' => 'training'],
            ['name' => 'View Consulting Sessions',  'slug' => 'training.consulting.view',      'module' => 'training'],
            ['name' => 'Manage Consulting Sessions','slug' => 'training.consulting.manage',    'module' => 'training'],

            // ── Finance ───────────────────────────────────────────────────────
            ['name' => 'View Finance Dashboard  [/finance/dashboard]', 'slug' => 'finance.dashboard.view',   'module' => 'finance'],
            ['name' => 'View Income  [/finance/income]',               'slug' => 'finance.income.view',       'module' => 'finance'],
            ['name' => 'View Expenses & Payroll  [/finance/expenses]', 'slug' => 'finance.expense.view',      'module' => 'finance'],
            ['name' => 'View Receivables  [/finance/receivables]',     'slug' => 'finance.receivables.view',  'module' => 'finance'],
            ['name' => 'View Payables  [/finance/payables]',           'slug' => 'finance.payables.view',     'module' => 'finance'],
            ['name' => 'Manage Finance Categories',                    'slug' => 'finance.categories.manage', 'module' => 'finance'],
            ['name' => 'View Monthly Finance Reports  [/finance/reports]','slug' => 'finance.reports.view',  'module' => 'finance'],

            // ── Reports ───────────────────────────────────────────────────────
            ['name' => 'View Reports',              'slug' => 'reports.view',                  'module' => 'reports'],
            ['name' => 'Export Reports',            'slug' => 'reports.export',                'module' => 'reports'],
            ['name' => 'View Team Reports',         'slug' => 'reports.team.view',             'module' => 'reports'],
            ['name' => 'Approve Reports',           'slug' => 'reports.approve',               'module' => 'reports'],
            ['name' => 'View Ops Reports',          'slug' => 'reports.ops.view',              'module' => 'reports'],
            ['name' => 'View Director Reports',     'slug' => 'reports.director.view',         'module' => 'reports'],

            // ── Insights ──────────────────────────────────────────────────────
            ['name' => 'View Insights & Analytics', 'slug' => 'insights.view',                'module' => 'insights'],

            // ── IT Support ────────────────────────────────────────────────────
            ['name' => 'View IT Support',           'slug' => 'it-support.view',              'module' => 'it-support'],
            ['name' => 'Manage IT Support Plan',    'slug' => 'it-support.manage',            'module' => 'it-support'],

            // ── Dev-AI ────────────────────────────────────────────────────────
            ['name' => 'View Dev-AI Module',        'slug' => 'dev-ai.view',                  'module' => 'dev-ai'],
            ['name' => 'View Dev-AI Projects',      'slug' => 'dev-ai.projects.view',         'module' => 'dev-ai'],
            ['name' => 'Manage Dev-AI Projects',    'slug' => 'dev-ai.projects.manage',       'module' => 'dev-ai'],
            ['name' => 'View Dev-AI Tasks',         'slug' => 'dev-ai.tasks.view',            'module' => 'dev-ai'],
            ['name' => 'Manage Dev-AI Tasks',       'slug' => 'dev-ai.tasks.manage',          'module' => 'dev-ai'],
            ['name' => 'Access AI Lab',             'slug' => 'dev-ai.lab',                   'module' => 'dev-ai'],
            ['name' => 'Access Research Lab',       'slug' => 'dev-ai.research',              'module' => 'dev-ai'],

            // ── Admin ─────────────────────────────────────────────────────────
            ['name' => 'View Settings',             'slug' => 'admin.settings.view',           'module' => 'admin'],
            ['name' => 'Manage Settings',           'slug' => 'admin.settings.manage',         'module' => 'admin'],
            ['name' => 'View Audit Log',            'slug' => 'admin.audit.view',              'module' => 'admin'],
            ['name' => 'View Admin Contracts',      'slug' => 'admin.contracts.view',          'module' => 'admin'],
            ['name' => 'Manage Admin Contracts',    'slug' => 'admin.contracts.manage',        'module' => 'admin'],
            ['name' => 'View Service Catalog',      'slug' => 'admin.services.view',           'module' => 'admin'],
            ['name' => 'Manage Service Catalog',    'slug' => 'admin.services.manage',         'module' => 'admin'],
            ['name' => 'Manage Notifications',      'slug' => 'admin.notifications.manage',    'module' => 'admin'],
            ['name' => 'Manage Reminders',          'slug' => 'admin.reminders.manage',        'module' => 'admin'],
            ['name' => 'Manage Knowledge KPI',      'slug' => 'admin.knowledge.manage',        'module' => 'admin'],
            ['name' => 'Manage Task Templates',     'slug' => 'admin.templates.manage',        'module' => 'admin'],
            ['name' => 'View Admin Notifications',  'slug' => 'admin.notifications.view',      'module' => 'admin'],
            ['name' => 'View Admin Reminders',      'slug' => 'admin.reminders.view',          'module' => 'admin'],
            ['name' => 'View Admin Knowledge KPI',  'slug' => 'admin.knowledge.view',          'module' => 'admin'],
            ['name' => 'View Admin Task Templates', 'slug' => 'admin.templates.view',          'module' => 'admin'],
            ['name' => 'View Credit Catalogue',     'slug' => 'admin.credit.view',             'module' => 'admin'],
            ['name' => 'Manage Credit Catalogue',   'slug' => 'admin.credit.manage',           'module' => 'admin'],
            ['name' => 'View HR Dashboard',         'slug' => 'admin.hr-dashboard.view',       'module' => 'admin'],
            // ── Work: sub-features ────────────────────────────────────────────
            ['name' => 'View Contract Milestones  [/work/contracts]',  'slug' => 'work.milestones.view',   'module' => 'work'],
            ['name' => 'Manage Contract Milestones  [/work/contracts]','slug' => 'work.milestones.manage', 'module' => 'work'],
            ['name' => 'Access Task Comments',                         'slug' => 'work.comments',          'module' => 'work'],
            ['name' => 'Log & View Time on Tasks',                     'slug' => 'work.timelogs',          'module' => 'work'],
            ['name' => 'Upload & View Attachments',                    'slug' => 'work.attachments',       'module' => 'work'],
            ['name' => 'View Request Inbox  [/work/contracts/inbox]',  'slug' => 'work.inbox.view',        'module' => 'work'],
            ['name' => 'Manage Request Inbox  [/work/contracts/inbox]','slug' => 'work.inbox.manage',      'module' => 'work'],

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
        $adminRole->permissions()->syncWithoutDetaching(Permission::pluck('id'));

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
            'work.projects.view', 'work.projects.create', 'work.projects.manage',
            'work.tasks.view',    'work.tasks.create',    'work.tasks.manage', 'work.tasks.delete',
            'work.deliver.view',  'work.deliver.manage',
            'work.approve',
            'work.recycle-bin',
            'work.strategy.view', 'work.strategy.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            // finance
            'finance.dashboard.view',
            'finance.income.view', 'finance.expense.view',
            'finance.receivables.view', 'finance.payables.view',
            'finance.categories.manage', 'finance.reports.view',
            // studio
            'studio.view', 'studio.create', 'studio.manage', 'studio.publish', 'studio.delete',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
            // training
            'training.view', 'training.manage', 'training.knowledge.share',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            // reports
            'reports.view', 'reports.export',
            'reports.team.view', 'reports.approve', 'reports.ops.view', 'reports.director.view',
            // insights
            'insights.view',
            // it-support
            'it-support.view', 'it-support.manage',
            // dev-ai
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.projects.manage',
            'dev-ai.tasks.view', 'dev-ai.tasks.manage', 'dev-ai.lab', 'dev-ai.research',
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
            'admin.hr-dashboard.view',
        ])->pluck('id');
        $managerRole->permissions()->syncWithoutDetaching($managerPermissions);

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
            'work.projects.view',
            'work.tasks.view', 'work.tasks.create',
            'work.deliver.view',
            'work.strategy.view',
            'work.milestones.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view',
            // finance (read only)
            'finance.dashboard.view',
            'finance.income.view', 'finance.expense.view',
            'finance.reports.view',
            // studio
            'studio.view', 'studio.create',
            'studio.productions.view', 'studio.analytics.view',
            // training
            'training.view', 'training.knowledge.share',
            'training.enroll', 'training.consulting.view',
            // reports
            'reports.view',
            // insights
            'insights.view',
            // it-support
            'it-support.view',
            // dev-ai
            'dev-ai.view', 'dev-ai.tasks.view', 'dev-ai.lab',
        ])->pluck('id');
        $employeeRole->permissions()->syncWithoutDetaching($employeePermissions);

        // ── Client permissions (portal only) ──────────────────────────────────
        $clientPermissions = Permission::where('module', 'client_portal')->pluck('id');
        $clientRole->permissions()->syncWithoutDetaching($clientPermissions);

        // ── CRM Staff ─────────────────────────────────────────────────────────
        $crmStaffRole = Role::updateOrCreate([
            'slug'        => 'crm_staff',
        ], array_merge([
            'name'        => 'CRM Staff',
            'description' => 'Sales & account management — owns lead pipeline and client records',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#0ea5e9'] : []));
        $crmStaffRole->permissions()->syncWithoutDetaching(Permission::whereIn('slug', [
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
            'studio.view',
            'reports.view',
            'insights.view',
            'it-support.view',
            'dev-ai.view',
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
        $crmManagerRole->permissions()->syncWithoutDetaching(Permission::whereIn('slug', [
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
            'admin.hr-dashboard.view',
            'training.view', 'training.knowledge.share', 'training.enroll',
            'training.consulting.view', 'training.consulting.manage',
            'studio.view',
            'studio.productions.view',
            'reports.view', 'reports.export',
            'people.reports.view',
            'insights.view',
            'it-support.view',
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.tasks.view',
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
            'description' => 'Delivery team member — creates deliverables, tasks and content assets',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#16a34a'] : []));
        $prodStaffRole->permissions()->syncWithoutDetaching(Permission::whereIn('slug', [
            'dashboard.view',
            'work.myday',
            'work.contracts.view',
            'work.projects.view',
            'work.tasks.view', 'work.tasks.create',
            'work.deliver.view', 'work.deliver.manage',
            'work.strategy.view',
            'work.milestones.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view',
            'studio.view', 'studio.create',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
            'training.view', 'training.knowledge.share', 'training.enroll',
            'training.consulting.view',
            'reports.view',
            'insights.view',
            'it-support.view',
            'dev-ai.view', 'dev-ai.tasks.view',
        ])->pluck('id'));

        // ── Production Manager ────────────────────────────────────────────────
        $prodManagerRole = Role::updateOrCreate([
            'slug'        => 'production_manager',
        ], array_merge([
            'name'        => 'Production Manager',
            'description' => 'Delivery team lead — approves deliverables, manages projects and publishes content',
            'is_active'   => true,
        ], $hasRoleColorColumn ? ['color' => '#15803d'] : []));
        $prodManagerRole->permissions()->syncWithoutDetaching(Permission::whereIn('slug', [
            'dashboard.view',
            'users.department',
            'work.myday',
            'work.contracts.view', 'work.contracts.manage',
            'work.projects.view', 'work.projects.create', 'work.projects.manage',
            'work.tasks.view',    'work.tasks.create',    'work.tasks.manage', 'work.tasks.delete',
            'work.deliver.view',  'work.deliver.manage',
            'work.approve',
            'work.recycle-bin',
            'work.strategy.view', 'work.strategy.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            // finance (production budget view)
            'finance.dashboard.view', 'finance.expense.view', 'finance.reports.view',
            'studio.view', 'studio.create', 'studio.manage', 'studio.publish', 'studio.delete',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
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
            'admin.hr-dashboard.view',
            'reports.view', 'reports.export',
            'reports.team.view', 'reports.approve', 'reports.ops.view',
            'people.reports.view',
            'insights.view',
            'it-support.view',
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.projects.manage',
            'dev-ai.tasks.view', 'dev-ai.tasks.manage', 'dev-ai.lab', 'dev-ai.research',
        ])->pluck('id'));

    }
}
