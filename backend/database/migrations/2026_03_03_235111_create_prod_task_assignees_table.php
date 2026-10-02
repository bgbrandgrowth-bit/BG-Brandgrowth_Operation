<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Many-to-many pivot: a task can have multiple assignees.
     * Legacy assignee_id on prod_tasks kept as lead assignee; this table is authoritative.
     */
    public function up(): void
    {
        Schema::create('prod_task_assignees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_task_id')
                  ->constrained('prod_tasks')
                  ->cascadeOnDelete();
            $table->foreignId('user_id')
                  ->constrained('users')
                  ->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['prod_task_id', 'user_id']);
            $table->index('user_id');
        });

        // Back-fill pivot from the existing assignee_id column so no data is lost
        \DB::statement('
            INSERT IGNORE INTO prod_task_assignees (prod_task_id, user_id, created_at, updated_at)
            SELECT id, assignee_id, NOW(), NOW()
            FROM prod_tasks
            WHERE assignee_id IS NOT NULL
              AND deleted_at IS NULL
        ');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('prod_task_assignees');
    }
};
