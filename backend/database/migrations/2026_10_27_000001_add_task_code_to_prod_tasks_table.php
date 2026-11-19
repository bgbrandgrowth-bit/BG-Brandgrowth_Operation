<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            if (!Schema::hasColumn('prod_tasks', 'task_code')) {
                $table->string('task_code', 32)->nullable()->unique()->after('id');
            }
        });

        // Backfill existing records: 'TASK-' + LPAD(id, 6, '0')
        DB::statement("UPDATE prod_tasks SET task_code = CONCAT('TASK-', LPAD(id, 6, '0')) WHERE task_code IS NULL OR task_code = ''");
    }

    public function down(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            if (Schema::hasColumn('prod_tasks', 'task_code')) {
                $table->dropUnique(['task_code']);
                $table->dropColumn('task_code');
            }
        });
    }
};
