<?php

use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Migrations\Migration;

/**
 * Creates 4 specialised roles with tightly-scoped permissions:
 *
 *  ┌─────────────────────────────────────────────────────────────────────┐
 *  │  CRM Staff    → owns lead pipeline, manages clients, tracks sales   │
 *  │  CRM Manager  → all of the above + contracts, billing, commissions  │
 *  │                 + limited admin for service catalog & reporting      │
 *  │  Production   → daily work output: deliverables, tasks, content     │
 *  │  Staff                                                               │
 *  │  Production   → all of the above + approvals, publishing,           │
 *  │  Manager        team task management, templates                      │
 *  └─────────────────────────────────────────────────────────────────────┘
 */
return new class extends Migration
{
    /** Resolve an array of slugs to permission IDs (ignores missing slugs gracefully). */
    private function ids(array $slugs): \Illuminate\Support\Collection
    {
        return Permission::whereIn('slug', $slugs)->pluck('id');
    }

    public function up(): void
    {
        // ── CRM STAFF ─────────────────────────────────────────────────────────
        // Day-to-day: builds client relationships, advances leads, raises quotes.
        // Can NOT create contracts or touch billing — that needs manager sign-off.
        $crmStaff = Role::updateOrCreate(
            ['slug' => 'crm_staff'],
            [
                'name'        => 'CRM Staff',
                'description' => 'Sales & account management — owns lead pipeline and client records',
                'color'       => '#0ea5e9',
                'is_active'   => true,
            ]
        );

        $crmStaff->permissions()->syncWithoutDetaching($this->ids([
            // ── dashboard
            'dashboard.view',
            // ── my day & personal tasks
            'work.myday',
            'work.tasks.view',
            'work.tasks.create',
            // ── crm (their primary domain)
            'crm.clients.view',
            'crm.clients.manage',      // create/edit client profiles
            'crm.leads.view',
            'crm.leads.manage',        // advance stages, update values, assign
            'crm.contracts.view',      // read-only: context for client conversations
            'crm.billing.view',        // read-only: see invoice status when talking to clients
            'crm.commission.view',     // track own commission
            // ── service catalog (read) — needed for quoting
            'admin.services.view',
            // ── training & knowledge
            'training.view',
            'training.knowledge.share',
            // ── studio (read) — see content assets to share with prospects
            'studio.view',
            // ── reports (read alone — see own performance)
            'reports.view',
        ]));

        // ── CRM MANAGER ───────────────────────────────────────────────────────
        // Oversees the CRM team, signs contracts, controls billing & commissions.
        // Also sees the full user list so they can assign leads.
        $crmManager = Role::updateOrCreate(
            ['slug' => 'crm_manager'],
            [
                'name'        => 'CRM Manager',
                'description' => 'Sales team lead — manages contracts, billing, commissions and team performance',
                'color'       => '#0284c7',
                'is_active'   => true,
            ]
        );

        $crmManager->permissions()->syncWithoutDetaching($this->ids([
            // ── dashboard
            'dashboard.view',
            // ── my day & team tasks
            'work.myday',
            'work.tasks.view',
            'work.tasks.create',
            'work.tasks.manage',        // can reassign/update team tasks
            // ── crm (full ownership)
            'crm.clients.view',
            'crm.clients.manage',
            'crm.leads.view',
            'crm.leads.manage',
            'crm.contracts.view',
            'crm.contracts.manage',     // create / edit / upload contracts
            'crm.billing.view',
            'crm.billing.manage',       // create invoices, send, mark paid
            'crm.commission.view',
            'crm.commission.manage',    // set/adjust team commissions
            // ── admin features limited to CRM needs
            'admin.services.view',
            'admin.services.manage',    // manage service catalog for quoting
            'admin.contracts.view',
            'admin.contracts.manage',   // admin-level contract overview
            // ── users (read) — assign leads, see who's on team
            'users.view',
            // ── training & knowledge
            'training.view',
            'training.knowledge.share',
            // ── studio (read) — content for client presentations
            'studio.view',
            // ── reports (full)
            'reports.view',
            'reports.export',
            // ── people (read) — track team leave / attendance context
            'people.reports.view',
        ]));

        // ── PRODUCTION STAFF ─────────────────────────────────────────────────
        // Creative/operational team: executes work items, creates deliverables,
        // produces content assets. Can NOT approve their own work or publish.
        $prodStaff = Role::updateOrCreate(
            ['slug' => 'production_staff'],
            [
                'name'        => 'Production Staff',
                'description' => 'Delivery team member — creates deliverables, tasks and content assets',
                'color'       => '#16a34a',
                'is_active'   => true,
            ]
        );

        $prodStaff->permissions()->syncWithoutDetaching($this->ids([
            // ── dashboard
            'dashboard.view',
            // ── my day (essential daily workflow)
            'work.myday',
            // ── projects (read) — see contracts they're working under
            'work.projects.view',
            // ── tasks
            'work.tasks.view',
            'work.tasks.create',        // create sub-tasks + personal tasks
            // ── deliverables (core job)
            'work.deliver.view',
            'work.deliver.manage',      // create deliverables, update status, upload assets
            // ── studio (create) — produce content assets
            'studio.view',
            'studio.create',            // upload / draft content
            // ── training & knowledge sharing
            'training.view',
            'training.knowledge.share', // write knowledge-share posts
            // ── reports (read — monitor their own KPIs)
            'reports.view',
        ]));

        // ── PRODUCTION MANAGER ───────────────────────────────────────────────
        // Leads the production team: assigns work, approves deliverables, publishes
        // content, manages templates and project scope.
        $prodManager = Role::updateOrCreate(
            ['slug' => 'production_manager'],
            [
                'name'        => 'Production Manager',
                'description' => 'Delivery team lead — approves deliverables, manages projects and publishes content',
                'color'       => '#15803d',
                'is_active'   => true,
            ]
        );

        $prodManager->permissions()->syncWithoutDetaching($this->ids([
            // ── dashboard
            'dashboard.view',
            // ── my day
            'work.myday',
            // ── projects (full ownership)
            'work.projects.view',
            'work.projects.create',
            'work.projects.manage',     // edit scope, add members, update status
            // ── tasks (team management)
            'work.tasks.view',
            'work.tasks.create',
            'work.tasks.manage',        // reassign, reprioritise team tasks
            'work.tasks.delete',        // clean up stale tasks
            // ── deliverables (full ownership)
            'work.deliver.view',
            'work.deliver.manage',
            'work.approve',             // ← CRITICAL: approve deliverables for client delivery
            // ── recycle bin — recover accidentally deleted items
            'work.recycle-bin',
            // ── studio (full control over published content)
            'studio.view',
            'studio.create',
            'studio.manage',
            'studio.publish',           // push content live
            'studio.delete',
            // ── training (manage knowledge base)
            'training.view',
            'training.manage',
            'training.knowledge.share',
            // ── admin features for production ops
            'admin.templates.manage',   // create/edit task templates for the team
            'admin.knowledge.manage',   // manage knowledge-share KPI targets
            // ── reports (full)
            'reports.view',
            'reports.export',
            // ── people (read) — team leave/attendance context
            'people.reports.view',
        ]));
    }

    public function down(): void
    {
        $slugs = ['crm_staff', 'crm_manager', 'production_staff', 'production_manager'];
        foreach (Role::whereIn('slug', $slugs)->get() as $role) {
            $role->permissions()->detach();
            $role->delete();
        }
    }
};
