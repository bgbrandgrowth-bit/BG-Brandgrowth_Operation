<?php

namespace App\Http\Controllers\Api\Training;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmClient;
use App\Models\TrainingConsultingSession;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;

class TrainingConsultingSessionController extends Controller
{
    public function consultants(Request $request): JsonResponse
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

    public function clients(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $search = $request->string('search')->toString();

        $rows = CrmClient::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('company_name', 'like', "%{$search}%")
                        ->orWhere('contact_name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%");
                });
            })
            ->orderBy('company_name')
            ->limit(200)
            ->get(['id', 'company_name', 'contact_name', 'email'])
            ->map(fn ($client) => [
                'id' => $client->id,
                'company_name' => $client->company_name,
                'contact_name' => $client->contact_name,
                'email' => $client->email,
            ])
            ->values();

        return response()->json($rows);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $query = TrainingConsultingSession::with([
            'consultant:id,name,avatar,position,department',
            'client:id,company_name,contact_name',
            'creator:id,name',
        ])
            ->when($request->filled('search'), function ($builder) use ($request) {
                $search = $request->string('search')->toString();
                $builder->where(function ($sub) use ($search) {
                    $sub->where('title', 'like', "%{$search}%")
                        ->orWhere('service', 'like', "%{$search}%")
                        ->orWhere('client_name', 'like', "%{$search}%")
                        ->orWhere('location', 'like', "%{$search}%");
                });
            })
            ->when($request->filled('status') && $request->status !== 'all', fn ($builder) => $builder->where('status', $request->status))
            ->when($request->filled('session_type') && $request->session_type !== 'all', fn ($builder) => $builder->where('session_type', $request->session_type))
            ->when($request->filled('consultant_id'), fn ($builder) => $builder->where('consultant_id', $request->integer('consultant_id')))
            ->when($request->filled('scheduled_from'), fn ($builder) => $builder->whereDate('scheduled_at', '>=', $request->string('scheduled_from')->toString()))
            ->when($request->filled('scheduled_to'), fn ($builder) => $builder->whereDate('scheduled_at', '<=', $request->string('scheduled_to')->toString()));

        $statsRows = (clone $query)->get();

        $stats = [
            'total_sessions' => $statsRows->count(),
            'scheduled_sessions' => $statsRows->where('status', 'scheduled')->count(),
            'completed_sessions' => $statsRows->where('status', 'completed')->count(),
            'cancelled_sessions' => $statsRows->where('status', 'cancelled')->count(),
            'total_revenue' => (float) $statsRows->where('status', 'completed')->sum('rate'),
            'billable_hours' => round($statsRows->sum('duration_minutes') / 60, 1),
            'avg_rate' => $statsRows->count() > 0 ? round($statsRows->avg('rate') ?? 0, 2) : 0,
        ];

        $consultants = $statsRows
            ->filter(fn ($session) => $session->consultant)
            ->groupBy('consultant_id')
            ->map(function ($group) {
                $consultant = $group->first()->consultant;

                return [
                    'id' => $consultant->id,
                    'name' => $consultant->name,
                    'position' => $consultant->position,
                    'sessions' => $group->count(),
                    'completed_sessions' => $group->where('status', 'completed')->count(),
                    'revenue' => (float) $group->where('status', 'completed')->sum('rate'),
                    'avg_rating' => round($group->avg('satisfaction_rating') ?? 0, 1),
                ];
            })
            ->sortByDesc('sessions')
            ->values()
            ->take(5)
            ->all();

        $upcoming = $statsRows
            ->filter(fn ($session) => $session->scheduled_at && $session->scheduled_at->isFuture() && $session->status === 'scheduled')
            ->sortBy('scheduled_at')
            ->take(6)
            ->values()
            ->map(fn ($session) => [
                'id' => $session->id,
                'title' => $session->title,
                'client_name' => $session->client_name,
                'scheduled_at' => $session->scheduled_at?->toISOString(),
                'consultant_name' => $session->consultant?->name,
            ])
            ->all();

        $sessions = $query
            ->orderByRaw("FIELD(status,'scheduled','completed','cancelled')")
            ->orderBy('scheduled_at')
            ->paginate($request->integer('per_page', 12));

        $sessions->setCollection($sessions->getCollection()->map(fn ($session) => $this->formatSession($session)));

        return response()->json([
            'stats' => $stats,
            'consultants' => $consultants,
            'upcoming' => $upcoming,
            'sessions' => $sessions->items(),
            'meta' => [
                'current_page' => $sessions->currentPage(),
                'last_page' => $sessions->lastPage(),
                'per_page' => $sessions->perPage(),
                'total' => $sessions->total(),
            ],
        ]);
    }

    public function show(TrainingConsultingSession $trainingConsultingSession): JsonResponse
    {
        $this->authorizeTrainingAccess();

        $trainingConsultingSession->load([
            'consultant:id,name,avatar,position,department',
            'client:id,company_name,contact_name',
            'creator:id,name',
        ]);

        return response()->json($this->formatSession($trainingConsultingSession));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $validated = $request->validate($this->rules());
        $validated['created_by'] = Auth::id();

        $session = TrainingConsultingSession::create($validated);
        $session->load(['consultant:id,name,avatar,position,department', 'client:id,company_name,contact_name', 'creator:id,name']);

        ActivityLog::record('created', $session, [], $session->toArray());

        return response()->json([
            'message' => 'Consulting session created successfully.',
            'data' => $this->formatSession($session),
        ], 201);
    }

    public function update(Request $request, TrainingConsultingSession $trainingConsultingSession): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $before = $trainingConsultingSession->toArray();
        $validated = $request->validate($this->rules(true));

        $trainingConsultingSession->update($validated);
        $trainingConsultingSession->load(['consultant:id,name,avatar,position,department', 'client:id,company_name,contact_name', 'creator:id,name']);

        ActivityLog::record('updated', $trainingConsultingSession, $before, $trainingConsultingSession->toArray());

        return response()->json([
            'message' => 'Consulting session updated successfully.',
            'data' => $this->formatSession($trainingConsultingSession),
        ]);
    }

    public function destroy(TrainingConsultingSession $trainingConsultingSession): JsonResponse
    {
        $this->authorizeTrainingAccess(true);

        $before = $trainingConsultingSession->toArray();
        $trainingConsultingSession->delete();

        ActivityLog::record('deleted', $trainingConsultingSession, $before);

        return response()->json(['message' => 'Consulting session archived successfully.']);
    }

    private function rules(bool $isUpdate = false): array
    {
        $required = $isUpdate ? 'sometimes' : 'required';

        return [
            'title' => [$required, 'string', 'max:255'],
            'service' => [$required, 'string', 'max:255'],
            'session_type' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['strategy', 'seo', 'social', 'content', 'email', 'audit', 'workshop'])],
            'status' => [$isUpdate ? 'sometimes' : 'nullable', Rule::in(['scheduled', 'completed', 'cancelled'])],
            'crm_client_id' => 'nullable|exists:crm_clients,id',
            'client_name' => [$required, 'string', 'max:255'],
            'consultant_id' => 'nullable|exists:users,id',
            'scheduled_at' => [$required, 'date'],
            'duration_minutes' => 'nullable|integer|min:15|max:1440',
            'rate' => 'nullable|numeric|min:0|max:999999999.99',
            'currency' => 'nullable|string|max:10',
            'location' => 'nullable|string|max:255',
            'meeting_link' => 'nullable|url|max:500',
            'notes' => 'nullable|string|max:3000',
            'outcomes' => 'nullable|string|max:5000',
            'follow_up_actions' => 'nullable|string|max:5000',
            'satisfaction_rating' => 'nullable|numeric|min:0|max:5',
        ];
    }

    private function formatSession(TrainingConsultingSession $session): array
    {
        return [
            'id' => $session->id,
            'title' => $session->title,
            'service' => $session->service,
            'session_type' => $session->session_type,
            'status' => $session->status,
            'crm_client_id' => $session->crm_client_id,
            'client_name' => $session->client_name,
            'client' => $session->client ? [
                'id' => $session->client->id,
                'company_name' => $session->client->company_name,
                'contact_name' => $session->client->contact_name,
            ] : null,
            'consultant_id' => $session->consultant_id,
            'consultant' => $session->consultant ? [
                'id' => $session->consultant->id,
                'name' => $session->consultant->name,
                'avatar' => $session->consultant->avatar,
                'position' => $session->consultant->position,
                'department' => $session->consultant->department,
            ] : null,
            'scheduled_at' => $session->scheduled_at?->toISOString(),
            'duration_minutes' => $session->duration_minutes,
            'rate' => (float) $session->rate,
            'currency' => $session->currency,
            'location' => $session->location,
            'meeting_link' => $session->meeting_link,
            'notes' => $session->notes,
            'outcomes' => $session->outcomes,
            'follow_up_actions' => $session->follow_up_actions,
            'satisfaction_rating' => $session->satisfaction_rating !== null ? (float) $session->satisfaction_rating : null,
            'hourly_rate' => $session->duration_minutes > 0 ? round(((float) $session->rate / $session->duration_minutes) * 60, 2) : 0,
            'created_at' => $session->created_at?->toISOString(),
            'updated_at' => $session->updated_at?->toISOString(),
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