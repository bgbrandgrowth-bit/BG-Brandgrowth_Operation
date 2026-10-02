<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_subtasks', function (Blueprint $table) {
            if (!Schema::hasColumn('prod_subtasks', 'completed_at')) {
                $table->timestamp('completed_at')->nullable()->after('completed');
            }
            if (!Schema::hasColumn('prod_subtasks', 'completed_by')) {
                $table->foreignId('completed_by')
                      ->nullable()
                      ->after('completed_at')
                      ->constrained('users')
                      ->nullOnDelete();
            }
        });

        Schema::table('prod_tasks', function (Blueprint $table) {
            if (!Schema::hasColumn('prod_tasks', 'completed_by')) {
                $table->foreignId('completed_by')
                      ->nullable()
                      ->after('completed_at')
                      ->constrained('users')
                      ->nullOnDelete();
            }
        });

        Schema::table('prod_deliverables', function (Blueprint $table) {
            if (!Schema::hasColumn('prod_deliverables', 'completed_by')) {
                $table->foreignId('completed_by')
                      ->nullable()
                      ->after('completed_at')
                      ->constrained('users')
                      ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            if (Schema::hasColumn('prod_deliverables', 'completed_by')) {
                $table->dropForeign(['completed_by']);
                $table->dropColumn('completed_by');
            }
        });

        Schema::table('prod_tasks', function (Blueprint $table) {
            if (Schema::hasColumn('prod_tasks', 'completed_by')) {
                $table->dropForeign(['completed_by']);
                $table->dropColumn('completed_by');
            }
        });

        Schema::table('prod_subtasks', function (Blueprint $table) {
            if (Schema::hasColumn('prod_subtasks', 'completed_by')) {
                $table->dropForeign(['completed_by']);
                $table->dropColumn('completed_by');
            }
            if (Schema::hasColumn('prod_subtasks', 'completed_at')) {
                $table->dropColumn('completed_at');
            }
        });
    }
};
