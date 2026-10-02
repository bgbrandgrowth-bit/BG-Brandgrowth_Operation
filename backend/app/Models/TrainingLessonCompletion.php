<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TrainingLessonCompletion extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'enrollment_id',
        'lesson_id',
        'completed_at',
    ];

    protected $casts = [
        'completed_at' => 'datetime',
    ];

    public function enrollment()
    {
        return $this->belongsTo(TrainingEnrollment::class, 'enrollment_id');
    }

    public function lesson()
    {
        return $this->belongsTo(TrainingProgramLesson::class, 'lesson_id');
    }
}
