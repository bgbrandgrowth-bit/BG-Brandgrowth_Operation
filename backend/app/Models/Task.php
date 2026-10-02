<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'parent_task_id',
        'title',
        'description',
        'project',
        'client',
        'source',
        'priority',
        'status',
        'estimated_time',
        'due_date',
        'due_time',
        'is_completed',
        'completed_at',
        // Project module additions
        'project_id',
        'task_type',
        'progress',
        'revisions',
        'assigned_to_name',
        'assigned_by',
    ];

    protected $casts = [
        'due_date'      => 'date:Y-m-d',
        'is_completed'  => 'boolean',
        'created_at'    => 'datetime:Y-m-d H:i',
        'updated_at'    => 'datetime:Y-m-d H:i',
        'completed_at'  => 'datetime:Y-m-d H:i',
        'estimated_time'=> 'decimal:2',
        'progress'      => 'integer',
        'revisions'     => 'integer',
    ];

    protected $appends = ['formatted_due_time'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assigner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Task::class, 'parent_task_id');
    }

    public function subtasks(): HasMany
    {
        return $this->hasMany(Task::class, 'parent_task_id')->orderBy('created_at');
    }

    public function projectModel(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(Approval::class, 'task_id');
    }

    public function getFormattedDueTimeAttribute(): ?string
    {
        if (!$this->due_time) {
            return null;
        }
        
        try {
            return \Carbon\Carbon::parse($this->due_time)->format('g:i A');
        } catch (\Exception $e) {
            return $this->due_time;
        }
    }

    public function scopeToday($query)
    {
        $today = today();
        return $query->where(function ($q) use ($today) {
            $q->whereDate('due_date', $today)
              ->orWhereDate('created_at', $today)
              ->orWhereDate('completed_at', $today);
        });
    }

    public function scopeForUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }

    public function scopeByPriority($query, $priority)
    {
        return $query->where('priority', $priority);
    }

    public function scopeByStatus($query, $status)
    {
        return $query->where('status', $status);
    }

    public function scopeCompleted($query)
    {
        return $query->where('is_completed', true);
    }

    public function scopePending($query)
    {
        return $query->where('is_completed', false);
    }
}
