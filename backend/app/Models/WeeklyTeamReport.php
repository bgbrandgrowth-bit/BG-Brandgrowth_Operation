<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WeeklyTeamReport extends Model
{
    protected $table = 'weekly_team_reports';

    protected $fillable = [
        'week_start', 'week_end', 'department_id', 'manager_id', 'status',
        'team_capacity_summary_json', 'workload_summary_json', 'timeline_summary_json',
        'what_went_well', 'what_went_wrong', 'why_it_went_wrong',
        'management_action', 'next_week_focus', 'risk_level',
        'submitted_at', 'reviewed_by', 'reviewed_at', 'approved_by', 'approved_at',
    ];

    protected $casts = [
        'week_start'                  => 'date:Y-m-d',
        'week_end'                    => 'date:Y-m-d',
        'team_capacity_summary_json'  => 'array',
        'workload_summary_json'       => 'array',
        'timeline_summary_json'       => 'array',
        'submitted_at'                => 'datetime',
        'reviewed_at'                 => 'datetime',
        'approved_at'                 => 'datetime',
    ];

    public function department(): BelongsTo { return $this->belongsTo(Department::class, 'department_id'); }
    public function manager(): BelongsTo    { return $this->belongsTo(User::class, 'manager_id'); }
    public function reviewer(): BelongsTo   { return $this->belongsTo(User::class, 'reviewed_by'); }
    public function approver(): BelongsTo   { return $this->belongsTo(User::class, 'approved_by'); }
}
