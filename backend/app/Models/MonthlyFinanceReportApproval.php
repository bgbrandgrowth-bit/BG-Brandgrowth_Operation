<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportApproval extends Model
{
    protected $table = 'monthly_finance_report_approvals';

    protected $fillable = [
        'monthly_finance_report_id',
        'action_type',
        'user_id',
        'comment',
        'from_status',
        'to_status',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
