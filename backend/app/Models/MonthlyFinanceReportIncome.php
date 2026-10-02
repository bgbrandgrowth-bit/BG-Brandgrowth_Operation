<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportIncome extends Model
{
    protected $table = 'monthly_finance_report_incomes';

    protected $fillable = [
        'monthly_finance_report_id',
        'income_source_type',
        'income_reference',
        'income_date',
        'income_description',
        'income_client_name',
        'income_amount',
        'income_status',
        'income_note',
    ];

    protected $casts = [
        'income_date' => 'date',
        'income_amount' => 'decimal:2',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }
}
