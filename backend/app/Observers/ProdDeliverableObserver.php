<?php

namespace App\Observers;

use App\Http\Controllers\Api\Admin\NotificationController;
use App\Models\CrmClient;
use App\Models\ProdDeliverable;
use App\Models\ProdTask;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;

class ProdDeliverableObserver
{
    public function saving(ProdDeliverable $deliverable): void
    {
        $isCompleted = in_array(strtolower((string) $deliverable->status), ['completed', 'done'], true);
        $wasCompleted = in_array(strtolower((string) $deliverable->getOriginal('status')), ['completed', 'done'], true);

        if ($deliverable->isDirty('status')) {
            if ($isCompleted && !$wasCompleted) {
                if (empty($deliverable->completed_at)) {
                    $deliverable->completed_at = now();
                }
                $deliverable->completed_by = \Illuminate\Support\Facades\Auth::id() ?: $deliverable->completed_by;
            } elseif (!$isCompleted && $wasCompleted) {
                $deliverable->completed_at = null;
                $deliverable->completed_by = null;
            }
        } elseif ($deliverable->isDirty('completed_by')) {
            // Guard against arbitrary tampering of completed_by without status change
            $deliverable->completed_by = $deliverable->getOriginal('completed_by');
        }

        if (empty($deliverable->original_due_date) && !empty($deliverable->due_date)) {
            $deliverable->original_due_date = $deliverable->due_date;
        }
    }

    private function mapDeliverableToTaskStatus(string $deliverableStatus): ?string
    {
        return match ($deliverableStatus) {
            'done', 'completed' => 'done',
            'cancelled' => 'cancelled',
            'review' => 'review',
            'in_progress' => 'in_progress',
            'pending' => 'pending',
            default => null,
        };
    }

    private function syncTaskStatusesFromDeliverable(ProdDeliverable $deliverable, string $toStatus): void
    {
        $targetTaskStatus = $this->mapDeliverableToTaskStatus($toStatus);
        if ($targetTaskStatus === null) {
            return;
        }

        $query = ProdTask::query()
            ->where('prod_deliverable_id', $deliverable->id)
            ->whereNull('deleted_at');

        if ($targetTaskStatus === 'cancelled') {
            $query->where('status', '!=', 'cancelled')->update([
                'status' => 'cancelled',
                'updated_at' => now(),
            ]);
        } elseif ($targetTaskStatus === 'done') {
            // Only complete tasks whose required checklist items are all completed
            $tasks = $query->with('subtasks')->get();
            foreach ($tasks as $task) {
                $hasIncomplete = $task->subtasks->where('completed', false)->count() > 0;
                if (!$hasIncomplete && !in_array($task->status, ['done', 'completed'], true)) {
                    $task->update([
                        'status' => 'done',
                        'completed_at' => now(),
                        'completed_by' => $deliverable->completed_by ?: \Illuminate\Support\Facades\Auth::id(),
                    ]);
                }
            }
        } elseif ($targetTaskStatus === 'in_progress') {
            // Do NOT demote already completed tasks when deliverable moves to in_progress
            $query->where('status', '!=', 'in_progress')
                  ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                  ->update([
                      'status' => 'in_progress',
                      'updated_at' => now(),
                  ]);
        } else {
            $query->where('status', '!=', $targetTaskStatus)
                  ->whereNotIn('status', ['done', 'completed', 'cancelled'])
                  ->update([
                      'status' => $targetTaskStatus,
                      'updated_at' => now(),
                  ]);
        }
    }

    public function updated(ProdDeliverable $deliverable): void
    {
        try {
            // ── Assignment alert ───────────────────────────────────────────
            if ($deliverable->wasChanged('assigned_to') && $deliverable->assigned_to) {
                $deliverable->loadMissing('assignedTo:id,name', 'contract.client:id,company_name');
                NotificationController::sendAssignmentNotification('delivery', [
                    'staff_name'    => $deliverable->assignedTo?->name ?? 'Unknown',
                    'delivery_name' => (string) ($deliverable->name ?? '-'),
                    'contract'      => (string) ($deliverable->contract?->title ?? '-'),
                    'client_name'   => (string) ($deliverable->contract?->client?->company_name ?? '-'),
                    'due_date'      => $deliverable->due_date ? $deliverable->due_date->toDateString() : '-',
                ]);
            }

            if (! $deliverable->wasChanged('status')) {
                return;
            }

            $fromStatus = strtolower(str_replace('-', '_', trim((string) $deliverable->getOriginal('status'))));
            $toStatus = strtolower(str_replace('-', '_', trim((string) ($deliverable->status ?? ''))));

            if ($toStatus === '' || $toStatus === $fromStatus) {
                return;
            }

            $wasDone = in_array($fromStatus, ['done', 'completed'], true);
            $isNowDone = in_array($toStatus, ['done', 'completed'], true);

            // Audit history logging for completion / reopen
            if ($isNowDone && !$wasDone) {
                $dueEnd = $deliverable->due_date ? Carbon::parse($deliverable->due_date)->endOfDay() : null;
                $isLate = $dueEnd ? now()->gt($dueEnd) : false;
                $overdueDays = $isLate ? (int) max(1, Carbon::parse($deliverable->due_date)->startOfDay()->diffInDays(now()->startOfDay())) : 0;

                \App\Models\ActivityLog::record(
                    'completed',
                    $deliverable,
                    [
                        'status' => $deliverable->getOriginal('status'),
                        'completed_at' => null,
                        'completed_by' => null,
                    ],
                    [
                        'status' => $deliverable->status,
                        'completed_at' => $deliverable->completed_at?->toISOString(),
                        'completed_by' => $deliverable->completed_by,
                        'deliverable_id' => $deliverable->id,
                        'title' => $deliverable->name,
                        'original_due_date' => $deliverable->original_due_date?->toDateString() ?? $deliverable->due_date?->toDateString(),
                        'is_late' => $isLate,
                        'overdue_days' => $overdueDays,
                        'overdue_reason' => $deliverable->overdue_reason,
                    ],
                    'staff_dashboard'
                );
            } elseif (!$isNowDone && $wasDone) {
                \App\Models\ActivityLog::record(
                    'reopened',
                    $deliverable,
                    [
                        'status' => $deliverable->getOriginal('status'),
                        'completed_at' => $deliverable->getOriginal('completed_at'),
                        'completed_by' => $deliverable->getOriginal('completed_by'),
                    ],
                    [
                        'status' => $deliverable->status,
                        'completed_at' => null,
                        'completed_by' => null,
                    ],
                    'staff_dashboard'
                );
            }

            // Only propagate status down to tasks if the change did NOT originate from child tasks
            if (empty($deliverable->isSyncingFromTasks)) {
                $this->syncTaskStatusesFromDeliverable($deliverable, $toStatus);
            }

            self::sendDeliveryTelegramNotification(
                $deliverable,
                $toStatus,
                $fromStatus,
                $deliverable->triggerTask ?? null
            );
        } catch (\Throwable $e) {
            Log::warning('ProdDeliverableObserver@updated failed for deliverable ' . $deliverable->id . ': ' . $e->getMessage());
        }
    }

    public static function cleanTaskTitle(?string $title, ?int $deliverableId = null, ?string $delivName = null): string
    {
        if (empty($title)) {
            return '-';
        }
        $title = trim($title);

        if ($deliverableId) {
            $pattern = '/\s*#' . $deliverableId . '(\b|[\s:]).*$/u';
            $cleaned = preg_replace($pattern, '', $title);
            if (trim($cleaned) !== '') {
                $title = trim($cleaned);
            }
        }

        if ($delivName && trim($delivName) !== '') {
            $delivTrim = trim($delivName);
            if (str_contains($title, $delivTrim)) {
                $cleaned = trim(str_replace($delivTrim, '', $title));
                $cleaned = trim($cleaned, " -#:\t\n\r\0\x0B");
                if ($cleaned !== '') {
                    $title = $cleaned;
                }
            }
        }

        return $title !== '' ? $title : '-';
    }

    public static function sendDeliveryTelegramNotification(
        ProdDeliverable $deliverable,
        ?string $toStatus = null,
        ?string $fromStatus = null,
        ?ProdTask $triggerTask = null,
        ?string $overrideTaskName = null,
        ?string $overrideStatusLabel = null,
        ?string $overrideCompleteDate = null,
        ?string $overrideWorkStatus = null
    ): bool {
        try {
            $deliverable->loadMissing('contract.client');
            $client = $deliverable->contract?->client;
            if (! $client) {
                return false;
            }

            $client = CrmClient::query()->find($client->id) ?? $client;
            if (empty($client->telegram_group_id) || ! ($client->telegram_notify_deliverables ?? true)) {
                return false;
            }

            $toStatus = $toStatus ? \App\Support\WorkStatus::normalizeDeliverable($toStatus) : \App\Support\WorkStatus::normalizeDeliverable($deliverable->status);
            $statusLabel = $overrideStatusLabel ?: ucwords(str_replace(['-', '_'], ' ', (string) ($toStatus ?: $deliverable->status ?: '')));
            $contractName = (string) ($deliverable->contract?->title ?? 'Single Service');
            $requestTitle = (string) ($deliverable->name ?? 'Deliverable');
            $requestType = (string) ($deliverable->type ?? 'other');
            $dueDateLabel = $deliverable->due_date ? $deliverable->due_date->toDateString() : '-';

            $isCompleted = in_array($toStatus, ['done', 'completed'], true);
            $completeDate = $overrideCompleteDate ?: ($isCompleted
                ? ($deliverable->completed_at?->toDateString() ?? now()->toDateString())
                : '-');

            if ($overrideWorkStatus) {
                $workStatus = $overrideWorkStatus;
            } elseif (! $isCompleted) {
                $workStatus = 'Work In Progress';
            } elseif (! $deliverable->due_date) {
                $workStatus = 'On Time';
            } else {
                $completedAt = $deliverable->completed_at ?? now();
                $workStatus = $completedAt->gt(Carbon::parse($deliverable->due_date)->endOfDay()) ? 'Over Due' : 'On Time';
            }

            // Resolve task name
            $rawTaskName = $overrideTaskName ?? $triggerTask?->title ?? $deliverable->triggerTaskTitle ?? $deliverable->triggerTask?->title;
            if (! $rawTaskName && $deliverable->tasks()->exists()) {
                if ($isCompleted) {
                    $rawTaskName = $deliverable->tasks()->whereIn('status', ['done', 'completed'])->latest('updated_at')->value('title');
                }
                if (! $rawTaskName) {
                    $rawTaskName = $deliverable->tasks()->latest('updated_at')->value('title');
                }
            }
            $taskName = self::cleanTaskTitle($rawTaskName, $deliverable->id, $deliverable->name);

            $template = trim((string) ($client->delivery_message_template ?? ''));
            if ($template === '') {
                // Built-in default delivery template including deliverable ID and task name
                $template =
                    "📦 <b>Delivery Update</b>\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "📌 <b>#{delivery_id} - {delivery_name}</b>\n" .
                    "📝 Task: <b>{task_name}</b>\n" .
                    "👤 Client: {client_name}\n" .
                    "📋 Contract: {contract}\n" .
                    "📊 Status: <b>{delivery_status}</b>\n" .
                    "📅 Due: {due_date}\n" .
                    "🏁 Completed: {complete_date}\n" .
                    "⏱️ {work_status}";
            }

            // If template does not contain {delivery_id} / {deliverable_id} / {id}, inject #{delivery_id} into delivery name line
            $hasIdPlaceholder = str_contains($template, '{delivery_id}')
                || str_contains($template, '{deliverable_id}')
                || str_contains($template, '{id}')
                || str_contains($template, '[delivery_id]')
                || str_contains($template, '[deliverable_id]')
                || str_contains($template, '[id]');

            if (! $hasIdPlaceholder) {
                if (str_contains($template, '📌 <b>{delivery_name}</b>')) {
                    $template = str_replace('📌 <b>{delivery_name}</b>', '📌 <b>#{delivery_id} - {delivery_name}</b>', $template);
                } elseif (str_contains($template, '📌 <b>{request_title}</b>')) {
                    $template = str_replace('📌 <b>{request_title}</b>', '📌 <b>#{delivery_id} - {request_title}</b>', $template);
                } elseif (str_contains($template, '{delivery_name}</b>')) {
                    $template = str_replace('{delivery_name}</b>', '#{delivery_id} - {delivery_name}</b>', $template);
                } elseif (str_contains($template, '{delivery_name}')) {
                    $template = str_replace('{delivery_name}', '#{delivery_id} - {delivery_name}', $template);
                }
            }

            // If template does not contain {task_name} or {task_title}, inject it right below delivery name
            $hasTaskPlaceholder = str_contains($template, '{task_name}')
                || str_contains($template, '{task_title}')
                || str_contains($template, '[task_name]')
                || str_contains($template, '[task_title]');

            if (! $hasTaskPlaceholder && $taskName !== '-' && $taskName !== '') {
                if (str_contains($template, '{delivery_name}</b>')) {
                    $template = str_replace('{delivery_name}</b>', "{delivery_name}</b>\n📝 Task: <b>{task_name}</b>", $template);
                } elseif (str_contains($template, '{delivery_name}')) {
                    $template = str_replace('{delivery_name}', "{delivery_name}\n📝 Task: <b>{task_name}</b>", $template);
                } elseif (str_contains($template, '{request_title}</b>')) {
                    $template = str_replace('{request_title}</b>', "{request_title}</b>\n📝 Task: <b>{task_name}</b>", $template);
                } elseif (str_contains($template, '{request_title}')) {
                    $template = str_replace('{request_title}', "{request_title}\n📝 Task: <b>{task_name}</b>", $template);
                }
            }

            $escapeHtml = static fn (?string $value): string => htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
            $deliverableId = (string) $deliverable->id;
            $safeClientName = $escapeHtml($client->company_name);
            $safeContractName = $escapeHtml($contractName);
            $safeRequestTitle = $escapeHtml($requestTitle);
            $safeRequestType = $escapeHtml($requestType);
            $safeDeliverableName = $escapeHtml($deliverable->name ?? 'Deliverable');
            $safeTaskName = $escapeHtml($taskName);
            $safeStatusLabel = $escapeHtml($statusLabel);
            $safeDueDateLabel = $escapeHtml($dueDateLabel);
            $safeCompleteDate = $escapeHtml($completeDate);
            $safeWorkStatus = $escapeHtml($workStatus);

            $message = strtr($template, [
                '{client_name}'      => $safeClientName,
                '{contract}'         => $safeContractName,
                '{request_title}'    => $safeRequestTitle,
                '{request_type}'     => $safeRequestType,
                '{request_id}'       => $deliverableId,
                '{deliverable_name}' => $safeDeliverableName,
                '{delivery_name}'    => $safeDeliverableName,
                '{delivery_title}'   => $safeDeliverableName,
                '{delivery_id}'      => $deliverableId,
                '{deliverable_id}'   => $deliverableId,
                '{id}'               => $deliverableId,
                '{task_name}'        => $safeTaskName,
                '{task_title}'       => $safeTaskName,
                '{delivery_type}'    => $safeRequestType,
                '{delivery_status}'  => $safeStatusLabel,
                '{status}'           => $safeStatusLabel,
                '{due_date}'         => $safeDueDateLabel,
                '{complete_date}'    => $safeCompleteDate,
                '{work_status}'      => $safeWorkStatus,
                '{work}'             => $safeWorkStatus,
                '[client_name]'      => $safeClientName,
                '[contract]'         => $safeContractName,
                '[request_title]'    => $safeRequestTitle,
                '[request_type]'     => $safeRequestType,
                '[request_id]'       => $deliverableId,
                '[deliverable_name]' => $safeDeliverableName,
                '[delivery_name]'    => $safeDeliverableName,
                '[delivery_title]'   => $safeDeliverableName,
                '[delivery_id]'      => $deliverableId,
                '[deliverable_id]'   => $deliverableId,
                '[id]'               => $deliverableId,
                '[task_name]'        => $safeTaskName,
                '[task_title]'       => $safeTaskName,
                '[delivery_type]'    => $safeRequestType,
                '[delivery_status]'  => $safeStatusLabel,
                '[status]'           => $safeStatusLabel,
                '[due_date]'         => $safeDueDateLabel,
                '[complete_date]'    => $safeCompleteDate,
                '[work_status]'      => $safeWorkStatus,
                '[work]'             => $safeWorkStatus,
            ]);

            $sent = NotificationController::sendClientNotification($client, $message);

            if ($sent) {
                Log::info('ProdDeliverableObserver notification sent', [
                    'deliverable_id' => $deliverable->id,
                    'client_id'      => $client->id,
                    'task_name'      => $taskName,
                    'from_status'    => $fromStatus,
                    'to_status'      => $toStatus,
                ]);
            } else {
                Log::warning('ProdDeliverableObserver notification not sent', [
                    'deliverable_id' => $deliverable->id,
                    'client_id'      => $client->id,
                    'task_name'      => $taskName,
                    'from_status'    => $fromStatus,
                    'to_status'      => $toStatus,
                ]);
            }

            return $sent;
        } catch (\Throwable $e) {
            Log::warning('ProdDeliverableObserver notification failed for deliverable ' . $deliverable->id . ': ' . $e->getMessage());
            return false;
        }
    }

    public function saved(ProdDeliverable $deliverable): void
    {
        \App\Http\Controllers\Api\Work\ProductionController::clearProductionCache();
    }

    public function deleted(ProdDeliverable $deliverable): void
    {
        \App\Http\Controllers\Api\Work\ProductionController::clearProductionCache();
    }
}
