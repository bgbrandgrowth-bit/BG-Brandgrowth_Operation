<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class TaskController extends Controller
{
    // ─── GET /work/tasks ────────────────────────────────────────────────
    public function index(Request $request)
    {
        try {
            $status   = $request->query('status');
            $priority = $request->query('priority');
            $project  = $request->query('project');
            $assignee = $request->query('assignee');
            $dateFrom = $request->query('date_from');
            $dateTo   = $request->query('date_to');
            $search   = $request->query('search');

            // Only top-level work tasks — excludes My Day personal to-dos (source = manual)
            $query = Task::with(['user:id,name', 'assigner:id,name', 'projectModel:id,name', 'subtasks.user:id,name'])
                ->whereNull('parent_task_id')
                ->where('source', 'project')
                ->when($status && $status !== 'all', fn ($q) => $q->where('status', $status))
                ->when($priority && $priority !== 'all', fn ($q) => $q->where('priority', $priority))
                ->when($project, fn ($q) => $q->where('project', 'like', "%{$project}%"))
                ->when($assignee, fn ($q) => $q->where('user_id', $assignee))
                ->when($dateFrom, fn ($q) => $q->whereDate('due_date', '>=', $dateFrom))
                ->when($dateTo, fn ($q) => $q->whereDate('due_date', '<=', $dateTo))
                ->when($search, fn ($q) => $q->where(fn ($sq) =>
                    $sq->where('title', 'like', "%{$search}%")
                       ->orWhere('project', 'like', "%{$search}%")
                       ->orWhere('client', 'like', "%{$search}%")
                ))
                ->orderByRaw("FIELD(status,'in-progress','pending','review','completed','cancelled')")
                ->orderBy('due_date', 'asc');

            $tasks = $query->get();

            $stats = [
                'total'       => $tasks->count(),
                'pending'     => $tasks->where('status', 'pending')->count(),
                'in_progress' => $tasks->where('status', 'in-progress')->count(),
                'review'      => $tasks->where('status', 'review')->count(),
                'completed'   => $tasks->where('status', 'completed')->count(),
                'cancelled'   => $tasks->where('status', 'cancelled')->count(),
            ];

            return response()->json([
                'success' => true,
                'data'    => $tasks,
                'stats'   => $stats,
            ]);
        } catch (\Exception $e) {
            Log::error('TaskController::index failed', ['error' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to load tasks',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POST /work/tasks ────────────────────────────────────────────────
    public function store(Request $request)
    {
        $v = Validator::make($request->all(), [
            'title'       => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'project_id'  => 'nullable|exists:projects,id',
            'project'     => 'nullable|string|max:255',
            'client'      => 'nullable|string|max:255',
            'priority'    => 'nullable|in:high,medium,low,urgent',
            'status'      => 'nullable|in:pending,in-progress,review,completed,cancelled,planning,backlog',
            'task_type'   => 'nullable|string|max:100',
            'due_date'    => 'nullable|date',
            'assigned_to' => 'nullable|exists:users,id',
            'assigned_to_name' => 'nullable|string|max:255',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'errors' => $v->errors()], 422);
        }
        try {
            $task = Task::create([
                ...$v->validated(),
                'user_id'     => $request->assigned_to ?? Auth::id(),
                'assigned_by' => Auth::id(),
                'source'      => 'project',
                'status'      => $request->status ?? 'pending',
                'priority'    => $request->priority ?? 'medium',
                'progress'    => 0,
            ]);

            ActivityLog::record('created', $task, [], $task->fresh()->toArray());

            return response()->json([
                'success' => true,
                'data'    => $task->load(['user:id,name', 'assigner:id,name', 'projectModel:id,name']),
            ], 201);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── PUT /work/tasks/{id} ────────────────────────────────────────────
    public function update(Request $request, int $id)
    {
        $task = Task::find($id);
        if (!$task) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $before = $task->toArray();

        $payload = $request->only([
            'title', 'description', 'project', 'client', 'priority',
            'status', 'task_type', 'due_date', 'progress',
            'assigned_to_name', 'user_id',
        ]);

        // Frontend commonly sends assigned_to; normalize to user_id for persistence.
        if ($request->filled('assigned_to')) {
            $payload['user_id'] = $request->input('assigned_to');
        }

        $task->update($payload);

        if ($task->status === 'completed' && !$task->is_completed) {
            $task->update(['is_completed' => true, 'completed_at' => now()]);
        }

        ActivityLog::record('updated', $task, $before, $task->fresh()->toArray());

        return response()->json([
            'success' => true,
            'data'    => $task->fresh(['user:id,name', 'assigner:id,name', 'projectModel:id,name', 'subtasks.user:id,name']),
        ]);
    }

    // ─── DELETE /work/tasks/{id} ─────────────────────────────────────────
    public function destroy(int $id)
    {
        $task = Task::find($id);
        if (!$task) return response()->json(['success' => false, 'message' => 'Not found'], 404);

        $deleteTaskWithSubtasks = function (Task $target): void {
            Task::where('parent_task_id', $target->id)->each(function ($sub) {
                ActivityLog::record('deleted', $sub, $sub->toArray());
                $sub->delete();
            });

            ActivityLog::record('deleted', $target, $target->toArray());
            $target->delete();
        };

        // Deleting a Dev-AI project should also remove its linked milestones/tasks/notes.
        if ($task->task_type === 'dev-project') {
            Task::query()
                ->where('id', '!=', $task->id)
                ->where(function ($q) use ($id) {
                    $q->whereRaw("JSON_VALID(description) AND JSON_EXTRACT(description, '$.project_id') = ?", [$id]);
                })
                ->get()
                ->each(function (Task $linked) use ($deleteTaskWithSubtasks) {
                    $deleteTaskWithSubtasks($linked);
                });
        }

        // Soft-delete subtasks too.
        $deleteTaskWithSubtasks($task);

        return response()->json(['success' => true, 'message' => 'Task moved to recycle bin']);
    }

    // ─── GET /work/tasks/{id}/subtasks ───────────────────────────────────
    public function subtasks(int $id)
    {
        $task = Task::with(['subtasks.user:id,name'])->find($id);
        if (!$task) return response()->json(['success' => false, 'message' => 'Not found'], 404);
        return response()->json(['success' => true, 'data' => $task->subtasks]);
    }

    // ─── POST /work/tasks/{id}/subtasks ──────────────────────────────────
    public function addSubtask(Request $request, int $id)
    {
        $parent = Task::find($id);
        if (!$parent) return response()->json(['success' => false, 'message' => 'Parent task not found'], 404);

        $v = Validator::make($request->all(), [
            'title'    => 'required|string|max:255',
            'priority' => 'nullable|in:high,medium,low',
            'due_date' => 'nullable|date',
            'assigned_to' => 'nullable|exists:users,id',
        ]);
        if ($v->fails()) {
            return response()->json(['success' => false, 'errors' => $v->errors()], 422);
        }

        $sub = Task::create([
            'parent_task_id' => $id,
            'user_id'        => $request->assigned_to ?? Auth::id(),
            'title'          => $request->title,
            'priority'       => $request->priority ?? $parent->priority,
            'status'         => 'pending',
            'source'         => 'project',
            'project_id'     => $parent->project_id,
            'project'        => $parent->project,
            'client'         => $parent->client,
            'due_date'       => $request->due_date,
            'progress'       => 0,
        ]);

        ActivityLog::record('created', $sub, [], $sub->fresh()->toArray());

        return response()->json([
            'success' => true,
            'data'    => $sub->load('user:id,name'),
        ], 201);
    }

    // ─── PATCH /work/tasks/{id}/subtasks/{subId} ─────────────────────────
    public function updateSubtask(Request $request, int $id, int $subId)
    {
        $sub = Task::where('id', $subId)->where('parent_task_id', $id)->first();
        if (!$sub) return response()->json(['success' => false, 'message' => 'Subtask not found'], 404);

        $before = $sub->toArray();

        $sub->update($request->only(['title', 'status', 'priority', 'due_date', 'progress']));

        if ($sub->status === 'completed' && !$sub->is_completed) {
            $sub->update(['is_completed' => true, 'completed_at' => now()]);
        }

        // Auto-update parent progress based on subtask completion
        $parent = Task::find($id);
        if ($parent) {
            $allSubs  = Task::where('parent_task_id', $id)->get();
            $doneSubs = $allSubs->where('status', 'completed')->count();
            $pct = $allSubs->count() > 0 ? intval(($doneSubs / $allSubs->count()) * 100) : $parent->progress;
            $parent->update(['progress' => $pct]);
        }

        ActivityLog::record('updated', $sub, $before, $sub->fresh()->toArray());

        return response()->json([
            'success' => true,
            'data'    => $sub->fresh('user:id,name'),
            'parent_progress' => $parent?->progress,
        ]);
    }

    // ─── GET /work/team-members ──────────────────────────────────────────
    // Returns all active users for task assignment dropdowns (no admin gate).
    public function teamMembers()
    {
        $users = User::select('id', 'name', 'email')
            ->where('is_active', true)
            ->orderBy('name')
            ->get();

        return response()->json(['success' => true, 'data' => $users]);
    }
}
