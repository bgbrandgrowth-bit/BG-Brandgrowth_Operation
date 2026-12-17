<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\MonthlyOpsReport;
use App\Models\MonthlyOpsReportKpi;
use App\Models\MonthlyOpsReportAction;
use App\Models\MonthlyOpsReportApproval;
use App\Models\ProdTask;
use App\Models\ProdDeliverable;
use App\Models\Department;
use App\Models\CrmClient;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class MonthlyOpsReportController extends Controller
{
    public function index(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $query = MonthlyOpsReport::with(['department:id,name', 'owner:id,name']);

        if ($request->filled('department_id')) $query->where('department_id', $request->department_id);
        if ($request->filled('year'))          $query->where('year', $request->year);
        if ($request->filled('month'))         $query->where('month', $request->month);
        if ($request->filled('status'))        $query->where('status', $request->status);

        $reports = $query->orderBy('year', 'desc')->orderBy('month', 'desc')->paginate(20);
        return response()->json(['success' => true, 'data' => $reports]);
    }

    public function generate(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $request->validate(['department_id' => 'required|exists:departments,id']);

        $month = (int) $request->input('month', Carbon::now()->month);
        $year  = (int) $request->input('year', Carbon::now()->year);
        $deptId = $request->department_id;

        $periodStart = Carbon::create($year, $month, 1)->startOfMonth();
        $periodEnd   = $periodStart->copy()->endOfMonth();

        $existing = MonthlyOpsReport::where('department_id', $deptId)
            ->where('month', $month)->where('year', $year)->first();

        if ($existing && $existing->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'This report is locked.'], 422);
        }

        $dept     = Department::findOrFail($deptId);
        $staffIds = User::where('department_id', $deptId)->pluck('id');

        // ── Aggregate KPIs ────────────────────────────────────────────────
        $requestsReceived = DB::table('prod_request_inbox')
            ->whereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $requestsConverted = DB::table('prod_request_inbox')
            ->whereIn('status', ['converted'])
            ->whereBetween('updated_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $deliverablesCreated = ProdDeliverable::whereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $deliverablesDone = ProdDeliverable::whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $tasksCreated = ProdTask::whereIn('assignee_id', $staffIds)
            ->whereBetween('created_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $tasksCompleted = ProdTask::whereIn('assignee_id', $staffIds)
            ->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->count();

        $tasksOverdue = ProdTask::whereIn('assignee_id', $staffIds)
            ->whereNotIn('status', ['done', 'completed', 'cancelled'])
            ->whereNotNull('due_date')
            ->where('due_date', '<', Carbon::now()->toDateString())
            ->count();

        $blockedCount = ProdTask::whereIn('assignee_id', $staffIds)
            ->where('blocked_flag', true)
            ->count();

        $timeLogged = DB::table('prod_time_logs')
            ->whereIn('user_id', $staffIds)
            ->whereBetween('logged_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->sum('minutes');

        $onTimeCompleted = ProdTask::whereIn('assignee_id', $staffIds)
            ->whereBetween('completed_at', [$periodStart->startOfDay(), $periodEnd->endOfDay()])
            ->whereRaw('completed_at <= DATE_ADD(due_date, INTERVAL 1 DAY)')
            ->count();

        $report = MonthlyOpsReport::updateOrCreate(
            ['department_id' => $deptId, 'month' => $month, 'year' => $year],
            [
                'owner_id'     => $existing?->owner_id ?? $user->id,
                'status'       => $existing?->status ?? 'draft',
                'generated_at' => now(),
                'generated_by' => $user->id,
            ]
        );

        // Upsert KPIs
        $kpis = [
            ['section_key' => 'intake',   'kpi_key' => 'requests_received',     'kpi_name' => 'Requests Received',        'value' => $requestsReceived,    'unit' => 'count'],
            ['section_key' => 'intake',   'kpi_key' => 'requests_converted',    'kpi_name' => 'Requests Converted',       'value' => $requestsConverted,   'unit' => 'count'],
            ['section_key' => 'delivery', 'kpi_key' => 'deliverables_created',  'kpi_name' => 'Deliverables Created',     'value' => $deliverablesCreated, 'unit' => 'count'],
            ['section_key' => 'delivery', 'kpi_key' => 'deliverables_done',     'kpi_name' => 'Deliverables Done',        'value' => $deliverablesDone,    'unit' => 'count'],
            ['section_key' => 'tasks',    'kpi_key' => 'tasks_created',         'kpi_name' => 'Tasks Created',            'value' => $tasksCreated,        'unit' => 'count'],
            ['section_key' => 'tasks',    'kpi_key' => 'tasks_completed',       'kpi_name' => 'Tasks Completed',          'value' => $tasksCompleted,      'unit' => 'count'],
            ['section_key' => 'tasks',    'kpi_key' => 'tasks_overdue',         'kpi_name' => 'Tasks Overdue',            'value' => $tasksOverdue,        'unit' => 'count'],
            ['section_key' => 'tasks',    'kpi_key' => 'blocked_items',         'kpi_name' => 'Blocked Items',            'value' => $blockedCount,        'unit' => 'count'],
            ['section_key' => 'tasks',    'kpi_key' => 'on_time_rate',          'kpi_name' => 'On-Time Completion Rate',  'value' => $tasksCompleted > 0 ? round(($onTimeCompleted / $tasksCompleted) * 100, 1) : 0, 'unit' => '%'],
            ['section_key' => 'effort',   'kpi_key' => 'time_logged_minutes',   'kpi_name' => 'Total Time Logged',        'value' => (int) $timeLogged,    'unit' => 'minutes'],
        ];

        foreach ($kpis as $kpiData) {
            MonthlyOpsReportKpi::updateOrCreate(
                ['monthly_ops_report_id' => $report->id, 'kpi_key' => $kpiData['kpi_key']],
                array_merge($kpiData, ['monthly_ops_report_id' => $report->id])
            );
        }

        $report->load(['department:id,name', 'kpis', 'actions']);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function show(string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyOpsReport::with([
            'department:id,name', 'owner:id,name', 'generator:id,name',
            'reviewer:id,name', 'approver:id,name',
            'kpis', 'actions.owner:id,name', 'approvalHistory.user:id,name',
        ])->findOrFail($id);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function update(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyOpsReport::findOrFail($id);
        if ($report->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'Report is locked.'], 422);
        }

        $data = $request->validate([
            'executive_summary' => 'nullable|string',
            'workload_summary'  => 'nullable|string',
            'delivery_summary'  => 'nullable|string',
            'quality_summary'   => 'nullable|string',
            'team_summary'      => 'nullable|string',
            'risk_notes'        => 'nullable|string',
            'next_month_focus'  => 'nullable|string',
        ]);

        $report->update($data);
        return response()->json(['success' => true, 'data' => $report]);
    }

    public function submit(string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyOpsReport::findOrFail($id);
        $fromStatus = $report->status;
        $report->update(['status' => 'submitted', 'generated_at' => now()]);

        MonthlyOpsReportApproval::create([
            'monthly_ops_report_id' => $report->id,
            'action_type' => 'submitted',
            'user_id'     => $user->id,
            'from_status' => $fromStatus,
            'to_status'   => 'submitted',
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function approve(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.approve')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $validated = $request->validate(['comment' => 'nullable|string']);
        $report    = MonthlyOpsReport::findOrFail($id);
        $fromStatus = $report->status;

        $report->update([
            'status'      => 'approved',
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'approved_by' => $user->id,
            'approved_at' => now(),
            'locked_at'   => now(),
        ]);

        MonthlyOpsReportApproval::create([
            'monthly_ops_report_id' => $report->id,
            'action_type' => 'approved',
            'user_id'     => $user->id,
            'comment'     => $validated['comment'] ?? null,
            'from_status' => $fromStatus,
            'to_status'   => 'approved',
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function reject(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.approve')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $validated = $request->validate(['comment' => 'nullable|string']);
        $report    = MonthlyOpsReport::findOrFail($id);
        $fromStatus = $report->status;

        $report->update(['status' => 'rejected', 'reviewed_by' => $user->id, 'reviewed_at' => now()]);

        MonthlyOpsReportApproval::create([
            'monthly_ops_report_id' => $report->id,
            'action_type' => 'rejected',
            'user_id'     => $user->id,
            'comment'     => $validated['comment'] ?? null,
            'from_status' => $fromStatus,
            'to_status'   => 'rejected',
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    // Action plan management
    public function storeAction(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = MonthlyOpsReport::findOrFail($id);
        $data = $request->validate([
            'section_key' => 'nullable|string|max:50',
            'title'       => 'required|string|max:255',
            'description' => 'nullable|string',
            'priority'    => 'nullable|in:low,medium,high,urgent',
            'owner_id'    => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
        ]);

        $action = MonthlyOpsReportAction::create(array_merge($data, ['monthly_ops_report_id' => $report->id]));
        $action->load('owner:id,name');

        return response()->json(['success' => true, 'data' => $action], 201);
    }

    public function updateAction(Request $request, string $reportId, string $actionId)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.ops.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $action = MonthlyOpsReportAction::where('monthly_ops_report_id', $reportId)->findOrFail($actionId);
        $data = $request->validate([
            'title'    => 'sometimes|required|string|max:255',
            'status'   => 'nullable|in:open,in_progress,done,cancelled',
            'priority' => 'nullable|in:low,medium,high,urgent',
            'owner_id' => 'nullable|exists:users,id',
            'due_date' => 'nullable|date',
        ]);

        $action->update($data);
        return response()->json(['success' => true, 'data' => $action]);
    }

    public function deliverables(Request $request)
    {
        $user = Auth::user();
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $customerId = $request->input('customer_id');
        $status = $request->input('status');
        $type = $request->input('type');
        $creationDate = $request->input('creation_date');
        $dueDate = $request->input('due_date') ?: $request->input('due_month');
        $userId = $request->input('user_id') ?: $request->input('assignee_id') ?: $request->input('user');

        // Resolve request date period base query filtering
        $now = Carbon::now();
        $baseQuery = ProdDeliverable::with([
            'assignedTo:id,name,department',
            'assignedBy:id,name',
            'tasks' => function ($q) {
                $q->select('id', 'prod_deliverable_id', 'title', 'status', 'assignee_id', 'order_index')
                  ->orderBy('order_index')
                  ->orderBy('id');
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

        // Filter by Creation Date (created_at or request_date >= selected date)
        if ($creationDate && $creationDate !== '') {
            $dateStr = Carbon::parse($creationDate)->toDateString();
            $baseQuery->where(function ($q) use ($dateStr) {
                $q->whereDate('created_at', '>=', $dateStr)
                  ->orWhereDate('request_date', '>=', $dateStr);
            });
        }

        // Filter by Due Date (YYYY-MM-DD or YYYY-MM) -> strictly match due_date
        if ($dueDate && $dueDate !== '') {
            $parts = explode('-', $dueDate);
            if (count($parts) === 3) {
                // Exact Date filter (YYYY-MM-DD)
                $dStr = Carbon::parse($dueDate)->toDateString();
                $baseQuery->where(function ($q) use ($dStr) {
                    $q->whereDate('due_date', $dStr)
                      ->orWhere(function ($fallbackQ) use ($dStr) {
                          $fallbackQ->whereNull('due_date')
                                    ->whereDate('request_date', $dStr);
                      });
                });
            } elseif (count($parts) === 2) {
                // Month filter (YYYY-MM) -> strictly match due_date; only fallback if due_date is null
                $y = (int) $parts[0];
                $m = (int) $parts[1];
                $monthStr = sprintf('%04d-%02d', $y, $m);
                $baseQuery->where(function ($q) use ($y, $m, $monthStr) {
                    $q->where(function ($dq) use ($y, $m) {
                        $dq->whereNotNull('due_date')
                          ->whereYear('due_date', $y)
                          ->whereMonth('due_date', $m);
                    })
                    ->orWhere(function ($fallbackQ) use ($y, $m, $monthStr) {
                        $fallbackQ->whereNull('due_date')
                                  ->where(function ($subFq) use ($y, $m, $monthStr) {
                                      $subFq->whereYear('request_date', $y)->whereMonth('request_date', $m)
                                            ->orWhereHas('period', function ($pq) use ($monthStr) {
                                                $pq->where('period_month', $monthStr);
                                            });
                                  });
                    });
                });
            }
        }

        // Filter by Customer
        if ($customerId && $customerId !== 'all') {
            $baseQuery->where(function ($q) use ($customerId) {
                if (is_numeric($customerId)) {
                    $cid = (int) $customerId;
                    $q->whereHas('contract', function ($cq) use ($cid) {
                        $cq->where('crm_client_id', $cid);
                    });
                } else {
                    $q->whereHas('contract', function ($cq) use ($customerId) {
                        $cq->where('client_name', 'like', "%{$customerId}%")
                           ->orWhereHas('client', function ($clq) use ($customerId) {
                               $clq->where('company_name', 'like', "%{$customerId}%");
                           });
                    });
                }
            });
        }

        // Filter by Team Member / Deliverable Assignee
        if ($userId && $userId !== 'all') {
            if ($userId === 'unassigned') {
                $baseQuery->whereNull('assigned_to')
                    ->whereDoesntHave('tasks', function ($tq) {
                        $tq->whereNotNull('assignee_id')
                           ->orWhereHas('assignees');
                    });
            } else {
                $targetUser = is_numeric($userId) 
                    ? User::find((int) $userId) 
                    : User::where('name', 'like', "%{$userId}%")->first();

                $targetId = $targetUser ? $targetUser->id : (is_numeric($userId) ? (int) $userId : null);
                $targetName = $targetUser ? $targetUser->name : $userId;

                $baseQuery->where(function ($q) use ($targetId, $targetName) {
                    if ($targetId) {
                        $q->where('assigned_to', $targetId)
                          ->orWhere('requested_by_user_id', $targetId);
                    }
                    if ($targetName) {
                        $q->orWhereHas('assignedTo', function ($uq) use ($targetName) {
                            $uq->where('name', 'like', "%{$targetName}%");
                        });
                    }
                    $q->orWhere(function ($subQ) use ($targetId, $targetName) {
                        $subQ->whereNull('assigned_to')
                             ->whereHas('tasks', function ($tq) use ($targetId, $targetName) {
                                 if ($targetId) {
                                     $tq->where('assignee_id', $targetId)
                                        ->orWhereHas('assignees', function ($aq) use ($targetId) {
                                            $aq->where('users.id', $targetId);
                                        });
                                 }
                                 if ($targetName) {
                                     $tq->orWhereHas('assignee', function ($uq) use ($targetName) {
                                         $uq->where('name', 'like', "%{$targetName}%");
                                     })->orWhereHas('assignees', function ($aq) use ($targetName) {
                                         $aq->where('users.name', 'like', "%{$targetName}%");
                                     });
                                 }
                             });
                    });
                });
            }
        }

        $allDeliverables = $baseQuery->get();

        // Filter by Category / Deliverable Type (Authoritatively resolved from Service/Inbox/Template/Contract)
        if ($type && $type !== 'all') {
            $allDeliverables = $allDeliverables->filter(function ($d) use ($type) {
                $cat = $d->resolveCategory();
                if ($type === 'unspecified') {
                    return empty($cat) || $cat === 'Unspecified' || empty($d->type) || $d->type === 'unspecified';
                }
                return strcasecmp($cat, $type) === 0 || strcasecmp($d->type ?? '', $type) === 0;
            });
        }

        // Resolve start/end bounds for Trend Chart generation (Max 12-month window for instant speed)
        $now = Carbon::now();
        $start = $now->copy()->startOfMonth()->subMonthsNoOverflow(11);
        $end = $now->copy()->endOfMonth();

        if ($dueDate && $dueDate !== '') {
            $parts = explode('-', $dueDate);
            if (count($parts) === 3) {
                $start = Carbon::parse($dueDate)->startOfDay();
                $end = $start->copy()->endOfDay();
            } elseif (count($parts) === 2) {
                $y = (int) $parts[0];
                $m = (int) $parts[1];
                $start = Carbon::create($y, $m, 1)->startOfMonth();
                $end = $start->copy()->endOfMonth();
            }
        }

        // 1. KPI Summaries
        $totalDeliverables = $allDeliverables->count();
        $completedCount = 0;
        $inProgressCount = 0;
        $pendingCount = 0;
        $overdueCount = 0;
        $cancelledCount = 0;
        $totalActive = 0;

        foreach ($allDeliverables as $d) {
            $dStatus = $d->status;
            
            // Check overdue first if not completed/cancelled
            $isOverdue = !in_array($dStatus, ['done', 'completed', 'cancelled']) && 
                         $d->due_date && 
                         Carbon::parse($d->due_date)->isBefore(Carbon::today());

            if ($dStatus === 'cancelled') {
                $cancelledCount++;
            } elseif ($isOverdue) {
                $overdueCount++;
                $totalActive++;
            } elseif (in_array($dStatus, ['done', 'completed'])) {
                $completedCount++;
                $totalActive++;
            } elseif (in_array($dStatus, ['in_progress', 'review'])) {
                $inProgressCount++;
                $totalActive++;
            } else {
                $pendingCount++;
                $totalActive++;
            }
        }

        $completionRate = $totalActive > 0 ? round(($completedCount / $totalActive) * 100, 1) : 0;

        // 2. Charts Data
        // Trend over time (Daily if <= 31 days, otherwise Monthly)
        $isGroupedByMonth = $start->diffInDays($end) > 31;
        $trendData = [];

        if ($isGroupedByMonth) {
            for ($dt = $start->copy(); $dt->lte($end); $dt->addMonth()) {
                $monthKey = $dt->format('Y-m');
                $monthLabel = $dt->format('M Y');
                $trendData[$monthKey] = [
                    'name' => $monthLabel,
                    'created' => 0,
                    'completed' => 0,
                    'overdue' => 0,
                ];
            }
        } else {
            for ($dt = $start->copy(); $dt->lte($end); $dt->addDay()) {
                $dateKey = $dt->format('Y-m-d');
                $dateLabel = $dt->format('d M');
                $trendData[$dateKey] = [
                    'name' => $dateLabel,
                    'created' => 0,
                    'completed' => 0,
                    'overdue' => 0,
                ];
            }
        }

        foreach ($allDeliverables as $d) {
            $dStatus = $d->status;
            $isOverdue = !in_array($dStatus, ['done', 'completed', 'cancelled']) && 
                         $d->due_date && 
                         Carbon::parse($d->due_date)->isBefore(Carbon::today());

            if ($d->request_date) {
                $reqKey = $isGroupedByMonth 
                    ? Carbon::parse($d->request_date)->format('Y-m') 
                    : Carbon::parse($d->request_date)->format('Y-m-d');
                
                if (isset($trendData[$reqKey])) {
                    $trendData[$reqKey]['created']++;
                    
                    if (in_array($dStatus, ['done', 'completed'])) {
                        $trendData[$reqKey]['completed']++;
                    }
                    if ($isOverdue) {
                        $trendData[$reqKey]['overdue']++;
                    }
                }
            }
        }

        $trendDataset = array_values($trendData);

        // Donut Chart status distribution
        $statusDistribution = [
            ['name' => 'Completed', 'value' => $completedCount, 'color' => '#10B981'],
            ['name' => 'Pending', 'value' => $pendingCount, 'color' => '#F59E0B'],
            ['name' => 'In Progress', 'value' => $inProgressCount, 'color' => '#3B82F6'],
            ['name' => 'Overdue', 'value' => $overdueCount, 'color' => '#EF4444'],
            ['name' => 'Cancelled', 'value' => $cancelledCount, 'color' => '#6B7280'],
        ];

        // Horizontal Bar Chart customer performance
        $customerPerformance = [];
        foreach ($allDeliverables as $d) {
            if (in_array($d->status, ['done', 'completed'])) {
                $cName = $d->contract?->client?->company_name ?? $d->contract?->client_name ?? 'Internal / Others';
                $customerPerformance[$cName] = ($customerPerformance[$cName] ?? 0) + 1;
            }
        }
        arsort($customerPerformance);
        $customerPerformanceDataset = [];
        foreach ($customerPerformance as $name => $count) {
            $customerPerformanceDataset[] = [
                'name' => $name,
                'completed' => $count,
            ];
        }

        // Horizontal Bar Chart team performance (top assignees by completed deliverables)
        $teamPerformance = [];
        foreach ($allDeliverables as $d) {
            $staffName = $d->assignedTo?->name;
            if (!$staffName) {
                foreach ($d->tasks as $t) {
                    if ($t->assignees && $t->assignees->isNotEmpty()) {
                        $staffName = $t->assignees->first()->name;
                        break;
                    } elseif ($t->assignee?->name) {
                        $staffName = $t->assignee->name;
                        break;
                    }
                }
            }
            $staffName = $staffName ?? 'Unassigned';
            if (!isset($teamPerformance[$staffName])) {
                $teamPerformance[$staffName] = ['name' => $staffName, 'total' => 0, 'completed' => 0];
            }
            $teamPerformance[$staffName]['total'] += 1;
            if (in_array($d->status, ['done', 'completed'])) {
                $teamPerformance[$staffName]['completed'] += 1;
            }
        }
        uasort($teamPerformance, fn($a, $b) => $b['completed'] <=> $a['completed'] ?: $b['total'] <=> $a['total']);
        $teamPerformanceDataset = array_slice(array_values($teamPerformance), 0, 10);

        // 3. Filter Table Deliverables by selected status filter
        $tableDeliverables = $allDeliverables;
        if ($status && $status !== 'all') {
            $tableDeliverables = $allDeliverables->filter(function ($d) use ($status) {
                $dStatus = $d->status;
                $isOverdue = !in_array($dStatus, ['done', 'completed', 'cancelled']) && 
                             $d->due_date && 
                             Carbon::parse($d->due_date)->isBefore(Carbon::today());

                if ($status === 'overdue') {
                    return $isOverdue;
                } elseif ($status === 'completed') {
                    return in_array($dStatus, ['done', 'completed']);
                } elseif ($status === 'in_progress') {
                    return in_array($dStatus, ['in_progress', 'review']) && !$isOverdue;
                } elseif ($status === 'pending') {
                    return !in_array($dStatus, ['done', 'completed', 'cancelled', 'in_progress', 'review']) && !$isOverdue;
                } elseif ($status === 'cancelled') {
                    return $dStatus === 'cancelled';
                } else {
                    return $dStatus === $status;
                }
            });
        }

        $formattedDeliverables = $tableDeliverables->map(function ($d) use ($userId) {
            $dStatus = $d->status;
            $isOverdue = !in_array($dStatus, ['done', 'completed', 'cancelled']) && 
                         $d->due_date && 
                         Carbon::parse($d->due_date)->isBefore(Carbon::today());

            $displayStatus = $dStatus;
            if ($isOverdue) {
                $displayStatus = 'overdue';
            } elseif (in_array($dStatus, ['done', 'completed'])) {
                $displayStatus = 'completed';
            } elseif (in_array($dStatus, ['in_progress', 'review'])) {
                $displayStatus = 'in_progress';
            } elseif ($dStatus === 'cancelled') {
                $displayStatus = 'cancelled';
            } else {
                $displayStatus = 'pending';
            }

            // Days remaining calculation
            $daysRemaining = null;
            if ($d->due_date) {
                $daysRemaining = (int) Carbon::now()->startOfDay()->diffInDays(Carbon::parse($d->due_date), false);
            }

            // Progress percentage from tasks
            $totalTasks = $d->tasks->count();
            $completedTasks = $d->tasks->filter(fn($t) => in_array($t->status, ['done', 'completed']))->count();
            $progressPct = 0;
            if (in_array($dStatus, ['done', 'completed'])) {
                $progressPct = 100;
            } elseif ($dStatus === 'cancelled') {
                $progressPct = 0;
            } else {
                $progressPct = $totalTasks > 0 ? (int) round(($completedTasks / $totalTasks) * 100) : 0;
            }

            // Resolve assignee name & ID
            $assigneeName = $d->assignedTo?->name;
            $assigneeId = $d->assigned_to;

            if ($userId && $userId !== 'all' && $userId !== 'unassigned') {
                $targetUser = is_numeric($userId) 
                    ? User::find((int) $userId) 
                    : User::where('name', 'like', "%{$userId}%")->first();

                if ($targetUser) {
                    $assigneeName = $targetUser->name;
                    $assigneeId = $targetUser->id;
                }
            }

            if (!$assigneeName) {
                foreach ($d->tasks as $t) {
                    $taskAssigneeName = null;
                    $taskAssigneeId = null;
                    $taskAssignees = $t->assignees;
                    if ($taskAssignees && $taskAssignees->isNotEmpty()) {
                        $taskAssigneeName = $taskAssignees->first()->name;
                        $taskAssigneeId = $taskAssignees->first()->id;
                    } elseif ($t->assignee?->name) {
                        $taskAssigneeName = $t->assignee->name;
                        $taskAssigneeId = $t->assignee->id;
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
                'id'                 => $d->id,
                'name'               => $d->name,
                'type'               => $cat,
                'category'           => $cat,
                'raw_type'           => $d->type,
                'crm_client_id'      => $d->contract?->crm_client_id,
                'customer_name'      => $d->contract?->client?->company_name ?? $d->contract?->client_name ?? 'Internal / Others',
                'request_date'       => $d->request_date?->format('Y-m-d'),
                'due_date'           => $d->due_date?->format('Y-m-d'),
                'status'             => $displayStatus,
                'assigned_to'        => $assigneeId,
                'assigned_staff'     => $assigneeName ?? 'Unassigned',
                'assigned_staff_id'  => $assigneeId,
                'days_remaining'     => $daysRemaining,
                'progress_pct'       => $progressPct,
            ];
        })->values()->all();

        // Customers list for dropdown filter
        $customers = CrmClient::select('id', 'company_name')->orderBy('company_name')->get();

        // Categories / Deliverable types list for dropdown filter
        $standardCategories = [
            'Content Strategy & Planning',
            'Design Production',
            'Digital Marketing',
            'Performance Marketing',
            'Photo Shooting',
            'Printing & Packaging',
            'Social Media Management',
            'Video Production',
            'Website & Tech',
        ];
        $currentCategories = $allDeliverables->map(fn($d) => $d->resolveCategory())->filter()->unique()->values()->all();
        $types = collect(array_merge($standardCategories, $currentCategories))->unique()->sort()->values()->all();

        // Users / Team members list for dropdown filter
        $users = User::select('id', 'name', 'avatar', 'department', 'position')
            ->where(function ($q) {
                $q->where('is_active', true)
                  ->orWhereNull('is_active');
            })
            ->orderBy('name')
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'customers'  => $customers->map(fn($c) => ['id' => $c->id, 'name' => $c->company_name]),
                'types'      => $types,
                'categories' => $types,
                'users'      => $users->map(fn($u) => [
                    'id'         => $u->id,
                    'name'       => $u->name,
                    'department' => $u->department,
                    'avatar'     => $u->avatar,
                    'position'   => $u->position,
                ]),
                'kpis' => [
                    'total'           => $totalDeliverables,
                    'completed'       => $completedCount,
                    'in_progress'     => $inProgressCount,
                    'pending'         => $pendingCount,
                    'overdue'         => $overdueCount,
                    'cancelled'       => $cancelledCount,
                    'completion_rate' => $completionRate,
                ],
                'charts' => [
                    'trend'    => $trendDataset,
                    'status'   => $statusDistribution,
                    'customer' => $customerPerformanceDataset,
                    'team'     => $teamPerformanceDataset,
                ],
                'deliverables' => $formattedDeliverables,
            ]
        ]);
    }

    /**
     * Get "What Went Well", "What Went Wrong", and "Next Month Priorities" notes for a given month/year
     */
    public function getNotes(Request $request)
    {
        $year = (int) $request->input('year', Carbon::now()->year);
        $month = (int) $request->input('month', Carbon::now()->month);

        $user = Auth::user();
        $deptId = $user?->department_id ?? Department::first()?->id ?? 1;

        $report = MonthlyOpsReport::where('year', $year)
            ->where('month', $month)
            ->where('department_id', $deptId)
            ->first()
            ?? MonthlyOpsReport::where('year', $year)->where('month', $month)->first();

        return response()->json([
            'success' => true,
            'data' => [
                'what_went_well' => $report?->delivery_summary ?? '',
                'what_went_wrong' => $report?->risk_notes ?? '',
                'next_month_focus' => $report?->next_month_focus ?? '',
            ],
        ]);
    }

    /**
     * Save "What Went Well", "What Went Wrong", and "Next Month Priorities" notes for a given month/year
     */
    public function saveNotes(Request $request)
    {
        $year = (int) $request->input('year', Carbon::now()->year);
        $month = (int) $request->input('month', Carbon::now()->month);

        $user = Auth::user();
        $deptId = $user?->department_id ?? Department::first()?->id ?? 1;

        $report = MonthlyOpsReport::firstOrNew([
            'year' => $year,
            'month' => $month,
            'department_id' => $deptId,
        ]);

        if (!$report->exists) {
            $report->owner_id = $user?->id;
            $report->status = 'draft';
        }

        $report->delivery_summary = $request->input('what_went_well', '');
        $report->risk_notes = $request->input('what_went_wrong', '');
        $report->next_month_focus = $request->input('next_month_focus', '');
        $report->save();

        return response()->json([
            'success' => true,
            'message' => 'Monthly review notes saved successfully.',
            'data' => [
                'what_went_well' => $report->delivery_summary ?? '',
                'what_went_wrong' => $report->risk_notes ?? '',
                'next_month_focus' => $report->next_month_focus ?? '',
            ],
        ]);
    }
}
