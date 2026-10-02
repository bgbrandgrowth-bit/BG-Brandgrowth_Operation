<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WeeklyStaffReportItem extends Model
{
    protected $table = 'weekly_staff_report_items';

    protected $fillable = [
        'weekly_staff_report_id', 'source_type', 'source_id',
        'title', 'status', 'due_date', 'completed_at', 'meta_json',
    ];

    protected $casts = [
        'due_date'     => 'date:Y-m-d',
        'completed_at' => 'datetime',
        'meta_json'    => 'array',
    ];

    public function report(): BelongsTo
    {
        return $this->belongsTo(WeeklyStaffReport::class, 'weekly_staff_report_id');
    }
}
