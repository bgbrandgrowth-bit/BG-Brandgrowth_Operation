<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'crm_client_id',
        'created_by',
        'name',
        'description',
        'type',
        'monthly_revenue',
        'contract_start',
        'contract_end',
        'total_budget',
        'spent',
        'status',
        'team_member_ids',
    ];

    protected $casts = [
        'contract_start'   => 'date:Y-m-d',
        'contract_end'     => 'date:Y-m-d',
        'monthly_revenue'  => 'decimal:2',
        'total_budget'     => 'decimal:2',
        'spent'            => 'decimal:2',
        'team_member_ids'  => 'array',
    ];

    // ─── Relationships ────────────────────────────────────────────────

    public function crmClient(): BelongsTo
    {
        return $this->belongsTo(CrmClient::class, 'crm_client_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'project_id');
    }

    public function approvals(): HasMany
    {
        return $this->hasMany(Approval::class, 'project_id');
    }

    // ─── Accessors / Computed ─────────────────────────────────────────

    public function getTeamMembersAttribute()
    {
        $ids = $this->team_member_ids ?? [];
        if (empty($ids)) {
            return [];
        }
        return User::whereIn('id', $ids)
            ->select('id', 'name', 'email')
            ->get()
            ->toArray();
    }

    public function getBudgetUsagePercentAttribute(): float
    {
        if ($this->total_budget <= 0) {
            return 0;
        }
        return round(($this->spent / $this->total_budget) * 100, 1);
    }

    public function getTaskStatsAttribute(): array
    {
        return [
            'total'       => $this->tasks()->count(),
            'pending'     => $this->tasks()->where('status', 'pending')->count(),
            'in_progress' => $this->tasks()->where('status', 'in-progress')->count(),
            'review'      => $this->tasks()->where('status', 'review')->count(),
            'completed'   => $this->tasks()->where('status', 'completed')->count(),
        ];
    }

    // ─── Scopes ──────────────────────────────────────────────────────

    public function scopeActive($query)
    {
        return $query->where('status', 'active');
    }

    public function scopeByType($query, string $type)
    {
        return $query->where('type', $type);
    }
}
