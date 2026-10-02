<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VideoProductionChecklist extends Model
{
    protected $table = 'video_production_checklist';

    protected $fillable = [
        'video_production_id',
        'title',
        'phase',
        'is_done',
        'assigned_to',
        'due_date',
        'notes',
        'sort_order',
    ];

    protected $casts = [
        'is_done'  => 'boolean',
        'due_date' => 'date',
    ];

    public function production()
    {
        return $this->belongsTo(VideoProduction::class, 'video_production_id');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }
}
