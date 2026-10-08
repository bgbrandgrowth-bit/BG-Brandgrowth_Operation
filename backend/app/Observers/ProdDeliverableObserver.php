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
                $deliverable->completed_at = now();
                $deliverable->completed_by = \Illuminate\Support\Facades\Auth::id() ?: $deliverable->completed_by;
            } elseif (!$isCompleted && $wasCompleted) {
                $deliverable->completed_at = null;
                $deliverable->completed_by = null;
            }
        } elseif ($deliverable->isDirty('completed_by')) {
            // Guard against arbitrary tampering of completed_by without status change
            $deliverable->completed_by = $deliverable->getOriginal('completed_by');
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

            $deliverable->loadMissing('contract.client');
            $client = $deliverable->contract?->client;
            if (! $client) {
                return;
            }

            $client = CrmClient::query()->find($client->id) ?? $client;
            if (empty($client->telegram_group_id) || ! ($client->telegram_notify_deliverables ?? true)) {
                return;
            }

            $statusLabel = ucwords(str_replace(['-', '_'], ' ', (string) ($deliverable->status ?? '')));
            $contractName = (string) ($deliverable->contract?->title ?? 'Single Service');
            $requestTitle = (string) ($deliverable->name ?? 'Deliverable');
            $requestType = (string) ($deliverable->type ?? 'other');
            $dueDateLabel = $deliverable->due_date ? $deliverable->due_date->toDateString() : '-';

            $isCompleted = in_array($toStatus, ['done', 'completed'], true);
            $completeDate = $isCompleted
                ? ($deliverable->completed_at?->toDateString() ?? now()->toDateString())
                : '-';

            if (! $isCompleted) {
                $workStatus = 'Work In Progress';
            } elseif (! $deliverable->due_date) {
                $workStatus = 'On Time';
            } else {
                $completedAt = $deliverable->completed_at ?? now();
                $workStatus = $completedAt->gt(Carbon::parse($deliverable->due_date)->endOfDay()) ? 'Over Due' : 'On Time';
            }

            $template = trim((string) ($client->delivery_message_template ?? ''));
            if ($template === '') {
                // Use a built-in default so notifications fire even without a custom template.
                $template =
                    "📦 <b>Delivery Update</b>\n" .
                    "━━━━━━━━━━━━━━━━\n" .
                    "📌 <b>{delivery_name}</b>\n" .
                    "👤 Client: {client_name}\n" .
                    "📋 Contract: {contract}\n" .
                    "📊 Status: <b>{delivery_status}</b>\n" .
                    "📅 Due: {due_date}\n" .
                    "🏁 Completed: {complete_date}\n" .
                    "⏱️ {work_status}";
            }

            $message = strtr($template, [
                '{client_name}'      => $client->company_name,
                '{contract}'         => $contractName,
                '{request_title}'    => $requestTitle,
                '{request_type}'     => $requestType,
                '{request_id}'       => (string) $deliverable->id,
                '{deliverable_name}' => (string) ($deliverable->name ?? 'Deliverable'),
                '{delivery_name}'    => (string) ($deliverable->name ?? 'Deliverable'),
                '{delivery_title}'   => (string) ($deliverable->name ?? 'Deliverable'),
                '{delivery_type}'    => $requestType,
                '{delivery_status}'  => $statusLabel,
                '{delivery_id}'      => (string) $deliverable->id,
                '{status}'           => $statusLabel,
                '{due_date}'         => $dueDateLabel,
                '{complete_date}'    => $completeDate,
                '{work_status}'      => $workStatus,
                '{work}'             => $workStatus,
                '[client_name]'      => $client->company_name,
                '[contract]'         => $contractName,
                '[request_title]'    => $requestTitle,
                '[request_type]'     => $requestType,
                '[request_id]'       => (string) $deliverable->id,
                '[deliverable_name]' => (string) ($deliverable->name ?? 'Deliverable'),
                '[delivery_name]'    => (string) ($deliverable->name ?? 'Deliverable'),
                '[delivery_title]'   => (string) ($deliverable->name ?? 'Deliverable'),
                '[delivery_type]'    => $requestType,
                '[delivery_status]'  => $statusLabel,
                '[delivery_id]'      => (string) $deliverable->id,
                '[status]'           => $statusLabel,
                '[due_date]'         => $dueDateLabel,
                '[complete_date]'    => $completeDate,
                '[work_status]'      => $workStatus,
                '[work]'             => $workStatus,
            ]);

            $sent = NotificationController::sendClientNotification($client, $message);

            if ($sent) {
                Log::info('ProdDeliverableObserver notification sent', [
                    'deliverable_id' => $deliverable->id,
                    'client_id' => $client->id,
                    'from_status' => $fromStatus,
                    'to_status' => $toStatus,
                ]);
            } else {
                Log::warning('ProdDeliverableObserver notification not sent', [
                    'deliverable_id' => $deliverable->id,
                    'client_id' => $client->id,
                    'from_status' => $fromStatus,
                    'to_status' => $toStatus,
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('ProdDeliverableObserver@updated failed for deliverable ' . $deliverable->id . ': ' . $e->getMessage());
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
