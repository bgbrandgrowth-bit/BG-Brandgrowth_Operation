<?php

namespace App\Models;

use App\Support\WorkStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class ProdTask extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'prod_tasks';

    protected $fillable = [
        'task_code',
        'prod_deliverable_id',
        'crm_contract_id',
        'task_group_id',
        'title',
        'type',
        'status',
        'assignee_id',
        'assigned_at',
        'assigned_by',
        'priority',
        'due_date',
        'description',
        'accepted_at',
        'start_date',
        'from_template',
        'order_index',
        'completed_at',
        'completed_by',
        'estimated_minutes',
        'review_status',
        'reviewed_by',
        'reviewed_at',
        'blocked_flag',
        'blocker_reason',
        'root_cause_category',
        'corrective_action',
        'support_needed',
        'status_reason',
    ];

    protected $appends = [
        'task_code',
        'formatted_id',
    ];

    protected static function booted(): void
    {
        static::created(function (ProdTask $task) {
            if (empty($task->attributes['task_code']) && $task->id) {
                $code = 'TASK-' . str_pad((string) $task->id, 6, '0', STR_PAD_LEFT);
                \Illuminate\Support\Facades\DB::table('prod_tasks')
                    ->where('id', $task->id)
                    ->update(['task_code' => $code]);
                $task->attributes['task_code'] = $code;
            }
        });
    }

    public function getTaskCodeAttribute($value): string
    {
        return $value ?: ('TASK-' . str_pad((string) ($this->id ?? 0), 6, '0', STR_PAD_LEFT));
    }

    public function getFormattedIdAttribute(): string
    {
        return $this->task_code;
    }

    protected $casts = [
        'due_date'           => 'date:Y-m-d',
        'assigned_at'        => 'datetime',
        'accepted_at'        => 'datetime',
        'start_date'         => 'date:Y-m-d',
        'completed_at'       => 'datetime',
        'reviewed_at'        => 'datetime',
        'from_template'      => 'boolean',
        'blocked_flag'       => 'boolean',
        'estimated_minutes'  => 'integer',
    ];

    public function setStatusAttribute($value): void
    {
        $this->attributes['status'] = WorkStatus::normalizeTask($value);
    }

    public function getStatusAttribute($value): ?string
    {
        return WorkStatus::normalizeTask($value);
    }

    // ─── Relationships ─────────────────────────────────────────────────

    public function deliverable()
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function contract()
    {
        return $this->belongsTo(CrmContract::class, 'crm_contract_id');
    }

    public function assignee()
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    /**
     * All assignees for this task (many-to-many via prod_task_assignees pivot).
     */
    public function assignees()
    {
        return $this->belongsToMany(User::class, 'prod_task_assignees', 'prod_task_id', 'user_id')
                    ->select('users.id', 'users.name')
                    ->withPivot('assigned_at', 'assigned_by')
                    ->withTimestamps();
    }

    public function assignedBy()
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function completedBy()
    {
        return $this->belongsTo(User::class, 'completed_by');
    }

    public function group()
    {
        return $this->belongsTo(ProdTaskGroup::class, 'task_group_id');
    }

    public function subtasks()
    {
        return $this->hasMany(ProdSubtask::class, 'prod_task_id')->orderBy('sort_order');
    }
}
