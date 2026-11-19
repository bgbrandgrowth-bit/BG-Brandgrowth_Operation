<?php

namespace App\Http\Controllers\Api\Reports;

use App\Http\Controllers\Controller;
use App\Models\WeeklyStaffReport;
use App\Models\WeeklyStaffReportItem;
use App\Models\ProdTask;
use App\Models\ProdDeliverable;
use App\Models\Task;
use App\Models\AttendanceRecord;
use App\Models\LeaveRequest;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WeeklyStaffReportController extends Controller
{
    /**
     * List weekly staff reports - managers see team, staff see own.
     */
    public function index(Request $request)
    {
        $user = Auth::user();

        $query = WeeklyStaffReport::with([
            'user:id,name,avatar',
            'department:id,name',
            'manager:id,name',
        ]);

        if ($user->hasPermission('reports.team.view')) {
            if ($request->filled('user_id')) {
                $query->where('user_id', $request->user_id);
            } else {
                $query->where('user_id', $user->id);
            }
            if ($request->filled('department_id')) {
                $query->where('department_id', $request->department_id);
            }
        } else {
            // Staff see only own reports
            $query->where('user_id', $user->id);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('week_start')) {
            $query->whereDate('week_start', Carbon::parse($request->week_start)->toDateString());
        }
        if ($request->filled('year')) {
            $query->whereYear('week_start', $request->year);
        }

        $reports = $query->orderBy('week_start', 'desc')->paginate(20);

        foreach ($reports as $report) {
            if ($report->status === 'draft') {
                $freshSummary = $this->calculateAutoSummary(
                    $report->user_id,
                    Carbon::parse($report->week_start),
                    Carbon::parse($report->week_end)
                );
                $report->update(['auto_summary_json' => $freshSummary]);
            }
        }

        return response()->json(['success' => true, 'data' => $reports]);
    }

    /**
     * Auto-generate a weekly report draft for a user/week.
     */
    protected function resolveTargetUser(Request $request, User $user, ?callable $userRetriever = null): array
    {
        $requestedUserId = $request->input('user_id');

        if ($request->filled('user_id')) {
            $targetUserId = (int) $requestedUserId;

            $targetUser = $userRetriever ? $userRetriever($targetUserId) : User::with('departmentRelation')->find($targetUserId);
            if ($targetUser) {
                if ($targetUserId != $user->id && !$user->hasPermission('reports.team.view')) {
                    return ['targetUserId' => null, 'targetUser' => null, 'forbidden' => true];
                }

                return ['targetUserId' => $targetUser->id, 'targetUser' => $targetUser, 'forbidden' => false];
            }
        }

        $authenticatedUserId = (int) ($user->getKey() ?? $user->id ?? 0);
        $fallbackUser = $userRetriever ? $userRetriever($authenticatedUserId) : User::with('departmentRelation')->find($authenticatedUserId);
        if ($fallbackUser) {
            return ['targetUserId' => $fallbackUser->id, 'targetUser' => $fallbackUser, 'forbidden' => false];
        }

        return ['targetUserId' => null, 'targetUser' => null, 'forbidden' => false];
    }

    public function generate(Request $request)
    {
        $user = Auth::user();

        $resolvedUser = $this->resolveTargetUser($request, $user);

        if ($resolvedUser['forbidden']) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $targetUser = $resolvedUser['targetUser'];
        $targetUserId = $resolvedUser['targetUserId'];

        if (!$targetUser || !$targetUserId) {
            return response()->json(['success' => false, 'message' => 'Unable to resolve the report user.'], 404);
        }

        $weekStart = $request->filled('week_start')
            ? Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);

        $weekEnd = $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        // Check if already exists
        $existing = WeeklyStaffReport::where('user_id', $targetUserId)
            ->where('week_start', $weekStart->toDateString())
            ->first();

        if ($existing && $existing->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'This report is locked.'], 422);
        }

        $autoSummary = $this->calculateAutoSummary($targetUserId, $weekStart, $weekEnd);

        // Upsert the report
        $report = WeeklyStaffReport::updateOrCreate(
            ['user_id' => $targetUserId, 'week_start' => $weekStart->toDateString()],
            [
                'week_end'          => $weekEnd->toDateString(),
                'department_id'     => $targetUser->department_id,
                'manager_id'        => $targetUser->departmentRelation?->manager_id ?? null,
                'status'            => $existing?->status ?? 'draft',
                'auto_summary_json' => $autoSummary,
            ]
        );

        // Query Tasks that are either due in the week OR completed in the week
        $prodTasks = Task::where('user_id', $targetUserId)
            ->where(function ($q) use ($weekStart, $weekEnd) {
                $q->whereBetween('due_date', [$weekStart->toDateString(), $weekEnd->toDateString()])
                  ->orWhere(function ($sq) use ($weekStart, $weekEnd) {
                      $sq->whereBetween('completed_at', [$weekStart->startOfDay(), $weekEnd->endOfDay()])
                        ->orWhere(function ($ssq) use ($weekStart, $weekEnd) {
                            $ssq->whereNull('completed_at')
                                ->where('is_completed', true)
                                ->whereBetween('updated_at', [$weekStart->startOfDay(), $weekEnd->endOfDay()]);
                        });
                  });
            })
            ->get();

        // Snapshot items
        $report->items()->delete();
        foreach ($prodTasks as $task) {
            $completedAt = $task->completed_at ?? ($task->is_completed ? $task->updated_at : null);
            WeeklyStaffReportItem::create([
                'weekly_staff_report_id' => $report->id,
                'source_type'  => 'task',
                'source_id'    => $task->id,
                'title'        => $task->title,
                'status'       => $task->status,
                'due_date'     => $task->due_date,
                'completed_at' => $completedAt,
            ]);
        }

        $report->load(['user:id,name,avatar', 'department:id,name', 'items']);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function teamSummary(Request $request)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $weekStart = $request->filled('week_start')
            ? Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);

        $weekEnd = $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        $usersQuery = User::with('departmentRelation:id,name')
            ->where('is_active', true)
            ->select('id', 'name', 'avatar', 'department_id');

        if ($request->filled('user_id')) {
            $usersQuery->where('id', $request->user_id);
        }

        $users  = $usersQuery->orderBy('name')->get();
        $result = $users->map(fn($staff) => $this->buildUserTaskData($staff, $weekStart, $weekEnd));

        return response()->json([
            'success' => true,
            'data'    => $result,
            'meta'    => [
                'week_start' => $weekStart->toDateString(),
                'week_end'   => $weekEnd->toDateString(),
            ],
        ]);
    }

    private function buildUserTaskData($staff, Carbon $start, Carbon $end): array
    {
        // 1. Daily/Timesheet Tasks (Task) - strictly scoped by due_date
        $dailyTasks = Task::where('user_id', $staff->id)
            ->where('due_date', '>=', $start->toDateString())
            ->where('due_date', '<=', $end->toDateString())
            ->select(['id', 'title', 'status', 'priority', 'due_date', 'completed_at', 'updated_at',
                      'estimated_time', 'project', 'client', 'is_completed'])
            ->orderBy('due_date', 'asc')
            ->get();

        // Weekly deliverables due in this week
        $weeklyDelivIds = ProdDeliverable::where('due_date', '>=', $start->toDateString())
            ->where('due_date', '<=', $end->toDateString())
            ->pluck('id');

        // 2. Production Tasks (ProdTask) - strictly belonging to weekly deliverables or standalone
        $prodTasks = ProdTask::with(['deliverable.contract'])
            ->where('assignee_id', $staff->id)
            ->where(function ($q) use ($weeklyDelivIds, $start, $end) {
                if ($weeklyDelivIds->isNotEmpty()) {
                    $q->whereIn('prod_deliverable_id', $weeklyDelivIds)
                      ->orWhere(function ($sq) use ($start, $end) {
                          $sq->whereNull('prod_deliverable_id')
                             ->where('due_date', '>=', $start->toDateString())
                             ->where('due_date', '<=', $end->toDateString());
                      });
                } else {
                    $q->where('due_date', '>=', $start->toDateString())
                      ->where('due_date', '<=', $end->toDateString());
                }
            })
            ->orderBy('due_date', 'asc')
            ->get();

        // Parse Deliverable IDs from daily task titles
        $taskDeliverableIds = [];
        foreach ($dailyTasks as $t) {
            if (preg_match('/#(\d+)/', $t->title, $matches)) {
                $taskDeliverableIds[] = (int) $matches[1];
            }
        }
        $taskDeliverableIds = array_unique($taskDeliverableIds);

        $deliverablesMap = [];
        if (!empty($taskDeliverableIds)) {
            $prodDeliverables = ProdDeliverable::with('contract')
                ->whereIn('id', $taskDeliverableIds)
                ->get();
            foreach ($prodDeliverables as $pd) {
                $deliverablesMap[$pd->id] = $pd;
            }
        }

        $formattedDaily = $dailyTasks->map(function ($t) use ($deliverablesMap) {
            $isCompleted = (bool) $t->is_completed;
            $completedAt = $t->completed_at ?? ($isCompleted ? $t->updated_at : null);
            $isOnTime    = null;
            if ($isCompleted && $completedAt && $t->due_date) {
                $isOnTime = $completedAt->lte(
                    Carbon::parse($t->due_date)->endOfDay()->addDay()
                );
            }

            $deliverableTitle = $t->project;
            $clientCompany = $t->client;

            if (preg_match('/#(\d+)/', $t->title, $matches)) {
                $deliverableId = (int)$matches[1];
                if (isset($deliverablesMap[$deliverableId])) {
                    $pd = $deliverablesMap[$deliverableId];
                    $deliverableTitle = '#' . $pd->id . ' - ' . $pd->name;
                    $clientCompany = $pd->contract?->client_name ?? $clientCompany;
                }
            }

            return [
                'id'                => $t->id,
                'task_code'         => 'TASK-D' . str_pad((string) $t->id, 5, '0', STR_PAD_LEFT),
                'formatted_id'      => 'TASK-D' . str_pad((string) $t->id, 5, '0', STR_PAD_LEFT),
                'title'             => $t->title,
                'status'            => $t->status,
                'priority'          => $t->priority ?? 'medium',
                'due_date'          => $t->due_date?->format('Y-m-d'),
                'completed_at'      => $completedAt?->format('Y-m-d'),
                'deliverable_title' => $deliverableTitle,
                'client_company'    => $clientCompany,
                'subtasks_done'     => 0,
                'subtasks_total'    => 0,
                'subtasks'          => [],
                'is_completed'      => $isCompleted,
                'is_on_time'        => $isOnTime,
            ];
        });

        $formattedProd = $prodTasks->map(function ($pt) {
            $isCompleted = in_array($pt->status, ['done', 'completed']);
            $completedAt = $pt->completed_at ?? ($isCompleted ? $pt->updated_at : null);
            $isOnTime    = null;
            if ($isCompleted && $completedAt && $pt->due_date) {
                $isOnTime = Carbon::parse($completedAt)->lte(
                    Carbon::parse($pt->due_date)->endOfDay()->addDay()
                );
            }

            $deliverableTitle = $pt->deliverable ? '#' . $pt->deliverable->id . ' - ' . $pt->deliverable->name : null;
            $clientCompany = $pt->deliverable?->contract?->client_name ?? null;
            $taskCode = $pt->task_code ?: ('TASK-' . str_pad((string) $pt->id, 6, '0', STR_PAD_LEFT));

            return [
                'id'                => 'pt-' . $pt->id,
                'raw_id'            => $pt->id,
                'task_code'         => $taskCode,
                'formatted_id'      => $taskCode,
                'title'             => $pt->title,
                'status'            => $pt->status,
                'priority'          => $pt->priority ?? 'medium',
                'due_date'          => $pt->due_date ? Carbon::parse($pt->due_date)->format('Y-m-d') : null,
                'completed_at'      => $completedAt ? Carbon::parse($completedAt)->format('Y-m-d') : null,
                'deliverable_title' => $deliverableTitle,
                'client_company'    => $clientCompany,
                'subtasks_done'     => 0,
                'subtasks_total'    => 0,
                'subtasks'          => [],
                'is_completed'      => $isCompleted,
                'is_on_time'        => $isOnTime,
            ];
        });

        $allTasks = $formattedDaily->concat($formattedProd)->values();
        $completedCount = $allTasks->filter(fn($t) => $t['is_completed'] || in_array($t['status'], ['done', 'completed']))->count();

        $projects = $allTasks
            ->filter(fn($t) => !empty($t['client_company']))
            ->map(fn($t) => $t['client_company'])
            ->unique()->values();

        $deliverables = $allTasks
            ->filter(fn($t) => !empty($t['deliverable_title']))
            ->map(fn($t) => $t['deliverable_title'])
            ->unique()->values();

        $completionRate = $allTasks->count() > 0
            ? round(($completedCount / $allTasks->count()) * 100, 1)
            : 0;

        return [
            'user' => [
                'id'         => $staff->id,
                'name'       => $staff->name,
                'avatar'     => $staff->avatar,
                'department' => $staff->departmentRelation?->name,
            ],
            'summary' => [
                'assigned'           => $allTasks->count(),
                'completed'          => $completedCount,
                'completion_rate'    => $completionRate,
                'subtasks_done'      => 0,
                'subtasks_total'     => 0,
                'projects_count'     => $projects->count(),
                'deliverables_count' => $deliverables->count(),
                'projects'           => $projects,
                'deliverables'       => $deliverables,
            ],
            'tasks' => $allTasks,
        ];
    }

    /**
     * Show a single report.
     */
    public function show(string $id)
    {
        $user  = Auth::user();
        $report = WeeklyStaffReport::with([
            'user:id,name,avatar,department_id',
            'department:id,name',
            'manager:id,name',
            'reviewer:id,name',
            'approver:id,name',
            'items',
        ])->findOrFail($id);

        if ($report->user_id !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        if ($report->status === 'draft') {
            $freshSummary = $this->calculateAutoSummary(
                $report->user_id,
                Carbon::parse($report->week_start),
                Carbon::parse($report->week_end)
            );
            $report->update(['auto_summary_json' => $freshSummary]);
            $report->auto_summary_json = $freshSummary;
        }

        return response()->json(['success' => true, 'data' => $report]);
    }

    /**
     * Update manual commentary fields.
     */
    public function update(Request $request, string $id)
    {
        $user   = Auth::user();
        $report = WeeklyStaffReport::findOrFail($id);

        if ($report->user_id !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        if ($report->status === 'locked') {
            return response()->json(['success' => false, 'message' => 'Report is locked.'], 422);
        }

        $data = $request->validate([
            'what_happened'    => 'nullable|string',
            'what_went_well'   => 'nullable|string',
            'what_went_wrong'  => 'nullable|string',
            'why_it_went_wrong' => 'nullable|string',
            'support_needed'   => 'nullable|string',
            'next_week_plan'   => 'nullable|string',
            'risk_level'       => 'nullable|in:low,medium,high,critical',
        ]);

        $report->update($data);

        return response()->json(['success' => true, 'data' => $report]);
    }

    /**
     * Submit a draft report.
     */
    public function submit(Request $request, string $id)
    {
        $user   = Auth::user();
        $report = WeeklyStaffReport::findOrFail($id);

        if ($report->user_id !== $user->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        if (!in_array($report->status, ['draft', 'rejected'])) {
            return response()->json(['success' => false, 'message' => 'Cannot submit from current status.'], 422);
        }

        $input = $request->only([
            'what_happened', 'what_went_well', 'what_went_wrong',
            'why_it_went_wrong', 'root_cause_category', 'support_needed',
            'next_week_plan', 'risk_level'
        ]);

        $updateData = array_merge(array_filter($input, fn($v) => !is_null($v)), [
            'status'       => 'submitted',
            'submitted_at' => now(),
        ]);

        $report->update($updateData);

        return response()->json(['success' => true, 'data' => $report]);
    }

    /**
     * Manager approves a report.
     */
    public function approve(Request $request, string $id)
    {
        $user = Auth::user();
        if (!$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $report = WeeklyStaffReport::findOrFail($id);
        $report->update([
            'status'      => 'approved',
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'approved_by' => $user->id,
            'approved_at' => now(),
        ]);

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

        $report = WeeklyStaffReport::findOrFail($id);
        $report->update([
            'status'      => 'rejected',
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
        ]);

        return response()->json(['success' => true, 'data' => $report]);
    }

    public function staffTasks(Request $request)
    {
        $user = Auth::user();
        $targetUserId = (int) $request->input('user_id', $user->id);

        if ($targetUserId !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $weekStart = $request->filled('week_start')
            ? Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);

        $weekEnd = $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        $targetUser = User::with('departmentRelation')->findOrFail($targetUserId);
        $data = $this->buildUserTaskData($targetUser, $weekStart, $weekEnd);

        return response()->json(['success' => true, 'data' => $data['tasks']]);
    }

    /**
     * Helper to get deliverables for a user relevant to a specific week.
     */
    private function getDeliverablesForWeek(int $targetUserId, string $targetUserName, Carbon $weekStart, Carbon $weekEnd)
    {
        $deliverables = ProdDeliverable::with([
            'contract:id,title,client_name',
            'assignedTo:id,name,position',
            'completedBy:id,name',
            'tasks' => function ($q) {
                $q->select('id', 'prod_deliverable_id', 'title', 'status', 'due_date', 'completed_at', 'updated_at', 'assignee_id');
            },
            'tasks.assignees:id,name',
        ])
        ->where(function ($q) use ($targetUserId, $targetUserName) {
            $q->where('assigned_to', $targetUserId)
              ->orWhere('requested_by_user_id', $targetUserId);
            if (!empty($targetUserName)) {
                $q->orWhere('assigned_team', $targetUserName);
            }
            $q->orWhereHas('tasks', function ($tq) use ($targetUserId) {
                $tq->where('assignee_id', $targetUserId)
                   ->orWhereHas('assignees', fn($aq) => $aq->where('users.id', $targetUserId));
            });
        })
        ->where('due_date', '>=', $weekStart->toDateString())
        ->where('due_date', '<=', $weekEnd->toDateString())
        ->orderBy('due_date')
        ->get();

        return $deliverables->map(function ($d) {
            $isCompleted = in_array($d->status, ['completed', 'done']);
            $d->effective_completed_at = $isCompleted ? ($d->completed_at ?? $d->updated_at) : null;
            return $d;
        });
    }

    public function staffDeliverables(Request $request)
    {
        $user = Auth::user();
        $targetUserId = (int) $request->input('user_id', $user->id);

        if ($targetUserId !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $weekStart = $request->filled('week_start')
            ? Carbon::parse($request->week_start)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);

        $weekEnd = $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        $targetUser = User::find($targetUserId);
        $targetUserName = $targetUser ? $targetUser->name : '';
        $targetUserPosition = $targetUser ? $targetUser->position : '';

        $filtered = $this->getDeliverablesForWeek($targetUserId, $targetUserName, $weekStart, $weekEnd);

        return response()->json([
            'success' => true,
            'data' => $filtered->values()->map(function ($d) use ($weekEnd, $targetUser, $targetUserName, $targetUserPosition) {
                $isCompleted = in_array($d->status, ['completed', 'done']);
                $completedAt = $isCompleted ? ($d->effective_completed_at ?? $d->completed_at) : null;
                $isOverdue = !$isCompleted && $d->due_date && Carbon::parse($d->due_date)->lt(Carbon::now()->startOfDay());
                $statusDisplay = $isCompleted ? 'done' : ($isOverdue ? 'overdue' : ($d->status ?? 'in_progress'));

                // Determine Role: Priority: 1. Deliverable assignment role 2. Work/production role 3. Position fallback
                $role = null;
                if (!empty($d->assignedTo?->position)) {
                    $role = $d->assignedTo->position;
                } elseif (!empty($targetUserPosition)) {
                    $role = $targetUserPosition;
                } else {
                    $typeMap = [
                        'design' => 'Graphic Designer',
                        'video' => 'Video Editor',
                        'production' => 'Production Specialist',
                        'post' => 'Post-Production Editor',
                        'photo' => 'Photographer',
                        'content' => 'Content Creator',
                        'copy' => 'Copywriter',
                        'social' => 'Social Media Specialist',
                        'ads' => 'Performance Marketer',
                        'it_support' => 'IT Support',
                    ];
                    $cleanType = strtolower(str_replace(['-', ' '], '_', $d->type ?? ''));
                    $role = $typeMap[$cleanType] ?? 'Production Specialist';
                }

                // Determine Completed By
                $completedByName = null;
                if ($isCompleted) {
                    $completedByName = $d->completedBy?->name ?? $d->assignedTo?->name ?? $targetUserName;
                }

                $isCompletedLate = $isCompleted && $d->due_date && $completedAt && Carbon::parse($completedAt)->gt(Carbon::parse($d->due_date)->endOfDay());
                $overdueDays = $d->due_date ? (int) max(0, Carbon::parse($d->due_date)->startOfDay()->diffInDays(Carbon::parse($completedAt ?? now())->startOfDay())) : 0;

                return [
                    'id'                => $d->id,
                    'name'              => $d->name,
                    'type'              => $d->type,
                    'role'              => $role,
                    'status'            => $statusDisplay,
                    'due_date'          => $d->due_date ? Carbon::parse($d->due_date)->toDateString() : null,
                    'original_due_date' => $d->original_due_date ? Carbon::parse($d->original_due_date)->toDateString() : ($d->due_date ? Carbon::parse($d->due_date)->toDateString() : null),
                    'completed_at'      => $completedAt ? Carbon::parse($completedAt)->toDateTimeString() : null,
                    'completed_by_name' => $completedByName,
                    'owner_name'        => $d->assignedTo?->name ?? $targetUserName,
                    'contract_title'    => $d->contract?->title,
                    'client_name'       => $d->contract?->client_name,
                    'assigned_to_name'  => $d->assignedTo?->name,
                    'result_outcome'    => null,
                    'overdue_reason'    => $d->overdue_reason,
                    'is_completed_late' => $isCompletedLate,
                    'overdue_days'      => $overdueDays,
                ];
            })->values()
        ]);
    }

    private function calculateAutoSummary($targetUserId, Carbon $weekStart, Carbon $weekEnd): array
    {
        $targetUser = User::find($targetUserId);
        $targetUserName = $targetUser ? $targetUser->name : '';

        // Query Tasks (Daily + ProdTask) strictly scoped by due_date
        $dailyTasks = Task::where('user_id', $targetUserId)
            ->where('due_date', '>=', $weekStart->toDateString())
            ->where('due_date', '<=', $weekEnd->toDateString())
            ->get();

        $prodTasks = ProdTask::where(function ($q) use ($targetUserId) {
                $q->where('assignee_id', $targetUserId)
                  ->orWhereHas('assignees', fn($aq) => $aq->where('users.id', $targetUserId));
            })
            ->where('due_date', '>=', $weekStart->toDateString())
            ->where('due_date', '<=', $weekEnd->toDateString())
            ->get();

        $totalAssigned = $dailyTasks->count() + $prodTasks->count();

        // Completed tasks belonging to this week's due date scope
        $completedDaily = $dailyTasks->filter(function ($t) {
            return (bool)$t->is_completed || in_array(strtolower(trim((string)$t->status)), ['done', 'completed']);
        });

        $completedProd = $prodTasks->filter(function ($pt) {
            return in_array(strtolower(trim((string)$pt->status)), ['done', 'completed']);
        });

        $totalCompleted = $completedDaily->count() + $completedProd->count();

        $overdueDaily = $dailyTasks->filter(function($t) {
            return !$t->is_completed && $t->due_date && Carbon::parse($t->due_date)->lt(Carbon::now()->startOfDay());
        })->count();

        $overdueProd = $prodTasks->filter(function($pt) {
            return !in_array($pt->status, ['done', 'completed', 'cancelled']) && $pt->due_date && Carbon::parse($pt->due_date)->lt(Carbon::now()->startOfDay());
        })->count();

        $deliverablesCount = $this->getDeliverablesForWeek($targetUserId, $targetUserName, $weekStart, $weekEnd)->count();

        $timeLogged = DB::table('prod_time_logs')
            ->where('user_id', $targetUserId)
            ->whereBetween('logged_at', [$weekStart->startOfDay(), $weekEnd->endOfDay()])
            ->sum('minutes');

        $attendanceCount = AttendanceRecord::where('user_id', $targetUserId)
            ->where(function ($q) use ($weekStart, $weekEnd) {
                $q->whereBetween('date', [$weekStart->toDateString(), $weekEnd->toDateString()])
                  ->orWhereBetween('check_in_at', [$weekStart->startOfDay(), $weekEnd->endOfDay()]);
            })
            ->where(function ($q) {
                $q->whereNotNull('check_in_at')
                  ->orWhereIn('status', ['present', 'late', 'on_time', 'on-time', 'overtime', 'half_day', 'half-day'])
                  ->orWhereNotIn('status', ['absent', 'leave']);
            })
            ->count();

        $onTimeDaily = $completedDaily->filter(function($t) {
            $completedAt = $t->completed_at ?? $t->updated_at;
            return $t->due_date && $completedAt && $completedAt->lte(Carbon::parse($t->due_date)->endOfDay()->addDay());
        })->count();

        $onTimeProd = $completedProd->filter(function($pt) {
            $completedAt = $pt->completed_at ?? $pt->updated_at;
            return $pt->due_date && $completedAt && Carbon::parse($completedAt)->lte(Carbon::parse($pt->due_date)->endOfDay()->addDay());
        })->count();

        $totalOnTime = $onTimeDaily + $onTimeProd;

        return [
            'assigned_tasks'       => $totalAssigned,
            'completed_tasks'      => $totalCompleted,
            'completion_rate'      => $totalAssigned > 0 ? round(($totalCompleted / $totalAssigned) * 100, 1) : 0,
            'overdue_tasks'        => $overdueDaily + $overdueProd,
            'on_time_completed'    => $totalOnTime,
            'on_time_rate'         => $totalCompleted > 0 ? round(($totalOnTime / $totalCompleted) * 100, 1) : 0,
            'deliverables_touched' => $deliverablesCount,
            'time_logged_minutes'  => (int) $timeLogged,
            'attendance_days'      => $attendanceCount,
            'generated_at'         => Carbon::now()->toIso8601String(),
        ];
    }

    /**
     * Export PowerPoint (.pptx) report for weekly staff review.
     */
    public function exportPptx(Request $request, $staffId)
    {
        $user = Auth::user();
        $targetUserId = (int) $staffId;

        if ($user && $targetUserId !== $user->id && !$user->hasPermission('reports.team.view')) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $weekStartParam = $request->input('weekStart', $request->input('week_start'));
        $weekEndParam = $request->input('weekEnd', $request->input('week_end'));

        $weekStart = $weekStartParam
            ? Carbon::parse($weekStartParam)->startOfWeek(Carbon::MONDAY)
            : Carbon::now()->startOfWeek(Carbon::MONDAY);

        $weekEnd = $weekEndParam
            ? Carbon::parse($weekEndParam)->endOfWeek(Carbon::SUNDAY)
            : $weekStart->copy()->endOfWeek(Carbon::SUNDAY);

        $targetUser = User::with('departmentRelation')->findOrFail($targetUserId);

        // 1. Get or calculate report summary
        $report = WeeklyStaffReport::where('user_id', $targetUserId)
            ->whereDate('week_start', $weekStart->toDateString())
            ->first();

        $autoSummary = $report && $report->status !== 'draft' && $report->auto_summary_json
            ? $report->auto_summary_json
            : $this->calculateAutoSummary($targetUserId, $weekStart, $weekEnd);

        // 2. Query tasks & deliverables using the exact canonical methods
        $taskData = $this->buildUserTaskData($targetUser, $weekStart, $weekEnd);
        $tasks = $taskData['tasks'] ?? [];

        $delivData = $this->staffDeliverables($request);
        $deliverables = json_decode($delivData->getContent(), true)['data'] ?? [];

        // 3. Assemble complete presentation payload
        $payload = [
            'staffName' => $targetUser->name,
            'departmentName' => $targetUser->departmentRelation?->name ?? ($targetUser->department ?? 'Production'),
            'weekStart' => $weekStart->toDateString(),
            'weekEnd' => $weekEnd->toDateString(),
            'status' => $report?->status ?? 'Draft',
            'kpis' => [
                'assignedTasks' => (int) ($autoSummary['assigned_tasks'] ?? 0),
                'completedTasks' => (int) ($autoSummary['completed_tasks'] ?? 0),
                'completionRate' => (float) ($autoSummary['completion_rate'] ?? 0),
                'overdueTasks' => (int) ($autoSummary['overdue_tasks'] ?? 0),
                'onTimeRate' => (float) ($autoSummary['on_time_rate'] ?? 0),
                'deliverablesTouched' => (int) ($autoSummary['deliverables_touched'] ?? 0),
                'timeLoggedMinutes' => (int) ($autoSummary['time_logged_minutes'] ?? 0),
                'attendanceDays' => (int) ($autoSummary['attendance_days'] ?? 0),
            ],
            'tasks' => $tasks,
            'deliverables' => $deliverables,
            'commentary' => [
                'whatHappened' => $report?->what_happened,
                'whatWentWell' => $report?->what_went_well,
                'whatWentWrong' => $report?->what_went_wrong,
                'whyItWentWrong' => $report?->why_it_went_wrong,
                'rootCauseCategory' => $report?->root_cause_category,
                'supportNeeded' => $report?->support_needed,
                'nextWeekPlan' => $report?->next_week_plan,
            ],
        ];

        // 4. Invoke node CLI bridge
        $tempJson = tempnam(sys_get_temp_dir(), 'pptx_json_');
        $tempPptx = tempnam(sys_get_temp_dir(), 'pptx_out_') . '.pptx';
        file_put_contents($tempJson, json_encode($payload));

        $projectRoot = base_path('..');
        $scriptPath = $projectRoot . DIRECTORY_SEPARATOR . 'bin' . DIRECTORY_SEPARATOR . 'export-weekly-report-pptx.js';

        $cmd = "node " . escapeshellarg($scriptPath) . " " . escapeshellarg($tempPptx) . " " . escapeshellarg($tempJson);
        exec($cmd, $output, $returnCode);

        @unlink($tempJson);

        if ($returnCode !== 0 || !file_exists($tempPptx)) {
            @unlink($tempPptx);
            return response()->json(['success' => false, 'message' => 'Unable to generate PowerPoint report.'], 500);
        }

        $staffClean = preg_replace('/[^a-zA-Z0-9_\-]/', '', str_replace(' ', '_', $targetUser->name));
        $startClean = $weekStart->format('d-M-Y');
        $endClean = $weekEnd->format('d-M-Y');
        $fileName = "Weekly_Report_{$staffClean}_{$startClean}_to_{$endClean}.pptx";

        return response()->download($tempPptx, $fileName, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ])->deleteFileAfterSend(true);
    }
}

