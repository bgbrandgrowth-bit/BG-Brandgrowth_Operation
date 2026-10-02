<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Canonical DB status for prod tasks/deliverables is: pending | in_progress | review | done | cancelled.
        DB::table('prod_tasks')->where('status', 'completed')->update(['status' => 'done']);
        DB::table('prod_tasks')->where('status', 'in-progress')->update(['status' => 'in_progress']);

        DB::table('prod_deliverables')->where('status', 'completed')->update(['status' => 'done']);
        DB::table('prod_deliverables')->where('status', 'in-progress')->update(['status' => 'in_progress']);

        // Canonical inbox status is: new | approved | converted | rejected (+ optional in_review where used).
        DB::table('prod_request_inbox')->whereIn('status', ['submitted', 'pending'])->update(['status' => 'new']);
        DB::table('prod_request_inbox')->where('status', 'working')->update(['status' => 'approved']);
        DB::table('prod_request_inbox')->where('status', 'in-progress')->update(['status' => 'in_review']);
    }

    public function down(): void
    {
        // Intentionally no-op: this is a data normalization migration and cannot be
        // safely reversed without historical status provenance.
    }
};
