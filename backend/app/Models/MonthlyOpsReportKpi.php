<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyOpsReportKpi extends Model
{
    protected $table = 'monthly_ops_report_kpis';

    protected $fillable = [
        'monthly_ops_report_id', 'section_key', 'kpi_key', 'kpi_name',
        'value', 'previous_value', 'delta_value', 'unit', 'status', 'meta_json',
    ];

    protected $casts = [
        'value'          => 'decimal:2',
        'previous_value' => 'decimal:2',
        'delta_value'    => 'decimal:2',
        'meta_json'      => 'array',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(MonthlyOpsReport::class, 'monthly_ops_report_id');
    }
}
