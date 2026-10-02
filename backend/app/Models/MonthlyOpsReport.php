<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MonthlyOpsReport extends Model
{
    protected $table = 'monthly_ops_reports';

    protected $fillable = [
        'month', 'year', 'department_id', 'owner_id', 'status',
        'executive_summary', 'workload_summary', 'delivery_summary',
        'quality_summary', 'team_summary', 'risk_notes', 'next_month_focus',
        'generated_at', 'generated_by', 'reviewed_by', 'reviewed_at',
        'approved_by', 'approved_at', 'locked_at',
    ];

    protected $casts = [
        'month'        => 'integer',
        'year'         => 'integer',
        'generated_at' => 'datetime',
        'reviewed_at'  => 'datetime',
        'approved_at'  => 'datetime',
        'locked_at'    => 'datetime',
    ];

    public function department(): BelongsTo  { return $this->belongsTo(Department::class, 'department_id'); }
    public function owner(): BelongsTo       { return $this->belongsTo(User::class, 'owner_id'); }
    public function generator(): BelongsTo   { return $this->belongsTo(User::class, 'generated_by'); }
    public function reviewer(): BelongsTo    { return $this->belongsTo(User::class, 'reviewed_by'); }
    public function approver(): BelongsTo    { return $this->belongsTo(User::class, 'approved_by'); }
    public function kpis(): HasMany          { return $this->hasMany(MonthlyOpsReportKpi::class, 'monthly_ops_report_id'); }
    public function actions(): HasMany       { return $this->hasMany(MonthlyOpsReportAction::class, 'monthly_ops_report_id'); }
    public function approvalHistory(): HasMany { return $this->hasMany(MonthlyOpsReportApproval::class, 'monthly_ops_report_id'); }
}
