<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->timestamp('completed_at')->nullable()->after('sort_order');
            $table->string('qa_status', 30)->nullable()->after('completed_at');  // pending | passed | revision
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete()->after('qa_status');
            $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
            $table->unsignedInteger('revision_count')->default(0)->after('reviewed_at');
            $table->string('root_cause_category', 50)->nullable()->after('revision_count');
            $table->boolean('blocked_flag')->default(false)->after('root_cause_category');
            $table->text('blocker_reason')->nullable()->after('blocked_flag');

            $table->index('completed_at');
            $table->index('qa_status');
            $table->index('blocked_flag');
        });
    }

    public function down(): void
    {
        Schema::table('prod_deliverables', function (Blueprint $table) {
            $table->dropForeign(['reviewed_by']);
            $table->dropIndex(['completed_at']);
            $table->dropIndex(['qa_status']);
            $table->dropIndex(['blocked_flag']);
            $table->dropColumn([
                'completed_at', 'qa_status', 'reviewed_by', 'reviewed_at',
                'revision_count', 'root_cause_category', 'blocked_flag', 'blocker_reason',
            ]);
        });
    }
};
