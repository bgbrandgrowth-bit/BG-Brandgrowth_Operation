<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            if (!Schema::hasColumn('prod_deliverables', 'original_due_date')) {
                $table->date('original_due_date')->nullable()->after('due_date');
            }
            if (!Schema::hasColumn('prod_deliverables', 'overdue_reason')) {
                $table->text('overdue_reason')->nullable()->after('completed_by');
            }
        });

        // Backfill original_due_date with existing due_date where original_due_date is null
        DB::table('prod_deliverables')
            ->whereNull('original_due_date')
            ->whereNotNull('due_date')
            ->update([
                'original_due_date' => DB::raw('due_date'),
            ]);
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            if (Schema::hasColumn('prod_deliverables', 'overdue_reason')) {
                $table->dropColumn('overdue_reason');
            }
            if (Schema::hasColumn('prod_deliverables', 'original_due_date')) {
                $table->dropColumn('original_due_date');
            }
        });
    }
};
