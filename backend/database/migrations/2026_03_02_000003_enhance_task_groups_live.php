<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ─── Live Task Groups (phases on a prod_deliverable) ──────────────
        Schema::create('prod_task_groups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prod_deliverable_id')
                  ->constrained('prod_deliverables')->cascadeOnDelete();
            $table->string('name');
            $table->string('responsible_role')->nullable();
            $table->date('due_date')->nullable();
            $table->enum('status', ['pending', 'in_progress', 'done'])->default('pending');
            $table->integer('order_index')->default(0);
            $table->timestamps();
        });

        // ─── Add task_group_id to prod_tasks ──────────────────────────────
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->foreignId('task_group_id')
                  ->nullable()
                  ->after('prod_deliverable_id')
                  ->constrained('prod_task_groups')
                  ->nullOnDelete();
            $table->integer('order_index')->default(0)->after('priority');
        });
    }

    public function down(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->dropForeign(['task_group_id']);
            $table->dropColumn(['task_group_id', 'order_index']);
        });
        Schema::dropIfExists('prod_task_groups');
    }
};
