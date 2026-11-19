<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\ProdTask;
use App\Models\ProdSubtask;
use App\Models\Department;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class TaskReportController extends Controller
{
    /**
     * Build the filtered query for standalone personal/manager tasks.
     */
    protected function buildStandaloneTasksQuery(Request $request, ?array $targetUserIds)
    {
        $team = $request->query('team');
        $project = $request->query('project');
        $status = $request->query('status');
        $priority = $request->query('priority');
        $locked = $request->query('locked'); // manual | locked | all
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        return Task::with([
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
        ->when(!empty($targetUserIds), function ($q) use ($targetUserIds) {
            $q->whereIn('user_id', $targetUserIds);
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
    }

    /**
     * Build the filtered query for deliverable production tasks (ProdTask).
     */
    protected function buildDeliverableTasksQuery(Request $request, ?array $targetUserIds)
    {
        $team = $request->query('team');
        $project = $request->query('project');
        $status = $request->query('status');
        $priority = $request->query('priority');
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $query = ProdTask::with([
            'deliverable.contract',
            'contract',
            'assignee:id,name,department,department_id,employee_id',
            'assignee.departmentRelation:id,name',
            'assignees:id,name,department,department_id,employee_id',
            'assignees.departmentRelation:id,name',
            'assignedBy:id,name'
        ]);

        if (!empty($targetUserIds)) {
            $query->where(function ($q) use ($targetUserIds) {
                $q->whereIn('assignee_id', $targetUserIds)
                  ->orWhereHas('assignees', fn($aq) => $aq->whereIn('users.id', $targetUserIds));
            });
        }

        if ($team) {
            $query->where(function ($sub) use ($team) {
                $sub->whereHas('assignee', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                })->orWhereHas('assignees', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                });
            });
        }

        if ($project) {
            $query->where(function ($sub) use ($project) {
                $sub->whereHas('deliverable.contract', function ($cq) use ($project) {
                    $cq->where('client_name', $project)->orWhere('title', $project);
                })->orWhereHas('contract', function ($cq) use ($project) {
                    $cq->where('client_name', $project)->orWhere('title', $project);
                })->orWhereHas('deliverable', function ($dq) use ($project) {
                    $dq->where('name', $project);
                });
            });
        }

        if ($status && $status !== 'all') {
            if ($status === 'completed') {
                $query->whereIn('status', ['done', 'completed']);
            } elseif ($status === 'in-progress') {
                $query->whereIn('status', ['in_progress', 'review']);
            } elseif ($status === 'pending') {
                $query->whereIn('status', ['todo', 'pending', 'new']);
            } elseif ($status === 'cancelled') {
                $query->where('status', 'cancelled');
            } elseif ($status === 'blocked') {
                $query->where(fn($q) => $q->where('blocked_flag', 1)->orWhere('status', 'blocked'));
            }
        }

        if ($priority && $priority !== 'all') {
            $query->where('priority', $priority);
        }

        if ($dateFrom || $dateTo) {
            $query->where(function ($dateQ) use ($dateFrom, $dateTo) {
                $dateQ->where(function ($dq) use ($dateFrom, $dateTo) {
                    $dq->whereNotNull('due_date');
                    if ($dateFrom) $dq->whereDate('due_date', '>=', $dateFrom);
                    if ($dateTo) $dq->whereDate('due_date', '<=', $dateTo);
                })->orWhere(function ($dq) use ($dateFrom, $dateTo) {
                    $dq->whereNull('due_date')
                       ->whereHas('deliverable', function ($delQ) use ($dateFrom, $dateTo) {
                           if ($dateFrom) $delQ->whereDate('due_date', '>=', $dateFrom);
                           if ($dateTo) $delQ->whereDate('due_date', '<=', $dateTo);
                       });
                });
            });
        }

        return $query;
    }

    /**
     * Build the filtered query for deliverable checklist items (ProdSubtask).
     */
    protected function buildDeliverableChecklistsQuery(Request $request, ?array $targetUserIds)
    {
        $team = $request->query('team');
        $project = $request->query('project');
        $status = $request->query('status');
        $priority = $request->query('priority');
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $query = ProdSubtask::with([
            'task.deliverable.contract',
            'task.contract',
            'completedBy:id,name,department,department_id,employee_id',
            'completedBy.departmentRelation:id,name',
            'assignee:id,name,department,department_id,employee_id',
            'assignee.departmentRelation:id,name',
            'task.assignee:id,name,department,department_id,employee_id',
            'task.assignee.departmentRelation:id,name',
            'task.assignees:id,name,department,department_id,employee_id',
            'task.assignees.departmentRelation:id,name',
            'task.assignedBy:id,name'
        ]);

        if (!empty($targetUserIds)) {
            $query->where(function ($q) use ($targetUserIds) {
                $q->whereIn('completed_by', $targetUserIds)
                  ->orWhereIn('assignee_id', $targetUserIds)
                  ->orWhere(function ($subQ) use ($targetUserIds) {
                      $subQ->whereNull('completed_by')
                           ->whereNull('assignee_id')
                           ->whereHas('task', function ($tq) use ($targetUserIds) {
                               $tq->whereIn('assignee_id', $targetUserIds)
                                  ->orWhereHas('assignees', fn($aq) => $aq->whereIn('users.id', $targetUserIds));
                           });
                  });
            });
        }

        if ($team) {
            $query->where(function ($sub) use ($team) {
                $sub->whereHas('completedBy', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                })->orWhereHas('assignee', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                })->orWhereHas('task.assignee', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                })->orWhereHas('task.assignees', function ($uq) use ($team) {
                    $uq->where('department_id', $team)->orWhere('department', $team);
                });
            });
        }

        if ($project) {
            $query->whereHas('task', function ($tq) use ($project) {
                $tq->where(function ($sub) use ($project) {
                    $sub->whereHas('deliverable.contract', function ($cq) use ($project) {
                        $cq->where('client_name', $project)->orWhere('title', $project);
                    })->orWhereHas('contract', function ($cq) use ($project) {
                        $cq->where('client_name', $project)->orWhere('title', $project);
                    })->orWhereHas('deliverable', function ($dq) use ($project) {
                        $dq->where('name', $project);
                    });
                });
            });
        }

        if ($status && $status !== 'all') {
            if ($status === 'completed') {
                $query->where('completed', 1);
            } elseif ($status === 'in-progress') {
                $query->where('completed', 0)
                      ->whereHas('task', fn($tq) => $tq->whereIn('status', ['in_progress', 'review']));
            } elseif ($status === 'pending') {
                $query->where('completed', 0)
                      ->whereHas('task', fn($tq) => $tq->whereNotIn('status', ['in_progress', 'review', 'cancelled']));
            } elseif ($status === 'cancelled') {
                $query->where('completed', 0)
                      ->whereHas('task', fn($tq) => $tq->where('status', 'cancelled'));
            } elseif ($status === 'blocked') {
                $query->where('completed', 0)
                      ->whereHas('task', fn($tq) => $tq->where('blocked_flag', 1)->orWhere('status', 'blocked'));
            }
        }

        if ($priority && $priority !== 'all') {
            $query->whereHas('task', fn($tq) => $tq->where('priority', $priority));
        }

        if ($dateFrom || $dateTo) {
            $query->where(function ($subDateQ) use ($dateFrom, $dateTo) {
                $subDateQ->where(function ($cq) use ($dateFrom, $dateTo) {
                    $cq->where('completed', 1);
                    if ($dateFrom) $cq->whereDate(DB::raw('COALESCE(completed_at, updated_at)'), '>=', $dateFrom);
                    if ($dateTo) $cq->whereDate(DB::raw('COALESCE(completed_at, updated_at)'), '<=', $dateTo);
                })->orWhere(function ($uq) use ($dateFrom, $dateTo) {
                    $uq->where('completed', 0);
                    $uq->where(function ($dueQ) use ($dateFrom, $dateTo) {
                        $dueQ->whereHas('task', function ($tq) use ($dateFrom, $dateTo) {
                            $tq->whereNotNull('due_date');
                            if ($dateFrom) $tq->whereDate('due_date', '>=', $dateFrom);
                            if ($dateTo) $tq->whereDate('due_date', '<=', $dateTo);
                        })->orWhere(function ($fallbackQ) use ($dateFrom, $dateTo) {
                            $fallbackQ->whereHas('task', fn($tq) => $tq->whereNull('due_date'))
                                      ->whereHas('task.deliverable', function ($delQ) use ($dateFrom, $dateTo) {
                                          if ($dateFrom) $delQ->whereDate('due_date', '>=', $dateFrom);
                                          if ($dateTo) $delQ->whereDate('due_date', '<=', $dateTo);
                                      });
                        });
                    });
                });
            });
        }

        return $query;
    }

    /**
     * Get unified collection of daily to-dos combining:
     * 1. Standalone Tasks (Task model)
     * 2. Deliverable Tasks (ProdTask model)
     * 3. Deliverable Checklist Items (ProdSubtask model)
     */
    protected function getUnifiedDailyTasks(Request $request, bool $applyUserFilter = true): \Illuminate\Support\Collection
    {
        $userId = $request->query('user_id') ?: $request->query('employee_id');
        $userIds = $request->query('user_ids');
        $locked = $request->query('locked'); // manual | locked | all

        $targetUserIds = null;
        if ($applyUserFilter) {
            if ($userId) {
                $targetUserIds = [(int)$userId];
            } elseif ($userIds) {
                $ids = is_array($userIds) ? $userIds : explode(',', $userIds);
                $targetUserIds = array_map('intval', array_filter($ids));
            }
        }

        // 1. Standalone tasks
        $tasksCollection = collect();
        if ($locked !== 'locked') {
            $tasksQuery = $this->buildStandaloneTasksQuery($request, $targetUserIds);
            $tasksCollection = $tasksQuery->get()->map(function ($t) {
                $dept = $t->user?->departmentRelation?->name ?? $t->user?->department ?? '—';
                return (object)[
                    'id' => $t->id,
                    'task_code' => 'TASK-' . str_pad((string)$t->id, 6, '0', STR_PAD_LEFT),
                    'user_id' => $t->user_id,
                    'user' => [
                        'id' => $t->user?->id ?? $t->user_id,
                        'name' => $t->user?->name ?? 'Unknown',
                        'department' => $dept,
                        'department_id' => $t->user?->department_id,
                    ],
                    'assigned_by' => $t->assigned_by,
                    'assigner' => $t->assigner ? ['id' => $t->assigner->id, 'name' => $t->assigner->name] : null,
                    'assigned_by_name' => $t->assigner?->name ?? ($t->source === 'manager' ? 'Manager' : ($t->source === 'project' ? 'Project' : 'Self')),
                    'title' => $t->title,
                    'description' => $t->description,
                    'project' => $t->project,
                    'project_id' => $t->project_id,
                    'task_type' => $t->task_type ? ucfirst(str_replace(['-', '_'], ' ', $t->task_type)) : 'General',
                    'priority' => $t->priority ?? 'medium',
                    'status' => $t->status,
                    'due_date' => $t->due_date ? Carbon::parse($t->due_date)->format('Y-m-d') : null,
                    'due_time' => $t->due_time,
                    'is_completed' => (bool)$t->is_completed,
                    'completed_at' => $t->completed_at ? Carbon::parse($t->completed_at)->toDateTimeString() : null,
                    'created_at' => $t->created_at ? Carbon::parse($t->created_at)->toDateTimeString() : null,
                    'source' => $t->source ?: 'manual',
                ];
            });
        }

        // 2. Deliverable Tasks
        $prodTasksCollection = collect();
        $prodTasksQuery = $this->buildDeliverableTasksQuery($request, $targetUserIds);
            $prodTasksCollection = $prodTasksQuery->get()->map(function ($pt) use ($targetUserIds) {
                $user = null;
                if (!empty($targetUserIds)) {
                    $primaryId = $targetUserIds[0];
                    if ($pt->assignee_id === $primaryId) {
                        $user = $pt->assignee;
                    } else {
                        $user = $pt->assignees->firstWhere('id', $primaryId);
                    }
                }
                if (!$user) {
                    $user = $pt->assignee ?? $pt->assignees->first();
                }

                $dept = $user?->departmentRelation?->name ?? $user?->department ?? '—';
                $client = $pt->deliverable?->contract?->client_name ?: ($pt->contract?->client_name ?: ($pt->deliverable?->name ?: 'Production'));

                $status = 'pending';
                if ($pt->blocked_flag) {
                    $status = 'blocked';
                } elseif (in_array($pt->status, ['done', 'completed'])) {
                    $status = 'completed';
                } elseif (in_array($pt->status, ['in_progress', 'review'])) {
                    $status = 'in-progress';
                } elseif ($pt->status === 'cancelled') {
                    $status = 'cancelled';
                }

                $dueDate = $pt->due_date ? Carbon::parse($pt->due_date)->format('Y-m-d') : ($pt->deliverable?->due_date ? Carbon::parse($pt->deliverable->due_date)->format('Y-m-d') : null);

                return (object)[
                    'id' => 'pt-' . $pt->id,
                    'task_code' => $pt->task_code ?: ('TASK-' . str_pad((string)$pt->id, 6, '0', STR_PAD_LEFT)),
                    'user_id' => $user?->id ?? 0,
                    'user' => [
                        'id' => $user?->id ?? 0,
                        'name' => $user?->name ?? 'Unassigned',
                        'department' => $dept,
                        'department_id' => $user?->department_id,
                    ],
                    'assigned_by' => $pt->assigned_by,
                    'assigner' => $pt->assignedBy ? ['id' => $pt->assignedBy->id, 'name' => $pt->assignedBy->name] : null,
                    'assigned_by_name' => $pt->assignedBy?->name ?? 'System',
                    'title' => $pt->title,
                    'description' => $pt->description,
                    'project' => $client,
                    'project_id' => $pt->crm_contract_id ?: $pt->deliverable?->crm_contract_id,
                    'task_type' => 'Deliverable Task',
                    'priority' => $pt->priority ?? 'medium',
                    'status' => $status,
                    'due_date' => $dueDate,
                    'due_time' => null,
                    'is_completed' => in_array($status, ['completed']),
                    'completed_at' => $pt->completed_at ? Carbon::parse($pt->completed_at)->toDateTimeString() : null,
                    'created_at' => $pt->created_at ? Carbon::parse($pt->created_at)->toDateTimeString() : null,
                    'source' => 'deliverable',
                ];
            });

            // 3. Deliverable Checklist Items
            $subtasksQuery = $this->buildDeliverableChecklistsQuery($request, $targetUserIds);
            $subtasksCollection = $subtasksQuery->get()->map(function ($st) use ($targetUserIds) {
                $user = null;
                if (!empty($targetUserIds)) {
                    $primaryId = $targetUserIds[0];
                    if ($st->completed && $st->completed_by === $primaryId) {
                        $user = $st->completedBy;
                    } elseif ($st->assignee_id === $primaryId) {
                        $user = $st->assignee;
                    } elseif ($st->task?->assignee_id === $primaryId) {
                        $user = $st->task?->assignee;
                    } elseif ($st->task?->assignees && $st->task->assignees->firstWhere('id', $primaryId)) {
                        $user = $st->task->assignees->firstWhere('id', $primaryId);
                    }
                }

                if (!$user) {
                    $user = $st->completed
                        ? ($st->completedBy ?? $st->assignee ?? $st->task?->assignee ?? $st->task?->assignees?->first())
                        : ($st->assignee ?? $st->task?->assignee ?? $st->task?->assignees?->first() ?? $st->completedBy);
                }

                $dept = $user?->departmentRelation?->name ?? $user?->department ?? '—';
                $client = $st->task?->deliverable?->contract?->client_name ?: ($st->task?->contract?->client_name ?: ($st->task?->deliverable?->name ?: 'Production'));

                $status = 'pending';
                if ($st->completed) {
                    $status = 'completed';
                } elseif (in_array($st->task?->status, ['in_progress', 'review'])) {
                    $status = 'in-progress';
                } elseif ($st->task?->status === 'cancelled') {
                    $status = 'cancelled';
                } elseif ($st->task?->blocked_flag || $st->task?->status === 'blocked') {
                    $status = 'blocked';
                }

                $delName = $st->task?->deliverable?->name ?? $st->task?->title;
                $title = "[Checklist] " . $st->title . ($delName ? " ({$delName})" : "");

                $dueDate = null;
                if ($st->completed && $st->completed_at) {
                    $dueDate = Carbon::parse($st->completed_at)->format('Y-m-d');
                } elseif ($st->task?->due_date) {
                    $dueDate = Carbon::parse($st->task->due_date)->format('Y-m-d');
                } elseif ($st->task?->deliverable?->due_date) {
                    $dueDate = Carbon::parse($st->task->deliverable->due_date)->format('Y-m-d');
                }

                return (object)[
                    'id' => 'chk-' . $st->id,
                    'task_code' => 'CHK-' . str_pad((string)$st->id, 6, '0', STR_PAD_LEFT),
                    'user_id' => $user?->id ?? 0,
                    'user' => [
                        'id' => $user?->id ?? 0,
                        'name' => $user?->name ?? 'Unassigned',
                        'department' => $dept,
                        'department_id' => $user?->department_id,
                    ],
                    'assigned_by' => $st->task?->assigned_by,
                    'assigner' => $st->task?->assignedBy ? ['id' => $st->task->assignedBy->id, 'name' => $st->task->assignedBy->name] : null,
                    'assigned_by_name' => $st->task?->assignedBy?->name ?? 'System',
                    'title' => $title,
                    'description' => null,
                    'project' => $client,
                    'project_id' => $st->task?->crm_contract_id ?: $st->task?->deliverable?->crm_contract_id,
                    'task_type' => 'Checklist',
                    'priority' => $st->task?->priority ?? 'medium',
                    'status' => $status,
                    'due_date' => $dueDate,
                    'due_time' => null,
                    'is_completed' => (bool)$st->completed,
                    'completed_at' => $st->completed_at ? Carbon::parse($st->completed_at)->toDateTimeString() : null,
                    'created_at' => $st->created_at ? Carbon::parse($st->created_at)->toDateTimeString() : null,
                    'source' => 'checklist',
                ];
            });

        // Merge all sources and sort ascending by due date then id
        return $tasksCollection
            ->concat($prodTasksCollection)
            ->concat($subtasksCollection)
            ->sort(function ($a, $b) {
                $dateA = $a->due_date ?? '9999-99-99';
                $dateB = $b->due_date ?? '9999-99-99';
                if ($dateA !== $dateB) {
                    return strcmp($dateA, $dateB);
                }
                return strcmp((string)$a->id, (string)$b->id);
            })
            ->values();
    }

    /**
     * Format user statistics for the quick-filter chips and user summaries.
     */
    protected function formatUserStats($tasks)
    {
        $today = Carbon::today();
        return $tasks->groupBy('user_id')->map(function ($items, $userIdKey) use ($today) {
            $first = $items->first();
            $user = is_array($first?->user) ? (object)$first->user : $first?->user;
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
            $tasks = $this->getUnifiedDailyTasks($request, true);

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

            // When a single user is filtered, retrieve stats for all users under active non-user filters so chips remain populated
            if ($userId) {
                $allUsersTasks = $this->getUnifiedDailyTasks($request, false);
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
     * Uses the exact same unified dataset across Standalone, Deliverable Tasks, and Deliverable Checklists.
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

            // Retrieve all matching records across all three sources
            $tasks = $this->getUnifiedDailyTasks($request, true);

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
                $user = is_array($t->user) ? (object)$t->user : $t->user;
                $dept = $user?->department ?? ($user?->departmentRelation?->name ?? '—');
                $userName = $user?->name ?? 'Unknown';

                return [
                    'id' => $t->id,
                    'task_code' => $t->task_code ?? ('TASK-' . str_pad((string)$t->id, 6, '0', STR_PAD_LEFT)),
                    'user_id' => $t->user_id,
                    'user_name' => $userName,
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
                    'assigned_by_name' => $t->assigned_by_name ?? 'Self',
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
