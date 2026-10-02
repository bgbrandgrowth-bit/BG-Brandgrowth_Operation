<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\CrmContract;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;

class ProjectController extends Controller
{
    // ─── GET /work/projects/crm-contracts ───────────────────────────
    // Returns active/pending CRM contracts for the project form dropdown,
    // so creating a project can be pre-filled from an existing contract.
    public function crmContracts()
    {
        $contracts = CrmContract::with('client:id,company_name,contact_name,email')
            ->whereIn('status', ['active', 'pending', 'draft'])
            ->whereNull('deleted_at')
            ->orderByRaw("FIELD(status,'active','pending','draft')")
            ->orderBy('title')
            ->get();

        return response()->json([
            'data' => $contracts->map(fn ($c) => [
                'id'            => $c->id,
                'title'         => $c->title,
                'client_name'   => $c->client_name,
                'crm_client_id' => $c->crm_client_id,
                'company_name'  => $c->client?->company_name ?? $c->client_name,
                'contact_name'  => $c->client?->contact_name ?? null,
                'email'         => $c->client?->email ?? null,
                'value'         => (float) $c->value,
                'currency'      => $c->currency,
                'contract_type' => $c->contract_type,
                'status'        => $c->status,
                'start_date'    => $c->start_date ? $c->start_date->toDateString() : null,
                'end_date'      => $c->end_date   ? $c->end_date->toDateString()   : null,
                'service'       => $c->service,
            ])->values(),
        ]);
    }

    // ─── GET /work/projects ──────────────────────────────────────────
    public function index(Request $request)    {
        try {
            $status   = $request->query('status');
            $type     = $request->query('type');
            $search   = $request->query('search');

            $projects = Project::with([
                    'tasks:id,project_id,title,task_type,status,priority,progress,revisions,user_id,due_date,assigned_to_name',
                    'crmClient:id,company_name,contact_name',
                    'creator:id,name',
                ])
                ->when($status && $status !== 'all', fn ($q) => $q->where('status', $status))
                ->when($type && $type !== 'all', fn ($q) => $q->where('type', $type))
                ->when($search, fn ($q) => $q->where('name', 'like', "%{$search}%"))
                ->orderBy('created_at', 'desc')
                ->get();

            // Enrich team members
            $projects = $projects->map(fn ($p) => $this->formatProject($p));

            // Summary stats
            $allTasks = Task::whereIn('project_id', $projects->pluck('id'))
                ->selectRaw('
                    COUNT(*) as total,
                    SUM(CASE WHEN status = "pending" THEN 1 ELSE 0 END) as pending,
                    SUM(CASE WHEN status = "in-progress" THEN 1 ELSE 0 END) as in_progress,
                    SUM(CASE WHEN status = "review" THEN 1 ELSE 0 END) as review,
                    SUM(CASE WHEN status = "completed" THEN 1 ELSE 0 END) as completed
                ')
                ->first();

            $monthlyProjects  = Project::where('type', 'monthly')->where('status', 'active')->count();
            $oneTimeProjects   = Project::where('type', 'one-time')->where('status', 'active')->count();
            $monthlyRevenue   = Project::where('type', 'monthly')->where('status', 'active')->sum('monthly_revenue');
            $totalBudget      = Project::sum('total_budget');
            $totalSpent       = Project::sum('spent');

            return response()->json([
                'success' => true,
                'data'    => $projects,
                'stats'   => [
                    'total_projects'    => $projects->count(),
                    'active_projects'   => $projects->where('status', 'active')->count(),
                    'monthly_projects'  => $monthlyProjects,
                    'one_time_projects' => $oneTimeProjects,
                    'monthly_revenue'   => (float) $monthlyRevenue,
                    'total_budget'      => (float) $totalBudget,
                    'total_spent'       => (float) $totalSpent,
                    'tasks'             => [
                        'total'      => (int) ($allTasks->total ?? 0),
                        'pending'    => (int) ($allTasks->pending ?? 0),
                        'in_progress'=> (int) ($allTasks->in_progress ?? 0),
                        'review'     => (int) ($allTasks->review ?? 0),
                        'completed'  => (int) ($allTasks->completed ?? 0),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load projects',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/projects ─────────────────────────────────────────
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name'              => 'required|string|max:255',
            'description'       => 'nullable|string',
            'type'              => 'required|in:monthly,one-time',
            'monthly_revenue'   => 'nullable|numeric|min:0',
            'contract_start'    => 'nullable|date',
            'contract_end'      => 'nullable|date|after_or_equal:contract_start',
            'total_budget'      => 'nullable|numeric|min:0',
            'status'            => 'nullable|in:active,on-hold,completed',
            'crm_client_id'     => 'nullable|exists:crm_clients,id',
            'team_member_ids'   => 'nullable|array',
            'team_member_ids.*' => 'exists:users,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors'  => $validator->errors(),
            ], 422);
        }

        try {
            $project = Project::create([
                ...$validator->validated(),
                'created_by'  => Auth::id(),
                'total_budget'=> $request->total_budget ?? 0,
                'spent'       => 0,
                'status'      => $request->status ?? 'active',
            ]);

            ActivityLog::record('created', $project, [], $project->toArray());

            return response()->json([
                'success' => true,
                'message' => 'Project created successfully',
                'data'    => $this->formatProject($project->load(['tasks', 'crmClient', 'creator'])),
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create project',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── GET /work/projects/{id} ─────────────────────────────────────
    public function show(int $id)
    {
        try {
            $project = Project::with([
                'tasks.user:id,name',
                'crmClient',
                'creator:id,name',
            ])->findOrFail($id);

            return response()->json([
                'success' => true,
                'data'    => $this->formatProject($project),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Project not found',
            ], 404);
        }
    }

    // ─── PUT /work/projects/{id} ─────────────────────────────────────
    public function update(Request $request, int $id)
    {
        $validator = Validator::make($request->all(), [
            'name'              => 'sometimes|string|max:255',
            'description'       => 'nullable|string',
            'type'              => 'sometimes|in:monthly,one-time',
            'monthly_revenue'   => 'nullable|numeric|min:0',
            'contract_start'    => 'nullable|date',
            'contract_end'      => 'nullable|date',
            'total_budget'      => 'nullable|numeric|min:0',
            'spent'             => 'nullable|numeric|min:0',
            'status'            => 'nullable|in:active,on-hold,completed',
            'crm_client_id'     => 'nullable|exists:crm_clients,id',
            'team_member_ids'   => 'nullable|array',
            'team_member_ids.*' => 'exists:users,id',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        try {
            $project = Project::findOrFail($id);
            $before  = $project->toArray();
            $project->update($validator->validated());

            ActivityLog::record('updated', $project, $before, $project->fresh()->toArray());

            return response()->json([
                'success' => true,
                'message' => 'Project updated successfully',
                'data'    => $this->formatProject($project->fresh(['tasks', 'crmClient', 'creator'])),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update project',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── DELETE /work/projects/{id} ──────────────────────────────────
    public function destroy(int $id)
    {
        try {
            $project = Project::findOrFail($id);
            $before  = $project->toArray();
            $project->delete(); // soft delete — moved to recycle bin

            ActivityLog::record('deleted', $project, $before);

            return response()->json([
                'success' => true,
                'message' => 'Project moved to recycle bin',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete project',
            ], 500);
        }
    }

    // ─── POST /work/projects/{id}/restore ────────────────────────────
    public function restore(int $id)
    {
        try {
            $project = Project::onlyTrashed()->findOrFail($id);
            $project->restore();

            ActivityLog::record('restored', $project);

            return response()->json([
                'success' => true,
                'message' => 'Project restored successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to restore project',
            ], 500);
        }
    }

    // ─── GET /work/projects/{id}/tasks ───────────────────────────────
    public function tasks(int $id)
    {
        try {
            $project = Project::findOrFail($id);
            $tasks   = $project->tasks()->with('user:id,name')->orderBy('due_date', 'asc')->get();

            return response()->json([
                'success' => true,
                'data'    => $tasks,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load project tasks',
            ], 500);
        }
    }

    // ─── POST /work/projects/{id}/tasks ──────────────────────────────
    public function addTask(Request $request, int $id)
    {
        $validator = Validator::make($request->all(), [
            'title'             => 'required|string|max:255',
            'description'       => 'nullable|string',
            'task_type'         => 'nullable|in:design,video,poster,content,social-media',
            'priority'          => 'required|in:high,medium,low',
            'due_date'          => 'nullable|date',
            'user_id'           => 'nullable|exists:users,id',
            'assigned_to_name'  => 'nullable|string|max:255',
            'estimated_time'    => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        try {
            $project = Project::findOrFail($id);
            $data    = $validator->validated();

            $task = Task::create([
                ...$data,
                'project_id' => $project->id,
                'project'    => $project->name,
                'client'     => $project->crmClient?->company_name ?? '',
                'user_id'    => $data['user_id'] ?? Auth::id(),
                'status'     => 'pending',
                'progress'   => 0,
                'revisions'  => 0,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Task added to project',
                'data'    => $task->load('user:id,name'),
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to add task',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── PATCH /work/projects/{projectId}/tasks/{taskId} ─────────────
    public function updateTask(Request $request, int $projectId, int $taskId)
    {
        $validator = Validator::make($request->all(), [
            'title'            => 'sometimes|string|max:255',
            'description'      => 'nullable|string',
            'task_type'        => 'nullable|in:design,video,poster,content,social-media',
            'priority'         => 'sometimes|in:high,medium,low',
            'status'           => 'sometimes|in:pending,in-progress,review,completed,cancelled',
            'progress'         => 'nullable|integer|min:0|max:100',
            'revisions'        => 'nullable|integer|min:0',
            'due_date'         => 'nullable|date',
            'user_id'          => 'nullable|exists:users,id',
            'assigned_to_name' => 'nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['success' => false, 'errors' => $validator->errors()], 422);
        }

        try {
            $task = Task::where('project_id', $projectId)->findOrFail($taskId);
            $task->update($validator->validated());

            return response()->json([
                'success' => true,
                'message' => 'Task updated',
                'data'    => $task->fresh('user:id,name'),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update task',
            ], 500);
        }
    }

    // ─── Private helpers ─────────────────────────────────────────────
    private function formatProject(Project $project): array
    {
        $teamIds = $project->team_member_ids ?? [];
        $team    = empty($teamIds)
            ? []
            : User::whereIn('id', $teamIds)->select('id', 'name', 'email')->get()->toArray();

        $tasks = $project->tasks ?? collect();

        // Build crm_client with portal/telegram access status (never expose raw token)
        $crmClient = null;
        if ($project->crmClient) {
            $c = $project->crmClient;
            // Refresh to get portal fields not loaded by the slim select
            $full = \App\Models\CrmClient::find($c->id);
            $crmClient = [
                'id'                 => $c->id,
                'company_name'       => $c->company_name,
                'contact_name'       => $c->contact_name,
                'email'              => $full?->email,
                'telegram_chat_id'   => $full?->telegram_chat_id,
                'portal_active'      => $full && $full->portal_token
                    && $full->portal_token_expires_at
                    && $full->portal_token_expires_at->isFuture(),
                'telegram_connected' => (bool) $full?->telegram_chat_id,
            ];
        }

        $base = $project->toArray();
        if ($crmClient) {
            $base['crm_client'] = $crmClient;
        }

        return array_merge($base, [
            'team'         => $team,
            'task_stats'   => [
                'total'      => $tasks->count(),
                'pending'    => $tasks->where('status', 'pending')->count(),
                'in_progress'=> $tasks->where('status', 'in-progress')->count(),
                'review'     => $tasks->where('status', 'review')->count(),
                'completed'  => $tasks->where('status', 'completed')->count(),
            ],
            'budget_usage_percent' => $project->total_budget > 0
                ? round(($project->spent / $project->total_budget) * 100, 1)
                : 0,
        ]);
    }
}
