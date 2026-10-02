<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Add composite indexes to tasks for faster queries on common patterns
        Schema::table('tasks', function (Blueprint $table) {
            $table->index(['user_id', 'due_date']);
            $table->index(['user_id', 'is_completed']);
            $table->index('project');
            $table->index('is_completed');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'due_date']);
            $table->dropIndex(['user_id', 'is_completed']);
            $table->dropIndex(['project']);
            $table->dropIndex(['is_completed']);
        });
    }
};
