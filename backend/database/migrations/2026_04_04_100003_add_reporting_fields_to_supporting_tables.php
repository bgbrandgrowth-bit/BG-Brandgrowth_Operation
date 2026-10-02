<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // prod_request_inbox approval tracking
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete()->after('notes');
            $table->timestamp('approved_at')->nullable()->after('approved_by');
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete()->after('approved_at');
            $table->timestamp('rejected_at')->nullable()->after('rejected_by');
            $table->string('root_cause_category', 50)->nullable()->after('rejected_at');
        });

        // attendance_records reporting fields
        Schema::table('attendance_records', function (Blueprint $table) {
            $table->unsignedInteger('late_minutes')->default(0)->after('hours');
            $table->unsignedInteger('overtime_minutes')->default(0)->after('late_minutes');
            $table->text('remark')->nullable()->after('overtime_minutes');
        });

        // leave_requests approval tracking
        Schema::table('leave_requests', function (Blueprint $table) {
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete()->after('reason');
            $table->timestamp('approved_at')->nullable()->after('approved_by');
            $table->foreignId('rejected_by')->nullable()->constrained('users')->nullOnDelete()->after('approved_at');
            $table->timestamp('rejected_at')->nullable()->after('rejected_by');
            $table->text('manager_comment')->nullable()->after('rejected_at');
        });
    }

    public function down(): void
    {
        Schema::table('prod_request_inbox', function (Blueprint $table) {
            $table->dropForeign(['approved_by']);
            $table->dropForeign(['rejected_by']);
            $table->dropColumn(['approved_by', 'approved_at', 'rejected_by', 'rejected_at', 'root_cause_category']);
        });

        Schema::table('attendance_records', function (Blueprint $table) {
            $table->dropColumn(['late_minutes', 'overtime_minutes', 'remark']);
        });

        Schema::table('leave_requests', function (Blueprint $table) {
            $table->dropForeign(['approved_by']);
            $table->dropForeign(['rejected_by']);
            $table->dropColumn(['approved_by', 'approved_at', 'rejected_by', 'rejected_at', 'manager_comment']);
        });
    }
};
