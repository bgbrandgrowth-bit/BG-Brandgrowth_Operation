<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MonthlyOpsReportAction extends Model
{
    protected $table = 'monthly_ops_report_actions';

    protected $fillable = [
        'monthly_ops_report_id', 'section_key', 'title', 'description',
        'priority', 'owner_id', 'due_date', 'status',
    ];

    protected $casts = [
        'due_date' => 'date:Y-m-d',
    ];

    public function report(): BelongsTo { return $this->belongsTo(MonthlyOpsReport::class, 'monthly_ops_report_id'); }
    public function owner(): BelongsTo  { return $this->belongsTo(User::class, 'owner_id'); }
}
