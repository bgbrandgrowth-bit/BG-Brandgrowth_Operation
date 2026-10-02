<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KnowledgeShareKpiSetting extends Model
{
    protected $fillable = [
        'user_id',
        'uploads_per_week',
        'is_active',
        'notes',
    ];

    protected $casts = [
        'uploads_per_week' => 'integer',
        'is_active'        => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Returns the global default setting (user_id = null row).
     */
    public static function globalDefault(): ?self
    {
        return static::whereNull('user_id')->first();
    }

    /**
     * Returns the effective KPI target for a given user_id.
     * Falls back to global default if no per-user override exists.
     */
    public static function targetForUser(int $userId): int
    {
        $specific = static::where('user_id', $userId)->first();
        if ($specific) {
            return $specific->uploads_per_week;
        }
        $global = static::globalDefault();
        return $global ? $global->uploads_per_week : 1;
    }
}
