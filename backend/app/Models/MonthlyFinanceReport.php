<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MonthlyFinanceReport extends Model
{
    protected $fillable = [
        'month', 'year', 'report_code', 'company_id', 'title', 'status',
        'executive_summary', 'income_summary', 'expense_summary',
        'receivable_summary', 'payable_summary', 'risk_notes', 'next_month_focus',
        'generated_at', 'generated_by', 'approved_by', 'approved_at',
        'locked_at', 'remarks', 'finance_comment', 'reviewer_comment', 
        'rejection_reason', 'reviewed_by', 'reviewed_at', 'submitted_at',
    ];

    protected $casts = [
        'month' => 'integer',
        'year' => 'integer',
        'generated_at' => 'datetime',
        'approved_at' => 'datetime',
        'locked_at' => 'datetime',
        'reviewed_at' => 'datetime',
        'submitted_at' => 'datetime',
    ];

    public function kpis(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportKpi::class);
    }

    public function actions(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportAction::class);
    }

    public function generatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function reviewedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function incomes(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportIncome::class);
    }

    public function payrolls(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportPayroll::class);
    }

    public function expenses(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportExpense::class);
    }

    public function approvalLogs(): HasMany
    {
        return $this->hasMany(MonthlyFinanceReportApproval::class);
    }
}
