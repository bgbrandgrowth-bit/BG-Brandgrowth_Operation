<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyDirectorReport extends Model
{
    protected $table = 'monthly_director_reports';

    protected $fillable = [
        'month', 'year', 'status',
        'executive_summary', 'sales_summary', 'contract_summary',
        'ops_summary', 'hr_summary', 'finance_summary',
        'risk_notes', 'strategic_actions', 'kpi_snapshot_json',
        'generated_at', 'generated_by', 'approved_by', 'approved_at', 'locked_at',
    ];

    protected $casts = [
        'month'            => 'integer',
        'year'             => 'integer',
        'kpi_snapshot_json' => 'array',
        'generated_at'     => 'datetime',
        'approved_at'      => 'datetime',
        'locked_at'        => 'datetime',
    ];

    public function generator(): BelongsTo { return $this->belongsTo(User::class, 'generated_by'); }
    public function approver(): BelongsTo  { return $this->belongsTo(User::class, 'approved_by'); }
}
