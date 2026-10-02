<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TrainingEnrollment extends Model
{
    protected $fillable = [
        'training_program_id',
        'user_id',
        'status',
        'progress_pct',
        'enrolled_at',
        'completed_at',
    ];

    protected $casts = [
        'progress_pct'  => 'integer',
        'enrolled_at'   => 'datetime',
        'completed_at'  => 'datetime',
    ];

    public function program()
    {
        return $this->belongsTo(TrainingProgram::class, 'training_program_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function completions()
    {
        return $this->hasMany(TrainingLessonCompletion::class, 'enrollment_id');
    }

    public function completedLessons()
    {
        return $this->belongsToMany(
            TrainingProgramLesson::class,
            'training_lesson_completions',
            'enrollment_id',
            'lesson_id'
        )->withPivot('completed_at');
    }

    /** Recalculate and save progress based on published lesson count. */
    public function recalculateProgress(): void
    {
        $totalPublished = TrainingProgramLesson::where('training_program_id', $this->training_program_id)
            ->where('is_published', true)
            ->count();

        if ($totalPublished === 0) {
            $this->update(['progress_pct' => 0, 'status' => 'enrolled']);
            return;
        }

        $completed = $this->completions()->count();
        $pct = (int) round(($completed / $totalPublished) * 100);

        $status = match (true) {
            $pct >= 100 => 'completed',
            $pct > 0    => 'in_progress',
            default     => 'enrolled',
        };

        $completedAt = $pct >= 100 ? now() : null;

        $this->update([
            'progress_pct' => min($pct, 100),
            'status'       => $status,
            'completed_at' => $completedAt,
        ]);
    }
}
