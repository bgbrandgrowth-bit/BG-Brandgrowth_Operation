<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Event extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'title',
        'description',
        'type',
        'event_date',
        'start_time',
        'end_time',
        'location',
        'source',
    ];

    protected $casts = [
        'event_date' => 'date',
    ];

    protected $appends = ['formatted_start_time', 'formatted_end_time'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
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
        if (!$this->end_time) {
            return null;
        }
        
        try {
            return \Carbon\Carbon::parse($this->end_time)->format('g:i A');
        } catch (\Exception $e) {
            return $this->end_time;
        }
    }

    public function scopeToday($query)
    {
        return $query->whereDate('event_date', today());
    }

    public function scopeForUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }
}
