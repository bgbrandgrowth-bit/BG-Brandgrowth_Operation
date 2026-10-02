<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\Permission;
use App\Models\Role;

return new class extends Migration
{
    public function up(): void
    {
        $permissions = [
            ['name' => 'View Finance',              'slug' => 'finance.view',                'module' => 'finance'],
            ['name' => 'View Finance Dashboard',    'slug' => 'finance.dashboard.view',      'module' => 'finance'],
            ['name' => 'View Income Records',       'slug' => 'finance.income.view',         'module' => 'finance'],
            ['name' => 'Create Income Records',     'slug' => 'finance.income.create',       'module' => 'finance'],
            ['name' => 'Edit Income Records',       'slug' => 'finance.income.edit',         'module' => 'finance'],
            ['name' => 'Delete Income Records',     'slug' => 'finance.income.delete',       'module' => 'finance'],
            ['name' => 'View Expense Records',      'slug' => 'finance.expense.view',        'module' => 'finance'],
            ['name' => 'Create Expense Records',    'slug' => 'finance.expense.create',      'module' => 'finance'],
            ['name' => 'Edit Expense Records',      'slug' => 'finance.expense.edit',        'module' => 'finance'],
            ['name' => 'Approve Expenses',          'slug' => 'finance.expense.approve',     'module' => 'finance'],
            ['name' => 'Reject Expenses',           'slug' => 'finance.expense.reject',      'module' => 'finance'],
            ['name' => 'View Receivables',          'slug' => 'finance.receivables.view',    'module' => 'finance'],
            ['name' => 'View Payables',             'slug' => 'finance.payables.view',       'module' => 'finance'],
            ['name' => 'Create Payables',           'slug' => 'finance.payables.create',     'module' => 'finance'],
            ['name' => 'Edit Payables',             'slug' => 'finance.payables.edit',       'module' => 'finance'],
            ['name' => 'View Finance Reports',      'slug' => 'finance.reports.view',        'module' => 'finance'],
            ['name' => 'Generate Finance Reports',  'slug' => 'finance.reports.generate',    'module' => 'finance'],
            ['name' => 'Edit Finance Reports',      'slug' => 'finance.reports.edit',        'module' => 'finance'],
            ['name' => 'Finalize Finance Reports',  'slug' => 'finance.reports.finalize',    'module' => 'finance'],
            ['name' => 'Manage Expense Categories', 'slug' => 'finance.categories.manage',   'module' => 'finance'],
        ];

        foreach ($permissions as $p) {
            Permission::updateOrCreate(['slug' => $p['slug']], $p);
        }

        // Admin gets all
        $admin = Role::where('slug', 'admin')->first();
        if ($admin) {
            $admin->permissions()->syncWithoutDetaching(Permission::pluck('id'));
        }

        // Manager gets view + approve
        $manager = Role::where('slug', 'manager')->first();
        if ($manager) {
            $managerSlugs = [
                'finance.view', 'finance.dashboard.view',
                'finance.income.view', 'finance.income.create', 'finance.income.edit',
                'finance.expense.view', 'finance.expense.create', 'finance.expense.approve', 'finance.expense.reject',
                'finance.receivables.view', 'finance.payables.view', 'finance.payables.create',
                'finance.reports.view', 'finance.reports.generate', 'finance.reports.edit',
            ];
            $ids = Permission::whereIn('slug', $managerSlugs)->pluck('id');
            $manager->permissions()->syncWithoutDetaching($ids);
        }
    }

    public function down(): void
    {
        $slugs = [
            'finance.view', 'finance.dashboard.view', 'finance.income.view', 'finance.income.create',
            'finance.income.edit', 'finance.income.delete', 'finance.expense.view', 'finance.expense.create',
            'finance.expense.edit', 'finance.expense.approve', 'finance.expense.reject',
            'finance.receivables.view', 'finance.payables.view', 'finance.payables.create', 'finance.payables.edit',
            'finance.reports.view', 'finance.reports.generate', 'finance.reports.edit', 'finance.reports.finalize',
            'finance.categories.manage',
        ];
        Permission::whereIn('slug', $slugs)->delete();
    }
};
