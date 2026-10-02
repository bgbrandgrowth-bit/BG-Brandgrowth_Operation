<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WeeklyStaffReport extends Model
{
    protected $table = 'weekly_staff_reports';

    protected $fillable = [
        'week_start', 'week_end', 'user_id', 'department_id', 'manager_id',
        'status', 'auto_summary_json', 'what_happened', 'what_went_well',
        'what_went_wrong', 'why_it_went_wrong', 'support_needed', 'next_week_plan',
        'risk_level', 'submitted_at', 'reviewed_by', 'reviewed_at',
        'approved_by', 'approved_at', 'locked_at',
    ];

    protected $casts = [
        'week_start'     => 'date:Y-m-d',
        'week_end'       => 'date:Y-m-d',
        'auto_summary_json' => 'array',
        'submitted_at'   => 'datetime',
        'reviewed_at'    => 'datetime',
        'approved_at'    => 'datetime',
        'locked_at'      => 'datetime',
    ];

    public function user(): BelongsTo       { return $this->belongsTo(User::class, 'user_id'); }
    public function department(): BelongsTo { return $this->belongsTo(Department::class, 'department_id'); }
    public function manager(): BelongsTo    { return $this->belongsTo(User::class, 'manager_id'); }
    public function reviewer(): BelongsTo   { return $this->belongsTo(User::class, 'reviewed_by'); }
    public function approver(): BelongsTo   { return $this->belongsTo(User::class, 'approved_by'); }
    public function items(): HasMany        { return $this->hasMany(WeeklyStaffReportItem::class, 'weekly_staff_report_id'); }
}
