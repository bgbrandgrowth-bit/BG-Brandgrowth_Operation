<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportAction extends Model
{
    protected $fillable = [
        'monthly_finance_report_id', 'section_key', 'title', 'description',
        'priority', 'owner_id', 'due_date', 'status',
    ];

    protected $casts = [
        'due_date' => 'date',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }
}
