<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyFinanceReportKpi extends Model
{
    protected $fillable = [
        'monthly_finance_report_id', 'section_key', 'kpi_key', 'kpi_name',
        'value', 'previous_value', 'delta_value', 'unit', 'status', 'meta_json',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'previous_value' => 'decimal:2',
        'delta_value' => 'decimal:2',
        'meta_json' => 'array',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyFinanceReport::class, 'monthly_finance_report_id');
    }
}
