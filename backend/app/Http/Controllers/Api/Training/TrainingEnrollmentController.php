<?php

namespace App\Http\Controllers\Api\Training;

use App\Http\Controllers\Controller;
use App\Models\TrainingEnrollment;
use App\Models\TrainingLessonCompletion;
use App\Models\TrainingProgram;
use App\Models\TrainingProgramLesson;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class TrainingEnrollmentController extends Controller
{
    private function authorizeViewTraining(): void
    {
        $user = Auth::user();
        abort_unless(
            $user && (
                $user->hasPermission('training.view') ||
                $user->hasPermission('training.manage') ||
                $user->hasRole('super_admin') ||
                $user->hasRole('admin')
            ),
            403,
            'You do not have permission to access training content.'
        );
    }

    // ── My Enrollments ───────────────────────────────────────────────────────

    /** GET /training/my-enrollments */
    public function myEnrollments(): JsonResponse
    {
        $this->authorizeViewTraining();

        $enrollments = TrainingEnrollment::with(['program:id,title,type,delivery_mode,level,status,modules_count,start_date'])
            ->where('user_id', Auth::id())
            ->whereIn('status', ['enrolled', 'in_progress', 'completed'])
            ->orderByDesc('enrolled_at')
            ->get()
            ->map(fn ($e) => [
                'id'           => $e->id,
                'program_id'   => $e->training_program_id,
                'program'      => $e->program,
                'status'       => $e->status,
                'progress_pct' => $e->progress_pct,
                'enrolled_at'  => $e->enrolled_at?->toISOString(),
                'completed_at' => $e->completed_at?->toISOString(),
            ]);

        return response()->json(['enrollments' => $enrollments]);
    }

    // ── Enroll ───────────────────────────────────────────────────────────────

    /** POST /training/programs/{program}/enroll */
    public function enroll(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeViewTraining();

        $userId = Auth::id();

        $existing = TrainingEnrollment::where('training_program_id', $trainingProgram->id)
            ->where('user_id', $userId)
            ->first();

        if ($existing) {
            return response()->json([
                'message'    => 'Already enrolled.',
                'enrollment' => $this->formatEnrollment($existing, $trainingProgram),
            ]);
        }

        $enrollment = TrainingEnrollment::create([
            'training_program_id' => $trainingProgram->id,
            'user_id'             => $userId,
            'status'              => 'enrolled',
            'progress_pct'        => 0,
            'enrolled_at'         => now(),
        ]);

        // Update enrolled_count on program
        DB::table('training_programs')
            ->where('id', $trainingProgram->id)
            ->increment('enrolled_count');

        return response()->json([
            'message'    => 'Enrolled successfully.',
            'enrollment' => $this->formatEnrollment($enrollment, $trainingProgram),
        ], 201);
    }

    // ── Progress & Lesson Status ─────────────────────────────────────────────

    /** GET /training/programs/{program}/my-progress */
    public function myProgress(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeViewTraining();

        $enrollment = TrainingEnrollment::where('training_program_id', $trainingProgram->id)
            ->where('user_id', Auth::id())
            ->first();

        // Published lessons only for staff view
        $lessons = TrainingProgramLesson::where('training_program_id', $trainingProgram->id)
            ->where('is_published', true)
            ->orderBy('sort_order')
            ->get(['id', 'title', 'content', 'video_url', 'resource_url', 'duration_minutes', 'sort_order']);

        $completedIds = $enrollment
            ? TrainingLessonCompletion::where('enrollment_id', $enrollment->id)
                ->pluck('completed_at', 'lesson_id')
            : collect();

        $lessonsWithStatus = $lessons->map(fn ($l) => [
            'id'               => $l->id,
            'title'            => $l->title,
            'content'          => $l->content,
            'video_url'        => $l->video_url,
            'resource_url'     => $l->resource_url,
            'duration_minutes' => $l->duration_minutes,
            'sort_order'       => $l->sort_order,
            'is_completed'     => $completedIds->has($l->id),
            'completed_at'     => $completedIds->get($l->id)?->toISOString(),
        ]);

        return response()->json([
            'enrollment'   => $enrollment ? $this->formatEnrollment($enrollment, $trainingProgram) : null,
            'lessons'      => $lessonsWithStatus,
            'total_lessons' => $lessons->count(),
        ]);
    }

    // ── Complete / Uncomplete a Lesson ───────────────────────────────────────

    /** POST /training/programs/{program}/lessons/{lesson}/complete */
    public function completeLesson(TrainingProgram $trainingProgram, TrainingProgramLesson $lesson): JsonResponse
    {
        $this->authorizeViewTraining();

        abort_if($lesson->training_program_id !== $trainingProgram->id, 404, 'Lesson not found in this program.');

        $enrollment = $this->requireEnrollment($trainingProgram);

        TrainingLessonCompletion::firstOrCreate(
            ['enrollment_id' => $enrollment->id, 'lesson_id' => $lesson->id],
            ['completed_at'  => now()]
        );

        $enrollment->recalculateProgress();

        return response()->json([
            'message'      => 'Lesson marked as complete.',
            'progress_pct' => $enrollment->fresh()->progress_pct,
        ]);
    }

    /** DELETE /training/programs/{program}/lessons/{lesson}/complete */
    public function uncompleteLesson(TrainingProgram $trainingProgram, TrainingProgramLesson $lesson): JsonResponse
    {
        $this->authorizeViewTraining();

        abort_if($lesson->training_program_id !== $trainingProgram->id, 404, 'Lesson not found in this program.');

        $enrollment = $this->requireEnrollment($trainingProgram);

        TrainingLessonCompletion::where('enrollment_id', $enrollment->id)
            ->where('lesson_id', $lesson->id)
            ->delete();

        $enrollment->recalculateProgress();

        return response()->json([
            'message'      => 'Lesson marked as incomplete.',
            'progress_pct' => $enrollment->fresh()->progress_pct,
        ]);
    }

    // ── Unenroll ─────────────────────────────────────────────────────────────

    /** DELETE /training/programs/{program}/enroll */
    public function unenroll(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeViewTraining();

        $deleted = TrainingEnrollment::where('training_program_id', $trainingProgram->id)
            ->where('user_id', Auth::id())
            ->delete();

        if ($deleted) {
            DB::table('training_programs')
                ->where('id', $trainingProgram->id)
                ->where('enrolled_count', '>', 0)
                ->decrement('enrolled_count');
        }

        return response()->json(['message' => 'Unenrolled successfully.']);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private function requireEnrollment(TrainingProgram $program): TrainingEnrollment
    {
        $enrollment = TrainingEnrollment::where('training_program_id', $program->id)
            ->where('user_id', Auth::id())
            ->first();

        abort_if(! $enrollment, 422, 'You are not enrolled in this program. Enroll first.');

        return $enrollment;
    }

    private function formatEnrollment(TrainingEnrollment $enrollment, TrainingProgram $program): array
    {
        return [
            'id'           => $enrollment->id,
            'program_id'   => $enrollment->training_program_id,
            'program_title'=> $program->title,
            'status'       => $enrollment->status,
            'progress_pct' => $enrollment->progress_pct,
            'enrolled_at'  => $enrollment->enrolled_at?->toISOString(),
            'completed_at' => $enrollment->completed_at?->toISOString(),
        ];
    }
}
