<?php

namespace App\Observers;

use App\Http\Controllers\Api\Admin\NotificationController;
use App\Models\ProdTask;
use Illuminate\Support\Facades\Log;

class ProdTaskObserver
{
    public function updated(ProdTask $task): void
    {
        try {
            if (! $task->wasChanged('assignee_id') || ! $task->assignee_id) {
                return;
            }

            $task->loadMissing('assignee:id,name', 'deliverable.contract.client:id,company_name');

            NotificationController::sendAssignmentNotification('task', [
                'staff_name'    => $task->assignee?->name ?? 'Unknown',
                'task_id'       => (string) ($task->task_code ?? ('TASK-' . str_pad((string) $task->id, 6, '0', STR_PAD_LEFT))),
                'task_title'    => (string) ($task->title ?? '-'),
                'delivery_name' => (string) ($task->deliverable?->name ?? '-'),
                'contract'      => (string) ($task->deliverable?->contract?->title ?? '-'),
                'client_name'   => (string) ($task->deliverable?->contract?->client?->company_name ?? '-'),
                'due_date'      => $task->due_date ? \Carbon\Carbon::parse($task->due_date)->toDateString() : '-',
            ]);
        } catch (\Throwable $e) {
            Log::warning('ProdTaskObserver@updated assignment alert failed for task ' . $task->id . ': ' . $e->getMessage());
        }
    }
}
