<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class TrainingProgram extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'type',
        'delivery_mode',
        'level',
        'status',
        'summary',
        'objectives',
        'audience',
        'instructor_id',
        'created_by',
        'capacity',
        'enrolled_count',
        'modules_count',
        'sessions_count',
        'completion_rate',
        'rating',
        'price',
        'currency',
        'location',
        'start_date',
        'end_date',
        'next_session_at',
        'tags',
    ];

    protected $casts = [
        'tags' => 'array',
        'capacity' => 'integer',
        'enrolled_count' => 'integer',
        'modules_count' => 'integer',
        'sessions_count' => 'integer',
        'completion_rate' => 'integer',
        'rating' => 'decimal:2',
        'price' => 'decimal:2',
        'start_date' => 'date',
        'end_date' => 'date',
        'next_session_at' => 'datetime',
    ];

    public function instructor()
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function lessons()
    {
        return $this->hasMany(TrainingProgramLesson::class)->orderBy('sort_order');
    }

    public function enrollments()
    {
        return $this->hasMany(TrainingEnrollment::class);
    }
}