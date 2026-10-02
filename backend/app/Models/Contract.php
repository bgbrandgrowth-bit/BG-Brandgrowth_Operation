<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Contract extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'user_id',
        'contract_type',
        'start_date',
        'end_date',
        'salary',
        'allowance',
        'currency',
        'status',
        'file_path',
        'notes',
        'notice_days',
        'notified_at',
    ];

    protected $casts = [
        'start_date'   => 'date:Y-m-d',
        'end_date'     => 'date:Y-m-d',
        'salary'       => 'decimal:2',
        'allowance'    => 'decimal:2',
        'notified_at'  => 'datetime',
        'notice_days'  => 'integer',
    ];

    // ─── Relationships ────────────────────────────────────────────────────────

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    // ─── Accessors ────────────────────────────────────────────────────────────

    /**
     * Days remaining until contract ends (null if no end_date).
     */
    public function getDaysRemainingAttribute(): ?int
    {
        if (! $this->end_date) {
            return null;
        }
        return (int) now()->startOfDay()->diffInDays($this->end_date->startOfDay(), false);
    }

    /**
     * True if within the notice_days window and still active.
     */
    public function getIsExpiringSoonAttribute(): bool
    {
        if ($this->status !== 'active' || ! $this->end_date) {
            return false;
        }
        $days = $this->days_remaining;
        return $days !== null && $days >= 0 && $days <= $this->notice_days;
    }

    /**
     * True if end_date has already passed.
     */
    public function getIsExpiredAttribute(): bool
    {
        if (! $this->end_date) {
            return false;
        }
        return $this->end_date->isPast();
    }

    /**
     * Human-readable label for the contract type.
     */
    public function getLabelAttribute(): string
    {
        return match ($this->contract_type) {
            'intern_weekly'    => 'Intern (Weekly)',
            'intern_probation' => 'Intern Probation',
            'staff_probation'  => 'Staff Probation',
            'staff_fulltime'   => 'Full-time Staff',
            'staff_parttime'   => 'Part-time Staff',
            default            => ucfirst(str_replace('_', ' ', $this->contract_type)),
        };
    }

    // ─── Static helpers ───────────────────────────────────────────────────────

    /**
     * Guess a sensible contract type from a position name.
     */
    public static function detectTypeFromPosition(?string $position): string
    {
        if (! $position) {
            return 'staff_fulltime';
        }
        $lc = strtolower($position);
        if (str_contains($lc, 'intern')) {
            return 'intern_probation';
        }
        if (str_contains($lc, 'probat')) {
            return 'staff_probation';
        }
        if (str_contains($lc, 'part')) {
            return 'staff_parttime';
        }
        return 'staff_fulltime';
    }

    /**
     * Default end date based on contract type, starting from $start.
     */
    public static function defaultEndDate(string $type, Carbon $start): Carbon
    {
        return match ($type) {
            'intern_weekly'    => (clone $start)->addWeeks(1),
            'intern_probation' => (clone $start)->addMonths(3),
            'staff_probation'  => (clone $start)->addMonths(3),
            'staff_parttime'   => (clone $start)->addMonths(6),
            default            => (clone $start)->addYear(),
        };
    }
}
