<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('approvals', function (Blueprint $table) {
            $table->unsignedBigInteger('prod_task_id')->nullable()->after('task_id');
            $table->unsignedBigInteger('prod_deliverable_id')->nullable()->after('prod_task_id');

            $table->foreign('prod_task_id')
                  ->references('id')->on('prod_tasks')->nullOnDelete();

            $table->foreign('prod_deliverable_id')
                  ->references('id')->on('prod_deliverables')->nullOnDelete();

            $table->index('prod_task_id');
            $table->index('prod_deliverable_id');
        });
    }

    public function down(): void
    {
        Schema::table('approvals', function (Blueprint $table) {
            $table->dropForeign(['prod_task_id']);
            $table->dropForeign(['prod_deliverable_id']);
            $table->dropIndex(['approvals_prod_task_id_index']);
            $table->dropIndex(['approvals_prod_deliverable_id_index']);
            $table->dropColumn(['prod_task_id', 'prod_deliverable_id']);
        });
    }
};
