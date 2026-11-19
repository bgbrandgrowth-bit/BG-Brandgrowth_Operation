<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\WeeklyTeamReport;
use App\Models\WeeklyStaffReport;
use App\Models\ProdTask;
use App\Models\Task;
use App\Models\ProdDeliverable;
use App\Models\AttendanceRecord;
use App\Models\LeaveRequest;
use App\Models\User;
use App\Models\Department;
use App\Models\CrmClient;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WeeklyTeamReportController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $query = WeeklyTeamReport::with(['department:id,name', 'manager:id,name']);

        if ($request->filled('department_id') && $request->department_id !== 'all') {
            $query->where('department_id', $request->department_id);
        } elseif (!$user->isAdmin() && !$user->hasRole('director') && $user->department_id) {
            $query->where('department_id', $user->department_id);
        }

        if ($request->filled('week_start')) {
            $query->where('week_start', $request->week_start);
        }
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('year')) {
            $query->whereYear('week_start', $request->year);
        }

        $reports = $query->orderBy('week_start', 'desc')->paginate(20);

        return response()->json(['success' => true, 'data' => $reports]);
    }

    public function generate(Request $request)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $request->validate([
            'department_id' => 'nullable',
            'week_start'    => 'nullable|date',
        ]);

        $rawDeptId = $request->input('department_id');

        if ($rawDeptId === 'all') {
            $deptId = 'all';
        } elseif (is_numeric($rawDeptId) && (int) $rawDeptId > 0) {
            $deptId = (int) $rawDeptId;
        } else {
            // Default to user's department, or Production department (name like %Production%), or first active department
            $deptId = $user->department_id 
                ?: (Department::where('name', 'like', '%Production%')->value('id') 
                ?: (Department::where('is_active', true)->value('id') ?: 6));
        }

        $weekStart = $request->filled('week_start')
            ? Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);
        $weekEnd   = $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        $periodStart = $weekStart->copy()->startOfDay();
        $periodEnd   = $weekEnd->copy()->endOfDay();

        $reportDeptId = ($deptId === 'all') ? (Department::where('name', 'like', '%Production%')->value('id') ?: 6) : $deptId;

        $existing = WeeklyTeamReport::where('department_id', $reportDeptId)
            ->where('week_start', $weekStart->toDateString())
            ->first();

        if ($existing && $existing->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'This report is locked.'], 422);
        }

        // Staff query
        if ($deptId === 'all') {
            $staffMembers = User::select('id', 'name', 'avatar', 'department', 'department_id', 'position')
                ->where(function ($q) {
                    $q->where('is_active', true)->orWhereNull('is_active');
                })
                ->whereHas('roles', fn($q) => $q->whereNotIn('slug', ['client', 'system']))
                ->orderBy('name')
                ->get();
        } else {
            $deptObj = Department::find($deptId);
            $deptName = $deptObj?->name;

            $staffMembers = User::select('id', 'name', 'avatar', 'department', 'department_id', 'position')
                ->where(function ($q) use ($deptId, $deptName) {
                    $q->where('department_id', $deptId);
                    if ($deptName) {
                        $q->orWhere('department', $deptName);
                    }
                })
                ->where(function ($q) {
                    $q->where('is_active', true)->orWhereNull('is_active');
                })
                ->orderBy('name')
                ->get();
        }

        $staffIds = $staffMembers->pluck('id');

        $onLeave = LeaveRequest::whereIn('user_id', $staffIds)
            ->where('status', 'approved')
            ->where('start_date', '<=', $weekEnd->toDateString())
            ->where('end_date', '>=', $weekStart->toDateString())
            ->distinct('user_id')->count('user_id');

        $capacity = [
            'total_staff'     => $staffIds->count(),
            'on_leave'        => $onLeave,
            'available_staff' => $staffIds->count() - $onLeave,
        ];

        $deliverablesQuery = ProdDeliverable::with([
            'assignedTo:id,name,department',
            'tasks' => function ($q) {
                $q->select('id', 'prod_deliverable_id', 'title', 'status', 'assignee_id', 'order_index')
                  ->orderBy('order_index');
            },
            'tasks.assignee:id,name',
            'tasks.assignees:id,name',
            'contract:id,crm_client_id,client_name,service_id,package_id',
            'contract.client:id,company_name',
            'contract.serviceModel:id,name,category',
            'template:id,name,category',
            'service:id,name,category',
            'inboxItems.service:id,name,category',
        ]);

        if ($deptId !== 'all') {
            $deliverablesQuery->where(function ($q) use ($staffIds) {
                $q->whereIn('assigned_to', $staffIds)
                  ->orWhereHas('tasks', fn($tq) => $tq->whereIn('assignee_id', $staffIds)->orWhereHas('assignees', fn($aq) => $aq->whereIn('users.id', $staffIds)));
            });
        }

        // Authoritative Weekly Team Report Rule:
        // DELIVERABLES must be included ONLY when:
        // deliverable.due_date >= weekStart AND deliverable.due_date <= weekEnd
        $wStartStr = $weekStart->toDateString();
        $wEndStr   = $weekEnd->toDateString();

        $deliverablesQuery->where('due_date', '>=', $wStartStr)
            ->where('due_date', '<=', $wEndStr)
            ->orderBy('due_date', 'asc')
            ->orderBy('id', 'asc');

        $rawDeliverables = $deliverablesQuery->get();

        $formattedDeliverables = $rawDeliverables->map(function ($d) use ($periodStart, $periodEnd) {
            $dStatus = strtolower(trim((string) $d->status));

            $isCompletedInWeek = $d->completed_at &&
                                 Carbon::parse($d->completed_at)->between($periodStart, $periodEnd);

            $isPastWeek = Carbon::now()->gt($periodEnd);
            $isPastDueDate = $d->due_date && (
                $isPastWeek
                    ? Carbon::parse($d->due_date)->lte($periodEnd)
                    : Carbon::parse($d->due_date)->lt(Carbon::today())
            );

            $isDone = in_array($dStatus, ['done', 'completed']) || $isCompletedInWeek;
            $isCancelled = $dStatus === 'cancelled';

            $isOverdue = !$isDone && !$isCancelled && ($dStatus === 'overdue' || $isPastDueDate);

            $displayStatus = $dStatus;
            if ($isDone) {
                $displayStatus = 'completed';
            } elseif ($isOverdue) {
                $displayStatus = 'overdue';
            } elseif ($dStatus === 'pending') {
                $displayStatus = 'pending';
            } elseif ($isCancelled) {
                $displayStatus = 'cancelled';
            } else {
                $displayStatus = 'in_progress';
            }

            $daysRemaining = null;
            if ($d->due_date) {
                $daysRemaining = (int) Carbon::now()->startOfDay()->diffInDays(Carbon::parse($d->due_date), false);
            }

            $totalTasks = $d->tasks->count();
            $completedTasksCount = $d->tasks->filter(fn($t) => in_array(strtolower(trim((string)$t->status)), ['done', 'completed']))->count();
            $progressPct = 0;
            if ($displayStatus === 'completed' || in_array($dStatus, ['done', 'completed'])) {
                $progressPct = 100;
            } elseif ($dStatus === 'cancelled') {
                $progressPct = 0;
            } else {
                if ($totalTasks > 0) {
                    $progressPct = (int) round(($completedTasksCount / $totalTasks) * 100);
                } elseif (isset($d->progress_pct) && is_numeric($d->progress_pct)) {
                    $progressPct = (int) $d->progress_pct;
                } else {
                    $progressPct = 0;
                }
            }

            $assigneeName = $d->assignedTo?->name;
            $assigneeId = $d->assigned_to;

            if (!$assigneeName) {
                foreach ($d->tasks as $t) {
                    $taskAssigneeName = null;
                    $taskAssigneeId = null;
                    if ($t->assignee?->name) {
                        $taskAssigneeName = $t->assignee->name;
                        $taskAssigneeId = $t->assignee->id;
                    } elseif ($t->assignees && $t->assignees->isNotEmpty()) {
                        $taskAssigneeName = $t->assignees->first()->name;
                        $taskAssigneeId = $t->assignees->first()->id;
                    }
                    if ($taskAssigneeName) {
                        $assigneeName = $taskAssigneeName;
                        $assigneeId = $taskAssigneeId;
                        break;
                    }
                }
            }

            $cat = $d->resolveCategory();

            return [
                'id'                => $d->id,
                'name'              => $d->name,
                'type'              => $cat,
                'category'          => $cat,
                'raw_type'          => $d->type,
                'crm_client_id'     => $d->contract?->crm_client_id,
                'customer_name'     => $d->contract?->client?->company_name ?? $d->contract?->client_name ?? 'Internal / Others',
                'request_date'      => $d->request_date?->format('Y-m-d'),
                'due_date'          => $d->due_date?->format('Y-m-d'),
                'completed_at'      => $d->completed_at ? Carbon::parse($d->completed_at)->toDateTimeString() : null,
                'status'            => $displayStatus,
                'assigned_to'       => $assigneeId,
                'assigned_staff'    => $assigneeName ?? 'Unassigned',
                'assigned_staff_id' => $assigneeId,
                'days_remaining'    => $daysRemaining,
                'progress_pct'      => $progressPct,
            ];
        })->values()->all();

        // ── Fetch ALL tasks strictly scoped to due_date in the selected week ──
        $wStartStr = $weekStart->toDateString();
        $wEndStr   = $weekEnd->toDateString();

        // 1. Production Tasks (ProdTask)
        $prodTasksQuery = ProdTask::with([
            'assignee:id,name,avatar',
            'assignees:id,name,avatar',
            'deliverable:id,name,crm_contract_id,assigned_to',
            'deliverable.contract:id,crm_client_id,client_name',
            'deliverable.contract.client:id,company_name',
        ]);

        if ($deptId !== 'all') {
            $prodTasksQuery->where(function ($q) use ($staffIds) {
                $q->whereIn('assignee_id', $staffIds)
                  ->orWhereHas('assignees', fn($aq) => $aq->whereIn('users.id', $staffIds));
            });
        }

        // Authoritative Weekly Team Report Rule:
        // Tasks must belong to the week's Deliverables, OR be standalone tasks due in the week
        $weeklyDeliverableIds = collect($formattedDeliverables)->pluck('id')->filter()->all();

        $prodTasksForWeek = $prodTasksQuery
            ->where(function ($q) use ($weeklyDeliverableIds, $wStartStr, $wEndStr) {
                if (!empty($weeklyDeliverableIds)) {
                    $q->whereIn('prod_deliverable_id', $weeklyDeliverableIds)
                      ->orWhere(function ($sq) use ($wStartStr, $wEndStr) {
                          $sq->whereNull('prod_deliverable_id')
                             ->where('due_date', '>=', $wStartStr)
                             ->where('due_date', '<=', $wEndStr);
                      });
                } else {
                    $q->where('due_date', '>=', $wStartStr)
                      ->where('due_date', '<=', $wEndStr);
                }
            })
            ->orderBy('due_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        // 2. Daily Tasks / My Day Entries (Task model)
        $dailyTasksQuery = Task::whereIn('user_id', $staffIds)
            ->where('due_date', '>=', $wStartStr)
            ->where('due_date', '<=', $wEndStr)
            ->orderBy('due_date', 'asc')
            ->orderBy('id', 'asc')
            ->get();

        // Format Production Tasks
        $formattedProdTasks = $prodTasksForWeek->map(function ($t) use ($periodStart, $periodEnd, $wStartStr, $wEndStr) {
            $assigneeName = $t->assignee?->name;
            $assigneeId   = $t->assignee_id;
            if (!$assigneeName && $t->assignees && $t->assignees->isNotEmpty()) {
                $assigneeName = $t->assignees->first()->name;
                $assigneeId   = $t->assignees->first()->id;
            }

            $mins = DB::table('prod_time_logs')
                ->where('prod_task_id', $t->id)
                ->whereBetween('logged_at', [$wStartStr, $wEndStr])
                ->sum('minutes');

            $timeLogDate = DB::table('prod_time_logs')
                ->where('prod_task_id', $t->id)
                ->whereBetween('logged_at', [$wStartStr, $wEndStr])
                ->max('logged_at');

            $tStatus = strtolower(trim((string) $t->status));
            $isDone  = in_array($tStatus, ['done', 'completed']);

            $isPastWeek = Carbon::now()->gt($periodEnd);
            $isPastDueDate = $t->due_date && (
                $isPastWeek
                    ? Carbon::parse($t->due_date)->lte($periodEnd)
                    : Carbon::parse($t->due_date)->lt(Carbon::today())
            );

            $isCancelled = $tStatus === 'cancelled';
            $isOverdue = !$isDone && !$isCancelled && ($tStatus === 'overdue' || $isPastDueDate);

            $displayStatus = $tStatus;
            if ($isDone) {
                $displayStatus = 'completed';
            } elseif ($isOverdue) {
                $displayStatus = 'overdue';
            } elseif ($isCancelled) {
                $displayStatus = 'cancelled';
            } elseif ($tStatus === 'pending') {
                $displayStatus = 'pending';
            } else {
                $displayStatus = 'in_progress';
            }

            // Determine actual activity/completion date within the week
            $actDate = null;
            if ($t->completed_at && Carbon::parse($t->completed_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($t->completed_at)->format('Y-m-d');
            } elseif ($isDone && $t->updated_at && Carbon::parse($t->updated_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($t->updated_at)->format('Y-m-d');
            } elseif ($timeLogDate) {
                $actDate = Carbon::parse($timeLogDate)->format('Y-m-d');
            } elseif ($t->due_date && Carbon::parse($t->due_date)->between(Carbon::parse($wStartStr), Carbon::parse($wEndStr))) {
                $actDate = Carbon::parse($t->due_date)->format('Y-m-d');
            } elseif ($t->created_at && Carbon::parse($t->created_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($t->created_at)->format('Y-m-d');
            } else {
                $actDate = $wStartStr;
            }

            $effCompletedAt = $t->completed_at ?? ($isDone ? $t->updated_at : null);

            $taskCode = $t->task_code ?: ('TASK-' . str_pad((string) $t->id, 6, '0', STR_PAD_LEFT));

            return [
                'id'               => 'pt_' . $t->id,
                'raw_id'           => $t->id,
                'task_code'        => $taskCode,
                'formatted_id'     => $taskCode,
                'title'            => $t->title,
                'deliverable_id'   => $t->prod_deliverable_id,
                'deliverable_name' => $t->deliverable?->name ?? 'Standalone Task',
                'customer_name'    => $t->deliverable?->contract?->client?->company_name ?? $t->deliverable?->contract?->client_name ?? 'Internal / Others',
                'assignee_id'      => $assigneeId,
                'assignee_name'    => $assigneeName ?? 'Unassigned',
                'due_date'         => $t->due_date ? Carbon::parse($t->due_date)->format('Y-m-d') : null,
                'completed_at'     => $effCompletedAt ? Carbon::parse($effCompletedAt)->toDateTimeString() : null,
                'completed_date'   => $actDate,
                'status'           => $displayStatus,
                'blocked_flag'     => (bool) $t->blocked_flag,
                'minutes_logged'   => (int) $mins,
                'task_type'        => 'production',
            ];
        });

        // Format Daily Tasks (My Day entries)
        $formattedDailyTasks = $dailyTasksQuery->map(function ($dt) use ($staffMembers, $periodStart, $periodEnd, $wStartStr, $wEndStr) {
            $dtUser = $staffMembers->firstWhere('id', $dt->user_id);
            $dtStatus = strtolower(trim((string) $dt->status));
            $isDone = (bool)$dt->is_completed || in_array($dtStatus, ['done', 'completed']);

            $isPastWeek = Carbon::now()->gt($periodEnd);
            $isPastDueDate = $dt->due_date && (
                $isPastWeek
                    ? Carbon::parse($dt->due_date)->lte($periodEnd)
                    : Carbon::parse($dt->due_date)->lt(Carbon::today())
            );

            $isCancelled = $dtStatus === 'cancelled';
            $isOverdue = !$isDone && !$isCancelled && ($dtStatus === 'overdue' || $isPastDueDate);

            $displayStatus = $dtStatus;
            if ($isDone) {
                $displayStatus = 'completed';
            } elseif ($isOverdue) {
                $displayStatus = 'overdue';
            } elseif ($isCancelled) {
                $displayStatus = 'cancelled';
            } elseif ($dtStatus === 'pending') {
                $displayStatus = 'pending';
            } else {
                $displayStatus = 'in_progress';
            }

            $actDate = null;
            if ($dt->completed_at && Carbon::parse($dt->completed_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($dt->completed_at)->format('Y-m-d');
            } elseif ($isDone && $dt->updated_at && Carbon::parse($dt->updated_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($dt->updated_at)->format('Y-m-d');
            } elseif ($dt->due_date && Carbon::parse($dt->due_date)->between(Carbon::parse($wStartStr), Carbon::parse($wEndStr))) {
                $actDate = Carbon::parse($dt->due_date)->format('Y-m-d');
            } elseif ($dt->created_at && Carbon::parse($dt->created_at)->between($periodStart, $periodEnd)) {
                $actDate = Carbon::parse($dt->created_at)->format('Y-m-d');
            } else {
                $actDate = $wStartStr;
            }

            $effCompletedAt = $dt->completed_at ?? ($isDone ? $dt->updated_at : null);

            $taskCode = 'TASK-D' . str_pad((string) $dt->id, 5, '0', STR_PAD_LEFT);

            return [
                'id'               => 'dt_' . $dt->id,
                'raw_id'           => $dt->id,
                'task_code'        => $taskCode,
                'formatted_id'     => $taskCode,
                'title'            => $dt->title,
                'deliverable_id'   => null,
                'deliverable_name' => !empty($dt->project) ? $dt->project : 'Standalone Task',
                'customer_name'    => !empty($dt->client) ? $dt->client : 'Internal / Others',
                'assignee_id'      => $dt->user_id,
                'assignee_name'    => $dtUser?->name ?? 'Unassigned',
                'due_date'         => $dt->due_date ? Carbon::parse($dt->due_date)->format('Y-m-d') : null,
                'completed_at'     => $effCompletedAt ? Carbon::parse($effCompletedAt)->toDateTimeString() : null,
                'completed_date'   => $actDate,
                'status'           => $displayStatus,
                'blocked_flag'     => false,
                'minutes_logged'   => 0,
                'task_type'        => 'daily',
            ];
        });

        // Merge both Production Tasks and Daily Tasks for the week, sorted Due Date ASC, then Title ASC
        $formattedTasks = $formattedProdTasks->concat($formattedDailyTasks)
            ->sort(function ($a, $b) {
                $dueA = $a['due_date'] ?? '9999-99-99';
                $dueB = $b['due_date'] ?? '9999-99-99';
                if ($dueA !== $dueB) {
                    return strcmp($dueA, $dueB);
                }
                return strcmp($a['title'] ?? '', $b['title'] ?? '');
            })
            ->values()
            ->all();

        // ── Team member workload ──────────────────────────────────────────
        $teamWorkload = [];
        foreach ($staffMembers as $member) {
            $memberTasks = collect($formattedTasks)->filter(function ($t) use ($member) {
                return $t['assignee_id'] == $member->id;
            });

            $assignedCount   = $memberTasks->count();
            $completedCount  = $memberTasks->filter(fn($t) => in_array($t['status'], ['completed', 'done']))->count();
            $inProgressCount = $memberTasks->filter(fn($t) => in_array($t['status'], ['in_progress', 'review']))->count();
            $overdueCount    = $memberTasks->filter(fn($t) => $t['status'] === 'overdue')->count();
            $blockedCount    = $memberTasks->filter(fn($t) => !empty($t['blocked_flag']))->count();

            $memberDeliverables = collect($formattedDeliverables)->filter(function ($d) use ($member) {
                return ($d['assigned_staff_id'] == $member->id || $d['assigned_to'] == $member->id);
            });
            $deliverablesCount = $memberDeliverables->count();
            $deliverablesDoneCount = $memberDeliverables
                ->filter(fn($d) => in_array($d['status'], ['completed', 'done']))
                ->count();

            $minutesLogged = DB::table('prod_time_logs')
                ->where('user_id', $member->id)
                ->whereBetween('logged_at', [$periodStart, $periodEnd])
                ->sum('minutes');

            $completionRate = $assignedCount > 0 ? (int) round(($completedCount / $assignedCount) * 100) : ($completedCount > 0 ? 100 : 0);

            $teamWorkload[] = [
                'user_id'                => $member->id,
                'name'                   => $member->name,
                'avatar'                 => $member->avatar,
                'position'               => $member->position,
                'assigned_tasks'         => $assignedCount,
                'completed_tasks'        => $completedCount,
                'in_progress_tasks'      => $inProgressCount,
                'overdue_tasks'          => $overdueCount,
                'blocked_tasks'          => $blockedCount,
                'deliverables_count'     => $deliverablesCount,
                'completed_deliverables' => $deliverablesDoneCount,
                'time_logged_minutes'    => (int) $minutesLogged,
                'completion_rate'        => $completionRate,
                'workload_pct'           => 0,
            ];
        }

        $totalTasksAssignedTotal = count($formattedTasks);
        $tasksCompletedTotal     = collect($formattedTasks)->filter(fn($t) => in_array($t['status'], ['completed', 'done']))->count();
        $tasksOverdue            = collect($formattedTasks)->filter(fn($t) => $t['status'] === 'overdue')->count();
        $deliverablesDoneTotal   = collect($formattedDeliverables)->filter(fn($d) => in_array($d['status'], ['completed', 'done']))->count();

        foreach ($teamWorkload as &$tw) {
            $tw['workload_pct'] = $totalTasksAssignedTotal > 0 ? (int) round(($tw['assigned_tasks'] / $totalTasksAssignedTotal) * 100) : 0;
        }
        unset($tw);

        // Sort by assigned tasks descending
        usort($teamWorkload, fn($a, $b) => $b['assigned_tasks'] <=> $a['assigned_tasks'] ?: $b['completed_tasks'] <=> $a['completed_tasks']);

        $totalTimeLogged = (int) DB::table('prod_time_logs')
            ->whereIn('user_id', $staffIds)
            ->whereBetween('logged_at', [$periodStart, $periodEnd])
            ->sum('minutes');

        $overallCompletionRate = $totalTasksAssignedTotal > 0 ? round(($tasksCompletedTotal / $totalTasksAssignedTotal) * 100, 1) : 0;

        $newRequests = DB::table('prod_request_inbox')
            ->whereBetween('created_at', [$periodStart, $periodEnd])
            ->count();

        $tasksCreated = ProdTask::whereBetween('created_at', [$periodStart, $periodEnd])
            ->whereIn('assignee_id', $staffIds)
            ->count();

        $blockedItems = collect($formattedTasks)->filter(fn($t) => !empty($t['blocked_flag']))->count();

        // ── Construct Recharts Analytics Datasets ─────────────────────────
        $trendData = [];
        for ($dt = $weekStart->copy(); $dt->lte($weekEnd); $dt->addDay()) {
            $dateKey = $dt->format('Y-m-d');
            $dayLabel = $dt->format('D (d M)');
            $trendData[$dateKey] = [
                'name'      => $dayLabel,
                'created'   => 0,
                'completed' => 0,
            ];
        }

        foreach ($rawDeliverables as $d) {
            if ($d->created_at) {
                $cKey = $d->created_at->format('Y-m-d');
                if (isset($trendData[$cKey])) {
                    $trendData[$cKey]['created']++;
                }
            }
            if ($d->completed_at) {
                $compKey = Carbon::parse($d->completed_at)->format('Y-m-d');
                if (isset($trendData[$compKey])) {
                    $trendData[$compKey]['completed']++;
                }
            }
        }
        $trendDataset = array_values($trendData);

        $statusCounts = [
            'Completed'   => 0,
            'In Progress' => 0,
            'Pending'     => 0,
            'Overdue'     => 0,
            'Cancelled'   => 0,
        ];
        foreach ($formattedDeliverables as $fd) {
            $st = $fd['status'];
            if ($st === 'completed' || $st === 'done') $statusCounts['Completed']++;
            elseif ($st === 'in_progress' || $st === 'review') $statusCounts['In Progress']++;
            elseif ($st === 'overdue') $statusCounts['Overdue']++;
            elseif ($st === 'cancelled') $statusCounts['Cancelled']++;
            else $statusCounts['Pending']++;
        }
        $statusDistribution = [
            ['name' => 'Completed',   'value' => $statusCounts['Completed'],   'color' => '#10B981'],
            ['name' => 'In Progress', 'value' => $statusCounts['In Progress'], 'color' => '#3B82F6'],
            ['name' => 'Pending',     'value' => $statusCounts['Pending'],     'color' => '#F59E0B'],
            ['name' => 'Overdue',     'value' => $statusCounts['Overdue'],     'color' => '#EF4444'],
            ['name' => 'Cancelled',   'value' => $statusCounts['Cancelled'],   'color' => '#6B7280'],
        ];

        $customerPerf = [];
        foreach ($formattedDeliverables as $fd) {
            if (in_array($fd['status'], ['completed', 'done'])) {
                $cName = $fd['customer_name'] ?? 'Internal / Others';
                $customerPerf[$cName] = ($customerPerf[$cName] ?? 0) + 1;
            }
        }
        arsort($customerPerf);
        $customerPerformanceDataset = [];
        foreach ($customerPerf as $name => $count) {
            $customerPerformanceDataset[] = ['name' => $name, 'completed' => $count];
        }

        $teamPerf = [];
        foreach ($teamWorkload as $m) {
            $teamPerf[] = [
                'name'      => $m['name'],
                'completed' => $m['completed_deliverables'] + $m['completed_tasks'],
                'assigned'  => $m['assigned_tasks'],
            ];
        }

        $workload = [
            'new_requests'           => $newRequests,
            'tasks_created'          => $tasksCreated,
            'deliverables_done'      => $deliverablesDoneTotal,
            'tasks_overdue'          => $tasksOverdue,
            'blocked_items'          => $blockedItems,
            'team_workload'          => $teamWorkload,
            'completed_deliverables' => $formattedDeliverables,
        ];

        $dueThisWeek = count($formattedTasks);

        $timeline = [
            'due_this_week'       => $dueThisWeek,
            'completed_this_week' => $tasksCompletedTotal,
            'overdue_rate'        => $dueThisWeek > 0 ? round(($tasksOverdue / $dueThisWeek) * 100, 1) : 0,
        ];

        $dept = Department::find($reportDeptId);

        $report = WeeklyTeamReport::updateOrCreate(
            ['department_id' => $reportDeptId, 'week_start' => $weekStart->toDateString()],
            [
                'week_end'                   => $weekEnd->toDateString(),
                'manager_id'                 => $dept?->manager_id ?? $user->id,
                'status'                     => $existing?->status ?? 'draft',
                'team_capacity_summary_json' => $capacity,
                'workload_summary_json'      => $workload,
                'timeline_summary_json'      => $timeline,
            ]
        );

        $report->load(['department:id,name', 'manager:id,name']);

        // Lookups dropdown lists - Production first by default
        $departments = Department::select('id', 'name')
            ->where('is_active', true)
            ->orderByRaw("CASE WHEN name LIKE '%Production%' THEN 0 ELSE 1 END, name ASC")
            ->get();
        $departmentList = $departments->map(fn($d) => ['id' => (string) $d->id, 'name' => $d->name])
            ->concat([['id' => 'all', 'name' => 'All Departments']])
            ->values();

        $customers   = CrmClient::select('id', 'company_name')->orderBy('company_name')->get();
        $types       = ProdDeliverable::whereNotNull('type')->where('type', '<>', '')->distinct()->pluck('type')->sort()->values()->all();

        // ── Fetch Weekly Staff Reports / Member Reflections for this week ───
        $staffReports = WeeklyStaffReport::whereIn('user_id', $staffIds)
            ->where(function ($q) use ($weekStart, $weekEnd) {
                $q->whereDate('week_start', $weekStart->toDateString())
                  ->orWhereBetween('week_start', [$weekStart->toDateString(), $weekEnd->toDateString()]);
            })
            ->orderBy('submitted_at', 'desc')
            ->orderBy('updated_at', 'desc')
            ->get()
            ->keyBy('user_id');

        $staffReflections = $staffMembers->map(function ($member) use ($staffReports) {
            $sr = $staffReports->get($member->id);
            $www = !empty(trim($sr?->what_went_well ?? '')) ? $sr->what_went_well : ($sr?->what_happened ?? '');
            return [
                'user_id'           => $member->id,
                'name'              => $member->name,
                'avatar'            => $member->avatar,
                'position'          => $member->position,
                'department'        => $member->department,
                'has_submitted'     => $sr && in_array($sr->status, ['submitted', 'approved', 'reviewed', 'locked']),
                'status'            => $sr?->status ?? 'pending',
                'risk_level'        => $sr?->risk_level ?? 'low',
                'what_went_well'    => $www,
                'what_went_wrong'   => $sr?->what_went_wrong ?? '',
                'why_it_went_wrong' => $sr?->why_it_went_wrong ?? '',
                'support_needed'    => $sr?->support_needed ?? '',
                'next_week_plan'    => $sr?->next_week_plan ?? '',
                'submitted_at'      => $sr?->submitted_at ? Carbon::parse($sr->submitted_at)->toIso8601String() : null,
            ];
        })->values()->all();

        $kpisData = [
            'total'                => count($formattedDeliverables),
            'active_staff'         => $capacity['total_staff'],
            'on_leave'             => $capacity['on_leave'],
            'tasks_assigned'       => $totalTasksAssignedTotal,
            'completed_tasks'      => $tasksCompletedTotal,
            'deliverables_done'    => $deliverablesDoneTotal,
            'hours_logged_minutes' => $totalTimeLogged,
            'completion_rate'      => $overallCompletionRate,
            'new_requests'         => $newRequests,
            'tasks_created'        => $tasksCreated,
            'tasks_overdue'        => $tasksOverdue,
            'blocked_items'        => $blockedItems,
        ];

        return response()->json([
            'success' => true,
            'data' => [
                'report'                 => $report,
                'selected_department_id' => (string) $deptId,
                'departments'            => $departmentList,
                'users'                  => $staffMembers,
                'customers'              => $customers->map(fn($c) => ['id' => $c->id, 'name' => $c->company_name]),
                'types'                  => $types,
                'kpis'                   => $kpisData,
                'taskSummary'            => [
                    'total'           => $totalTasksAssignedTotal,
                    'completed'       => $tasksCompletedTotal,
                    'in_progress'     => max(0, $totalTasksAssignedTotal - $tasksCompletedTotal - $tasksOverdue),
                    'overdue'         => $tasksOverdue,
                    'completion_rate' => $overallCompletionRate,
                ],
                'deliverableSummary'     => [
                    'total'           => count($formattedDeliverables),
                    'completed'       => $deliverablesDoneTotal,
                    'status_counts'   => $statusCounts,
                ],
                'teamSummary'            => [
                    'total_staff'     => $capacity['total_staff'],
                    'available_staff' => $capacity['available_staff'],
                    'on_leave'        => $capacity['on_leave'],
                    'team_workload'   => $teamWorkload,
                ],
                'charts' => [
                    'trend'    => $trendDataset,
                    'status'   => $statusDistribution,
                    'customer' => $customerPerformanceDataset,
                    'team'     => $teamPerf,
                ],
                'team_workload'     => $teamWorkload,
                'deliverables'      => $formattedDeliverables,
                'tasks'             => $formattedTasks,
                'staff_reflections' => $staffReflections,
            ]
        ]);
    }

    public function show(string $id)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $report = WeeklyTeamReport::with([
            'department:id,name', 'manager:id,name',
            'reviewer:id,name', 'approver:id,name',
        ])->findOrFail($id);

        $req = new Request([
            'department_id' => $report->department_id,
            'week_start'    => $report->week_start,
        ]);

        return $this->generate($req);
    }

    public function update(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $report = WeeklyTeamReport::findOrFail($id);
        if ($report->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'Report is locked.'], 422);
        }

        $data = $request->validate([
            'what_went_well'   => 'nullable|string',
            'what_went_wrong'  => 'nullable|string',
            'why_it_went_wrong' => 'nullable|string',
            'management_action' => 'nullable|string',
            'next_week_focus'  => 'nullable|string',
            'risk_level'       => 'nullable|in:low,medium,high,critical',
        ]);

        $report->update($data);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function submit(string $id)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $report = WeeklyTeamReport::findOrFail($id);
        $report->update(['status' => 'submitted', 'submitted_at' => now()]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function approve(string $id)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $report = WeeklyTeamReport::findOrFail($id);
        $report->update([
            'status'      => 'approved',
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'approved_by' => $user->id,
            'approved_at' => now(),
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function updateStaffReflections(Request $request)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $request->validate([
            'week_start'        => 'required|date',
            'staff_reflections' => 'required|array',
            'staff_reflections.*.user_id' => 'required',
        ]);

        $weekStart = Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)->toDateString();

        foreach ($request->staff_reflections as $srData) {
            $userId = (int) $srData['user_id'];
            $whatWentWell   = $srData['what_went_well'] ?? '';
            $whatWentWrong  = $srData['what_went_wrong'] ?? '';
            $whyItWentWrong = $srData['why_it_went_wrong'] ?? '';
            $supportNeeded  = $srData['support_needed'] ?? '';
            $nextWeekPlan   = $srData['next_week_plan'] ?? '';
            $riskLevel      = $srData['risk_level'] ?? 'low';

            $hasContent = !empty(trim($whatWentWell)) || !empty(trim($whatWentWrong)) || !empty(trim($supportNeeded));

            WeeklyStaffReport::updateOrCreate(
                [
                    'user_id'    => $userId,
                    'week_start' => $weekStart,
                ],
                [
                    'what_went_well'    => $whatWentWell,
                    'what_went_wrong'   => $whatWentWrong,
                    'why_it_went_wrong' => $whyItWentWrong,
                    'support_needed'    => $supportNeeded,
                    'next_week_plan'    => $nextWeekPlan,
                    'risk_level'        => $riskLevel,
                    'status'            => $hasContent ? 'submitted' : 'pending',
                    'submitted_at'      => $hasContent ? now() : null,
                ]
            );
        }

        return response()->json(['success' => true, 'message' => 'Staff reflections saved successfully.']);
    }

    public function exportPptx(Request $request)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $res = $this->generate($request);
        $resData = json_decode($res->getContent(), true);
        if (empty($resData['success']) || empty($resData['data'])) {
            return response()->json(['success' => false, 'message' => 'Unable to generate report data.'], 500);
        }

        $reportData = $resData['data'];
        $weekStart = $request->input('week_start') 
            ? Carbon::parse($request->input('week_start'))->startOfWeek(Carbon::MONDAY)->toDateString()
            : Carbon::now()->startOfWeek(Carbon::MONDAY)->toDateString();
        $weekEnd = Carbon::parse($weekStart)->endOfWeek(Carbon::SUNDAY)->toDateString();
        $periodLabel = Carbon::parse($weekStart)->format('d M Y') . ' – ' . Carbon::parse($weekEnd)->format('d M Y');

        $dept = Department::find($reportData['selected_department_id'] ?? 6);
        $deptName = $dept?->name ?? 'Production';

        $rep = $reportData['report'] ?? [];
        $payload = [
            'deliverables'     => $reportData['deliverables'] ?? [],
            'tasks'            => $reportData['tasks'] ?? [],
            'teamWorkload'     => $reportData['team_workload'] ?? [],
            'staffReflections' => $reportData['staff_reflections'] ?? [],
            'kpis'             => $reportData['kpis'] ?? [],
            'reflections'      => [
                'what_went_well'    => $rep['what_went_well'] ?? '',
                'what_went_wrong'   => $rep['what_went_wrong'] ?? '',
                'why_it_went_wrong' => $rep['why_it_went_wrong'] ?? '',
                'management_action' => $rep['management_action'] ?? '',
                'next_week_focus'   => $rep['next_week_focus'] ?? '',
                'risk_level'        => $rep['risk_level'] ?? 'low',
            ],
            'periodLabel'      => $periodLabel,
            'weekStart'        => $weekStart,
            'weekEnd'          => $weekEnd,
            'deptName'         => $deptName,
            'managerName'      => $rep['manager']['name'] ?? $user->name,
            'reportStatus'     => $rep['status'] ?? 'draft',
            'riskLevel'        => $rep['risk_level'] ?? 'low',
        ];

        $tempJson = tempnam(sys_get_temp_dir(), 'team_pptx_json_');
        $tempPptx = tempnam(sys_get_temp_dir(), 'team_pptx_out_') . '.pptx';
        file_put_contents($tempJson, json_encode($payload));

        $projectRoot = base_path('..');
        $scriptPath = $projectRoot . DIRECTORY_SEPARATOR . 'bin' . DIRECTORY_SEPARATOR . 'export-weekly-team-pptx.js';

        $cmd = "node " . escapeshellarg($scriptPath) . " " . escapeshellarg($tempPptx) . " " . escapeshellarg($tempJson);
        exec($cmd, $output, $returnCode);

        @unlink($tempJson);

        if ($returnCode !== 0 || !file_exists($tempPptx)) {
            @unlink($tempPptx);
            return response()->json(['success' => false, 'message' => 'Unable to generate PowerPoint report.'], 500);
        }

        $fileName = "Weekly_Team_Report_{$weekStart}_{$weekEnd}.pptx";

        return response()->download($tempPptx, $fileName, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ])->deleteFileAfterSend(true);
    }
}
