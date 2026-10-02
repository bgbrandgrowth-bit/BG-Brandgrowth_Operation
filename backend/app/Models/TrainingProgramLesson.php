<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TrainingProgramLesson extends Model
{
    protected $fillable = [
        'training_program_id',
        'title',
        'content',
        'video_url',
        'resource_url',
        'duration_minutes',
        'sort_order',
        'is_published',
        'created_by',
    ];

    protected $casts = [
        'duration_minutes' => 'integer',
        'sort_order'       => 'integer',
        'is_published'     => 'boolean',
    ];

    public function program()
    {
        return $this->belongsTo(TrainingProgram::class, 'training_program_id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function completions()
    {
        return $this->hasMany(TrainingLessonCompletion::class, 'lesson_id');
    }
}
