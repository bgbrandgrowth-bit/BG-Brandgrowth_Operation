<?php
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;

Schema::dropIfExists('monthly_finance_report_payrolls');
Schema::dropIfExists('monthly_finance_report_incomes');
Schema::table('monthly_finance_reports', function (Blueprint $table) {
    if (Schema::hasColumn('monthly_finance_reports', 'report_code')) {
        $table->dropForeign(['reviewed_by']);
        $table->dropColumn([
            'report_code',
            'company_id',
            'locked_at',
            'remarks',
            'finance_comment',
            'reviewer_comment',
            'rejection_reason',
            'reviewed_by',
            'reviewed_at',
            'submitted_at',
        ]);
    }
});
