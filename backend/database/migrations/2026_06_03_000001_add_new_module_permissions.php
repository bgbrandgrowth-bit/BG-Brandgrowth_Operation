<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

/**
 * Adds permissions for all newly-developed modules and sub-features.
 *
 * New modules:
 *   dev-ai        → view, projects.view/manage, tasks.view/manage, lab, research
 *   insights      → view
 *   it-support    → view, manage
 *
 * New sub-features in existing modules:
 *   work          → milestones.view/manage, comments, timelogs, attachments,
 *                   inbox.view/manage
 *   training      → enroll, consulting.view/manage
 *   admin         → credit.view/manage, hr-dashboard.view
 *   studio        → productions.view/manage, analytics.view, script-lab,
 *                   calendar.manage, assets.manage
 */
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
        if (! $role) {
            return;
        }
        $ids = Permission::whereIn('slug', $permSlugs)->pluck('id');
        $role->permissions()->syncWithoutDetaching($ids);
    }

    public function up(): void
    {
        // ── 1. Add all new permissions ────────────────────────────────────────

        $this->ensurePermissions([

            // ── Dev-AI module (entirely new) ──────────────────────────────────
            ['name' => 'View Dev-AI Module',       'slug' => 'dev-ai.view',                'module' => 'dev-ai'],
            ['name' => 'View Dev-AI Projects',     'slug' => 'dev-ai.projects.view',       'module' => 'dev-ai'],
            ['name' => 'Manage Dev-AI Projects',   'slug' => 'dev-ai.projects.manage',     'module' => 'dev-ai'],
            ['name' => 'View Dev-AI Tasks',        'slug' => 'dev-ai.tasks.view',          'module' => 'dev-ai'],
            ['name' => 'Manage Dev-AI Tasks',      'slug' => 'dev-ai.tasks.manage',        'module' => 'dev-ai'],
            ['name' => 'Access AI Lab',            'slug' => 'dev-ai.lab',                 'module' => 'dev-ai'],
            ['name' => 'Access Research Lab',      'slug' => 'dev-ai.research',            'module' => 'dev-ai'],

            // ── Insights module (entirely new) ───────────────────────────────
            ['name' => 'View Insights & Analytics', 'slug' => 'insights.view',             'module' => 'insights'],

            // ── IT Support module (entirely new) ─────────────────────────────
            ['name' => 'View IT Support',          'slug' => 'it-support.view',            'module' => 'it-support'],
            ['name' => 'Manage IT Support Plan',   'slug' => 'it-support.manage',          'module' => 'it-support'],

            // ── Work: new sub-features ────────────────────────────────────────
            ['name' => 'View Contract Milestones', 'slug' => 'work.milestones.view',       'module' => 'work'],
            ['name' => 'Manage Contract Milestones','slug' => 'work.milestones.manage',    'module' => 'work'],
            ['name' => 'Access Task Comments',     'slug' => 'work.comments',              'module' => 'work'],
            ['name' => 'Log & View Time on Tasks', 'slug' => 'work.timelogs',              'module' => 'work'],
            ['name' => 'Upload & View Attachments','slug' => 'work.attachments',           'module' => 'work'],
            ['name' => 'View Request Inbox',       'slug' => 'work.inbox.view',            'module' => 'work'],
            ['name' => 'Manage Request Inbox',     'slug' => 'work.inbox.manage',          'module' => 'work'],

            // ── Training: new sub-features ────────────────────────────────────
            ['name' => 'Enroll in Training',       'slug' => 'training.enroll',            'module' => 'training'],
            ['name' => 'View Consulting Sessions', 'slug' => 'training.consulting.view',   'module' => 'training'],
            ['name' => 'Manage Consulting Sessions','slug' => 'training.consulting.manage','module' => 'training'],

            // ── Admin: new sub-features ───────────────────────────────────────
            ['name' => 'View Credit Catalogue',    'slug' => 'admin.credit.view',          'module' => 'admin'],
            ['name' => 'Manage Credit Catalogue',  'slug' => 'admin.credit.manage',        'module' => 'admin'],
            ['name' => 'View HR Dashboard',        'slug' => 'admin.hr-dashboard.view',    'module' => 'admin'],

            // ── Studio: new sub-features ──────────────────────────────────────
            ['name' => 'View Video Productions',   'slug' => 'studio.productions.view',    'module' => 'studio'],
            ['name' => 'Manage Video Productions', 'slug' => 'studio.productions.manage',  'module' => 'studio'],
            ['name' => 'View Studio Analytics',    'slug' => 'studio.analytics.view',      'module' => 'studio'],
            ['name' => 'Access Script Lab',        'slug' => 'studio.script-lab',          'module' => 'studio'],
            ['name' => 'Manage Studio Calendar',   'slug' => 'studio.calendar.manage',     'module' => 'studio'],
            ['name' => 'Manage Studio Assets',     'slug' => 'studio.assets.manage',       'module' => 'studio'],
        ]);

        // ── 2. Admin gets all permissions (refresh) ───────────────────────────
        $adminRole = Role::where('slug', 'admin')->first();
        if ($adminRole) {
            $adminRole->permissions()->syncWithoutDetaching(Permission::pluck('id'));
        }

        // ── 3. Manager ────────────────────────────────────────────────────────
        $this->grantToRole('manager', [
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.projects.manage',
            'dev-ai.tasks.view', 'dev-ai.tasks.manage', 'dev-ai.lab', 'dev-ai.research',
            'insights.view',
            'it-support.view', 'it-support.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            'admin.credit.view', 'admin.credit.manage', 'admin.hr-dashboard.view',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
        ]);

        // ── 4. Employee ───────────────────────────────────────────────────────
        $this->grantToRole('employee', [
            'dev-ai.view', 'dev-ai.tasks.view', 'dev-ai.lab',
            'insights.view',
            'it-support.view',
            'work.milestones.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view',
            'training.enroll', 'training.consulting.view',
            'studio.productions.view', 'studio.analytics.view',
        ]);

        // ── 5. Production Staff ───────────────────────────────────────────────
        $this->grantToRole('production_staff', [
            'dev-ai.view', 'dev-ai.tasks.view',
            'insights.view',
            'it-support.view',
            'work.milestones.view',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view',
            'training.enroll', 'training.consulting.view',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
        ]);

        // ── 6. Production Manager ─────────────────────────────────────────────
        $this->grantToRole('production_manager', [
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.projects.manage',
            'dev-ai.tasks.view', 'dev-ai.tasks.manage', 'dev-ai.lab', 'dev-ai.research',
            'insights.view',
            'it-support.view',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            'admin.credit.view', 'admin.hr-dashboard.view',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
        ]);

        // ── 7. CRM Staff ──────────────────────────────────────────────────────
        $this->grantToRole('crm_staff', [
            'dev-ai.view',
            'insights.view',
            'it-support.view',
            'work.milestones.view', 'work.comments', 'work.inbox.view',
            'training.enroll',
        ]);

        // ── 8. CRM Manager ────────────────────────────────────────────────────
        $this->grantToRole('crm_manager', [
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.tasks.view',
            'insights.view',
            'it-support.view',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.inbox.view', 'work.inbox.manage',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            'admin.credit.view', 'admin.credit.manage',
            'admin.hr-dashboard.view',
        ]);
    }

    public function down(): void
    {
        $slugsToRemove = [
            'dev-ai.view', 'dev-ai.projects.view', 'dev-ai.projects.manage',
            'dev-ai.tasks.view', 'dev-ai.tasks.manage', 'dev-ai.lab', 'dev-ai.research',
            'insights.view',
            'it-support.view', 'it-support.manage',
            'work.milestones.view', 'work.milestones.manage',
            'work.comments', 'work.timelogs', 'work.attachments',
            'work.inbox.view', 'work.inbox.manage',
            'training.enroll', 'training.consulting.view', 'training.consulting.manage',
            'admin.credit.view', 'admin.credit.manage', 'admin.hr-dashboard.view',
            'studio.productions.view', 'studio.productions.manage',
            'studio.analytics.view', 'studio.script-lab',
            'studio.calendar.manage', 'studio.assets.manage',
        ];

        $ids = Permission::whereIn('slug', $slugsToRemove)->pluck('id');

        // Detach from all roles first
        foreach (Role::all() as $role) {
            $role->permissions()->detach($ids);
        }

        Permission::whereIn('slug', $slugsToRemove)->delete();
    }
};
