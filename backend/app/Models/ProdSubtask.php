<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdSubtask extends Model
{
    use HasFactory;

    protected $table = 'prod_subtasks';

    protected $fillable = [
        'prod_task_id',
        'title',
        'completed',
        'completed_at',
        'completed_by',
        'sort_order',
        'assignee_id',
    ];

    protected $casts = [
        'completed'    => 'boolean',
        'completed_at' => 'datetime',
        'sort_order'   => 'integer',
    ];

    // ─── Relationships ─────────────────────────────────────────────────

    public function task()
    {
        return $this->belongsTo(ProdTask::class, 'prod_task_id');
    }

    public function assignee()
    {
        return $this->belongsTo(\App\Models\User::class, 'assignee_id');
    }

    public function completedBy()
    {
        return $this->belongsTo(\App\Models\User::class, 'completed_by');
    }
}
