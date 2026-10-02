<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Truncates all CRM client, contract, and task data for a clean test state.
 *
 * Tables cleared (FK checks disabled during operation):
 *   — contract_period_quotas, contract_periods
 *   — prod_task_assignees, prod_task_comments, prod_task_attachments
 *   — prod_subtasks, prod_tasks
 *   — prod_deliverables, prod_request_inbox, prod_milestones
 *   — client_portal_users, client_confirmations
 *   — approvals
 *   — crm_contracts, contracts
 *   — crm_clients
 *   — tasks
 *
 * Usage:
 *   php artisan reset:crm-work-data          (asks for confirmation)
 *   php artisan reset:crm-work-data --force  (skips confirmation prompt)
 */
class ResetCrmWorkData extends Command
{
    protected $signature = 'reset:crm-work-data
        {--force : Skip confirmation prompt}';

    protected $description = 'Truncate CRM clients, CRM/work contracts, tasks and all dependent data for test resets.';

    /** Tables in dependent-first order (FK_CHECKS=0 makes order irrelevant, but kept for clarity). */
    private const TABLES = [
        // Contract period quota rows (deepest child)
        'contract_period_quotas',
        // Contract billing periods
        'contract_periods',
        // Production task children
        'prod_task_assignees',
        'prod_task_comments',
        'prod_task_attachments',
        'prod_subtasks',
        // Production tasks/deliverables
        'prod_tasks',
        'prod_deliverables',
        'prod_request_inbox',
        'prod_milestones',
        // Client portal
        'client_portal_users',
        'client_confirmations',
        // Approvals (can reference both tasks and contracts)
        'approvals',
        // Core contract tables
        'crm_contracts',
        'contracts',
        // Core client table
        'crm_clients',
        // General work-board tasks
        'tasks',
    ];

    public function handle(): int
    {
        if (! $this->option('force')) {
            $this->warn('This will PERMANENTLY DELETE all data in the following tables:');
            foreach (self::TABLES as $table) {
                $this->line("  • {$table}");
            }
            $this->newLine();

            if (! $this->confirm('Are you sure you want to continue?', false)) {
                $this->info('Aborted.');
                return self::SUCCESS;
            }
        }

        $this->info('Disabling foreign key checks...');
        DB::statement('SET FOREIGN_KEY_CHECKS=0');

        $truncated = [];
        $skipped   = [];

        foreach (self::TABLES as $table) {
            if (! $this->tableExists($table)) {
                $skipped[] = $table;
                continue;
            }

            $count = DB::table($table)->count();
            DB::table($table)->truncate();
            $truncated[] = ['table' => $table, 'rows' => $count];
        }

        DB::statement('SET FOREIGN_KEY_CHECKS=1');
        $this->info('Foreign key checks re-enabled.');
        $this->newLine();

        if ($truncated) {
            $this->table(['Table', 'Rows cleared'], $truncated);
        }

        if ($skipped) {
            $this->warn('Tables not found (skipped): ' . implode(', ', $skipped));
        }

        $this->newLine();
        $this->info('Done. All CRM / contract / task data has been cleared.');

        return self::SUCCESS;
    }

    private function tableExists(string $table): bool
    {
        return DB::getSchemaBuilder()->hasTable($table);
    }
}
