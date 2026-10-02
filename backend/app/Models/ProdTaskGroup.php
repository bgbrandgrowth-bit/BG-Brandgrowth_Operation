<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdTaskGroup extends Model
{
    use HasFactory;

    protected $table = 'prod_task_groups';

    protected $fillable = [
        'prod_deliverable_id',
        'name',
        'responsible_role',
        'due_date',
        'status',
        'order_index',
    ];

    protected $casts = [
        'due_date'    => 'date:Y-m-d',
        'order_index' => 'integer',
    ];

    protected $appends = ['progress', 'tasks_count_done', 'tasks_count_total'];

    // ─── Relationships ─────────────────────────────────────────────────

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function tasks()
    {
        return $this->hasMany(ProdTask::class, 'task_group_id')->orderBy('order_index');
    }

    // ─── Computed attributes ───────────────────────────────────────────

    public function getTasksCountTotalAttribute(): int
    {
        return $this->relationLoaded('tasks') ? $this->tasks->count() : 0;
    }

    public function getTasksCountDoneAttribute(): int
    {
        return $this->relationLoaded('tasks') ? $this->tasks->where('status', 'done')->count() : 0;
    }

    public function getProgressAttribute(): int
    {
        if (!$this->relationLoaded('tasks')) return 0;
        $total = $this->tasks->count();
        if ($total === 0) return 0;

        $done = $this->tasks->where('status', 'done')->count();
        return (int) round(($done / $total) * 100);
    }
}
