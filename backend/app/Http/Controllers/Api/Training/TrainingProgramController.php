<?php

namespace App\Http\Controllers\Api\Training;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\TrainingProgram;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class TrainingProgramController extends Controller
{
    public function instructors(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $search = $request->string('search')->toString();

        $rows = User::query()
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->where('slug', 'client'))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('position', 'like', "%{$search}%")
                        ->orWhere('department', 'like', "%{$search}%");
                });
            })
            ->orderBy('name')
            ->limit(150)
            ->get(['id', 'name', 'avatar', 'position', 'department'])
            ->map(fn ($user) => [
                'id' => $user->id,
                'name' => $user->name,
                'avatar' => $user->avatar,
                'position' => $user->position,
                'department' => $user->department,
            ])
            ->values();

        return response()->json($rows);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $query = TrainingProgram::with(['instructor:id,name,avatar,position,department', 'creator:id,name'])
            ->when($request->filled('search'), function ($builder) use ($request) {
                $search = $request->string('search')->toString();
                $builder->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('summary', 'like', "%{$search}%")
                        ->orWhere('location', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('status') && $request->status !== 'all', fn ($builder) => $builder->where('status', $request->status))
            ->when($request->filled('type') && $request->type !== 'all', fn ($builder) => $builder->where('type', $request->type))
            ->when($request->filled('delivery_mode') && $request->delivery_mode !== 'all', fn ($builder) => $builder->where('delivery_mode', $request->delivery_mode))
            ->when($request->filled('level') && $request->level !== 'all', fn ($builder) => $builder->where('level', $request->level))
            ->when($request->filled('instructor_id'), fn ($builder) => $builder->where('instructor_id', $request->integer('instructor_id')))
            ->when($request->filled('start_from'), fn ($builder) => $builder->whereDate('start_date', '>=', $request->string('start_from')->toString()))
            ->when($request->filled('start_to'), fn ($builder) => $builder->whereDate('start_date', '<=', $request->string('start_to')->toString()));

        $statsRows = (clone $query)->get();
        $stats = [
            'total_programs' => $statsRows->count(),
            'active_programs' => $statsRows->where('status', 'active')->count(),
            'upcoming_programs' => $statsRows->where('status', 'upcoming')->count(),
            'total_students' => (int) $statsRows->sum('enrolled_count'),
            'total_revenue' => (float) $statsRows->sum(fn ($program) => (float) $program->price * (int) $program->enrolled_count),
            'avg_completion' => $statsRows->count() > 0 ? (int) round($statsRows->avg('completion_rate')) : 0,
            'capacity_utilization' => (int) round($statsRows->sum('capacity') > 0
                ? ($statsRows->sum('enrolled_count') / $statsRows->sum('capacity')) * 100
                : 0),
        ];

        $instructors = $statsRows
            ->filter(fn ($program) => $program->instructor)
            ->groupBy('instructor_id')
            ->map(function ($group) {
                $instructor = $group->first()->instructor;

                return [
                    'id' => $instructor->id,
                    'name' => $instructor->name,
                    'position' => $instructor->position,
                    'programs' => $group->count(),
                    'students' => (int) $group->sum('enrolled_count'),
                    'completion_rate' => (int) round($group->avg('completion_rate') ?? 0),
                    'revenue' => (float) $group->sum(fn ($program) => (float) $program->price * (int) $program->enrolled_count),
                ];
            })
            ->sortByDesc('students')
            ->values()
            ->take(5)
            ->all();

        $upcomingSessions = $statsRows
            ->filter(fn ($program) => $program->next_session_at && $program->next_session_at->isFuture())
            ->sortBy('next_session_at')
            ->take(6)
            ->values()
            ->map(fn ($program) => [
                'id' => $program->id,
                'title' => $program->title,
                'next_session_at' => $program->next_session_at?->toISOString(),
                'instructor_name' => $program->instructor?->name,
                'enrolled_count' => $program->enrolled_count,
            ])
            ->all();

        $programs = $query
            ->orderByRaw("FIELD(status,'active','upcoming','draft','completed','cancelled')")
            ->orderBy('start_date')
            ->paginate($request->integer('per_page', 12));

        $programs->setCollection($programs->getCollection()->map(fn ($program) => $this->formatProgram($program)));

        return response()->json([
            'stats' => $stats,
            'instructors' => $instructors,
            'upcoming_sessions' => $upcomingSessions,
            'programs' => $programs->items(),
            'meta' => [
                'current_page' => $programs->currentPage(),
                'last_page' => $programs->lastPage(),
                'per_page' => $programs->perPage(),
                'total' => $programs->total(),
            ],
        ]);
    }

    public function show(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $trainingProgram->load(['instructor:id,name,avatar,position,department', 'creator:id,name']);

        return response()->json($this->formatProgram($trainingProgram));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $validated = $request->validate($this->rules());
        $validated['created_by'] = Auth::id();

        $program = TrainingProgram::create($validated);
        $program->load(['instructor:id,name,avatar,position,department', 'creator:id,name']);

        ActivityLog::record('created', $program, [], $program->toArray());

        return response()->json([
            'message' => 'Training program created successfully.',
            'data' => $this->formatProgram($program),
        ], 201);
    }

    public function update(Request $request, TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $before = $trainingProgram->toArray();
        $validated = $request->validate($this->rules(true));

        $trainingProgram->update($validated);
        $trainingProgram->load(['instructor:id,name,avatar,position,department', 'creator:id,name']);

        ActivityLog::record('updated', $trainingProgram, $before, $trainingProgram->toArray());

        return response()->json([
            'message' => 'Training program updated successfully.',
            'data' => $this->formatProgram($trainingProgram),
        ]);
    }

    public function destroy(TrainingProgram $trainingProgram): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $before = $trainingProgram->toArray();
        $trainingProgram->delete();

        ActivityLog::record('deleted', $trainingProgram, $before);

        return response()->json(['message' => 'Training program archived successfully.']);
    }

    private function rules(bool $isUpdate = false): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:255'],
            'type' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['course', 'workshop', 'bootcamp', 'masterclass', 'clinic'])],
            'delivery_mode' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['live', 'hybrid', 'recorded', 'onsite'])],
            'level' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['beginner', 'intermediate', 'advanced'])],
            'status' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['draft', 'upcoming', 'active', 'completed', 'cancelled'])],
            'summary' => 'nullable|string|max:3000',
            'objectives' => 'nullable|string|max:5000',
            'audience' => 'nullable|string|max:2000',
            'instructor_id' => 'nullable|exists:users,id',
            'capacity' => 'nullable|integer|min:0|max:100000',
            'enrolled_count' => 'nullable|integer|min:0|max:100000',
            'modules_count' => 'nullable|integer|min:0|max:500',
            'sessions_count' => 'nullable|integer|min:0|max:500',
            'completion_rate' => 'nullable|integer|min:0|max:100',
            'rating' => 'nullable|numeric|min:0|max:5',
            'price' => 'nullable|numeric|min:0|max:999999999.99',
            'currency' => 'nullable|string|max:10',
            'location' => 'nullable|string|max:255',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'next_session_at' => 'nullable|date',
            'tags' => 'nullable|array',
            'tags.*' => 'string|max:50',
        ];
    }

    private function formatProgram(TrainingProgram $program): array
    {
        return [
            'id' => $program->id,
            'title' => $program->title,
            'type' => $program->type,
            'delivery_mode' => $program->delivery_mode,
            'level' => $program->level,
            'status' => $program->status,
            'summary' => $program->summary,
            'objectives' => $program->objectives,
            'audience' => $program->audience,
            'instructor_id' => $program->instructor_id,
            'instructor' => $program->instructor ? [
                'id' => $program->instructor->id,
                'name' => $program->instructor->name,
                'avatar' => $program->instructor->avatar,
                'position' => $program->instructor->position,
                'department' => $program->instructor->department,
            ] : null,
            'capacity' => $program->capacity,
            'enrolled_count' => $program->enrolled_count,
            'modules_count' => $program->modules_count,
            'sessions_count' => $program->sessions_count,
            'completion_rate' => $program->completion_rate,
            'rating' => $program->rating !== null ? (float) $program->rating : null,
            'price' => (float) $program->price,
            'currency' => $program->currency,
            'location' => $program->location,
            'start_date' => $program->start_date?->toDateString(),
            'end_date' => $program->end_date?->toDateString(),
            'next_session_at' => $program->next_session_at?->toISOString(),
            'tags' => $program->tags ?? [],
            'occupancy_rate' => $program->capacity > 0 ? (int) round(($program->enrolled_count / $program->capacity) * 100) : 0,
            'estimated_revenue' => (float) $program->price * (int) $program->enrolled_count,
            'created_at' => $program->created_at?->toISOString(),
            'updated_at' => $program->updated_at?->toISOString(),
        ];
    }

    private function authorizeTrainingAccess(bool $manage = false): void
    {
        $user = Auth::user();

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        if ($manage) {
            abort_unless($user->hasPermission('training.manage'), 403, 'Unauthorized.');
            return;
        }

        abort_unless($user->hasPermission('training.view') || $user->hasPermission('training.manage'), 403, 'Unauthorized.');
    }
}