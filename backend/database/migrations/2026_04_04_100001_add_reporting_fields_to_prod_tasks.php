<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->timestamp('completed_at')->nullable()->after('start_date');
            $table->integer('estimated_minutes')->nullable()->after('completed_at');
            $table->string('review_status', 30)->nullable()->after('estimated_minutes');  // pending | passed | revision
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete()->after('review_status');
            $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
            $table->boolean('blocked_flag')->default(false)->after('reviewed_at');
            $table->text('blocker_reason')->nullable()->after('blocked_flag');
            $table->string('root_cause_category', 50)->nullable()->after('blocker_reason');
            $table->text('corrective_action')->nullable()->after('root_cause_category');
            $table->text('support_needed')->nullable()->after('corrective_action');

            $table->index('completed_at');
            $table->index('review_status');
            $table->index('blocked_flag');
            $table->index('root_cause_category');
        });
    }

    public function down(): void
    {
        Schema::table('prod_tasks', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropIndex(['completed_at']);
            $table->dropIndex(['review_status']);
            $table->dropIndex(['blocked_flag']);
            $table->dropIndex(['root_cause_category']);
            $table->dropColumn([
                'completed_at', 'estimated_minutes', 'review_status',
                'reviewed_by', 'reviewed_at', 'blocked_flag', 'blocker_reason',
                'root_cause_category', 'corrective_action', 'support_needed',
            ]);
        });
    }
};
