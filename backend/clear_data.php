<?php
require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

echo "=== Database Clear: Clients, Contracts, Tasks, Income, Attendance, Training ===\n\n";

DB::statement('SET FOREIGN_KEY_CHECKS=0');

$tables = [
    // Training (children before parent)
    'training_lesson_completions',
    'training_enrollments',
    'training_program_lessons',
    'training_consulting_sessions',
    'training_programs',

    // Attendance
    'attendance_records',

    // Tasks (main)
    'tasks',

    // HR / Employee contracts
    'contracts',

    // Production children (deepest first)
    'prod_time_logs',
    'prod_task_comments',
    'prod_task_attachments',
    'prod_milestones',
    'prod_subtasks',
    'prod_task_assignees',
    'prod_tasks',
    'prod_task_groups',
    'prod_deliverables',
    'prod_request_inbox',

    // Contract periods
    'contract_period_quotas',
    'contract_periods',

    // CRM financials (income)
    'crm_commissions',
    'crm_invoices',
    'credit_topup_requests',

    // Approvals
    'approvals',

    // CRM contracts
    'crm_contracts',

    // Portal users / confirmations
    'client_portal_users',
    'client_confirmations',

    // Clients (parent last)
    'crm_clients',
];

foreach ($tables as $table) {
    try {
        if (!Schema::hasTable($table)) {
            echo "  SKIP   {$table} (table not found)\n";
            continue;
        }
        $count = DB::table($table)->count();
        DB::statement("TRUNCATE TABLE `{$table}`");
        echo "  OK     {$table} ({$count} rows removed)\n";
    } catch (\Exception $e) {
        echo "  ERROR  {$table}: " . $e->getMessage() . "\n";
    }
}

DB::statement('SET FOREIGN_KEY_CHECKS=1');

echo "\nDone.\n";
