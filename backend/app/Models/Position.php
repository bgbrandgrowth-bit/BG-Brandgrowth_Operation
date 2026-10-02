<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Position extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'department_id',
        'description',
        'level',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    protected static function boot()
    {
        parent::boot();
        static::creating(function ($position) {
            if (empty($position->slug)) {
                $position->slug = Str::slug($position->name);
            }
        });
        static::updating(function ($position) {
            if ($position->isDirty('name') && !$position->isDirty('slug')) {
                $position->slug = Str::slug($position->name);
            }
        });
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }
}
