<?php

namespace App\Http\Controllers\Api\Training;

use App\Http\Controllers\Controller;
use App\Models\TrainingProgram;
use App\Models\TrainingProgramLesson;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TrainingLessonController extends Controller
{
    // ── helpers ──────────────────────────────────────────────────────────────

    private function authorizeManage(): void
    {
        $user = Auth::user();
        abort_unless(
            $user && (
                $user->hasPermission('training.manage') ||
                $user->hasRole('super_admin') ||
                $user->hasRole('admin')
            ),
            403,
            'You do not have permission to manage training lessons.'
        );
    }

    private function authorizeView(): void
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
            'You do not have permission to view training content.'
        );
    }

    private function formatLesson(TrainingProgramLesson $lesson): array
    {
        return [
            'id'               => $lesson->id,
            'training_program_id' => $lesson->training_program_id,
            'title'            => $lesson->title,
            'content'          => $lesson->content,
            'video_url'        => $lesson->video_url,
            'resource_url'     => $lesson->resource_url,
            'duration_minutes' => $lesson->duration_minutes,
            'sort_order'       => $lesson->sort_order,
            'is_published'     => $lesson->is_published,
            'created_by'       => $lesson->created_by,
            'created_at'       => $lesson->created_at?->toISOString(),
            'updated_at'       => $lesson->updated_at?->toISOString(),
        ];
    }

    // ── endpoints ────────────────────────────────────────────────────────────

    /** GET /training/programs/{program}/lessons */
    public function index(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeView();

        $isManager = Auth::user()->hasPermission('training.manage')
            || Auth::user()->hasRole('super_admin')
            || Auth::user()->hasRole('admin');

        $query = TrainingProgramLesson::where('training_program_id', $trainingProgram->id)
            ->orderBy('sort_order');

        // Staff can only see published lessons; managers see all
        if (! $isManager) {
            $query->where('is_published', true);
        }

        $lessons = $query->get()->map(fn ($l) => $this->formatLesson($l));

        return response()->json([
            'lessons'      => $lessons,
            'total'        => $lessons->count(),
            'published'    => $lessons->where('is_published', true)->count(),
        ]);
    }

    /** POST /training/programs/{program}/lessons */
    public function store(Request $request, TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeManage();

        $validated = $request->validate([
            'title'            => 'required|string|max:255',
            'content'          => 'nullable|string|max:20000',
            'video_url'        => 'nullable|url|max:500',
            'resource_url'     => 'nullable|url|max:500',
            'duration_minutes' => 'nullable|integer|min:0|max:600',
            'sort_order'       => 'nullable|integer|min:0',
            'is_published'     => 'nullable|boolean',
        ]);

        // Auto-assign sort_order at end if not given
        if (! isset($validated['sort_order'])) {
            $max = TrainingProgramLesson::where('training_program_id', $trainingProgram->id)->max('sort_order') ?? 0;
            $validated['sort_order'] = $max + 1;
        }

        $lesson = TrainingProgramLesson::create(array_merge($validated, [
            'training_program_id' => $trainingProgram->id,
            'created_by'          => Auth::id(),
        ]));

        // Keep modules_count in sync
        $this->syncModulesCount($trainingProgram);

        return response()->json([
            'message' => 'Lesson created successfully.',
            'data'    => $this->formatLesson($lesson),
        ], 201);
    }

    /** PUT /training/programs/{program}/lessons/{lesson} */
    public function update(Request $request, TrainingProgram $trainingProgram, TrainingProgramLesson $lesson): JsonResponse
    {
        $this->authorizeManage();

        abort_if($lesson->training_program_id !== $trainingProgram->id, 404, 'Lesson not found in this program.');

        $validated = $request->validate([
            'title'            => 'sometimes|required|string|max:255',
            'content'          => 'nullable|string|max:20000',
            'video_url'        => 'nullable|url|max:500',
            'resource_url'     => 'nullable|url|max:500',
            'duration_minutes' => 'nullable|integer|min:0|max:600',
            'sort_order'       => 'nullable|integer|min:0',
            'is_published'     => 'nullable|boolean',
        ]);

        $lesson->update($validated);

        return response()->json([
            'message' => 'Lesson updated successfully.',
            'data'    => $this->formatLesson($lesson->fresh()),
        ]);
    }

    /** DELETE /training/programs/{program}/lessons/{lesson} */
    public function destroy(TrainingProgram $trainingProgram, TrainingProgramLesson $lesson): JsonResponse
    {
        $this->authorizeManage();

        abort_if($lesson->training_program_id !== $trainingProgram->id, 404, 'Lesson not found in this program.');

        $lesson->delete();

        $this->syncModulesCount($trainingProgram);

        return response()->json(['message' => 'Lesson deleted successfully.']);
    }

    /** POST /training/programs/{program}/lessons/reorder  (body: { ids: [1,2,3...] }) */
    public function reorder(Request $request, TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeManage();

        $request->validate(['ids' => 'required|array', 'ids.*' => 'integer']);

        foreach ($request->ids as $position => $lessonId) {
            TrainingProgramLesson::where('id', $lessonId)
                ->where('training_program_id', $trainingProgram->id)
                ->update(['sort_order' => $position]);
        }

        return response()->json(['message' => 'Lessons reordered.']);
    }

    // ──────────────────────────────────────────────────────────────────────────

    private function syncModulesCount(TrainingProgram $program): void
    {
        $count = TrainingProgramLesson::where('training_program_id', $program->id)->count();
        $program->update(['modules_count' => $count]);
    }
}
