<?php

namespace App\Http\Controllers\Api\Work;

use App\Constants\CreditFlow;
use App\Http\Controllers\Controller;
use App\Models\CrmContract;
use App\Models\ContractPeriod;
use App\Models\ContractPeriodQuota;
use App\Models\CreditCatalogue;
use App\Models\DeliverableTemplate;
use App\Models\ProdDeliverable;
use App\Services\CreditService;
use App\Models\ProdTask;
use App\Models\ProdTaskAttachment;
use App\Models\ProdTaskGroup;
use App\Models\ProdSubtask;
use App\Models\ProdRequestInbox;
use App\Models\ServicePackage;
use App\Models\TaskGroupTemplate;
use App\Models\TplTaskItem;
use App\Models\TaskTemplate;
use App\Models\ProdMilestone;
use App\Models\CrmInvoice;
use App\Models\User;
use App\Services\TelegramService;
use App\Support\WorkStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Carbon\Carbon;
use App\Models\ActivityLog;

class ProductionController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    private function extractRequestNotepadText(?string $notes, ?string $description): ?string
    {
        $direct = trim((string) $notes);
        if ($direct !== '') {
            return $direct;
        }

        $text = str_replace(["\r\n", "\r"], "\n", trim((string) $description));
        if ($text === '') {
            return null;
        }

        if (preg_match('/(?:^|\n)(script(?:\s*text)?|notepad|client\s*note)\s*:\s*(.+)$/im', $text, $matches)) {
            $value = trim((string) ($matches[2] ?? ''));
            if ($value !== '') {
                return $value;
            }
        }

        return null;
    }

    private function createClientNoteAttachment(ProdDeliverable $deliverable, string $content): void
    {
        $body = trim($content);
        if ($body === '') {
            return;
        }

        $actorId = Auth::id();
        if (!$actorId) {
            return;
        }

        $baseName = Str::slug(Str::limit($deliverable->name ?: 'request-note', 40, ''), '-');
        if ($baseName === '') {
            $baseName = 'request-note';
        }

        $displayName = $baseName . '-client-note-' . now()->format('Y-m-d') . '.txt';
        $storedName = $baseName . '-client-note-' . Str::lower(Str::random(6)) . '.txt';
        $path = 'prod_attachments/deliverables/' . $deliverable->id . '/' . $storedName;

        Storage::disk('public')->put($path, $body);

        ProdTaskAttachment::create([
            'user_id'             => $actorId,
            'prod_deliverable_id' => $deliverable->id,
            'prod_task_id'        => null,
            'filename'            => $displayName,
            'path'                => $path,
            'mime_type'           => 'text/plain',
            'size'                => mb_strlen($body, '8bit'),
            'is_client_note'      => true,
            'content'             => $body,
        ]);
    }

    // ─── HELPERS ──────────────────────────────────────────────────────

    private function buildQuotaUsage(int $contractId, ?array $quotaConfig, ?array $preloadedCounts = null): array
    {
        if (empty($quotaConfig)) {
            return [];
        }

        $usedCounts = $preloadedCounts ?? ProdDeliverable::where('crm_contract_id', $contractId)
            ->whereNull('deleted_at')
            ->whereNotIn('status', ['cancelled'])
            ->selectRaw('type, SUM(quota_consumed) as used')
            ->groupBy('type')
            ->pluck('used', 'type')
            ->toArray();

        $result = [];
        foreach ($quotaConfig as $type => $total) {
            $used = (int) ($usedCounts[$type] ?? 0);
            $result[] = [
                'type'  => $type,
                'used'  => $used,
                'total' => (int) $total,
                'pct'   => $total > 0 ? round(($used / $total) * 100) : 0,
            ];
        }

        return $result;
    }

    private function isPrivilegedProductionActor(?User $user): bool
    {
        if (!$user) {
            return false;
        }

        if ($user->isAdmin() || $user->isManager()) {
            return true;
        }

        return $user->hasAnyRole([
            'admin',
            'administrator',
            'super_admin',
            'operation-director',
            'it-assistant',
            'production_manager',
            'manager',
        ]);
    }

    private function taskIsAssignedToUser(ProdTask $task, int $userId): bool
    {
        if ((int) $task->assignee_id === $userId) {
            return true;
        }

        if ($task->relationLoaded('assignees')) {
            return $task->assignees->contains('id', $userId);
        }

        return $task->assignees()->where('users.id', $userId)->exists();
    }

    private function canUserMutateTaskProgress(ProdTask $task, ?User $user): bool
    {
        if (!$user) {
            return false;
        }

        // Direct task assignee can complete and mutate their own task
        if ($this->taskIsAssignedToUser($task, (int) $user->id)) {
            return true;
        }

        // If the task is assigned to another user, no one else can complete or mutate it
        $hasAssignee = !empty($task->assignee_id) || (
            $task->relationLoaded('assignees')
                ? $task->assignees->isNotEmpty()
                : $task->assignees()->exists()
        );
        if ($hasAssignee) {
            return false;
        }

        // If task is unassigned, allow deliverable handler/owner
        $deliverable = $task->relationLoaded('deliverable') ? $task->deliverable : $task->deliverable()->first();
        if ($deliverable) {
            if (
                (int) $deliverable->assigned_to === (int) $user->id
                || (int) $deliverable->requested_by_user_id === (int) $user->id
                || (int) $deliverable->assigned_by === (int) $user->id
            ) {
                return true;
            }

            $userName = $user->name;
            if ($userName && !empty($deliverable->assigned_team) && (
                strtolower(trim($deliverable->assigned_team)) === strtolower(trim($userName)) ||
                str_contains(strtolower($deliverable->assigned_team), strtolower($userName))
            )) {
                return true;
            }
        }

        return false;
    }

    private function formatContract(
        CrmContract $c,
        bool $withDeliverables = false,
        ?object $preloadedStats = null,
        ?array $preloadedQuota = null,
        ?int $preloadedNewRequests = null,
        ?string $targetMonth = null,
        ?array $deliverableMonths = null
    ): array {
        $package     = $c->package;
        $quotaConfig = $package && $package->quota_config ? (array) $package->quota_config : null;

        if ($preloadedStats !== null) {
            $totalTasks    = (int) ($preloadedStats->total_tasks ?? 0);
            $doneTasks     = (int) ($preloadedStats->done_tasks ?? 0);
            $overdueTasks  = (int) ($preloadedStats->overdue_tasks ?? 0);
            $inReviewTasks = (int) ($preloadedStats->in_review ?? 0);
            $todayTasks    = (int) ($preloadedStats->today_tasks ?? 0);
            $weekTasks     = (int) ($preloadedStats->week_tasks ?? 0);
            $totalDelivs   = (int) ($preloadedStats->total_deliverables ?? 0);
            $doneDelivs    = (int) ($preloadedStats->done_deliverables ?? 0);
        } elseif ($targetMonth && $targetMonth !== 'all') {
            $delivScope = ProdDeliverable::where('crm_contract_id', $c->id)->whereNull('deleted_at');
            if ($targetMonth === 'unscheduled') {
                $delivScope->whereNull('due_date');
            } else {
                $delivScope->whereRaw("DATE_FORMAT(due_date, '%Y-%m') = ?", [$targetMonth]);
            }
            $scopedDelivIds = $delivScope->pluck('id')->all();

            $totalDelivs = count($scopedDelivIds);
            $doneDelivs  = empty($scopedDelivIds) ? 0 : ProdDeliverable::whereIn('id', $scopedDelivIds)->whereIn('status', ['completed', 'done'])->count();

            $taskScope   = empty($scopedDelivIds) ? null : ProdTask::whereIn('prod_deliverable_id', $scopedDelivIds)->whereNull('deleted_at');
            $totalTasks  = $taskScope ? (clone $taskScope)->count() : 0;
            $doneTasks   = $taskScope ? (clone $taskScope)->whereIn('status', ['done', 'completed'])->count() : 0;
            $overdueTasks= $taskScope ? (clone $taskScope)->whereNotIn('status', ['done', 'completed', 'cancelled'])->whereNotNull('due_date')->where('due_date', '<', now()->toDateString())->count() : 0;
            $inReviewTasks = $taskScope ? (clone $taskScope)->where('status', 'review')->count() : 0;
            $todayTasks  = $taskScope ? (clone $taskScope)->whereNotIn('status', ['done', 'completed', 'cancelled'])->whereNotNull('due_date')->whereDate('due_date', now()->toDateString())->count() : 0;
            $weekTasks   = $taskScope ? (clone $taskScope)->whereNotIn('status', ['done', 'completed', 'cancelled'])->whereNotNull('due_date')->whereBetween('due_date', [now()->addDay()->toDateString(), now()->addDays(7)->toDateString()])->count() : 0;
        } else {
            $totalTasks    = ProdTask::where('crm_contract_id', $c->id)->whereNull('deleted_at')->count();
            $doneTasks     = ProdTask::where('crm_contract_id', $c->id)->whereIn('status', ['done', 'completed'])->whereNull('deleted_at')->count();
            $overdueTasks  = ProdTask::where('crm_contract_id', $c->id)
                ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNotNull('due_date')
                ->where('due_date', '<', now()->toDateString())
                ->whereNull('deleted_at')
                ->count();
            $inReviewTasks = ProdTask::where('crm_contract_id', $c->id)
                ->where('status', 'review')
                ->whereNull('deleted_at')
                ->count();
            $todayTasks = ProdTask::where('crm_contract_id', $c->id)
                ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNotNull('due_date')
                ->whereDate('due_date', now()->toDateString())
                ->whereNull('deleted_at')
                ->count();
            $weekTasks = ProdTask::where('crm_contract_id', $c->id)
                ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNotNull('due_date')
                ->whereBetween('due_date', [now()->addDay()->toDateString(), now()->addDays(7)->toDateString()])
                ->whereNull('deleted_at')
                ->count();
            $totalDelivs = ProdDeliverable::where('crm_contract_id', $c->id)->whereNull('deleted_at')->count();
            $doneDelivs  = ProdDeliverable::where('crm_contract_id', $c->id)->whereIn('status', ['completed', 'done'])->whereNull('deleted_at')->count();
        }

        $newRequests = $preloadedNewRequests ?? ProdRequestInbox::where('crm_contract_id', $c->id)
            ->whereIn('status', ['new', 'submitted', 'Submitted'])
            ->whereNull('deleted_at')
            ->count();

        $base = [
            'id'                   => $c->id,
            'title'                => $c->title,
            'client_name'          => $c->client_name,
            'crm_client_id'        => $c->crm_client_id,
            'service'              => $c->service,
            'contract_type'        => $c->contract_type,
            'status'               => $c->status,
            'start_date'           => $c->start_date?->toDateString(),
            'end_date'             => $c->end_date?->toDateString(),
            'progress'             => $c->progress,
            'value'                => (float) $c->value,
            'currency'             => $c->currency,
            'package_id'           => $c->package_id,
            'package_name'         => $package?->name,
            'quota_config'         => $quotaConfig,
            'quota_usage'          => $this->buildQuotaUsage($c->id, $quotaConfig, $preloadedQuota),
            'viewing_month'        => $targetMonth,
            'viewing_month_label'  => ($targetMonth && $targetMonth !== 'all')
                ? ($targetMonth === 'unscheduled' ? 'Unscheduled' : \Carbon\Carbon::createFromFormat('Y-m', $targetMonth)->format('F Y'))
                : null,
            'deliverable_months'   => $deliverableMonths ?? $this->getContractDeliverableMonths($c->id),
            'stats'                => [
                'total_tasks'        => $totalTasks,
                'done_tasks'         => $doneTasks,
                'overdue_tasks'      => $overdueTasks,
                'today_tasks'        => $todayTasks,
                'week_tasks'         => $weekTasks,
                'in_review'          => $inReviewTasks,
                'new_requests'       => $newRequests,
                'total_deliverables' => $totalDelivs,
                'done_deliverables'  => $doneDelivs,
            ],
        ];

        if ($withDeliverables) {
            $delivQuery = ProdDeliverable::with([
                    'tasks.assignee:id,name,email',
                    'tasks.assignees',
                    'tasks.subtasks',
                    'tasks.group:id,name',
                    'taskGroups.tasks',
                    'inboxItems:id,converted_deliverable_id,notes,description',
                    'period',
                    'requestedByUser:id,name',
                    'template:id,name',
                    'assignedTo:id,name',
                    'assignedBy:id,name',
                ])
                ->where('crm_contract_id', $c->id)
                ->whereNull('deleted_at')
                ->orderBy('sort_order')
                ->orderBy('created_at');

            if ($targetMonth && $targetMonth !== 'all') {
                if ($targetMonth === 'unscheduled') {
                    $delivQuery->whereNull('due_date');
                } else {
                    $delivQuery->whereRaw("DATE_FORMAT(due_date, '%Y-%m') = ?", [$targetMonth]);
                }
            }

            $deliverables = $delivQuery->get();

            $base['deliverables'] = $deliverables->map(fn ($d) => $this->formatDeliverable($d, true))->values();
        }

        return $base;
    }

    private function resolveValidType(?string $input, ?string $title, ?string $serviceName = null): string
    {
        $text = mb_strtolower(trim(($title ?? '') . ' ' . ($serviceName ?? '')));
        $inputType = strtolower(trim((string) $input));

        // If input type is provided and NOT an IT support type, respect it
        if (!empty($inputType) && !in_array($inputType, ['it-support', 'it_support'])) {
            return $inputType;
        }

        // If text explicitly contains IT support keywords, keep it as IT support
        if (preg_match('/\b(it|support|hardware|software|network|access|bug|permission)\b/i', $text)) {
            return 'it-support';
        }

        // Infer correct type from title / service name keywords
        if (preg_match('/video|film|clip|reel|tiktok|shoot|production|promo|promotion/i', $text)) {
            return 'video';
        }
        if (preg_match('/design|logo|banner|poster|artwork|graphic|visual/i', $text)) {
            return 'design';
        }
        if (preg_match('/post|content|copy|caption|article|social/i', $text)) {
            return 'post';
        }
        if (preg_match('/\bad\b|ads|marketing|campaign/i', $text)) {
            return 'ads';
        }

        return (!empty($inputType) && !in_array($inputType, ['it-support', 'it_support'])) ? $inputType : 'other';
    }

    private function formatDeliverable(ProdDeliverable $d, bool $withTasks = false): array
    {
        // Auto-correct wrongly set 'it-support' types for non-IT deliverables (e.g. Video, Promotion, Design)
        $rawType = strtolower(trim((string) $d->type));
        if (in_array($rawType, ['it-support', 'it_support'])) {
            $nameText = mb_strtolower($d->name);
            if (!preg_match('/\b(it|support|hardware|software|network|access|bug)\b/i', $nameText)) {
                $correctedType = $this->resolveValidType(null, $d->name);
                if ($correctedType !== 'it-support') {
                    $d->type = $correctedType;
                }
            }
        }

        $base = [
            'id'                      => $d->id,
            'name'                    => $d->name,
            'type'                    => $d->type,
            'status'                  => $d->status,
            'due_date'                => $d->due_date?->toDateString(),
            'assigned_team'           => $d->assigned_team,
            'assigned_to'             => $d->assigned_to,
            'assigned_to_name'        => $d->assignedTo?->name ?? $d->assigned_team,
            'assigned_at'             => $d->assigned_at?->toISOString(),
            'assigned_by'             => $d->assigned_by,
            'assigned_by_name'        => $d->assignedBy?->name,
            'notes'                   => $d->notes,
            'quota_consumed'          => $d->quota_consumed,
            'sort_order'              => $d->sort_order,
            // Period tracking
            'contract_period_id'      => $d->contract_period_id,
            'period_month'            => $d->period?->period_month,
            'request_date'            => $d->request_date?->toDateString(),
            'requested_by'            => $d->requested_by,
            'requested_by_user_id'    => $d->requested_by_user_id,
            'requested_by_name'       => $d->requestedByUser?->name,
            'request_ids'             => $d->relationLoaded('inboxItems')
                ? $d->inboxItems->pluck('id')->map(fn ($id) => (int) $id)->values()->all()
                : $d->inboxItems()->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
            'request_notes'           => (function () use ($d) {
                $notesArr = [];
                try {
                    if ($d->relationLoaded('inboxItems') && $d->inboxItems->isNotEmpty()) {
                        foreach ($d->inboxItems as $item) {
                            if (!empty($item->description)) { $notesArr[] = trim($item->description); }
                            if (!empty($item->notes)) { $notesArr[] = trim($item->notes); }
                        }
                    }
                    if (!empty($d->notes)) { $notesArr[] = trim($d->notes); }
                    if (!empty($d->carry_over_note)) { $notesArr[] = "Carry Over: " . trim($d->carry_over_note); }
                    if ($d->relationLoaded('tasks') && $d->tasks->isNotEmpty()) {
                        foreach ($d->tasks as $t) {
                            if (isset($t->description) && !empty($t->description)) {
                                $notesArr[] = "Task Objective (" . $t->title . "): " . trim($t->description);
                            }
                        }
                    }
                } catch (\Throwable $e) {
                    // Prevent any exception from crashing the PHP HTTP process
                }
                return !empty($notesArr) ? implode("\n\n", array_unique($notesArr)) : null;
            })(),
            // Extra / carry-over
            'is_extra'                => (bool) $d->is_extra,
            'extra_charge'            => $d->extra_charge ? (float) $d->extra_charge : null,
            'is_carry_over'           => (bool) $d->is_carry_over,
            'carry_over_note'         => $d->carry_over_note,
            // Template
            'deliverable_template_id' => $d->deliverable_template_id,
            'template_name'           => $d->template?->name,
            // Timestamps & Overdue Audit
            'completed_at'            => $d->completed_at?->toISOString(),
            'completed_by'            => $d->completed_by,
            'completed_by_name'       => $d->relationLoaded('completedBy') ? $d->completedBy?->name : ($d->completed_by ? User::where('id', $d->completed_by)->value('name') : null),
            'completedBy'             => ($d->relationLoaded('completedBy') && $d->completedBy) ? [
                'id'          => $d->completedBy->id,
                'name'        => $d->completedBy->name,
                'displayName' => $d->completedBy->name,
            ] : ($d->completed_by ? [
                'id'          => $d->completed_by,
                'name'        => User::where('id', $d->completed_by)->value('name'),
                'displayName' => User::where('id', $d->completed_by)->value('name'),
            ] : null),
            'original_due_date'       => $d->original_due_date?->toDateString() ?? $d->due_date?->toDateString(),
            'overdue_reason'          => $d->overdue_reason,
            'is_overdue'              => $d->isOverdue(),
            'overdue_days'            => $d->overdue_days,
            'is_completed_late'       => $d->isCompletedLate(),
            'updated_at'              => $d->updated_at?->toISOString(),
            'created_at'              => $d->created_at?->toISOString(),
        ];

        if ($withTasks) {
            $base['task_groups'] = $d->relationLoaded('taskGroups') ? $d->taskGroups->map(fn ($g) => [
                'id'               => $g->id,
                'name'             => $g->name,
                'responsible_role' => $g->responsible_role,
                'due_date'         => $g->due_date?->toDateString(),
                'status'           => $g->status,
                'order_index'      => $g->order_index,
                'progress'         => $g->progress,
                'tasks_count_done' => $g->tasks_count_done,
                'tasks_count_total'=> $g->tasks_count_total,
                'tasks'            => $g->relationLoaded('tasks') ? $g->tasks->map(fn ($t) => $this->formatTask($t))->values() : [],
            ])->values() : [];
            $base['tasks'] = $d->relationLoaded('tasks') ? $d->tasks->map(fn ($t) => $this->formatTask($t))->values() : [];
        } else {
            $base['task_count']       = $d->tasks()->whereNull('deleted_at')->count();
            $base['task_group_count'] = $d->taskGroups()->count();
        }

        return $base;
    }

    private function formatTask(ProdTask $t): array
    {
        $assigneesList = [];
        if ($t->relationLoaded('assignees') && $t->assignees) {
            foreach ($t->assignees as $u) {
                $assigneesList[] = [
                    'id'          => $u->id,
                    'name'        => $u->name,
                    'assigned_at' => ($u->pivot instanceof \Illuminate\Database\Eloquent\Relations\Pivot) ? $u->pivot->assigned_at : null,
                    'assigned_by' => ($u->pivot instanceof \Illuminate\Database\Eloquent\Relations\Pivot) ? $u->pivot->assigned_by : null,
                ];
            }
        }

        // Lead assignee: first from pivot list, fallback to legacy assignee_id
        $leadId   = $assigneesList[0]['id']   ?? $t->assignee_id;
        $leadName = $assigneesList[0]['name'] ?? ($t->relationLoaded('assignee') ? $t->assignee?->name : null);

        $subtasksList = [];
        $subtaskDone  = 0;
        if ($t->relationLoaded('subtasks') && $t->subtasks) {
            foreach ($t->subtasks as $s) {
                $isDone = (bool) $s->completed;
                if ($isDone) {
                    $subtaskDone++;
                }
                $subtasksList[] = [
                    'id'                => $s->id,
                    'prod_task_id'      => $s->prod_task_id,
                    'title'             => $s->title,
                    'completed'         => $isDone,
                    'completed_at'      => $s->completed_at?->toISOString(),
                    'completed_by'      => $s->completed_by,
                    'completed_by_name' => $s->relationLoaded('completedBy') ? $s->completedBy?->name : null,
                    'sort_order'        => $s->sort_order,
                    'assignee_id'       => $s->assignee_id,
                    'assignee_name'     => $s->relationLoaded('assignee') ? $s->assignee?->name : null,
                    'updated_at'        => $s->updated_at?->toISOString(),
                ];
            }
        }

        return [
            'id'               => $t->id,
            'task_code'        => $t->task_code ?: ('TASK-' . str_pad((string) $t->id, 6, '0', STR_PAD_LEFT)),
            'formatted_id'     => $t->task_code ?: ('TASK-' . str_pad((string) $t->id, 6, '0', STR_PAD_LEFT)),
            'title'            => $t->title,
            'type'             => $t->type,
            'status'           => $t->status,
            'priority'         => $t->priority,
            'due_date'         => $t->due_date?->toDateString(),
            'description'      => $t->description,
            'from_template'    => $t->from_template,
            'task_group_id'    => $t->task_group_id,
            'task_group_name'  => $t->relationLoaded('group') ? $t->group?->name : null,
            'assignee_id'      => $leadId,
            'assignee_name'    => $leadName,
            'assignees'        => $assigneesList,
            'assigned_at'      => $t->assigned_at?->toISOString(),
            'assigned_by'      => $t->assigned_by,
            'assigned_by_name' => $t->relationLoaded('assignedBy') ? $t->assignedBy?->name : null,
            'accepted_at'      => $t->accepted_at?->toISOString(),
            'start_date'       => $t->start_date?->toDateString(),
            'completed_at'     => $t->completed_at?->toISOString(),
            'completed_by'     => $t->completed_by,
            'completed_by_name'=> $t->relationLoaded('completedBy') ? $t->completedBy?->name : null,
            'status_reason'    => $t->status_reason,
            'created_at'       => $t->created_at?->toISOString(),
            'updated_at'       => $t->updated_at?->toISOString(),
            // Stamped by myDeliverables() or computed from current user to gate UI interactions per viewer
            'is_mine'          => $t->getAttribute('is_mine') ?? (
                Auth::id()
                    ? (
                        (!empty($t->assignee_id) && (int) $t->assignee_id === (int) Auth::id())
                        || ($t->relationLoaded('assignees') && $t->assignees->contains('id', Auth::id()))
                    )
                    : null
            ),
            'subtasks'         => $subtasksList,
            'subtask_count'    => count($subtasksList),
            'subtask_done'     => $subtaskDone,
        ];
    }

    // ─── GET /work/production/stats ───────────────────────────────────
    public function stats()
    {
        $data = Cache::remember('work_production_stats', 60, function () {
            $totalQuotaSlots = 0;
            $usedQuotaSlots  = 0;

            $activeContractsList = CrmContract::with('package:id,name,quota_config')
                ->whereIn('status', ['active'])
                ->whereNull('deleted_at')
                ->get(['id', 'package_id']);

            $activeContracts = count($activeContractsList);
            $activeIds = $activeContractsList->pluck('id')->all();

            $quotaRows = !empty($activeIds)
                ? ProdDeliverable::whereIn('crm_contract_id', $activeIds)
                    ->whereNotIn('status', ['cancelled'])
                    ->whereNull('deleted_at')
                    ->selectRaw('crm_contract_id, type, sum(quota_consumed) as used')
                    ->groupBy('crm_contract_id', 'type')
                    ->get()
                : collect();

            $quotaMap = [];
            foreach ($quotaRows as $qr) {
                $quotaMap[$qr->crm_contract_id][$qr->type] = (int) $qr->used;
            }

            foreach ($activeContractsList as $c) {
                $package = $c->package;
                if ($package && $package->quota_config) {
                    $config = (array) $package->quota_config;
                    $contractUsed = $quotaMap[$c->id] ?? [];
                    foreach ($config as $type => $total) {
                        $totalQuotaSlots += (int) $total;
                        $usedQuotaSlots  += (int) ($contractUsed[$type] ?? 0);
                    }
                }
            }

            $todayStr    = now()->toDateString();
            $nextWeekStr = now()->addDays(7)->toDateString();

            // Single-pass conditional aggregation for task deadlines
            $taskDateAgg = ProdTask::whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNotNull('due_date')
                ->whereNull('deleted_at')
                ->selectRaw("
                    SUM(CASE WHEN due_date < ? THEN 1 ELSE 0 END) AS overdue_count,
                    SUM(CASE WHEN due_date = ? THEN 1 ELSE 0 END) AS today_count,
                    SUM(CASE WHEN due_date > ? AND due_date <= ? THEN 1 ELSE 0 END) AS week_count
                ", [$todayStr, $todayStr, $todayStr, $nextWeekStr])
                ->first();

            $overdueTasks = (int) ($taskDateAgg->overdue_count ?? 0);
            $todayTasks   = (int) ($taskDateAgg->today_count ?? 0);
            $weekTasks    = (int) ($taskDateAgg->week_count ?? 0);

            $inReviewTasks = ProdTask::where('status', 'review')
                ->whereNull('deleted_at')
                ->where('updated_at', '<', now()->subHours(48))
                ->count();

            $unassignedTasks = ProdTask::whereNull('assignee_id')
                ->whereNotExists(function ($sub) {
                    $sub->select(\DB::raw(1))
                        ->from('prod_task_assignees')
                        ->whereColumn('prod_task_assignees.prod_task_id', 'prod_tasks.id');
                })
                ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNull('deleted_at')
                ->count();

            $newRequests = ProdRequestInbox::whereIn('status', ['new', 'submitted', 'Submitted', 'pending'])
                ->where(function ($q) {
                    $q->where('type', '!=', 'notification')->orWhereNull('type');
                })
                ->whereNull('deleted_at')
                ->count();

            // Single-pass conditional aggregation for deliverable deadlines
            $delivDateAgg = ProdDeliverable::whereNotIn('status', ['done', 'completed', 'cancelled'])
                ->whereNotNull('due_date')
                ->whereNull('deleted_at')
                ->selectRaw("
                    SUM(CASE WHEN due_date < ? THEN 1 ELSE 0 END) AS overdue_count,
                    SUM(CASE WHEN due_date = ? THEN 1 ELSE 0 END) AS today_count,
                    SUM(CASE WHEN due_date > ? AND due_date <= ? THEN 1 ELSE 0 END) AS week_count
                ", [$todayStr, $todayStr, $todayStr, $nextWeekStr])
                ->first();

            $overdueDeliverables = (int) ($delivDateAgg->overdue_count ?? 0);
            $todayDeliverables   = (int) ($delivDateAgg->today_count ?? 0);
            $weekDeliverables    = (int) ($delivDateAgg->week_count ?? 0);

            // Single-pass company-wide task distribution
            $taskCounts = ProdTask::whereNull('deleted_at')
                ->selectRaw('
                    COUNT(*) as total_tasks,
                    SUM(CASE WHEN status IN ("done", "completed") THEN 1 ELSE 0 END) as done_tasks,
                    SUM(CASE WHEN status IN ("in_progress", "in-progress", "review") THEN 1 ELSE 0 END) as active_tasks,
                    SUM(CASE WHEN status = "pending" THEN 1 ELSE 0 END) as pending_tasks
                ')->first();

            $totalAllTasks   = (int) ($taskCounts->total_tasks ?? 0);
            $doneAllTasks    = (int) ($taskCounts->done_tasks ?? 0);
            $activeAllTasks  = (int) ($taskCounts->active_tasks ?? 0);
            $pendingAllTasks = (int) ($taskCounts->pending_tasks ?? 0);

            return [
                'active_contracts'        => $activeContracts,
                'quota_pct'               => $totalQuotaSlots > 0 ? round(($usedQuotaSlots / $totalQuotaSlots) * 100) : 0,
                'overdue_tasks'           => $overdueTasks,
                'in_review_48h'           => $inReviewTasks,
                'unassigned_tasks'        => $unassignedTasks,
                'new_requests'            => $newRequests,
                'today_tasks'             => $todayTasks,
                'week_tasks'              => $weekTasks,
                'overdue_deliverables'    => $overdueDeliverables,
                'today_deliverables'      => $todayDeliverables,
                'week_deliverables'       => $weekDeliverables,
                'total_all_tasks'         => $totalAllTasks,
                'done_all_tasks'          => $doneAllTasks,
                'active_all_tasks'        => $activeAllTasks,
                'pending_all_tasks'       => $pendingAllTasks,
                'completion_rate'         => $totalAllTasks > 0 ? round(($doneAllTasks / $totalAllTasks) * 100, 1) : 0,
            ];
        });

        return response()->json($data);
    }


    // ─── GET /work/production/bundles ─────────────────────────────────
    // Production bundles = active (or in-flight) CRM contracts
    public function bundles(Request $request)
    {
        $search = $request->query('search');
        $status = $request->query('status', 'active');
        $targetMonth = $this->resolveTargetMonth($request);

        $cacheKey = 'work_prod_bundles_' . md5(($status ?? 'all') . '_' . ($search ?? '') . '_' . ($targetMonth ?? 'all'));

        $data = Cache::remember($cacheKey, 20, function () use ($search, $status, $targetMonth) {
            $contracts = CrmContract::with('package:id,name,quota_config')
                ->when($status && $status !== 'all', fn ($q) => $q->whereIn('status', explode(',', $status)))
                ->when($search, fn ($q) => $q
                    ->where('title', 'like', "%{$search}%")
                    ->orWhere('client_name', 'like', "%{$search}%"))
                ->whereNull('deleted_at')
                ->orderByRaw("FIELD(status,'active','pending','draft','completed')")
                ->orderBy('client_name')
                ->get();

            $contractIds = $contracts->pluck('id')->all();

            $todayStr = now()->toDateString();
            $nextWeekStr = now()->addDays(7)->toDateString();

            // Bulk precompute deliverable months for each contract
            $delivMonthRows = ProdDeliverable::whereIn('crm_contract_id', $contractIds)
                ->whereNull('deleted_at')
                ->selectRaw("crm_contract_id,
                    CASE WHEN due_date IS NULL THEN 'unscheduled' ELSE DATE_FORMAT(due_date, '%Y-%m') END as month_key,
                    count(*) as total_deliverables,
                    sum(case when status in ('completed', 'done') then 1 else 0 end) as done_deliverables
                ")
                ->groupBy('crm_contract_id', 'month_key')
                ->get();

            $taskMonthRows = ProdTask::whereIn('prod_tasks.crm_contract_id', $contractIds)
                ->whereNull('prod_tasks.deleted_at')
                ->join('prod_deliverables', 'prod_tasks.prod_deliverable_id', '=', 'prod_deliverables.id')
                ->selectRaw("prod_tasks.crm_contract_id,
                    CASE WHEN prod_deliverables.due_date IS NULL THEN 'unscheduled' ELSE DATE_FORMAT(prod_deliverables.due_date, '%Y-%m') END as month_key,
                    count(prod_tasks.id) as total_tasks,
                    sum(case when prod_tasks.status in ('done', 'completed') then 1 else 0 end) as done_tasks,
                    sum(case when prod_tasks.status not in ('done', 'completed', 'cancelled') and prod_tasks.due_date is not null and prod_tasks.due_date < ? then 1 else 0 end) as overdue_tasks,
                    sum(case when prod_tasks.status = 'review' then 1 else 0 end) as in_review,
                    sum(case when prod_tasks.status not in ('done', 'completed', 'cancelled') and prod_tasks.due_date is not null and date(prod_tasks.due_date) = ? then 1 else 0 end) as today_tasks,
                    sum(case when prod_tasks.status not in ('done', 'completed', 'cancelled') and prod_tasks.due_date is not null and date(prod_tasks.due_date) > ? and date(prod_tasks.due_date) <= ? then 1 else 0 end) as week_tasks
                ", [$todayStr, $todayStr, $todayStr, $nextWeekStr])
                ->groupBy('prod_tasks.crm_contract_id', 'month_key')
                ->get();

            $delivMonthsByContract = [];
            foreach ($delivMonthRows as $dm) {
                $cId = $dm->crm_contract_id;
                $mKey = $dm->month_key;
                if ($mKey === 'unscheduled') {
                    $label = 'Unscheduled';
                    $shortLabel = 'Unscheduled';
                    $y = 9999;
                    $m = 99;
                } else {
                    [$yStr, $mStr] = explode('-', $mKey);
                    $y = (int) $yStr;
                    $m = (int) $mStr;
                    $dateObj = \Carbon\Carbon::createFromDate($y, $m, 1);
                    $label = $dateObj->format('F Y');
                    $shortLabel = $dateObj->format("M 'y");
                }
                $delivMonthsByContract[$cId][$mKey] = [
                    'month_key'          => $mKey,
                    'year'               => $y,
                    'month'              => $m,
                    'label'              => $label,
                    'short_label'        => $shortLabel,
                    'total_deliverables' => (int) $dm->total_deliverables,
                    'done_deliverables'  => (int) $dm->done_deliverables,
                    'total_tasks'        => 0,
                    'done_tasks'         => 0,
                    'overdue_tasks'      => 0,
                    'in_review'          => 0,
                    'today_tasks'        => 0,
                    'week_tasks'         => 0,
                ];
            }

            foreach ($taskMonthRows as $tm) {
                $cId = $tm->crm_contract_id;
                $mKey = $tm->month_key;
                if (!isset($delivMonthsByContract[$cId][$mKey])) {
                    if ($mKey === 'unscheduled') {
                        $label = 'Unscheduled';
                        $shortLabel = 'Unscheduled';
                        $y = 9999;
                        $m = 99;
                    } else {
                        [$yStr, $mStr] = explode('-', $mKey);
                        $y = (int) $yStr;
                        $m = (int) $mStr;
                        $dateObj = \Carbon\Carbon::createFromDate($y, $m, 1);
                        $label = $dateObj->format('F Y');
                        $shortLabel = $dateObj->format("M 'y");
                    }
                    $delivMonthsByContract[$cId][$mKey] = [
                        'month_key'          => $mKey,
                        'year'               => $y,
                        'month'              => $m,
                        'label'              => $label,
                        'short_label'        => $shortLabel,
                        'total_deliverables' => 0,
                        'done_deliverables'  => 0,
                        'total_tasks'        => 0,
                        'done_tasks'         => 0,
                        'overdue_tasks'      => 0,
                        'in_review'          => 0,
                        'today_tasks'        => 0,
                        'week_tasks'         => 0,
                    ];
                }
                $delivMonthsByContract[$cId][$mKey]['total_tasks']   = (int) $tm->total_tasks;
                $delivMonthsByContract[$cId][$mKey]['done_tasks']    = (int) $tm->done_tasks;
                $delivMonthsByContract[$cId][$mKey]['overdue_tasks'] = (int) $tm->overdue_tasks;
                $delivMonthsByContract[$cId][$mKey]['in_review']     = (int) $tm->in_review;
                $delivMonthsByContract[$cId][$mKey]['today_tasks']   = (int) $tm->today_tasks;
                $delivMonthsByContract[$cId][$mKey]['week_tasks']    = (int) $tm->week_tasks;
            }

            // If targetMonth is requested, filter contracts to only those having deliverables in targetMonth
            if ($targetMonth) {
                $matchingIds = [];
                foreach ($delivMonthsByContract as $cId => $months) {
                    if (isset($months[$targetMonth])) {
                        $matchingIds[] = $cId;
                    }
                }
                $contracts = $contracts->whereIn('id', $matchingIds)->values();
                $contractIds = $contracts->pluck('id')->all();
            }

            $taskStats = ProdTask::whereIn('crm_contract_id', $contractIds)
                ->whereNull('deleted_at')
                ->selectRaw('crm_contract_id,
                    count(*) as total_tasks,
                    sum(case when status in ("done", "completed") then 1 else 0 end) as done_tasks,
                    sum(case when status not in ("done", "completed", "cancelled") and due_date is not null and due_date < ? then 1 else 0 end) as overdue_tasks,
                    sum(case when status = "review" then 1 else 0 end) as in_review,
                    sum(case when status not in ("done", "completed", "cancelled") and due_date is not null and date(due_date) = ? then 1 else 0 end) as today_tasks,
                    sum(case when status not in ("done", "completed", "cancelled") and due_date is not null and date(due_date) > ? and date(due_date) <= ? then 1 else 0 end) as week_tasks
                ', [$todayStr, $todayStr, $todayStr, $nextWeekStr])
                ->groupBy('crm_contract_id')
                ->get()
                ->keyBy('crm_contract_id');

            $newRequestsStats = ProdRequestInbox::whereIn('crm_contract_id', $contractIds)
                ->whereIn('status', ['new', 'submitted', 'Submitted'])
                ->whereNull('deleted_at')
                ->selectRaw('crm_contract_id, count(*) as new_requests')
                ->groupBy('crm_contract_id')
                ->pluck('new_requests', 'crm_contract_id');

            $quotaRows = ProdDeliverable::whereIn('crm_contract_id', $contractIds)
                ->whereNull('deleted_at')
                ->whereNotIn('status', ['cancelled'])
                ->selectRaw('crm_contract_id, type, sum(quota_consumed) as used')
                ->groupBy('crm_contract_id', 'type')
                ->get();

            $quotaStats = [];
            foreach ($quotaRows as $qr) {
                $quotaStats[$qr->crm_contract_id][$qr->type] = (int) $qr->used;
            }

            $delivStats = ProdDeliverable::whereIn('crm_contract_id', $contractIds)
                ->whereNull('deleted_at')
                ->selectRaw('crm_contract_id,
                    count(*) as total_deliverables,
                    sum(case when status in ("completed", "done") then 1 else 0 end) as done_deliverables
                ')
                ->groupBy('crm_contract_id')
                ->get()
                ->keyBy('crm_contract_id');

            $emptyStat = (object) [
                'total_tasks'        => 0,
                'done_tasks'         => 0,
                'overdue_tasks'      => 0,
                'in_review'          => 0,
                'today_tasks'        => 0,
                'week_tasks'         => 0,
                'total_deliverables' => 0,
                'done_deliverables'  => 0,
            ];

            return $contracts->map(function ($c) use ($taskStats, $delivStats, $newRequestsStats, $quotaStats, $emptyStat, $targetMonth, $delivMonthsByContract) {
                $cMonths = array_values($delivMonthsByContract[$c->id] ?? []);
                usort($cMonths, function ($a, $b) {
                    if ($a['month_key'] === 'unscheduled') return 1;
                    if ($b['month_key'] === 'unscheduled') return -1;
                    return strcmp($b['month_key'], $a['month_key']);
                });

                if ($targetMonth && isset($delivMonthsByContract[$c->id][$targetMonth])) {
                    $mStats = $delivMonthsByContract[$c->id][$targetMonth];
                    $tStat = (object) [
                        'total_tasks'        => $mStats['total_tasks'],
                        'done_tasks'         => $mStats['done_tasks'],
                        'overdue_tasks'      => $mStats['overdue_tasks'],
                        'in_review'          => $mStats['in_review'],
                        'today_tasks'        => $mStats['today_tasks'],
                        'week_tasks'         => $mStats['week_tasks'],
                        'total_deliverables' => $mStats['total_deliverables'],
                        'done_deliverables'  => $mStats['done_deliverables'],
                    ];
                } else {
                    $tStat = $taskStats->get($c->id) ?? clone $emptyStat;
                    $dStat = $delivStats->get($c->id);
                    $tStat->total_deliverables = (int) ($dStat->total_deliverables ?? 0);
                    $tStat->done_deliverables  = (int) ($dStat->done_deliverables ?? 0);
                }

                return $this->formatContract(
                    $c,
                    false,
                    $tStat,
                    $quotaStats[$c->id] ?? [],
                    (int) ($newRequestsStats[$c->id] ?? 0),
                    $targetMonth,
                    $cMonths
                );
            })->values()->all();
        });

        return response()->json(['data' => $data]);
    }

    public static function clearProductionCache(): void
    {
        try {
            Cache::forget('work_production_stats');
            if (config('cache.default') === 'redis') {
                $redis = Cache::getRedis();
                $keys = $redis->keys('*work_prod_bundles_*');
                foreach ($keys as $k) {
                    $redis->del($k);
                }
                $keys2 = $redis->keys('*my_deliverables_*');
                foreach ($keys2 as $k) {
                    $redis->del($k);
                }
            } else {
                DB::table('cache')->where('key', 'like', '%work_prod_bundles_%')->delete();
                DB::table('cache')->where('key', 'like', '%work_production_stats%')->delete();
                DB::table('cache')->where('key', 'like', '%my_deliverables_%')->delete();
            }
            Cache::store('file')->flush();
        } catch (\Throwable) {}
    }

    private function syncSingleServiceContractMonths(): void
    {
        $singleContracts = CrmContract::where(function ($q) {
            $q->where('service', 'Single Services')
              ->orWhere('notes', 'like', '%Auto-created monthly single-service%');
        })
        ->whereNull('deleted_at')
        ->get();

        foreach ($singleContracts as $contract) {
            $deliverables = ProdDeliverable::where('crm_contract_id', $contract->id)
                ->whereNull('deleted_at')
                ->get();

            foreach ($deliverables as $d) {
                $targetDateStr = $d->due_date ? $d->due_date->toDateString() : ($d->request_date ? $d->request_date->toDateString() : null);
                if (! $targetDateStr) continue;

                $targetCarbon = \Carbon\Carbon::parse($targetDateStr);
                $monthLabel   = $targetCarbon->format('F Y');
                $monthStart   = $targetCarbon->copy()->startOfMonth()->toDateString();
                $monthEnd     = $targetCarbon->copy()->endOfMonth()->toDateString();

                $currentStart = $contract->start_date ? $contract->start_date->toDateString() : null;
                $currentEnd   = $contract->end_date ? $contract->end_date->toDateString() : null;

                if ($currentStart && $currentEnd && $targetDateStr >= $currentStart && $targetDateStr <= $currentEnd) {
                    continue;
                }

                $targetTitle = $contract->client_name . '_' . $monthLabel;
                $targetContract = CrmContract::where('crm_client_id', $contract->crm_client_id)
                    ->where('title', $targetTitle)
                    ->whereNull('deleted_at')
                    ->first();

                if (! $targetContract) {
                    $targetContract = CrmContract::create([
                        'crm_client_id' => $contract->crm_client_id,
                        'service_id'    => $d->service_id ?? $contract->service_id,
                        'client_name'   => $contract->client_name,
                        'title'         => $targetTitle,
                        'service'       => 'Single Services',
                        'value'         => 0,
                        'currency'      => $contract->currency ?? 'USD',
                        'contract_type' => 'monthly',
                        'status'        => 'active',
                        'start_date'    => $monthStart,
                        'end_date'      => $monthEnd,
                        'notes'         => 'Auto-created monthly single-service contract from client portal requests.',
                        'progress'      => 0,
                        'signed'        => true,
                        'signed_by'     => $contract->client_name,
                        'signed_at'     => now(),
                    ]);
                }

                if ($targetContract->id !== $contract->id) {
                    $d->update(['crm_contract_id' => $targetContract->id]);
                    ProdTask::where('prod_deliverable_id', $d->id)->update(['crm_contract_id' => $targetContract->id]);
                    ProdRequestInbox::where('converted_deliverable_id', $d->id)->update(['crm_contract_id' => $targetContract->id]);
                }
            }

            $milestones = ProdMilestone::where('crm_contract_id', $contract->id)
                ->whereNull('deleted_at')
                ->get();

            foreach ($milestones as $m) {
                if (! $m->due_date) continue;
                $targetDateStr = $m->due_date->toDateString();
                $targetCarbon  = \Carbon\Carbon::parse($targetDateStr);
                $monthLabel    = $targetCarbon->format('F Y');
                $monthStart    = $targetCarbon->copy()->startOfMonth()->toDateString();
                $monthEnd      = $targetCarbon->copy()->endOfMonth()->toDateString();

                $currentStart  = $contract->start_date ? $contract->start_date->toDateString() : null;
                $currentEnd    = $contract->end_date ? $contract->end_date->toDateString() : null;

                if ($currentStart && $currentEnd && $targetDateStr >= $currentStart && $targetDateStr <= $currentEnd) {
                    continue;
                }

                $targetTitle = $contract->client_name . '_' . $monthLabel;
                $targetContract = CrmContract::where('crm_client_id', $contract->crm_client_id)
                    ->where('title', $targetTitle)
                    ->whereNull('deleted_at')
                    ->first();

                if (! $targetContract) {
                    $targetContract = CrmContract::create([
                        'crm_client_id' => $contract->crm_client_id,
                        'service_id'    => $contract->service_id,
                        'client_name'   => $contract->client_name,
                        'title'         => $targetTitle,
                        'service'       => 'Single Services',
                        'value'         => 0,
                        'currency'      => $contract->currency ?? 'USD',
                        'contract_type' => 'monthly',
                        'status'        => 'active',
                        'start_date'    => $monthStart,
                        'end_date'      => $monthEnd,
                        'notes'         => 'Auto-created monthly single-service contract from client portal requests.',
                        'progress'      => 0,
                        'signed'        => true,
                        'signed_by'     => $contract->client_name,
                        'signed_at'     => now(),
                    ]);
                }

                if ($targetContract->id !== $contract->id) {
                    $m->update(['crm_contract_id' => $targetContract->id]);
                }
            }
        }
    }

    // ─── GET /work/production/bundles/{id} ────────────────────────────
    public function bundleShow(Request $request, int $id)
    {
        $targetMonth = $this->resolveTargetMonth($request);

        $contract = CrmContract::with('package:id,name,quota_config')
            ->findOrFail($id);

        return response()->json([
            'data' => $this->formatContract($contract, true, null, null, null, $targetMonth),
        ]);
    }

    private function resolveTargetMonth(Request $request): ?string
    {
        if ($request->filled('month') && $request->query('month') !== 'all') {
            $m = $request->query('month');
            if ($m === 'unscheduled' || preg_match('/^\d{4}-\d{2}$/', $m)) {
                return $m;
            } elseif ($request->filled('year')) {
                return sprintf('%04d-%02d', (int) $request->query('year'), (int) $m);
            }
        } elseif ($request->filled('year') && $request->filled('month_num')) {
            return sprintf('%04d-%02d', (int) $request->query('year'), (int) $request->query('month_num'));
        }
        return null;
    }

    private function getContractDeliverableMonths(int $contractId): array
    {
        $todayStr = now()->toDateString();
        $delivMonthRows = ProdDeliverable::where('crm_contract_id', $contractId)
            ->whereNull('deleted_at')
            ->selectRaw("
                CASE WHEN due_date IS NULL THEN 'unscheduled' ELSE DATE_FORMAT(due_date, '%Y-%m') END as month_key,
                count(*) as total_deliverables,
                sum(case when status in ('completed', 'done') then 1 else 0 end) as done_deliverables
            ")
            ->groupBy('month_key')
            ->get();

        $taskMonthRows = ProdTask::where('prod_tasks.crm_contract_id', $contractId)
            ->whereNull('prod_tasks.deleted_at')
            ->join('prod_deliverables', 'prod_tasks.prod_deliverable_id', '=', 'prod_deliverables.id')
            ->selectRaw("
                CASE WHEN prod_deliverables.due_date IS NULL THEN 'unscheduled' ELSE DATE_FORMAT(prod_deliverables.due_date, '%Y-%m') END as month_key,
                count(prod_tasks.id) as total_tasks,
                sum(case when prod_tasks.status in ('done', 'completed') then 1 else 0 end) as done_tasks,
                sum(case when prod_tasks.status not in ('done', 'completed', 'cancelled') and prod_tasks.due_date is not null and prod_tasks.due_date < ? then 1 else 0 end) as overdue_tasks
            ", [$todayStr])
            ->groupBy('month_key')
            ->get()
            ->keyBy('month_key');

        $result = [];
        foreach ($delivMonthRows as $dm) {
            $mKey = $dm->month_key;
            if ($mKey === 'unscheduled') {
                $label = 'Unscheduled';
                $shortLabel = 'Unscheduled';
                $y = 9999;
                $m = 99;
            } else {
                [$yStr, $mStr] = explode('-', $mKey);
                $y = (int) $yStr;
                $m = (int) $mStr;
                $dateObj = \Carbon\Carbon::createFromDate($y, $m, 1);
                $label = $dateObj->format('F Y');
                $shortLabel = $dateObj->format("M 'y");
            }
            $tStat = $taskMonthRows->get($mKey);
            $result[] = [
                'month_key'          => $mKey,
                'year'               => $y,
                'month'              => $m,
                'label'              => $label,
                'short_label'        => $shortLabel,
                'total_deliverables' => (int) $dm->total_deliverables,
                'done_deliverables'  => (int) $dm->done_deliverables,
                'total_tasks'        => (int) ($tStat->total_tasks ?? 0),
                'done_tasks'         => (int) ($tStat->done_tasks ?? 0),
                'overdue_tasks'      => (int) ($tStat->overdue_tasks ?? 0),
            ];
        }

        usort($result, function ($a, $b) {
            if ($a['month_key'] === 'unscheduled') return 1;
            if ($b['month_key'] === 'unscheduled') return -1;
            return strcmp($b['month_key'], $a['month_key']);
        });

        return $result;
    }

    // ─── GET /work/production/users ───────────────────────────────────
    public function users(Request $request)
    {
        $internal = $request->boolean('internal');
        $cacheKey = 'prod_users_' . ($internal ? 'internal' : 'all');

        $users = Cache::remember($cacheKey, 60, function () use ($internal) {
            $q = User::select('id', 'name', 'email')
                ->where('is_active', true)
                ->orderBy('name');

            // ?internal=1 → internal staff only (excludes users with 'client' role)
            if ($internal) {
                $q->whereDoesntHave('roles', fn ($r) => $r->where('slug', 'client'));
            }

            return $q->get();
        });

        return response()->json(['data' => $users]);
    }

    // ─────────────────────────────────────────────────────────────────
    // DELIVERABLES
    // ─────────────────────────────────────────────────────────────────

    // POST /work/production/bundles/{id}/deliverables
    public function storeDeliverable(Request $request, int $contractId)
    {
        $contract = CrmContract::with('package')->findOrFail($contractId);

        $v = Validator::make($request->all(), [
            'name'                    => 'required|string|max:255',
            'type'                    => 'required|string|max:30',
            'due_date'                => 'nullable|date',
            'assigned_team'           => 'nullable|string|max:150',
            'notes'                   => 'nullable|string',
            'quota_consumed'          => 'nullable|integer|min:1',
            'sort_order'              => 'nullable|integer',
            'request_date'            => 'nullable|date',
            'requested_by'            => 'nullable|in:staff,client',
            'requested_by_user_id'    => 'nullable|exists:users,id',
            'is_extra'                => 'nullable|boolean',
            'extra_charge'            => 'nullable|numeric|min:0',
            'deliverable_template_id' => 'nullable|exists:deliverable_templates,id',
            'cutoff_day'              => 'nullable|integer|min:1|max:28',
            'assigned_to'             => 'nullable|exists:users,id',
            'service_id'              => 'nullable|integer|exists:services,id',
            'default_assignee_id'     => 'nullable|exists:users,id',
            'default_due_date'        => 'nullable|date',
            'force_override'          => 'nullable|boolean',
            'override_reason'         => 'nullable|string|max:500',
            'group_overrides'         => 'nullable|array',
            'group_overrides.*.group_index' => 'required|integer|min:0',
            'group_overrides.*.assignee_id' => 'nullable|exists:users,id',
            'group_overrides.*.due_date'    => 'nullable|date',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        if ($request->boolean('force_override') && trim((string) $request->input('override_reason', '')) === '') {
            return response()->json(['error' => 'Override reason is required when forcing credit override.'], 422);
        }

        $adding      = (int) $request->input('quota_consumed', 1);
        $type        = $this->resolveValidType($request->input('type'), $request->input('name'));
        $requestDate = $request->input('request_date', today()->toDateString());
        $cutoffDay   = (int) $request->input('cutoff_day', 15);
        $isExtra     = (bool) $request->input('is_extra', false);

        $dueDate = $request->input('due_date');
        if ($dueDate) {
            $period = ContractPeriod::resolvePeriodForDate($contract, $dueDate, 15, true);
        } else {
            $period = ContractPeriod::resolvePeriodForDate($contract, $requestDate, $cutoffDay, false);
        }
        $period->load('quotas');

        // ── Period-based quota enforcement ────────────────────────────────
        if (! $isExtra && $contract->package && $contract->package->quota_config) {
            $quotaConfig = (array) $contract->package->quota_config;

            if (array_key_exists($type, $quotaConfig)) {
                $quota     = $period->quotas->firstWhere('quota_type', $type);
                $used      = $quota ? $quota->used : 0;
                $carryIn   = $quota ? $quota->carry_over_in : 0;
                $allocated = $quota ? $quota->allocated : (int) $quotaConfig[$type];
                $available = ($allocated + $carryIn) - $used;

                if ($available <= 0) {
                    // Auto-mark as extra rather than hard-block (informational)
                    $isExtra = true;
                }
            }
        }
        // ─────────────────────────────────────────────────────────────────

        $d = DB::transaction(function () use (
            $request, $contractId, $type, $requestDate, $isExtra, $adding, $period, $cutoffDay
        ) {
            $deliverable = ProdDeliverable::create([
                'crm_contract_id'         => $contractId,
                'contract_period_id'      => $period->id,
                'name'                    => $request->input('name'),
                'type'                    => $type,
                'status'                  => $request->input('status', 'pending'),
                'due_date'                => $request->input('due_date'),
                'assigned_team'           => $request->input('assigned_team'),
                'assigned_to'             => $request->input('assigned_to'),
                'assigned_at'             => $request->input('assigned_to') ? now() : null,
                'assigned_by'             => $request->input('assigned_to') ? Auth::id() : null,
                'notes'                   => $request->input('notes'),
                'quota_consumed'          => $adding,
                'sort_order'              => $request->input('sort_order', 0),
                'request_date'            => $requestDate,
                'requested_by'            => $request->input('requested_by', 'staff'),
                'requested_by_user_id'    => $request->input('requested_by_user_id'),
                'is_extra'                => $isExtra,
                'extra_charge'            => $isExtra ? $request->input('extra_charge') : null,
                'is_carry_over'           => false,
                'deliverable_template_id' => $request->input('deliverable_template_id'),
                'service_id'              => $request->input('service_id'),
            ]);

            // Deduct from period quota (only if not an extra)
            if (! $isExtra) {
                ContractPeriodQuota::where('contract_period_id', $period->id)
                    ->where('quota_type', $type)
                    ->increment('used', $adding);
            }

            // Apply deliverable template if provided
            if ($deliverable->deliverable_template_id) {
                $this->applyDeliverableTemplate($deliverable, $deliverable->deliverable_template_id, [
                    'default_assignee_id' => $request->input('default_assignee_id'),
                    'default_due_date'    => $request->input('default_due_date'),
                    'group_overrides'     => $request->input('group_overrides', []),
                ]);
            }

            return $deliverable;
        });

        $d->load(['period', 'requestedByUser:id,name', 'template:id,name', 'assignedTo:id,name', 'taskGroups.tasks.assignees', 'tasks.assignees', 'tasks.subtasks', 'tasks.group:id,name']);

        self::clearProductionCache();

        return response()->json(['data' => $this->formatDeliverable($d, true)], 201);
    }

    /**
     * Apply a DeliverableTemplate to a ProdDeliverable:
     * creates ProdTaskGroup + ProdTask records from the template's groups/tasks.
     */
    /**
     * @param array{
     *   default_assignee_id?: int|null,
     *   default_due_date?: string|null,
     *   group_overrides?: array<int, array{assignee_id?: int|null, due_date?: string|null}>
     * } $config  Optional assignment/due-date overrides (same shape as DeliverableTemplateController::applyToDeliverable)
     */
    private function applyDeliverableTemplate(ProdDeliverable $deliverable, int $templateId, array $config = []): void
    {
        $template = DeliverableTemplate::with('groups.tasks.subtasks')->find($templateId);
        if (! $template) return;

        $defaultAssigneeId = $config['default_assignee_id'] ?? null;
        $defaultDueDate    = $config['default_due_date']    ?? null;

        // Build per-group override map keyed by group index
        $overrideMap = [];
        foreach ($config['group_overrides'] ?? [] as $ov) {
            if (isset($ov['group_index'])) {
                $overrideMap[(int)$ov['group_index']] = $ov;
            }
        }

        // Auto-distribute due dates to the request/client due date.
        // Priority: group override > auto-calculated schedule > fallback default_due_date.
        $autoGroupDueDates = [];
        $deliverableDue    = $deliverable->due_date ? \Carbon\Carbon::parse($deliverable->due_date) : null;
        $totalGroups       = $template->groups->count();

        $scheduleEndDate = $defaultDueDate
            ? \Carbon\Carbon::parse($defaultDueDate)
            : $deliverableDue;

        if ($scheduleEndDate && $totalGroups > 0) {
            $deliveryDays = (int) ($template->delivery_days ?? 0);

            if ($deliveryDays > 0) {
                // delivery_days is a calendar window ending at schedule end date.
                $startDate = (clone $scheduleEndDate)->subDays($deliveryDays)->startOfDay();
            } else {
                $startDate = $deliverable->request_date
                    ? \Carbon\Carbon::parse($deliverable->request_date)->startOfDay()
                    : now()->startOfDay();
            }

            $totalDays = max(1, $startDate->diffInDays($scheduleEndDate));

            // Weight groups by estimated_hours. If missing, fallback to number of tasks (>=1).
            $groupWeights = [];
            $totalWeight  = 0.0;
            foreach ($template->groups as $gi => $groupTpl) {
                $hours = (float) $groupTpl->tasks->sum(fn ($t) => (float) ($t->estimated_hours ?? 0));
                if ($hours <= 0) {
                    $hours = max(1, $groupTpl->tasks->count());
                }
                $groupWeights[$gi] = $hours;
                $totalWeight += $hours;
            }
            if ($totalWeight <= 0) {
                $totalWeight = (float) max(1, $totalGroups);
                foreach ($template->groups as $gi => $groupTpl) {
                    $groupWeights[$gi] = 1.0;
                }
            }

            $cumulative = 0.0;
            foreach ($template->groups as $gi => $groupTpl) {
                if (isset($overrideMap[$gi]['due_date'])) {
                    continue;
                }

                $cumulative += $groupWeights[$gi] ?? 1.0;
                $fraction = min(1.0, $cumulative / $totalWeight);
                $groupDue = (clone $startDate)->addDays((int) round($totalDays * $fraction));

                if ($groupDue->gt($scheduleEndDate)) {
                    $groupDue = (clone $scheduleEndDate);
                }
                $autoGroupDueDates[$gi] = $groupDue->toDateString();
            }
        }

        foreach ($template->groups as $gi => $group) {
            $override   = $overrideMap[$gi] ?? [];
            $assigneeId = $override['assignee_id'] ?? $defaultAssigneeId;
            $dueDate    = $override['due_date'] ?? ($autoGroupDueDates[$gi] ?? ($defaultDueDate ?: null));

            $prodGroup = ProdTaskGroup::create([
                'prod_deliverable_id' => $deliverable->id,
                'name'                => $group->name,
                'responsible_role'    => $group->responsible_role,
                'status'              => 'pending',
                'order_index'         => $group->order_index ?? $gi,
            ]);

            // tasks() relationship already filters to top-level items only (whereNull parent)
            foreach ($group->tasks as $ti => $tplTask) {
                $prodTask = ProdTask::create([
                    'prod_deliverable_id' => $deliverable->id,
                    'crm_contract_id'     => $deliverable->crm_contract_id,
                    'task_group_id'       => $prodGroup->id,
                    'title'               => $tplTask->title,
                    'status'              => 'pending',
                    'priority'            => 'medium',
                    'type'                => $deliverable->type,
                    'from_template'       => true,
                    'order_index'         => $tplTask->order_index ?? $ti,
                    'assignee_id'         => $assigneeId ?: null,
                    'due_date'            => $dueDate,
                ]);

                // Sync assignee into the pivot table for consistency
                if ($assigneeId) {
                    $prodTask->assignees()->sync([
                        $assigneeId => [
                            'assigned_at' => now(),
                            'assigned_by' => Auth::id(),
                        ],
                    ]);
                }

                foreach ($tplTask->subtasks as $si => $subTpl) {
                    ProdSubtask::create([
                        'prod_task_id' => $prodTask->id,
                        'title'        => $subTpl->title,
                        'completed'    => false,
                        'sort_order'   => $subTpl->order_index ?? $si,
                    ]);
                }
            }
        }
    }

    // PUT /work/production/deliverables/{id}
    public function updateDeliverable(Request $request, int $id)
    {
        $d = ProdDeliverable::findOrFail($id);

        $prevTemplateId = $d->deliverable_template_id;
        $prevAssignedTo = $d->assigned_to;
        $prevStatus     = $d->status;

        $updateFields = $request->only([
            'name', 'type', 'status', 'due_date', 'assigned_team',
            'notes', 'quota_consumed', 'sort_order',
            'request_date', 'requested_by', 'requested_by_user_id',
            'is_extra', 'extra_charge', 'deliverable_template_id',
            'overdue_reason',
        ]);

        if ($request->filled('due_date')) {
            $contract = $d->contract ?? \App\Models\CrmContract::find($d->crm_contract_id);
            if ($contract) {
                $newPeriod = \App\Models\ContractPeriod::resolvePeriodForDate($contract, $request->input('due_date'), 15, true);
                $updateFields['contract_period_id'] = $newPeriod->id;
            }
        }

        if ($request->has('status')) {
            $newStatusReq = strtolower(str_replace('-', '_', (string) $request->input('status')));
            if (in_array($newStatusReq, ['done', 'completed'], true)) {
                $actor = Auth::user();
                $actorId = $actor?->id;
                $isPrivileged = $this->isPrivilegedProductionActor($actor);
                $isDeliverableOwnerOrCreator = (int) $d->assigned_to === (int) $actorId
                    || (int) $d->requested_by_user_id === (int) $actorId
                    || (int) $d->assigned_by === (int) $actorId;
                $hasAssignedTask = $d->tasks()->where(function ($tq) use ($actorId) {
                    $tq->where('assignee_id', $actorId)
                       ->orWhereHas('assignees', fn ($uq) => $uq->where('users.id', $actorId));
                })->exists();

                if (!$isDeliverableOwnerOrCreator && !$isPrivileged && !$hasAssignedTask) {
                    return response()->json(['error' => 'You are not authorized to complete this deliverable.'], 403);
                }

                // Dynamic Overdue Validation:
                // Check if deliverable deadline has passed (end of due_date day in app timezone)
                $effectiveDueDate = $request->input('due_date') ?? $d->due_date;
                $dueEndOfDay = $effectiveDueDate ? Carbon::parse($effectiveDueDate)->endOfDay() : null;

                $activeTasks = $d->tasks()->whereNull('deleted_at')->where('status', '!=', 'cancelled')->get();
                $allTasksDone = $activeTasks->count() > 0 && $activeTasks->every(fn ($t) => in_array($t->status, ['done', 'completed'], true));
                $maxTaskComp = $allTasksDone ? $activeTasks->max('completed_at') : null;
                $completedOnTime = $allTasksDone && $dueEndOfDay && $maxTaskComp && Carbon::parse($maxTaskComp)->lte($dueEndOfDay);

                if ($dueEndOfDay && now()->gt($dueEndOfDay) && !$allTasksDone && !$completedOnTime) {
                    $reason = trim((string) ($request->input('overdue_reason') ?? $d->overdue_reason ?? ''));
                    if (mb_strlen($reason) < 10) {
                        return response()->json([
                            'error' => 'An overdue reason (minimum 10 characters) is mandatory to complete an overdue deliverable.',
                            'errors' => [
                                'overdue_reason' => ['An overdue reason (minimum 10 characters) is mandatory to complete an overdue deliverable.'],
                            ],
                        ], 422);
                    }
                    $updateFields['overdue_reason'] = $reason;
                } elseif ($request->filled('overdue_reason')) {
                    $updateFields['overdue_reason'] = trim((string) $request->input('overdue_reason'));
                }
            }
        }

        $d->update($updateFields);

        // A cancelled/rejected deliverable should not keep an active assignee.
        $normalizedStatus = strtolower(str_replace('-', '_', (string) ($d->status ?? '')));
        if (in_array($normalizedStatus, ['cancelled', 'rejected'], true)) {
            $d->update([
                'assigned_to'   => null,
                'assigned_team' => null,
                'assigned_at'   => null,
                'assigned_by'   => null,
            ]);
        }

        // Return credits to the monthly wallet when a deliverable is cancelled
        $newStatus = $d->fresh()->status;
        if ($newStatus === 'cancelled' && $prevStatus !== 'cancelled') {
            $this->creditService->releaseCredits($d);
        }

        // Handle assigned_to and assigned_team seamlessly
        if ($request->has('assigned_to') || $request->has('assigned_team')) {
            $newAssignedTo = $request->input('assigned_to');
            $newAssignedTeam = $request->input('assigned_team');

            // If numeric ID given, resolve staff name
            if (!empty($newAssignedTo) && is_numeric($newAssignedTo)) {
                $userObj = \App\Models\User::find((int) $newAssignedTo);
                if ($userObj) {
                    $newAssignedTeam = $userObj->name;
                }
            } elseif (empty($newAssignedTo) && !empty($newAssignedTeam)) {
                // If staff name given without ID, resolve user ID
                $userObj = \App\Models\User::where('name', $newAssignedTeam)->first();
                if ($userObj) {
                    $newAssignedTo = $userObj->id;
                }
            }

            $updates = [
                'assigned_to'   => $newAssignedTo ? (int) $newAssignedTo : null,
                'assigned_team' => $newAssignedTeam ?: null,
            ];

            // Stamp when newly assigned or changed
            if ($newAssignedTo && $newAssignedTo != $prevAssignedTo) {
                $updates['assigned_at'] = now();
                $updates['assigned_by'] = Auth::id();
            }

            $d->update($updates);
        }

        // If the template was newly assigned (or changed), apply it
        $newTemplateId = $d->deliverable_template_id;
        if ($newTemplateId && $newTemplateId !== $prevTemplateId) {
            $this->applyDeliverableTemplate($d, $newTemplateId);
        }

        // Stamp completed_at and completed_by when status transitions to done/completed
        $freshStatus    = strtolower(str_replace('-', '_', (string) ($d->fresh()->status ?? '')));
        $prevStatusNorm = strtolower(str_replace('-', '_', (string) ($prevStatus ?? '')));
        $isNowDone      = in_array($freshStatus, ['done', 'completed'], true);
        $wasDone        = in_array($prevStatusNorm, ['done', 'completed'], true);

        if ($isNowDone && !$wasDone) {
            $taskMax = $d->tasks()->whereNull('deleted_at')->max('completed_at');
            $dueEnd = $d->due_date ? Carbon::parse($d->due_date)->endOfDay() : null;
            if ($taskMax && $dueEnd && Carbon::parse($taskMax)->lte($dueEnd)) {
                $compAt = Carbon::parse($taskMax);
            } else {
                $compAt = $taskMax ? Carbon::parse($taskMax) : now();
            }
            $d->update([
                'completed_at' => $d->completed_at ?? $compAt,
                'completed_by' => Auth::id() ?: $d->completed_by,
            ]);

            // Notify Telegram group
            try {
                $d->load(['assignedTo:id,name', 'completedBy:id,name', 'contract:id,client_name']);
                $completerName   = Auth::user()?->name ?? $d->completedBy?->name ?? $d->assignedTo?->name ?? 'Staff';
                $deliverableName = $d->name ?? 'Deliverable';
                $clientName      = $d->contract?->client_name ?? '—';
                $completedDate   = now()->format('d M Y');
                $message = "✅ <b>Deliverable Completed!</b>\n\n"
                    . "👤 <b>By:</b> {$completerName}\n"
                    . "📦 <b>Deliverable:</b> #{$d->id} - {$deliverableName}\n"
                    . "🏢 <b>Client:</b> {$clientName}\n"
                    . "📅 <b>Completed:</b> {$completedDate}";
                (new TelegramService())->sendMessage($message);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('Telegram deliverable notification failed: ' . $e->getMessage());
            }
        } elseif (!$isNowDone && $wasDone) {
            // Reverted from done — clear the completion stamp and overdue reason
            $d->update([
                'completed_at'   => null,
                'completed_by'   => null,
                'overdue_reason' => null,
            ]);
        }

        $d->load(['period', 'requestedByUser:id,name', 'template:id,name', 'completedBy:id,name', 'assignedTo:id,name']);

        self::clearProductionCache();

        return response()->json(['data' => $this->formatDeliverable($d)]);
    }

    // DELETE /work/production/deliverables/{id}
    public function destroyDeliverable(int $id)
    {
        $d = ProdDeliverable::findOrFail($id);

        // Release quota back to the period (guard against UNSIGNED underflow)
        if ($d->contract_period_id && ! $d->is_extra && $d->status !== 'cancelled') {
            $qty = max(1, (int) $d->quota_consumed);
            ContractPeriodQuota::where('contract_period_id', $d->contract_period_id)
                ->where('quota_type', $d->type)
                ->where('used', '>=', $qty)
                ->decrement('used', $qty);

            // If used < qty (e.g. already 0), clamp to 0 instead of underflowing
            ContractPeriodQuota::where('contract_period_id', $d->contract_period_id)
                ->where('quota_type', $d->type)
                ->where('used', '<', $qty)
                ->update(['used' => 0]);
        }

        // Release credits back to the period wallet
        $this->creditService->releaseCredits($d);

        $d->delete();
        self::clearProductionCache();
        return response()->json(['success' => true]);
    }

    // ─────────────────────────────────────────────────────────────────
    // TASKS
    // ─────────────────────────────────────────────────────────────────

    // GET /work/production/my-deliverables
    // Returns deliverables only when the authenticated user has task work inside
    // them, while still exposing sibling tasks as read-only context.
    public function myDeliverables(Request $request)
    {
        ini_set('memory_limit', '512M');
        $me = Auth::id();
        if (!$me) {
            return response()->json(['data' => []]);
        }

        $userObj = Auth::user();
        $isManager = $userObj && (
            $userObj->hasRole('admin') ||
            $userObj->hasRole('operation-director') ||
            $userObj->hasRole('production_manager') ||
            $userObj->can('work.contracts.manage')
        );
        $isAll = ($request->boolean('all') || $request->has('all') || $request->input('all') == '1') && $isManager;

        if ($request->boolean('simple') || $request->boolean('options_only')) {
            $query = ProdDeliverable::select('id', 'name', 'crm_contract_id', 'assigned_to', 'status', 'due_date')
                ->with(['contract:id,title,client_name'])
                ->whereNull('deleted_at');

            if (!$isAll) {
                $userName = $userObj?->name;

                $query->where(function ($q) use ($me, $userName) {
                    $q->where('assigned_to', $me)
                      ->orWhere('requested_by_user_id', $me);

                    if ($userName) {
                        $q->orWhere('assigned_team', $userName)
                          ->orWhere('assigned_team', 'like', "%{$userName}%");
                    }

                    $q->orWhereHas('tasks', fn ($tq) => $tq->where('assignee_id', $me))
                      ->orWhereHas('tasks', fn ($tq) => $tq->whereHas('assignees', fn ($uq) => $uq->where('users.id', $me)))
                      ->orWhereHas('tasks.subtasks', fn ($sq) => $sq->where('assignee_id', $me));
                });
            }

            $deliverables = $query->orderBy('created_at', 'desc')->limit(150)->get();

            return response()->json([
                'data' => $deliverables->map(fn ($d) => [
                    'id'              => $d->id,
                    'name'            => $d->name,
                    'status'          => $d->status,
                    'due_date'        => $d->due_date?->toDateString(),
                    'crm_contract_id' => $d->crm_contract_id,
                    'contract_title'  => $d->contract?->title,
                    'client_name'     => $d->contract?->client_name,
                ])
            ]);
        }
        $cacheKey = "my_deliverables_v2_{$me}_" . ($isAll ? '1' : '0');

        $data = Cache::store('file')->remember($cacheKey, 60, function () use ($me, $isAll) {
            $deliverables = ProdDeliverable::with([
                'tasks' => function ($q) {
                    $q->select([
                        'id', 'task_code', 'prod_deliverable_id', 'crm_contract_id', 'title', 'type', 'status',
                        'priority', 'due_date', 'description', 'from_template', 'task_group_id',
                        'assignee_id', 'assigned_at', 'assigned_by', 'accepted_at', 'start_date',
                        'completed_at', 'completed_by', 'status_reason', 'created_at', 'updated_at'
                    ]);
                },
                'tasks.assignee:id,name',
                'tasks.assignees:id,name',
                'tasks.completedBy:id,name',
                'tasks.subtasks' => function ($q) {
                    $q->select(['id', 'prod_task_id', 'title', 'completed', 'completed_at', 'completed_by', 'sort_order', 'assignee_id', 'updated_at']);
                },
                'tasks.subtasks.assignee:id,name',
                'tasks.subtasks.completedBy:id,name',
                'tasks.group:id,name',
                'taskGroups:id,prod_deliverable_id,name,responsible_role,due_date,status,order_index',
                'inboxItems:id,converted_deliverable_id,notes,description',
                'period:id,period_month',
                'contract:id,title,client_name',
                'assignedTo:id,name',
                'assignedBy:id,name',
                'completedBy:id,name',
                'requestedByUser:id,name',
                'template:id,name',
            ])
            ->whereNull('prod_deliverables.deleted_at')
            ->when(!$isAll, function ($query) use ($me) {
                $userObj = Auth::user();
                $userName = $userObj?->name;

                $query->where(function ($q) use ($me, $userName) {
                    // Deliverable directly assigned to the user (whole deliverable ownership) or completed by user
                    $q->where('assigned_to', $me)
                      ->orWhere('requested_by_user_id', $me)
                      ->orWhere('completed_by', $me);

                    if ($userName) {
                        $q->orWhere('assigned_team', $userName)
                          ->orWhere('assigned_team', 'like', "%{$userName}%");
                    }

                    // Or the user has specific tasks assigned inside the deliverable
                    $q->orWhereHas('tasks', fn ($tq) => $tq->where('assignee_id', $me))
                      ->orWhereHas('tasks', fn ($tq) => $tq->whereHas('assignees', fn ($uq) => $uq->where('users.id', $me)))
                      ->orWhereHas('tasks.subtasks', fn ($sq) => $sq->where('assignee_id', $me));
                });
            })
            ->orderBy('due_date')
            ->get();

            return $deliverables->map(function ($d) use ($me) {
                $userObj = Auth::user();
                $userName = $userObj?->name;

                $isAssignedTeamMe = $userName && !empty($d->assigned_team) && (
                    strtolower(trim($d->assigned_team)) === strtolower(trim($userName)) ||
                    str_contains(strtolower($d->assigned_team), strtolower($userName))
                );

                // is_owner: strictly deliverable-level ownership — who the deliverable was assigned to
                // or requested by. Task assignments inside do NOT confer deliverable ownership.
                $iOwn = (
                    $d->assigned_to == $me
                    || $d->requested_by_user_id == $me
                    || $isAssignedTeamMe
                );

                $d->tasks->each(function ($t) use ($me) {
                    // is_mine: only true when the task is EXPLICITLY assigned to this user.
                    // Unassigned tasks (empty assignee_id) are NOT is_mine for anyone —
                    // they must be explicitly assigned before appearing in someone's inbox.
                    $isMine = (
                        (!empty($t->assignee_id) && $t->assignee_id == $me)
                        || ($t->assignees && $t->assignees->contains('id', $me))
                    );

                    $t->setAttribute('is_mine', $isMine);
                });

                $base = $this->formatDeliverable($d, true);
                $base['crm_contract_id']   = $d->crm_contract_id;
                $base['contract_title']    = $d->contract?->title ?? 'Unknown Contract';
                $base['client_name']       = $d->contract?->client_name ?? '';
                $base['assigned_to_name']  = $d->assignedTo?->name ?? $d->assigned_team ?? ($base['assigned_to_name'] ?? null);
                $base['assigned_by_name']  = $d->assignedBy?->name;
                $base['requested_by_name'] = $d->requestedByUser?->name;
                $base['completed_by_name'] = $d->completedBy?->name ?? ($base['completed_by_name'] ?? null);
                $base['is_owner']          = $iOwn;
                return $base;
            })->values()->all();
        });

        return response()->json([
            'data' => $data,
        ]);
    }

    // GET /work/production/tasks (flat list for task board)
    public function tasks(Request $request)
    {
        $q         = ProdTask::with([
                'deliverable:id,name,type,crm_contract_id',
                'contract:id,title,client_name',
                'assignee:id,name,email',
                'assignees',
                'subtasks.assignee:id,name',
                'group:id,name',
            ])
            ->whereNull('prod_tasks.deleted_at');

        if ($status = $request->query('status')) {
            $normalizedStatus = WorkStatus::normalizeTask($status);
            $statusValues = match ($normalizedStatus) {
                WorkStatus::TASK_COMPLETED => ['done', 'completed'],
                WorkStatus::TASK_IN_PROGRESS => ['in_progress', 'in-progress'],
                default => $normalizedStatus ? array_values(array_unique([$normalizedStatus, str_replace('_', '-', $normalizedStatus)])) : [$status],
            };

            $q->whereIn('status', $statusValues);
        }
        if ($assignee = $request->query('assignee_id')) {
            $q->where(function ($q2) use ($assignee) {
                $q2->where('prod_tasks.assignee_id', $assignee)
                   ->orWhereHas('assignees', fn ($a) => $a->where('users.id', $assignee));
            });
        }
        if ($contractId = $request->query('contract_id')) {
            $q->where('crm_contract_id', $contractId);
        }
        if ($deliverableId = $request->query('deliverable_id')) {
            $q->where('prod_deliverable_id', $deliverableId);
        }
        if ($priority = $request->query('priority')) {
            $q->where('priority', $priority);
        }
        if ($type = $request->query('type')) {
            $q->where('prod_tasks.type', $type);
        }
        if ($due = $request->query('due')) {
            if ($due === 'overdue') {
                $q->where('due_date', '<', now()->toDateString())
                  ->whereNotIn('status', ['done', 'completed', 'cancelled']);
            } elseif ($due === 'today') {
                $q->whereDate('due_date', now()->toDateString());
            } elseif ($due === 'week') {
                $q->whereBetween('due_date', [now()->toDateString(), now()->addWeek()->toDateString()]);
            }
        }
        if ($request->boolean('assigned_to_me')) {
            $me = Auth::id();
            if (!$me) {
                return response()->json(['data' => []]);
            }
            $q->where(function ($q2) use ($me) {
                $q2->where('prod_tasks.assignee_id', $me)
                   ->orWhereHas('assignees', fn ($a) => $a->where('users.id', $me))
                   ->orWhereHas('subtasks', fn ($s) => $s->where('assignee_id', $me));
            });
        }
        // ?is_unassigned=1  → only tasks with no assignee
        if ($request->boolean('is_unassigned')) {
            $q->whereNull('prod_tasks.assignee_id');
        }
        // ?search=  → title or task ID keyword
        if ($search = $request->query('search')) {
            $rawNumber = preg_replace('/\D/', '', $search);
            $q->where(function ($sq) use ($search, $rawNumber) {
                $sq->where('prod_tasks.title', 'like', "%{$search}%")
                   ->orWhere('prod_tasks.task_code', 'like', "%{$search}%");
                if ($rawNumber !== '') {
                    $sq->orWhere('prod_tasks.id', (int) $rawNumber);
                }
            });
        }

        $tasks = $q->orderByRaw("FIELD(priority,'urgent','high','medium','low')")
            ->orderBy('due_date')
            ->get();

        return response()->json([
            'data' => $tasks->map(fn ($t) => array_merge($this->formatTask($t), [
                'contract_title' => $t->contract?->title,
                'client_name'    => $t->contract?->client_name,
                'deliverable_name' => $t->deliverable?->name,
                'deliverable_type' => $t->deliverable?->type,
            ]))->values(),
        ]);
    }

    // POST /work/production/deliverables/{id}/tasks
    public function storeTask(Request $request, int $deliverableId)
    {
        $deliverable = ProdDeliverable::findOrFail($deliverableId);

        $v = Validator::make($request->all(), [
            'title'        => 'required|string|max:255',
            'type'         => 'nullable|string|max:30',
            'status'       => 'nullable|string|max:30',
            'assignee_id'  => 'nullable|exists:users,id',
            'assignee_ids' => 'nullable|array',
            'assignee_ids.*' => 'exists:users,id',
            'priority'     => 'nullable|string|max:20',
            'due_date'     => 'nullable|date',
            'description'  => 'nullable|string',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        // Resolve assignee_ids: prefer explicit array, fallback to legacy single id
        $assigneeIds = $request->input('assignee_ids') ?? ($request->assignee_id ? [$request->assignee_id] : []);
        $leadId      = $assigneeIds[0] ?? $request->assignee_id ?? null;

        $t = ProdTask::create([
            'prod_deliverable_id' => $deliverableId,
            'crm_contract_id'     => $deliverable->crm_contract_id,
            'title'               => $request->title,
            'type'                => $request->input('type', $deliverable->type),
            'status'              => $request->input('status', 'pending'),
            'assignee_id'         => $leadId,
            'assigned_at'         => $leadId ? now() : null,
            'assigned_by'         => $leadId ? Auth::id() : null,
            'priority'            => $request->input('priority', 'medium'),
            'due_date'            => $request->due_date,
            'description'         => $request->description,
        ]);

        if (count($assigneeIds)) {
            $now    = now();
            $actor  = Auth::id();
            $pivotData = collect($assigneeIds)->mapWithKeys(fn ($uid) => [
                $uid => ['assigned_at' => $now, 'assigned_by' => $actor]
            ])->all();
            $t->assignees()->sync($pivotData);
        }

        $this->syncDeliverableStatusFromTasks((int) $deliverableId);

        $t->load('assignee:id,name,email', 'assignees', 'subtasks');

        self::clearProductionCache();

        return response()->json(['data' => $this->formatTask($t)], 201);
    }

    // PUT /work/production/tasks/{id}
    public function updateTask(Request $request, int $id)
    {
        $t = ProdTask::findOrFail($id);
        $actor = Auth::user();

        if ($request->has('status') && !$this->canUserMutateTaskProgress($t, $actor)) {
            return response()->json([
                'error' => 'You can only update the status of tasks assigned to you.'
            ], 403);
        }

        // Business rule: completed tasks are locked for reassignment.
        if (
            in_array($t->status, ['done', 'completed'], true)
            && ($request->has('assignee_ids') || $request->has('assignee_id'))
        ) {
            return response()->json([
                'error' => 'Completed tasks cannot be reassigned.'
            ], 422);
        }

        // Business rule: validate that all checklist items are complete before marking task done.
        $taskUpdateData = $request->only([
            'title', 'type', 'priority', 'due_date', 'description', 'status_reason',
        ]);

        if ($request->has('status')) {
            $nextStatus = WorkStatus::normalizeTask($request->input('status'));

            if ($nextStatus === WorkStatus::TASK_COMPLETED) {
                $incompleteCount = $t->subtasks()->where('completed', false)->count();
                if ($incompleteCount > 0) {
                    return response()->json([
                        'error' => 'Please complete all required checklist items before marking this task as done.'
                    ], 422);
                }
            }

            $taskUpdateData['status'] = $nextStatus;
            $wasCompleted = in_array($t->status, ['done', 'completed'], true);
            $isCompletedNow = in_array($nextStatus, ['done', 'completed'], true);

            if ($isCompletedNow && !$wasCompleted) {
                $taskUpdateData['completed_at'] = now();
                $taskUpdateData['completed_by'] = $actor?->id ?? Auth::id();
                try {
                    ActivityLog::record('completed', $t, ['status' => $t->status], ['status' => $nextStatus]);
                } catch (\Throwable $e) {}
            } elseif (!$isCompletedNow && $wasCompleted) {
                $taskUpdateData['completed_at'] = null;
                $taskUpdateData['completed_by'] = null;
                try {
                    ActivityLog::record('reopened', $t, ['status' => $t->status], ['status' => $nextStatus]);
                } catch (\Throwable $e) {}
            }
        }

        $t->update($taskUpdateData);

        // Handle multi-assignee update
        if ($request->has('assignee_ids')) {
            $ids    = array_filter((array) $request->input('assignee_ids'));

            // Validate: only internal staff can be assigned (not clients)
            foreach ($ids as $uid) {
                $u = User::find($uid);
                if ($u && $u->hasRole('client')) {
                    return response()->json(
                        ['error' => 'Cannot assign tasks to clients. Only internal staff can be assigned.'],
                        422
                    );
                }
            }

            $leadId = $ids[0] ?? null;

            // Only stamp if the lead assignee is actually changing
            $leadChanges = $leadId && $leadId != $t->assignee_id;
            $reassignUpdate = [
                'assignee_id' => $leadId,
                'assigned_at' => $leadChanges ? now() : $t->assigned_at,
                'assigned_by' => $leadChanges ? Auth::id() : $t->assigned_by,
            ];
            // When the assignee changes, the new recipient must accept the task fresh.
            // Reset acceptance so the task appears in the new assignee's inbox.
            if ($leadChanges) {
                $reassignUpdate['accepted_at'] = null;
                $reassignUpdate['start_date']  = null;
                // Revert to pending so the inbox filter picks it up
                if (!in_array($t->status, ['done', 'completed', 'cancelled'], true)) {
                    $reassignUpdate['status'] = 'pending';
                }
            }
            $t->update($reassignUpdate);

            // Sync pivot: preserve existing timestamps, stamp new ones
            $now   = now();
            $actor = Auth::id();
            $existingPivot = DB::table('prod_task_assignees')
                ->where('prod_task_id', $t->id)
                ->pluck('assigned_at', 'user_id');
            $pivotData = collect($ids)->mapWithKeys(function ($uid) use ($existingPivot, $now, $actor) {
                $existingAssignedAt = $existingPivot->get($uid);
                return [
                    $uid => [
                        'assigned_at' => $existingAssignedAt ?? $now,
                        'assigned_by' => $existingAssignedAt ? null : $actor,
                    ]
                ];
            })->all();
            $t->assignees()->sync($pivotData);

        } elseif ($request->has('assignee_id')) {
            // Legacy single-assignee path (from older callers)
            $leadId = $request->input('assignee_id');
            $leadChanges = $leadId && $leadId != $t->assignee_id;
            $reassignUpdate = [
                'assignee_id' => $leadId,
                'assigned_at' => $leadChanges ? now() : $t->assigned_at,
                'assigned_by' => $leadChanges ? Auth::id() : $t->assigned_by,
            ];
            // When the assignee changes, reset acceptance so the task re-enters the new assignee's inbox.
            if ($leadChanges) {
                $reassignUpdate['accepted_at'] = null;
                $reassignUpdate['start_date']  = null;
                if (!in_array($t->status, ['done', 'completed', 'cancelled'], true)) {
                    $reassignUpdate['status'] = 'pending';
                }
            }
            $t->update($reassignUpdate);

            if ($leadId) {
                $existingPivot = DB::table('prod_task_assignees')
                    ->where('prod_task_id', $t->id)
                    ->pluck('assigned_at', 'user_id');
                $existingAssignedAt = $existingPivot->get($leadId);
                $t->assignees()->syncWithoutDetaching([
                    $leadId => [
                        'assigned_at' => $existingAssignedAt ?? now(),
                        'assigned_by' => $existingAssignedAt ? null : Auth::id(),
                    ]
                ]);
                // Remove any previous assignees who are no longer the recipient
                $t->assignees()->where('user_id', '!=', $leadId)->detach();
            } else {
                $t->assignees()->detach();
            }
        }

        $deliverable = ProdDeliverable::find($t->prod_deliverable_id);
        $oldDelivStatus = $deliverable?->status;

        $this->syncDeliverableStatusFromTasks((int) $t->prod_deliverable_id, $actor?->id ?? Auth::id(), $t);

        $deliverable = $deliverable?->fresh();
        $delivStatusChanged = $deliverable && $oldDelivStatus !== $deliverable->status;

        if (!empty($isCompletedNow) && empty($wasCompleted) && !$delivStatusChanged && $deliverable) {
            $dueDateLabel = $t->due_date ? \Carbon\Carbon::parse($t->due_date)->toDateString() : ($deliverable->due_date ? $deliverable->due_date->toDateString() : '-');
            $workStatus = ($t->due_date && now()->gt(\Carbon\Carbon::parse($t->due_date)->endOfDay())) ? 'Over Due' : 'On Time';
            \App\Observers\ProdDeliverableObserver::sendDeliveryTelegramNotification(
                deliverable: $deliverable,
                toStatus: 'done',
                fromStatus: null,
                triggerTask: $t,
                overrideTaskName: $t->title,
                overrideStatusLabel: 'Done',
                overrideCompleteDate: now()->toDateString(),
                overrideWorkStatus: $workStatus
            );
        }

        $t->load('assignee:id,name,email', 'assignees', 'subtasks');

        self::clearProductionCache();

        return response()->json(['data' => array_merge($this->formatTask($t->fresh(['assignee', 'assignees', 'subtasks'])), [
            'contract_title'   => $t->contract?->title,
            'client_name'      => $t->contract?->client_name,
            'deliverable_name' => $t->deliverable?->name,
        ])]);
    }

    // DELETE /work/production/tasks/{id}
    public function destroyTask(int $id)
    {
        $task = ProdTask::with(['assignees', 'deliverable'])->findOrFail($id);
        $user = Auth::user();

        if (!$this->canUserMutateTaskProgress($task, $user)) {
            return response()->json(['error' => 'You can only delete tasks in your deliverables or assigned to you.'], 403);
        }

        $deliverableId = (int) $task->prod_deliverable_id;
        $task->delete();
        $this->syncDeliverableStatusFromTasks($deliverableId);
        self::clearProductionCache();
        return response()->json(['success' => true]);
    }

    // POST /work/production/tasks/{id}/accept
    public function accept(Request $request, int $id)
    {
        $t = ProdTask::with(['assignee', 'assignees', 'subtasks', 'deliverable'])->findOrFail($id);
        $actor = (int) Auth::id();

        // Only the current task assignee (recipient) or a privileged admin/manager may accept.
        // Deliverable owners who are NOT the task assignee cannot accept on behalf of someone else.
        $isUnassigned = empty($t->assignee_id) && $t->assignees->isEmpty();
        $isAssigned   = $this->taskIsAssignedToUser($t, $actor);
        $isPrivileged = $this->isPrivilegedProductionActor(Auth::user());

        // Block if the task is already accepted
        if (!is_null($t->accepted_at)) {
            return response()->json(['error' => 'This task has already been accepted.'], 422);
        }

        // Allow: (a) task is unassigned and user is self-claiming, (b) user IS the assignee, (c) privileged actor
        if (!$isUnassigned && !$isAssigned && !$isPrivileged) {
            return response()->json(['error' => 'You can only accept tasks that are assigned to you.'], 403);
        }

        $v = Validator::make($request->all(), [
            'start_date' => 'required|date',
        ]);
        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $updateData = [
            'accepted_at' => now(),
            'start_date'  => $request->start_date,
            'status'      => $t->status === 'pending' ? 'in_progress' : $t->status,
        ];

        if (empty($t->due_date)) {
            $updateData['due_date'] = $request->start_date;
        }

        // If the task was unassigned and a privileged actor or self-claimer is accepting, assign them.
        $assigneeChanged = false;
        if ($isUnassigned) {
            $updateData['assignee_id'] = $actor;
            $updateData['assigned_at'] = now();
            $updateData['assigned_by'] = $actor;
            $assigneeChanged = true;
        }

        $t->update($updateData);

        if ($assigneeChanged) {
            $t->assignees()->syncWithoutDetaching([
                $actor => [
                    'assigned_at' => now(),
                    'assigned_by' => $actor,
                ]
            ]);
        }

        $this->syncDeliverableStatusFromTasks((int) $t->prod_deliverable_id);

        self::clearProductionCache();

        return response()->json(['data' => $this->formatTask($t->fresh(['assignee', 'assignees', 'subtasks']))]);
    }

    // POST /work/production/tasks/{id}/reject
    public function reject(Request $request, int $id)
    {
        $t = ProdTask::with(['assignee', 'assignees', 'subtasks', 'deliverable'])->find($id);
        if (!$t) {
            return response()->json(['error' => 'Task not found'], 404);
        }

        $v = Validator::make($request->all(), [
            'reason' => 'nullable|string|max:1000',
        ]);
        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $reason = trim($request->reason ?? 'Task rejected');
        $actor = Auth::user();
        $actorId = (int) ($actor?->id ?? Auth::id() ?? 1);
        $actorName = $actor?->name ?? 'Staff';
        $isPrivileged = $this->isPrivilegedProductionActor($actor);

        // Only the current assignee or a privileged actor may reject.
        $isAssigned = $this->taskIsAssignedToUser($t, $actorId);
        if (!$isAssigned && !$isPrivileged) {
            return response()->json(['error' => 'You can only reject tasks that are assigned to you.'], 403);
        }

        // Prevent rejecting an already-completed task
        if (in_array($t->status, ['done', 'completed'], true)) {
            return response()->json(['error' => 'Completed tasks cannot be rejected.'], 422);
        }

        // Find Deliverable Owner (assigned_to on deliverable, or requested_by_user_id, or assigned_by)
        $deliverableOwnerId = null;
        if ($t->deliverable) {
            $deliverableOwnerId = $t->deliverable->assigned_to
                ?? $t->deliverable->requested_by_user_id
                ?? $t->deliverable->assigned_by;
        }

        // Determine who should now receive the rejected task:
        // If there's a distinct deliverable owner, route back to them.
        // If the current actor IS the deliverable owner, unassign the task.
        $targetAssigneeId = ($deliverableOwnerId && (int) $deliverableOwnerId !== $actorId)
            ? (int) $deliverableOwnerId
            : null;

        $formattedReason = "Rejected by {$actorName}: {$reason}";

        $t->update([
            'status'        => 'pending',
            'accepted_at'   => null,
            'assignee_id'   => $targetAssigneeId,
            'assigned_at'   => $targetAssigneeId ? now() : null,
            'assigned_by'   => $actorId,
            'status_reason' => $formattedReason,
            'description'   => $t->description ? ($t->description . "\n[{$formattedReason}]") : $formattedReason,
        ]);

        if ($targetAssigneeId) {
            $t->assignees()->sync([
                $targetAssigneeId => [
                    'assigned_at' => now(),
                    'assigned_by' => $actorId,
                ]
            ]);
        } else {
            $t->assignees()->detach();
        }

        // Record automated audit log comment safely
        try {
            \App\Models\ProdTaskComment::create([
                'prod_task_id' => $t->id,
                'user_id'      => $actorId,
                'comment'      => "🚫 [Task Rejected] " . $formattedReason,
            ]);
        } catch (\Throwable $e) {
            // Ignore comment creation error if table is missing or optional
        }

        $this->syncDeliverableStatusFromTasks((int) $t->prod_deliverable_id);

        self::clearProductionCache();

        return response()->json(['data' => $this->formatTask($t->fresh(['assignee', 'assignees', 'subtasks']))]);
    }

    // ─────────────────────────────────────────────────────────────────
    // SUBTASKS
    // ─────────────────────────────────────────────────────────────────

    // POST /work/production/tasks/{id}/subtasks
    public function storeSubtask(Request $request, int $taskId)
    {
        $task = ProdTask::with(['assignees', 'deliverable'])->findOrFail($taskId);
        $actor = Auth::user();

        if (!$this->canUserMutateTaskProgress($task, $actor)) {
            return response()->json([
                'error' => 'You can only manage checklist items for tasks assigned to you or in your deliverable.'
            ], 403);
        }

        $v = Validator::make($request->all(), [
            'title'      => 'required|string|max:255',
            'sort_order' => 'nullable|integer',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $s = DB::transaction(function () use ($request, $task, $taskId, $actor) {
            $subtask = ProdSubtask::create([
                'prod_task_id' => $taskId,
                'title'        => $request->title,
                'completed'    => false,
                'completed_at' => null,
                'completed_by' => null,
                'sort_order'   => $request->input('sort_order', 0),
                'assignee_id'  => $request->input('assignee_id'),
            ]);

            // NOTE: Subtask changes must NOT mutate task or deliverable status.

            try {
                ActivityLog::record('created', $subtask, [], ['title' => $subtask->title]);
            } catch (\Throwable $e) {}

            return $subtask;
        });

        self::clearProductionCache();

        return response()->json(['data' => $s->load('assignee:id,name', 'completedBy:id,name')], 201);
    }

    // PATCH /work/production/subtasks/{id}
    public function updateSubtask(Request $request, int $id)
    {
        $s = ProdSubtask::with(['task.assignees', 'task.deliverable', 'completedBy', 'assignee'])->findOrFail($id);
        $actor = Auth::user();

        if (!$this->canUserMutateTaskProgress($s->task, $actor)) {
            return response()->json([
                'error' => 'You can only update checklist items for tasks assigned to you or in your deliverable.'
            ], 403);
        }

        $result = DB::transaction(function () use ($request, $s, $actor) {
            $prevCompleted = (bool) $s->completed;
            $task = $s->task;
            $deliverable = $task->deliverable;

            $updateData = $request->only(['title', 'sort_order', 'assignee_id']);

            if ($request->has('completed')) {
                $rawCompleted = $request->input('completed');
                $newCompleted = filter_var($rawCompleted, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE)
                    ?? ($rawCompleted === 1 || $rawCompleted === '1' || $rawCompleted === true);

                $updateData['completed']    = $newCompleted;
                $updateData['completed_at'] = $newCompleted ? now() : null;
                $updateData['completed_by'] = $newCompleted ? ($actor?->id ?? Auth::id()) : null;
            }

            $s->update($updateData);
            $s->refresh();

            // Record audit log
            if ($request->has('completed') && $prevCompleted !== (bool) $s->completed) {
                try {
                    ActivityLog::record(
                        $s->completed ? 'completed' : 'uncompleted',
                        $s,
                        ['completed' => $prevCompleted],
                        ['completed' => (bool) $s->completed]
                    );
                } catch (\Throwable $e) {
                    Log::warning('Failed to log subtask completion activity: ' . $e->getMessage());
                }
            }

            // Recalculate Task checklist progress from authoritative database state
            $allSubtasks = ProdSubtask::where('prod_task_id', $task->id)->get();
            $totalSubtasks = $allSubtasks->count();
            $doneSubtasks = $allSubtasks->where('completed', true)->count();

            // NOTE: Checklist item completion must NOT auto-complete parent task or deliverable.
            // Tasks must only be marked done explicitly by their owner/assignee.

            $task->refresh();

            return [
                'subtask'        => $s,
                'task'           => $task,
                'deliverable'    => $deliverable,
                'total_subtasks' => $totalSubtasks,
                'done_subtasks'  => $doneSubtasks,
            ];
        });

        $subtask = $result['subtask']->fresh(['assignee:id,name', 'completedBy:id,name']);
        $task = $result['task'];
        $deliverable = $result['deliverable'];
        $total = $result['total_subtasks'];
        $done = $result['done_subtasks'];
        $percentage = $total > 0 ? round(($done / $total) * 100, 2) : 0;

        $checklistData = [
            'id'                => $subtask->id,
            'prod_task_id'      => $subtask->prod_task_id,
            'title'             => $subtask->title,
            'completed'         => (bool) $subtask->completed,
            'completed_at'      => $subtask->completed_at?->toISOString(),
            'completed_by'      => $subtask->completed_by,
            'completed_by_name' => $subtask->completedBy?->name,
            'sort_order'        => $subtask->sort_order,
            'assignee_id'       => $subtask->assignee_id,
            'assignee_name'     => $subtask->assignee?->name,
            'updated_at'        => $subtask->updated_at?->toISOString(),
        ];

        self::clearProductionCache();

        return response()->json([
            'success'            => true,
            'data'               => $checklistData,
            'checklist_item'     => $checklistData,
            'task_progress'      => [
                'completed'  => $done,
                'total'      => $total,
                'percentage' => $percentage,
            ],
            'task_status'        => $task->status,
            'deliverable_status' => $deliverable?->status,
        ]);
    }

    // DELETE /work/production/subtasks/{id}
    public function destroySubtask(int $id)
    {
        $s = ProdSubtask::with(['task.assignees', 'task.deliverable'])->findOrFail($id);
        $actor = Auth::user();

        if (!$this->canUserMutateTaskProgress($s->task, $actor)) {
            return response()->json([
                'error' => 'You can only delete checklist items for tasks assigned to you or in your deliverable.'
            ], 403);
        }

        DB::transaction(function () use ($s, $actor) {
            $task = $s->task;
            $deliverable = $task->deliverable;
            $taskId = $task->id;

            try {
                ActivityLog::record('deleted', $s, ['title' => $s->title], []);
            } catch (\Throwable $e) {}

            $s->delete();

            // NOTE: Subtask deletion must NOT auto-complete or revert parent task or deliverable status.
        });

        self::clearProductionCache();

        return response()->json(['success' => true]);
    }

    // ─────────────────────────────────────────────────────────────────
    // REQUEST INBOX
    // ─────────────────────────────────────────────────────────────────

    // GET /work/production/inbox
    public function inbox(Request $request)
    {
        $q = ProdRequestInbox::with([
            'contract:id,title,client_name,service_id',
            'service:id,name,category,pricing_amount',
            'convertedDeliverable.assignedTo:id,name',
            'convertedDeliverable.service:id,name,category',
            'invoice:id,service_id',
        ])
        ->whereNull('deleted_at');

        if ($status = $request->query('status')) {
            $stLower = strtolower($status);
            if (in_array($stLower, ['new', 'submitted', 'pending', 'pending_triage'], true)) {
                $q->whereIn('status', ['new', 'submitted', 'Submitted', 'pending']);
            } else {
                $q->where('status', $status);
            }
        }
        if ($contractId = $request->query('contract_id')) {
            $q->where('crm_contract_id', $contractId);
        }
        if ($source = $request->query('source')) {
            $q->where('source', $source);
        }
        if ($month = $request->query('month')) {
            // $month format: "YYYY-MM"
            $q->where(function ($mq) use ($month) {
                $mq->whereRaw("DATE_FORMAT(due_date, '%Y-%m') = ?", [$month])
                   ->orWhereRaw("DATE_FORMAT(created_at, '%Y-%m') = ?", [$month]);
            });
        }
        if ($assigneeId = $request->query('assignee_id')) {
            $q->whereHas('convertedDeliverable', function ($dq) use ($assigneeId) {
                $dq->where('assigned_to', $assigneeId);
            });
        }

        $items = $q->orderByRaw("FIELD(status,'new','submitted','Submitted','pending','approved','converted','rejected')")
            ->orderBy('created_at', 'desc')
            ->get();

        $summaryTotal     = ProdRequestInbox::whereNull('deleted_at')->count();
        $summaryNew       = ProdRequestInbox::whereIn('status', ['new', 'submitted', 'Submitted', 'pending'])->where(function ($sq) {
            $sq->where('type', '!=', 'notification')->orWhereNull('type');
        })->whereNull('deleted_at')->count();
        $summaryApproved  = ProdRequestInbox::where('status', 'approved')->where(function ($sq) {
            $sq->where('type', '!=', 'notification')->orWhereNull('type');
        })->whereNull('deleted_at')->count();
        $summaryConverted = ProdRequestInbox::where('status', 'converted')->whereNull('deleted_at')->count();
        $summaryRejected  = ProdRequestInbox::where('status', 'rejected')->whereNull('deleted_at')->count();
        $summaryAlerts    = ProdRequestInbox::where('type', 'notification')->whereNull('deleted_at')->count();

        return response()->json([
            'summary' => [
                'total'          => $summaryTotal,
                'newIncoming'    => $summaryNew,
                'readyToConvert' => $summaryApproved,
                'converted'      => $summaryConverted,
                'rejected'       => $summaryRejected,
                'systemAlerts'   => $summaryAlerts,
            ],
            'data' => $items->map(function ($i) {
                // 1. Resolve Service record (direct, deliverable, contract, or invoice)
                $service = $i->service ?? $i->convertedDeliverable?->service;
                if (!$service && $i->service_id) {
                    $service = \App\Models\Service::find($i->service_id);
                }
                if (!$service && $i->crm_contract_id && $i->contract?->service_id) {
                    $service = \App\Models\Service::find($i->contract->service_id);
                }
                if (!$service && $i->crm_invoice_id && $i->invoice?->service_id) {
                    $service = \App\Models\Service::find($i->invoice->service_id);
                }

                // 2. Resolve primary service name and secondary service type dynamically
                if ($service) {
                    $cat = trim((string) ($service->category ?? ''));
                    $nm  = trim((string) ($service->name ?? ''));

                    if ($cat !== '') {
                        $primaryServiceName   = $cat;
                        $secondaryServiceType = ($nm !== '' && mb_strtolower($nm) !== mb_strtolower($cat)) ? $nm : null;
                    } else {
                        $primaryServiceName   = $nm !== '' ? $nm : 'Service Not Specified';
                        $secondaryServiceType = null;
                    }
                } else {
                    if ($i->type === 'notification') {
                        $primaryServiceName   = 'System Alert';
                        $secondaryServiceType = null;
                    } else {
                        $primaryServiceName   = 'Service Not Specified';
                        $secondaryServiceType = null;
                    }
                }

                return [
                    'id'                        => $i->id,
                    'title'                     => $i->title,
                    'type'                      => $i->type,
                    'description'               => $i->description,
                    'status'                    => WorkStatus::normalizeRequest($i->status) ?? 'new',
                    'source'                    => $i->source,
                    'requested_by'              => $i->requested_by,
                    'notes'                     => $i->notes,
                    'crm_contract_id'           => $i->crm_contract_id,
                    'contract_title'            => $i->contract?->title,
                    'client_name'               => $i->contract?->client_name,
                    'service_id'                => $i->service_id ?? $service?->id,
                    'service_name'              => $primaryServiceName,
                    'service_type'              => $secondaryServiceType,
                    'service_category'          => $service?->category ?? ($primaryServiceName !== 'Service Not Specified' ? $primaryServiceName : null),
                    'service_price'             => $service ? (float) $service->pricing_amount : null,
                    'priority'                  => $i->priority,
                    'due_date'                  => $i->due_date?->toDateString(),
                    'converted_deliverable_id'  => $i->converted_deliverable_id,
                    'assigned_to'               => $i->convertedDeliverable?->assigned_to,
                    'assigned_to_name'          => $i->convertedDeliverable?->assignedTo?->name ?? $i->convertedDeliverable?->assigned_team,
                    'created_at'                => $i->created_at->toIso8601String(),
                    'updated_at'                => $i->updated_at->toIso8601String(),
                ];
            })->values(),
        ]);
    }

    // POST /work/production/inbox
    public function storeInbox(Request $request)
    {
        $v = Validator::make($request->all(), [
            'crm_contract_id' => 'required|exists:crm_contracts,id',
            'title'           => 'required|string|max:255',
            'type'            => 'nullable|string|max:30',
            'description'     => 'nullable|string',
            'source'          => 'nullable|in:client_portal,telegram,internal,system',
            'requested_by'    => 'nullable|string|max:200',
            'notes'           => 'nullable|string',
            'service_id'      => 'nullable|integer|exists:services,id',
            'priority'        => 'nullable|in:low,medium,high,urgent',
            'due_date'        => 'nullable|date',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $item = ProdRequestInbox::create([
            'crm_contract_id' => $request->crm_contract_id,
            'title'           => $request->title,
            'type'            => $request->type,
            'description'     => $request->description,
            'status'          => 'new',
            'source'          => $request->input('source', 'internal'),
            'requested_by'    => $request->requested_by,
            'notes'           => $request->notes,
            'service_id'      => $request->input('service_id'),
            'priority'        => $request->input('priority', 'medium'),
            'due_date'        => $request->input('due_date'),
        ]);

        self::clearProductionCache();

        return response()->json(['data' => $item], 201);
    }

    // PATCH /work/production/inbox/{id}/approve
    public function approveInbox(int $id)
    {
        $item = ProdRequestInbox::findOrFail($id);
        $item->update(['status' => 'approved']);
        self::clearProductionCache();
        return response()->json(['data' => $item->fresh()]);
    }

    // PATCH /work/production/inbox/{id}/reject
    public function rejectInbox(Request $request, int $id)
    {
        $item = ProdRequestInbox::findOrFail($id);
        $wasConverted = $item->status === 'converted';
        DB::transaction(function () use ($item, $request, $wasConverted) {
            $item->update([
                'status' => 'rejected',
                'notes'  => $request->input('notes', $item->notes),
            ]);

            // If a linked deliverable exists (reserved or already converted),
            // reject should close it and clear assignment.
            if ($item->converted_deliverable_id) {
                $linked = ProdDeliverable::find($item->converted_deliverable_id);
                if ($linked) {
                    $prevStatus = (string) ($linked->status ?? '');

                    $linked->update([
                        'status'        => 'cancelled',
                        'assigned_to'   => null,
                        'assigned_team' => null,
                        'assigned_at'   => null,
                        'assigned_by'   => null,
                    ]);

                    // Return deducted credits once when transitioning into cancelled.
                    if ($linked->credits_deducted && $prevStatus !== 'cancelled') {
                        $this->creditService->releaseCredits($linked);
                    }
                }
            }
        });
        self::clearProductionCache();
        return response()->json(['data' => $item->fresh()]);
    }

    // POST /work/production/inbox/{id}/convert
    // Converts an approved inbox request into a deliverable + auto-creates tasks
    public function convertInbox(Request $request, int $id)
    {
        $item = ProdRequestInbox::with('service')->findOrFail($id);

        if ($item->status !== 'approved') {
            return response()->json(['error' => 'Request must be approved before converting.'], 422);
        }

        if ($item->type === 'notification') {
            return response()->json(['error' => 'Notification-type inbox items (e.g. New Purchase alerts) cannot be converted to deliverables.'], 422);
        }

        $v = Validator::make($request->all(), [
            'name'                    => 'nullable|string|max:255',
            'type'                    => 'nullable|string|max:100',
            'due_date'                => 'nullable|date',
            'assigned_team'           => 'nullable|string|max:150',
            'notes'                   => 'nullable|string',
            'quota_consumed'          => 'nullable|integer|min:1',
            'catalogue_id'            => 'nullable|integer|exists:credit_catalogue,id',
            'deliverable_template_id' => 'nullable|exists:deliverable_templates,id',
            'default_assignee_id'     => 'nullable|exists:users,id',
            'default_due_date'        => 'nullable|date',
            'force_override'          => 'nullable|boolean',
            'override_reason'         => 'nullable|string|max:500',
            'group_overrides'         => 'nullable|array',
            'group_overrides.*.group_index' => 'required|integer|min:0',
            'group_overrides.*.assignee_id' => 'nullable|exists:users,id',
            'group_overrides.*.due_date'    => 'nullable|date',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $contract = CrmContract::with('package')->findOrFail($item->crm_contract_id);

        if (!$item->service_id) {
            $fallbackServiceId = $item->convertedDeliverable?->service_id
                ?? $contract->service_id
                ?? $item->invoice?->service_id;
            if ($fallbackServiceId) {
                $item->service_id = $fallbackServiceId;
                $item->save();
                $item->load('service');
            }
        }

        // Auto-resolve catalogue item: explicit override → service_id → name match
        $catalogueId = $request->input('catalogue_id');

        if (!$catalogueId && $item->service_id) {
            // 1. Exact service_id link
            $catalogueId = CreditCatalogue::where('service_id', $item->service_id)
                ->where('is_active', true)
                ->value('id');
        }

        if (!$catalogueId && $item->service_id) {
            // 2. Match via the related service's name on the catalogue row
            $serviceName = $item->service?->name;
            if ($serviceName) {
                $catalogueId = CreditCatalogue::where('is_active', true)
                    ->whereRaw('LOWER(TRIM(name)) = LOWER(TRIM(?))', [$serviceName])
                    ->value('id');
            }
        }

        if (!$catalogueId && $item->service_id) {
            // 3. Partial name match (catalogue name contains service name or vice versa)
            $serviceName = $item->service?->name;
            if ($serviceName) {
                $catalogueId = CreditCatalogue::where('is_active', true)
                    ->where(function($q) use ($serviceName) {
                        $q->whereRaw('LOWER(name) LIKE ?', ['%' . strtolower($serviceName) . '%'])
                          ->orWhereRaw('LOWER(?) LIKE CONCAT(\'%\', LOWER(name), \'%\')', [$serviceName]);
                    })
                    ->value('id');
            }
        }

        $catalogue = $catalogueId ? CreditCatalogue::find($catalogueId) : null;

        // Resolve or create the contract period based on due date calendar month (same logic as storeDeliverable)
        $requestDate = now()->toDateString();
        $cutoffDay   = 15;
        $dueDate     = $request->due_date ?: $item->due_date;
        if ($dueDate) {
            $period = ContractPeriod::resolvePeriodForDate($contract, $dueDate, 15, true);
        } else {
            $period = ContractPeriod::resolvePeriodForDate($contract, $requestDate, $cutoffDay, false);
        }
        $period->load('quotas');

        $adding  = (int) $request->input('quota_consumed', 1);
        $type    = $request->input('type') ?: ($item->type ?? 'other');
        $isExtra = false;

        // Quota enforcement (same as storeDeliverable)
        if ($contract->package && $contract->package->quota_config) {
            $quotaConfig = (array) $contract->package->quota_config;
            if (array_key_exists($type, $quotaConfig)) {
                $quota     = $period->quotas->firstWhere('quota_type', $type);
                $used      = $quota ? $quota->used : 0;
                $carryIn   = $quota ? $quota->carry_over_in : 0;
                $allocated = $quota ? $quota->allocated : (int) $quotaConfig[$type];
                $available = ($allocated + $carryIn) - $used;
                if ($available <= 0) { $isExtra = true; }
            }
        }

        DB::transaction(function () use ($item, $request, $contract, $period, $type, $requestDate, $isExtra, $adding, $catalogue) {
            // Use the service's actual price as credit cost (1 credit = 1 RM)
            // This overrides the generic seeded catalogue credit_cost
            $creditCost = $item->service ? (int) round((float) $item->service->pricing_amount) : ($catalogue?->credit_cost ?? 0);
            $deductType = $catalogue?->deduct_type ?? CreditFlow::DEDUCT_ON_REQUEST;
            $forceOverride = (bool) $request->boolean('force_override');
            $overrideReason = trim((string) $request->input('override_reason', ''));

            // If a credit-reservation deliverable was pre-created at client portal submission time,
            // update it instead of creating a new one to avoid double-deduction and duplicate deliverables.
            $alreadyDeducted = false;
            $deliverable     = null;
            if ($item->converted_deliverable_id) {
                $deliverable = ProdDeliverable::find($item->converted_deliverable_id);
                if ($deliverable) {
                    $alreadyDeducted = (bool) $deliverable->credits_deducted;
                    $deliverable->update([
                        'service_id'              => $deliverable->service_id ?? $item->service_id,
                        'name'                    => $request->input('name') ?: $item->title,
                        'type'                    => $this->resolveValidType($request->input('type') ?: $item->type, $request->input('name') ?: $item->title, $item->service?->name),
                        'due_date'                => $request->due_date,
                        'assigned_team'           => $request->assigned_team,
                        'assigned_to'             => $request->input('default_assignee_id') ?: $request->input('assigned_to'),
                        'notes'                   => $request->has('notes') ? $request->input('notes') : $item->description,
                        'quota_consumed'          => $adding,
                        'is_extra'                => $isExtra,
                        'deliverable_template_id' => $request->input('deliverable_template_id'),
                        'catalogue_id'            => $catalogue?->id ?? $deliverable->catalogue_id,
                        'credit_cost'             => $creditCost ?: $deliverable->credit_cost,
                        'deduct_type'             => $deductType,
                        'contract_period_id'      => $period->id,
                    ]);
                }
            }

            if (!$deliverable) {
                $deliverable = ProdDeliverable::create([
                    'crm_contract_id'         => $item->crm_contract_id,
                    'service_id'              => $item->service_id,
                    'contract_period_id'      => $period->id,
                    'catalogue_id'            => $catalogue?->id,
                    'name'                    => $request->input('name') ?: $item->title,
                    'type'                    => $this->resolveValidType($request->input('type') ?: $item->type, $request->input('name') ?: $item->title, $item->service?->name),
                    'status'                  => 'pending',
                    'due_date'                => $request->due_date,
                    'assigned_team'           => $request->assigned_team,
                    'assigned_to'             => $request->input('default_assignee_id') ?: $request->input('assigned_to'),
                    'notes'                   => $request->has('notes') ? $request->input('notes') : $item->description,
                    'quota_consumed'          => $adding,
                    'request_date'            => $requestDate,
                    'requested_by'            => $item->source === 'client_portal' ? 'client' : 'staff',
                    'is_extra'                => $isExtra,
                    'deliverable_template_id' => $request->input('deliverable_template_id'),
                    'credit_cost'             => $creditCost,
                    'deduct_type'             => $deductType,
                    'credits_deducted'        => false,
                ]);
            }

            $clientNoteText = $this->extractRequestNotepadText($item->notes, $item->description);
            if ($clientNoteText !== null) {
                $this->createClientNoteAttachment($deliverable, $clientNoteText);
            }

            // Seed credits_allocated for monthly-credit packages when the period is brand new (0 allocated).
            // This mirrors the seeding done in ClientPortalController at submission time.
            $contract->loadMissing('package');
            $packageMonthlyCredits = (int) ($contract->package?->monthly_credits ?? 0);
            if ($period->credits_allocated === 0 && $packageMonthlyCredits > 0) {
                $period->update(['credits_allocated' => $packageMonthlyCredits]);
                $period->refresh();
            }

            // Only run the credit check for credit-based (monthly-credit) packages.
            // Single-service / single-package contracts with monthly_credits = 0 are billed
            // by invoice — skip the credit gate entirely for them.
            $isCreditsBasedContract = $packageMonthlyCredits > 0;

            // Immediately deduct credits for immediate-deduct catalogue items.
            // Skip if already deducted at client portal submission time.
            // Skip for non-credit (invoice-based / single-package) contracts.
            if (!$alreadyDeducted && $catalogue && $creditCost > 0 && $isCreditsBasedContract && in_array($deductType, CreditFlow::IMMEDIATE_DEDUCT_TYPES, true)) {
                $creditCheck = $this->creditService->checkCredits($period, $creditCost);
                if (!($creditCheck['can_afford'] ?? false) && !$forceOverride) {
                    throw new \Illuminate\Http\Exceptions\HttpResponseException(response()->json([
                        'error' => 'Insufficient credits. Enable force override to proceed anyway.',
                    ], 422));
                }

                if (!($creditCheck['can_afford'] ?? false) && $forceOverride) {
                    $this->creditService->overrideCredit(
                        $deliverable,
                        Auth::id() ?? 0,
                        $overrideReason !== '' ? $overrideReason : 'Staff override from incoming request conversion.'
                    );
                } else {
                    $this->creditService->deductCredits($deliverable);
                }
            }

            // Deduct quota (same as storeDeliverable)
            if (!$isExtra) {
                ContractPeriodQuota::where('contract_period_id', $period->id)
                    ->where('quota_type', $type)
                    ->increment('used', $adding);
            }

            $item->update([
                'status'                   => 'converted',
                'converted_deliverable_id' => $deliverable->id,
            ]);

            // Apply explicit template if selected, otherwise fall back to auto-create
            if ($deliverable->deliverable_template_id) {
                $this->applyDeliverableTemplate($deliverable, $deliverable->deliverable_template_id, [
                    'default_assignee_id' => $request->input('default_assignee_id'),
                    'default_due_date'    => $request->input('default_due_date'),
                    'group_overrides'     => $request->input('group_overrides', []),
                ]);
            } else {
                $this->autoCreateTasksForDeliverable($deliverable, $item->crm_contract_id);
            }
        });

        self::clearProductionCache();

        return response()->json(['success' => true]);
    }

    /**
     * GAP 4 helper: auto-create ProdTasks for a new deliverable.
     * Priority order:
     *   1. Active admin task template whose name matches the deliverable type
     *   2. Services in the contract's package that match the deliverable type (with pivot qty)
     *   3. Single default task as last resort
     */
    private function autoCreateTasksForDeliverable(ProdDeliverable $deliverable, int $contractId): void
    {
        $delivType = strtolower(trim($deliverable->type ?? 'other'));

        // 1. Match an active admin task template by name similarity
        $template = TaskTemplate::where('is_active', true)
            ->where('is_personal', false)
            ->whereRaw('LOWER(name) LIKE ?', ['%' . $delivType . '%'])
            ->first();

        if ($template && !empty($template->tasks)) {
            foreach ($template->tasks as $taskDef) {
                ProdTask::create([
                    'prod_deliverable_id' => $deliverable->id,
                    'crm_contract_id'     => $contractId,
                    'title'               => $taskDef['title'] ?? 'Task',
                    'type'                => $deliverable->type,
                    'status'              => 'pending',
                    'priority'            => $taskDef['priority'] ?? 'medium',
                    'description'         => $taskDef['description'] ?? null,
                    'from_template'       => true,
                ]);
            }
            return;
        }

        // 2. Fallback: match services in the contract's package by category/name
        $contract = CrmContract::with('package.services')->find($contractId);
        if ($contract && $contract->package) {
            $matchingServices = $contract->package->services->filter(function ($svc) use ($delivType) {
                return stripos(strtolower($svc->category), $delivType) !== false
                    || stripos(strtolower($svc->name), $delivType) !== false;
            });

            foreach ($matchingServices as $svc) {
                $qty = min((int) ($svc->pivot->qty ?? 1), 5); // cap at 5 per service
                for ($i = 1; $i <= $qty; $i++) {
                    ProdTask::create([
                        'prod_deliverable_id' => $deliverable->id,
                        'crm_contract_id'     => $contractId,
                        'title'               => $svc->name . ($qty > 1 ? ' #' . $i : ''),
                        'type'                => $deliverable->type,
                        'status'              => 'pending',
                        'priority'            => 'medium',
                    ]);
                }
            }

            if ($matchingServices->isNotEmpty()) {
                return;
            }
        }

        // 3. Last resort — one placeholder task
        ProdTask::create([
            'prod_deliverable_id' => $deliverable->id,
            'crm_contract_id'     => $contractId,
            'title'               => $deliverable->name,
            'type'                => $deliverable->type,
            'status'              => 'pending',
            'priority'            => 'medium',
        ]);
    }

    private function syncDeliverableStatusFromTasks(int $deliverableId, ?int $actorId = null, ?ProdTask $triggerTask = null): void
    {
        $deliverable = ProdDeliverable::find($deliverableId);
        if (!$deliverable) {
            return;
        }
        $deliverable->syncStatusFromTasks($actorId ?: Auth::id(), $triggerTask);
    }

    // DELETE /work/production/inbox/{id}
    public function destroyInbox(int $id)
    {
        ProdRequestInbox::findOrFail($id)->delete();
        self::clearProductionCache();
        return response()->json(['success' => true]);
    }
}
