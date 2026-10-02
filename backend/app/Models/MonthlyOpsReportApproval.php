<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyOpsReportApproval extends Model
{
    protected $table = 'monthly_ops_report_approvals';

    protected $fillable = [
        'monthly_ops_report_id', 'action_type', 'user_id',
        'comment', 'from_status', 'to_status',
    ];

    public function report(): BelongsTo { return $this->belongsTo(MonthlyOpsReport::class, 'monthly_ops_report_id'); }
    public function user(): BelongsTo   { return $this->belongsTo(User::class, 'user_id'); }
}
