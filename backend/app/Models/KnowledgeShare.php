<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Auth;

class KnowledgeShare extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'summary',
        'key_takeaways',
        'category',
        'file_path',
        'file_name',
        'file_size',
        'file_type',
        'external_url',
        'tags',
        'views',
        'downloads',
        'week_number',
        'year',
    ];

    protected $casts = [
        'tags'        => 'array',
        'views'       => 'integer',
        'downloads'   => 'integer',
        'week_number' => 'integer',
        'year'        => 'integer',
    ];

    protected $appends = ['likes_count', 'liked_by_me'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function likes(): HasMany
    {
        return $this->hasMany(KnowledgeShareLike::class);
    }

    public function getLikesCountAttribute(): int
    {
        return $this->likes()->count();
    }

    public function getLikedByMeAttribute(): bool
    {
        if (!Auth::check()) return false;
        return $this->likes()->where('user_id', Auth::id())->exists();
    }

    /**
     * Scope: shares uploaded in a specific ISO week + year.
     */
    public function scopeForWeek($query, int $week, int $year)
    {
        return $query->where('week_number', $week)->where('year', $year);
    }
}
