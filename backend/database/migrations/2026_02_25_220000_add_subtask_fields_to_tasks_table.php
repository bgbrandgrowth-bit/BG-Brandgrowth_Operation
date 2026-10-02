<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (!Schema::hasColumn('tasks', 'parent_task_id')) {
                $table->unsignedBigInteger('parent_task_id')->nullable()->after('id');
                $table->foreign('parent_task_id')
                      ->references('id')
                      ->on('tasks')
                      ->nullOnDelete();
            }
            if (!Schema::hasColumn('tasks', 'description')) {
                $table->string('description', 1000)->nullable()->after('title');
            }
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (Schema::hasColumn('tasks', 'parent_task_id')) {
                $table->dropForeign(['parent_task_id']);
                $table->dropColumn('parent_task_id');
            }
            if (Schema::hasColumn('tasks', 'description')) {
                $table->dropColumn('description');
            }
        });
    }
};
