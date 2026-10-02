<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Approval extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'task_id',
        'prod_task_id',
        'prod_deliverable_id',
        'project_id',
        'contract_id',
        'submitted_by',
        'approved_by',
        'type',
        'title',
        'description',
        'project_name',
        'client_name',
        'status',
        'priority',
        'revisions',
        'feedback',
        'files',
        'due_date',
        'approved_at',
        'source',
    ];

    protected $casts = [
        'files'       => 'array',
        'due_date'    => 'date:Y-m-d',
        'approved_at' => 'datetime',
    ];

    // ─── Relationships ────────────────────────────────────────────────

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class, 'task_id');
    }

    public function prodTask(): BelongsTo
    {
        return $this->belongsTo(ProdTask::class, 'prod_task_id');
    }

    public function prodDeliverable(): BelongsTo
    {
        return $this->belongsTo(ProdDeliverable::class, 'prod_deliverable_id');
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_id');
    }

    public function contract(): BelongsTo
    {
        return $this->belongsTo(\App\Models\CrmContract::class, 'contract_id');
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    // ─── Scopes ──────────────────────────────────────────────────────

    public function scopePending($query)
    {
        return $query->where('status', 'pending');
    }

    public function scopeByStatus($query, string $status)
    {
        return $query->where('status', $status);
    }

    public function scopeOverdue($query)
    {
        return $query->where('status', 'pending')
                     ->where('due_date', '<', now()->toDateString());
    }
}
