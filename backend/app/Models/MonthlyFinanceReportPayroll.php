<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportPayroll extends Model
{
    protected $table = 'monthly_finance_report_payrolls';

    protected $fillable = [
        'monthly_finance_report_id',
        'employee_id',
        'staff_no',
        'department',
        'position',
        'employee_name',
        'base_salary',
        'working_days',
        'standard_days',
        'payroll_adjustment',
        'payroll_note',
        'final_salary',
        'employee_status_note',
    ];

    protected $casts = [
        'base_salary' => 'decimal:2',
        'working_days' => 'integer',
        'standard_days' => 'integer',
        'payroll_adjustment' => 'decimal:2',
        'final_salary' => 'decimal:2',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'employee_id');
    }
}
