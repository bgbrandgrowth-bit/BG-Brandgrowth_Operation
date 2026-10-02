<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TaskTemplate extends Model
{
    protected $fillable = [
        'name',
        'description',
        'department_id',
        'created_by',
        'tasks',
        'is_active',
        'is_personal',
    ];

    protected $casts = [
        'tasks'       => 'array',
        'is_active'   => 'boolean',
        'is_personal' => 'boolean',
    ];

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
