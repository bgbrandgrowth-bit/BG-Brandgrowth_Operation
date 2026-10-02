<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            // Timestamp when the task was first assigned to any user
            $table->timestamp('assigned_at')->nullable()->after('assignee_id');
            // Who made the assignment
            $table->foreignId('assigned_by')->nullable()->after('assigned_at')
                  ->constrained('users')->nullOnDelete();
        });

        // Also track assignment timestamps on the pivot table (multi-assignee)
        Schema::table('prod_task_assignees', function (Blueprint $table) {
            $table->timestamp('assigned_at')->nullable()->after('user_id');
            $table->foreignId('assigned_by')->nullable()->after('assigned_at')
                  ->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->dropForeign(['assigned_by']);
            $table->dropColumn(['assigned_at', 'assigned_by']);
        });

        Schema::table('prod_task_assignees', function (Blueprint $table) {
            $table->dropForeign(['assigned_by']);
            $table->dropColumn(['assigned_at', 'assigned_by']);
        });
    }
};
