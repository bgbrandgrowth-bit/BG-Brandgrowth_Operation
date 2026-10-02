<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportExpense extends Model
{
    protected $table = 'monthly_finance_report_expenses';

    protected $fillable = [
        'monthly_finance_report_id',
        'category',
        'expense_item',
        'vendor_name',
        'expense_date',
        'billing_period',
        'amount',
        'payment_status',
        'reference_no',
        'approved_by',
        'note',
    ];

    protected $casts = [
        'expense_date' => 'date',
        'amount' => 'decimal:2',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
