<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\MonthlyStaffReport;
use App\Models\ProdTask;
use App\Models\ProdDeliverable;
use App\Models\AttendanceRecord;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class MonthlyStaffReportController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        $query = MonthlyStaffReport::with(['user:id,name,avatar', 'department:id,name', 'manager:id,name']);

        if ($user->hasPermission('reports.team.view')) {
            if ($request->filled('user_id'))       $query->where('user_id', $request->user_id);
            if ($request->filled('department_id')) $query->where('department_id', $request->department_id);
        } else {
            $query->where('user_id', $user->id);
        }

        if ($request->filled('year'))   $query->where('year', $request->year);
        if ($request->filled('month'))  $query->where('month', $request->month);
        if ($request->filled('status')) $query->where('status', $request->status);

        $reports = $query->orderBy('year', 'desc')->orderBy('month', 'desc')->paginate(20);
        return response()->json(['success' => true, 'data' => $reports]);
    }

    public function generate(Request $request)
    {
        $user = Auth::user();
        $targetUserId = $request->input('user_id', $user->id);

        if ($targetUserId != $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        $existing = MonthlyStaffReport::where('user_id', $targetUserId)
            ->where('month', $month)->where('year', $year)->first();

        if ($existing && $existing->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'This report is locked.'], 422);
        }

        $targetUser = User::with('departmentRelation')->findOrFail($targetUserId);

        // ── Auto KPIs ────────────────────────────────────────────────────
        $assignedTasks = ProdTask::where(function ($q) use ($targetUserId) {
            $q->where('assignee_id', $targetUserId)
              ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
        })->where(function ($q) use ($periodStart, $periodEnd) {
            $q->whereBetween('due_date', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
        })->count();

        $completedTasks = ProdTask::where(function ($q) use ($targetUserId) {
            $q->where('assignee_id', $targetUserId)
              ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
        })->whereIn('status', ['done', 'completed'])
          ->where(function ($q) use ($periodStart, $periodEnd) {
              $q->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
                ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
          })->count();

        $overdueTasks = ProdTask::where(function ($q) use ($targetUserId) {
            $q->where('assignee_id', $targetUserId)
              ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
        })->whereNotIn('status', ['done', 'completed', 'cancelled'])
          ->whereNotNull('due_date')
          ->where('due_date', '<', Carbon::now()->toDateString())
          ->count();

        $completedOnTime = ProdTask::where(function ($q) use ($targetUserId) {
            $q->where('assignee_id', $targetUserId)
              ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
        })->whereIn('status', ['done', 'completed'])
          ->where(function ($q) use ($periodStart, $periodEnd) {
              $q->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
                ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
          })
          ->where(function ($q) {
              $q->whereNull('due_date')
                ->orWhereRaw('COALESCE(completed_at, updated_at) <= DATE_ADD(due_date, INTERVAL 1 DAY)');
          })
          ->count();

        $timeLogged = DB::table('prod_time_logs')
            ->where('user_id', $targetUserId)
            ->whereBetween('logged_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->sum('minutes');

        $workingDays = $this->countWorkingDays($periodStart, $periodEnd);

        $attendanceDays = AttendanceRecord::where('user_id', $targetUserId)
            ->where(function ($q) use ($periodStart, $periodEnd) {
                $q->whereBetween('date', [$periodStart->toDateString(), $periodEnd->toDateString()])
                  ->orWhereBetween('check_in_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
            })
            ->where(function ($q) {
                $q->whereNotNull('check_in_at')
                  ->orWhereIn('status', ['present', 'late', 'on_time', 'on-time', 'overtime', 'half_day', 'half-day'])
                  ->orWhereNotIn('status', ['absent', 'leave']);
            })
            ->count();

        $leaveDays = LeaveRequest::where('user_id', $targetUserId)
            ->where('status', 'approved')
            ->where('start_date', '<=', $periodEnd->toDateString())
            ->where('end_date', '>=', $periodStart->toDateString())
            ->sum('days');

        $deliverablesTouched = ProdDeliverable::where(function ($q) use ($targetUserId) {
            $q->where('assigned_to', $targetUserId)
              ->orWhereHas('tasks', function ($tq) use ($targetUserId) {
                  $tq->where('assignee_id', $targetUserId)
                     ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
              });
        })->where(function ($q) use ($periodStart, $periodEnd) {
            $q->whereBetween('due_date', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
        })->distinct()->count();

        $kpi = [
            'assigned_tasks'     => $assignedTasks,
            'completed_tasks'    => $completedTasks,
            'completion_rate'    => $assignedTasks > 0 ? round(($completedTasks / $assignedTasks) * 100, 1) : 0,
            'on_time_rate'       => $completedTasks > 0 ? round(($completedOnTime / $completedTasks) * 100, 1) : 0,
            'overdue_tasks'      => $overdueTasks,
            'time_logged_minutes' => (int) $timeLogged,
            'attendance_rate'    => $workingDays > 0 ? round(($attendanceDays / $workingDays) * 100, 1) : 0,
            'attendance_days'    => $attendanceDays,
            'leave_days'         => (int) $leaveDays,
            'deliverables_touched' => $deliverablesTouched,
            'generated_at'       => Carbon::now()->toIso8601String(),
        ];

        $report = MonthlyStaffReport::updateOrCreate(
            ['user_id' => $targetUserId, 'month' => $month, 'year' => $year],
            [
                'department_id'    => $targetUser->department_id,
                'manager_id'       => $targetUser->departmentRelation?->manager_id ?? null,
                'status'           => $existing?->status ?? 'draft',
                'kpi_summary_json' => $kpi,
            ]
        );

        $report->load(['user:id,name,avatar', 'department:id,name']);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function show(string $id)
    {
        $user = Auth::user();
        $report = MonthlyStaffReport::with([
            'user:id,name,avatar', 'department:id,name', 'manager:id,name',
            'reviewer:id,name', 'approver:id,name',
        ])->findOrFail($id);

        if ($report->user_id !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function update(Request $request, string $id)
    {
        $user = Auth::user();
        $report = MonthlyStaffReport::findOrFail($id);

        if ($report->user_id !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }
        if ($report->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'Report is locked.'], 422);
        }

        $data = $request->validate([
            'what_happened'      => 'nullable|string',
            'what_went_well'     => 'nullable|string',
            'what_went_wrong'    => 'nullable|string',
            'why_it_went_wrong'  => 'nullable|string',
            'improvement_action' => 'nullable|string',
            'learning_growth'    => 'nullable|string',
            'self_evaluation'    => 'nullable|string',
            'manager_evaluation' => 'nullable|string',
            'next_month_target'  => 'nullable|string',
            'key_achievements'   => 'nullable|string',
            'challenges_faced'   => 'nullable|string',
            'learning_notes'     => 'nullable|string',
            'support_request'    => 'nullable|string',
            'next_month_goals'   => 'nullable|string',
            'risk_level'         => 'nullable|in:low,medium,high,critical',
        ]);

        $payload = [
            'what_happened'      => $data['what_happened'] ?? null,
            'what_went_well'     => $data['what_went_well'] ?? $data['key_achievements'] ?? null,
            'what_went_wrong'    => $data['what_went_wrong'] ?? $data['challenges_faced'] ?? null,
            'why_it_went_wrong'  => $data['why_it_went_wrong'] ?? null,
            'improvement_action' => $data['improvement_action'] ?? $data['support_request'] ?? null,
            'learning_growth'    => $data['learning_growth'] ?? $data['learning_notes'] ?? null,
            'self_evaluation'    => $data['self_evaluation'] ?? null,
            'manager_evaluation' => $data['manager_evaluation'] ?? null,
            'next_month_target'  => $data['next_month_target'] ?? $data['next_month_goals'] ?? null,
            'risk_level'         => $data['risk_level'] ?? null,
        ];

        $report->update($payload);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function submit(string $id)
    {
        $user   = Auth::user();
        $report = MonthlyStaffReport::findOrFail($id);

        if ($report->user_id !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }
        if (!in_array($report->status, ['draft', 'rejected'])) {
            return response()->json(['success' => false, 'message' => 'Cannot submit.'], 422);
        }

        $report->update(['status' => 'submitted', 'submitted_at' => now()]);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function approve(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $data  = $request->validate(['manager_evaluation' => 'nullable|string', 'score' => 'nullable|numeric|min:0|max:100']);
        $report = MonthlyStaffReport::findOrFail($id);

        $grade = $this->calculateGrade($data['score'] ?? null);
        $report->update(array_merge($data, [
            'grade'       => $grade,
            'status'      => 'approved',
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'approved_by' => $user->id,
            'approved_at' => now(),
        ]));

        return response()->json(['success' => true, 'data' => $report]);
    }

    /**
     * Manager rejects / sends back a report.
     */
    public function reject(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $data = $request->validate(['rejection_reason' => 'nullable|string']);
        $report = MonthlyStaffReport::findOrFail($id);

        $report->update([
            'status'           => 'rejected',
            'reviewed_by'      => $user->id,
            'reviewed_at'      => now(),
            'rejection_reason' => $data['rejection_reason'] ?? null,
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function teamSummary(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        $usersQuery = User::with('departmentRelation:id,name')
            ->where('is_active', true)
            ->select('id', 'name', 'avatar', 'department_id');

        if ($request->filled('user_id')) {
            $usersQuery->where('id', $request->user_id);
        }

        $users  = $usersQuery->orderBy('name')->get();
        $result = $users->map(fn($staff) => $this->buildUserTaskData($staff, $periodStart, $periodEnd));

        return response()->json([
            'success' => true,
            'data'    => $result,
            'meta'    => [
                'month'        => $month,
                'year'         => $year,
                'period_start' => $periodStart->toDateString(),
                'period_end'   => $periodEnd->toDateString(),
            ],
        ]);
    }

    private function buildUserTaskData($staff, Carbon $start, Carbon $end): array
    {
        $tasks = ProdTask::where('assignee_id', $staff->id)
            ->where(function ($q) use ($start, $end) {
                $q->whereBetween('due_date', [$start->toDateString(), $end->toDateString()])
                  ->orWhereBetween('completed_at', [$start->startOfDay(), $end->endOfDay()]);
            })
            ->with([
                'deliverable:id,name,crm_contract_id',
                'deliverable.contract:id,title',
                'subtasks:id,prod_task_id,title,completed',
            ])
            ->select(['id', 'task_code', 'title', 'status', 'priority', 'due_date', 'completed_at', 'updated_at',
                      'estimated_minutes', 'prod_deliverable_id', 'crm_contract_id'])
            ->get();

        $completedTasks = $tasks->filter(fn($t) => in_array($t->status, ['done', 'completed']));
        $subtasksDone   = $tasks->sum(fn($t) => $t->subtasks->where('completed', true)->count());
        $subtasksTotal  = $tasks->sum(fn($t) => $t->subtasks->count());

        $projects = $tasks
            ->filter(fn($t) => $t->deliverable?->contract?->title)
            ->map(fn($t) => $t->deliverable->contract->title)
            ->unique()->values();

        $deliverables = $tasks
            ->filter(fn($t) => $t->deliverable?->name)
            ->map(fn($t) => $t->deliverable->name)
            ->unique()->values();

        $completionRate = $tasks->count() > 0
            ? round(($completedTasks->count() / $tasks->count()) * 100, 1)
            : 0;

        return [
            'user' => [
                'id'         => $staff->id,
                'name'       => $staff->name,
                'avatar'     => $staff->avatar,
                'department' => $staff->departmentRelation?->name,
            ],
            'summary' => [
                'assigned'           => $tasks->count(),
                'completed'          => $completedTasks->count(),
                'completion_rate'    => $completionRate,
                'subtasks_done'      => $subtasksDone,
                'subtasks_total'     => $subtasksTotal,
                'projects_count'     => $projects->count(),
                'deliverables_count' => $deliverables->count(),
                'projects'           => $projects,
                'deliverables'       => $deliverables,
            ],
            'tasks' => $tasks->map(function ($t) {
                $isCompleted = in_array($t->status, ['done', 'completed']);
                $completedAt = $t->completed_at ?? ($isCompleted ? $t->updated_at : null);
                $isOnTime    = null;
                if ($isCompleted && $completedAt && $t->due_date) {
                    $isOnTime = $completedAt->lte(
                        Carbon::parse($t->due_date)->endOfDay()->addDay()
                    );
                }
                $taskCode = $t->task_code ?: ('TASK-' . str_pad((string) $t->id, 6, '0', STR_PAD_LEFT));
                return [
                    'id'             => $t->id,
                    'task_code'      => $taskCode,
                    'formatted_id'   => $taskCode,
                    'title'          => $t->title,
                    'status'         => $t->status,
                    'priority'       => $t->priority,
                    'due_date'       => $t->due_date?->format('Y-m-d'),
                    'completed_at'   => $completedAt?->format('Y-m-d'),
                    'deliverable'    => $t->deliverable?->name,
                    'project'        => $t->deliverable?->contract?->title,
                    'subtasks_done'  => $t->subtasks->where('completed', true)->count(),
                    'subtasks_total' => $t->subtasks->count(),
                    'subtasks'       => $t->subtasks->map(fn($s) => [
                        'id'        => $s->id,
                        'title'     => $s->title,
                        'completed' => (bool) $s->completed,
                    ])->values(),
                    'is_completed'   => $isCompleted,
                    'is_on_time'     => $isOnTime,
                ];
            })->values(),
        ];
    }

    public function staffTasks(Request $request)
    {
        $user = Auth::user();
        $targetUserId = (int) $request->input('user_id', $user->id);

        if ($targetUserId !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        // Fetch tasks
        $tasksQuery = ProdTask::where(function ($q) use ($targetUserId) {
            $q->where('assignee_id', $targetUserId)
              ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
        })->where(function ($q) use ($periodStart, $periodEnd) {
            $q->whereBetween('due_date', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
        })
        ->with([
            'deliverable:id,name,crm_contract_id,type,status,due_date,completed_at',
            'deliverable.contract:id,title',
            'contract:id,title',
            'subtasks:id,prod_task_id,title,completed'
        ])
        ->select(['id', 'task_code', 'title', 'status', 'priority', 'due_date', 'completed_at', 'updated_at',
                  'estimated_minutes', 'prod_deliverable_id', 'crm_contract_id', 'type'])
        ->orderByRaw("FIELD(status, 'done', 'completed', 'in_progress', 'todo', 'cancelled')")
        ->orderBy('due_date')
        ->get();

        $timeLogsMap = DB::table('prod_time_logs')
            ->where('user_id', $targetUserId)
            ->whereIn('prod_task_id', $tasksQuery->pluck('id'))
            ->select('prod_task_id', DB::raw('SUM(minutes) as total_mins'))
            ->groupBy('prod_task_id')
            ->pluck('total_mins', 'prod_task_id');

        $formattedTasks = $tasksQuery->map(function ($task) use ($timeLogsMap) {
            $isCompleted = in_array($task->status, ['done', 'completed']);
            $completedAt = $task->completed_at ?? ($isCompleted ? $task->updated_at : null);
            $isOnTime = null;
            if ($isCompleted) {
                if (!$task->due_date) {
                    $isOnTime = true;
                } else if ($completedAt) {
                    $isOnTime = $completedAt->lte(
                        Carbon::parse($task->due_date)->endOfDay()->addDay()
                    );
                }
            }
            $taskCode = $task->task_code ?: ('TASK-' . str_pad((string) $task->id, 6, '0', STR_PAD_LEFT));
            return [
                'id'               => $task->id,
                'task_code'        => $taskCode,
                'formatted_id'     => $taskCode,
                'title'            => $task->title,
                'status'           => $task->status,
                'type'             => $task->type,
                'priority'         => $task->priority,
                'due_date'         => $task->due_date?->format('Y-m-d'),
                'completed_at'     => $completedAt?->format('Y-m-d'),
                'estimated_minutes'=> $task->estimated_minutes,
                'logged_minutes'   => (int) ($timeLogsMap[$task->id] ?? 0),
                'is_on_time'       => $isOnTime,
                'deliverable_id'   => $task->prod_deliverable_id,
                'deliverable_title'=> $task->deliverable?->name,
                'contract_title'   => $task->deliverable?->contract?->title ?? $task->contract?->title,
                'subtasks_done'    => $task->subtasks->where('completed', true)->count(),
                'subtasks_total'   => $task->subtasks->count(),
            ];
        });

        // Fetch deliverables
        $deliverablesQuery = ProdDeliverable::where(function ($q) use ($targetUserId) {
            $q->where('assigned_to', $targetUserId)
              ->orWhereHas('tasks', function ($tq) use ($targetUserId) {
                  $tq->where('assignee_id', $targetUserId)
                     ->orWhereHas('assignees', fn($sq) => $sq->where('users.id', $targetUserId));
              });
        })->where(function ($q) use ($periodStart, $periodEnd) {
            $q->whereBetween('due_date', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
              ->orWhereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()]);
        })
        ->with(['contract:id,title', 'tasks:id,prod_deliverable_id,status,title'])
        ->get();

        $formattedDeliverables = $deliverablesQuery->map(function ($del) {
            $totalTasks = $del->tasks->count();
            $completedTasks = $del->tasks->filter(fn($t) => in_array($t->status, ['done', 'completed']))->count();
            return [
                'id'             => $del->id,
                'name'           => $del->name,
                'status'         => $del->status,
                'type'           => $del->type,
                'due_date'       => $del->due_date?->format('Y-m-d'),
                'completed_at'   => $del->completed_at?->format('Y-m-d'),
                'contract_title' => $del->contract?->title,
                'total_tasks'    => $totalTasks,
                'completed_tasks'=> $completedTasks,
            ];
        });

        $targetUser = User::find($targetUserId);

        return response()->json([
            'success'      => true,
            'user'         => [
                'id'     => $targetUser?->id,
                'name'   => $targetUser?->name,
                'avatar' => $targetUser?->avatar,
            ],
            'data'         => $formattedTasks,
            'deliverables' => $formattedDeliverables,
        ]);
    }

    private function countWorkingDays(Carbon $start, Carbon $end): int
    {
        $days = 0;
        $current = $start->copy();
        while ($current->lte($end)) {
            if (!$current->isWeekend()) $days++;
            $current->addDay();
        }
        return $days;
    }

    private function calculateGrade(?float $score): ?string
    {
        if ($score === null) return null;
        if ($score >= 90) return 'Excellent';
        if ($score >= 80) return 'Strong';
        if ($score >= 70) return 'Good';
        if ($score >= 60) return 'Needs Improvement';
        return 'At Risk';
    }
}
