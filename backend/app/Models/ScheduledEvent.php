<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ScheduledEvent extends Model
{
    protected $fillable = [
        'title',
        'description',
        'type',
        'event_date',
        'start_time',
        'end_time',
        'location',
        'target_type',
        'department_id',
        'target_user_id',
        'created_by',
        'is_active',
        'recurrence_type',
        'recurrence_days',
    ];

    protected $casts = [
        'event_date'      => 'date',
        'is_active'       => 'boolean',
        'recurrence_days' => 'array',
    ];

    protected $appends = ['formatted_start_time', 'formatted_end_time'];

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function targetUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function rsvps(): HasMany
    {
        return $this->hasMany(EventRsvp::class);
    }

    /** Get the RSVP for a specific user (null if not responded) */
    public function userRsvp(int $userId): ?EventRsvp
    {
        return $this->rsvps()->where('user_id', $userId)->first();
    }

    public function getFormattedStartTimeAttribute(): string
    {
        try {
            return \Carbon\Carbon::parse($this->start_time)->format('g:i A');
        } catch (\Exception $e) {
            return $this->start_time;
        }
    }

    public function getFormattedEndTimeAttribute(): ?string
    {
        if (!$this->end_time) return null;
        try {
            return \Carbon\Carbon::parse($this->end_time)->format('g:i A');
        } catch (\Exception $e) {
            return $this->end_time;
        }
    }

    /**
     * Scope: active events visible to a specific user (by dept or direct assignment or all).
     */
    public function scopeVisibleToUser($query, $userId, $deptId = null)
    {
        return $query->where('is_active', true)
            ->where(function ($q) use ($userId, $deptId) {
                $q->where('target_type', 'all');
                if ($deptId) {
                    $q->orWhere(function ($inner) use ($deptId) {
                        $inner->where('target_type', 'department')
                              ->where('department_id', $deptId);
                    });
                }
                $q->orWhere(function ($inner) use ($userId) {
                    $inner->where('target_type', 'user')
                          ->where('target_user_id', $userId);
                });
            });
    }
}
