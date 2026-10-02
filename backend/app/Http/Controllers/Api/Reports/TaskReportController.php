<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\Department;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TaskReportController extends Controller
{
    /**
     * Build the filtered query for daily tasks report and export.
     * Guaranteed to apply identical business logic to both report viewing and export.
     */
    protected function buildFilteredDailyTasksQuery(Request $request, bool $applyUserFilter = true)
    {
        $userId = $request->query('user_id') ?: $request->query('employee_id');
        $userIds = $request->query('user_ids');
        $team = $request->query('team');
        $project = $request->query('project');
        $status = $request->query('status');
        $priority = $request->query('priority');
        $locked = $request->query('locked'); // manual | locked | all
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $query = Task::with([
            'user:id,name,department,department_id,employee_id',
            'user.departmentRelation:id,name',
            'assigner:id,name'
        ])
        ->select([
            'id',
            'user_id',
            'assigned_by',
            'title',
            'description',
            'project',
            'project_id',
            'task_type',
            'priority',
            'status',
            'due_date',
            'due_time',
            'is_completed',
            'completed_at',
            'created_at',
            'source'
        ])
        ->when($applyUserFilter && $userId, function ($q) use ($userId) {
            $q->where('user_id', $userId);
        })
        ->when($applyUserFilter && $userIds, function ($q) use ($userIds) {
            $ids = is_array($userIds) ? $userIds : explode(',', $userIds);
            $q->whereIn('user_id', array_filter($ids));
        })
        ->when($team, function ($q) use ($team) {
            $q->whereHas('user', function ($uq) use ($team) {
                $uq->where('department_id', $team)
                    ->orWhere('department', $team);
            });
        })
        ->when($project, fn ($q) => $q->where('project', $project))
        ->when($status && $status !== 'all', fn ($q) => $q->where('status', $status))
        ->when($priority && $priority !== 'all', fn ($q) => $q->where('priority', $priority))
        ->when($locked && $locked !== 'all', function ($q) use ($locked) {
            if ($locked === 'manual') {
                $q->where('source', 'manual');
            }
            if ($locked === 'locked') {
                $q->where('source', '!=', 'manual');
            }
        })
        ->when($dateFrom, fn ($q) => $q->whereDate('due_date', '>=', $dateFrom))
        ->when($dateTo, fn ($q) => $q->whereDate('due_date', '<=', $dateTo));

        return $query;
    }

    /**
     * Format user statistics for the quick-filter chips and user summaries.
     */
    protected function formatUserStats($tasks)
    {
        $today = Carbon::today();
        return $tasks->groupBy('user_id')->map(function ($items, $userIdKey) use ($today) {
            $first = $items->first();
            $user = $first?->user;
            $dept = $user?->departmentRelation?->name ?? $user?->department ?? '—';
            $uid = $user?->id ?? ($userIdKey ? (int)$userIdKey : 0);
            $uName = $user?->name ?? ($uid === 0 ? 'Unassigned' : 'User #' . $uid);

            return [
                'id' => $uid,
                'name' => $uName,
                'department' => $dept,
                'total' => $items->count(),
                'completed' => $items->where('is_completed', true)->count(),
                'in_progress' => $items->where('status', 'in-progress')->count(),
                'overdue' => $items->filter(function ($task) use ($today) {
                    return $task->due_date && Carbon::parse($task->due_date)->lt($today) && !$task->is_completed;
                })->count(),
                'locked' => $items->where('source', '!=', 'manual')->count(),
            ];
        })->values();
    }

    /**
     * Daily tasks report query for screen display.
     */
    public function daily(Request $request)
    {
        try {
            $user = Auth::user();
            if (!$user || (!$user->hasPermission('reports.view') && !$user->hasPermission('reports.export'))) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 403);
            }

            $userId = $request->query('user_id') ?: $request->query('employee_id');
            $query = $this->buildFilteredDailyTasksQuery($request, true);

            $tasks = $query->orderBy('due_date', 'asc')->get();

            $today = Carbon::today();
            $completedToday = $tasks->filter(function ($task) use ($today) {
                if (!$task->completed_at) return false;
                return Carbon::parse($task->completed_at)->isSameDay($today);
            })->count();

            $overdue = $tasks->filter(function ($task) use ($today) {
                if (!$task->due_date) return false;
                return Carbon::parse($task->due_date)->lt($today) && !$task->is_completed;
            })->count();

            $inProgress = $tasks->where('status', 'in-progress')->count();
            $blocked = $tasks->where('status', 'blocked')->count();

            // When a single user is filtered, retrieve stats for all users under the active non-user filters so chips remain populated
            if ($userId) {
                $allUsersTasks = $this->buildFilteredDailyTasksQuery($request, false)->get();
                $users = $this->formatUserStats($allUsersTasks);
            } else {
                $users = $this->formatUserStats($tasks);
            }

            $projects = $tasks->pluck('project')->filter()->unique()->values();
            $teams = Department::select('id', 'name')->orderBy('name')->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'total' => $tasks->count(),
                    'kpis' => [
                        'completed_today' => $completedToday,
                        'overdue' => $overdue,
                        'in_progress' => $inProgress,
                        'blocked' => $blocked,
                    ],
                    'tasks' => $tasks,
                    'users' => $users,
                    'filters' => [
                        'projects' => $projects,
                        'teams' => $teams,
                        'statuses' => ['all', 'pending', 'in-progress', 'completed', 'cancelled', 'blocked'],
                        'priorities' => ['all', 'high', 'medium', 'low'],
                        'locked' => ['all', 'manual', 'locked'],
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to load daily task report',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Export daily tasks report.
     * Uses the exact same filtering logic, but with NO pagination, returning all matching records.
     */
    public function export(Request $request)
    {
        try {
            $user = Auth::user();
            if (!$user || (!$user->hasPermission('reports.view') && !$user->hasPermission('reports.export'))) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 403);
            }

            // Must use the exact same filtering logic
            $query = $this->buildFilteredDailyTasksQuery($request, true);

            // NO pagination, retrieve ALL matching records across complete database history
            $tasks = $query->orderBy('due_date', 'asc')->orderBy('id', 'asc')->get();

            $today = Carbon::today();
            $total = $tasks->count();
            $completed = $tasks->where('is_completed', true)->count();
            $inProgress = $tasks->where('status', 'in-progress')->count();
            $pending = $tasks->where('status', 'pending')->count();
            $blocked = $tasks->where('status', 'blocked')->count();
            $overdue = $tasks->filter(function ($task) use ($today) {
                return $task->due_date && Carbon::parse($task->due_date)->lt($today) && !$task->is_completed;
            })->count();

            // Selected employee info if single user filtered
            $userId = $request->query('user_id') ?: $request->query('employee_id');
            $selectedUser = null;
            if ($userId) {
                $userModel = User::with('departmentRelation:id,name')->find($userId);
                if ($userModel) {
                    $selectedUser = [
                        'id' => $userModel->id,
                        'name' => $userModel->name,
                        'department' => $userModel->departmentRelation?->name ?? $userModel->department ?? '—',
                    ];
                }
            }

            $userIds = $request->query('user_ids');
            $selectedUserCount = null;
            if ($userIds) {
                $ids = is_array($userIds) ? $userIds : explode(',', $userIds);
                $selectedUserCount = count(array_filter($ids));
            }

            // Format tasks cleanly for export
            $formattedTasks = $tasks->map(function ($t) {
                $dept = $t->user?->departmentRelation?->name ?? $t->user?->department ?? '—';
                $assignerName = $t->assigner?->name ?? ($t->source === 'manager' ? 'Manager' : ($t->source === 'project' ? 'Project' : 'Self'));
                return [
                    'id' => $t->id,
                    'user_id' => $t->user_id,
                    'user_name' => $t->user?->name ?? 'Unknown',
                    'department' => $dept,
                    'title' => $t->title,
                    'description' => $t->description,
                    'task_type' => $t->task_type ? ucfirst(str_replace(['-', '_'], ' ', $t->task_type)) : 'General',
                    'priority' => ucfirst($t->priority ?? 'medium'),
                    'status' => $t->status,
                    'is_completed' => (bool)$t->is_completed,
                    'due_date' => $t->due_date ? Carbon::parse($t->due_date)->format('Y-m-d') : null,
                    'completed_at' => $t->completed_at ? Carbon::parse($t->completed_at)->format('Y-m-d H:i') : null,
                    'created_at' => $t->created_at ? Carbon::parse($t->created_at)->format('Y-m-d') : null,
                    'assigned_by_name' => $assignerName,
                    'source' => $t->source,
                ];
            });

            return response()->json([
                'success' => true,
                'data' => [
                    'total' => $total,
                    'summary' => [
                        'total' => $total,
                        'completed' => $completed,
                        'in_progress' => $inProgress,
                        'pending' => $pending,
                        'overdue' => $overdue,
                        'blocked' => $blocked,
                    ],
                    'employee' => $selectedUser,
                    'selected_user_count' => $selectedUserCount,
                    'tasks' => $formattedTasks,
                    'filters' => [
                        'user_id' => $userId,
                        'user_ids' => $userIds,
                        'team' => $request->query('team'),
                        'project' => $request->query('project'),
                        'status' => $request->query('status'),
                        'priority' => $request->query('priority'),
                        'date_from' => $request->query('date_from'),
                        'date_to' => $request->query('date_to'),
                        'locked' => $request->query('locked'),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to export daily tasks report',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
