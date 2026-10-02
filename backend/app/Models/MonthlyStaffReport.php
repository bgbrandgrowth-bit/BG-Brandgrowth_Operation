<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyStaffReport extends Model
{
    protected $table = 'monthly_staff_reports';

    protected $fillable = [
        'month', 'year', 'user_id', 'department_id', 'manager_id', 'status',
        'kpi_summary_json', 'what_happened', 'what_went_well', 'what_went_wrong',
        'why_it_went_wrong', 'improvement_action', 'learning_growth',
        'self_evaluation', 'manager_evaluation', 'next_month_target',
        'score', 'grade', 'risk_level',
        'submitted_at', 'reviewed_by', 'reviewed_at',
        'approved_by', 'approved_at', 'locked_at',
    ];

    protected $casts = [
        'month'            => 'integer',
        'year'             => 'integer',
        'kpi_summary_json' => 'array',
        'score'            => 'decimal:2',
        'submitted_at'     => 'datetime',
        'reviewed_at'      => 'datetime',
        'approved_at'      => 'datetime',
        'locked_at'        => 'datetime',
    ];

    public function user(): BelongsTo       { return $this->belongsTo(User::class, 'user_id'); }
    public function department(): BelongsTo { return $this->belongsTo(Department::class, 'department_id'); }
    public function manager(): BelongsTo    { return $this->belongsTo(User::class, 'manager_id'); }
    public function reviewer(): BelongsTo   { return $this->belongsTo(User::class, 'reviewed_by'); }
    public function approver(): BelongsTo   { return $this->belongsTo(User::class, 'approved_by'); }
}
