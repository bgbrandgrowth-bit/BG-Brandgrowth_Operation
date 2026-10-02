<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ProdTask;
use App\Models\ProdTaskGroup;
use App\Models\ProdDeliverable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

/**
 * Handles CRUD for tasks within a ProdTaskGroup.
 * Separated from the general TaskController to avoid namespace/logic conflicts.
 */
class ProdGroupTaskController extends Controller
{
    // ─── GET /api/work/task-groups/{groupId}/tasks ────────────────────────
    public function index(int $groupId)
    {
        try {
            $group = ProdTaskGroup::findOrFail($groupId);
            $tasks = ProdTask::with(['assignee:id,name'])
                ->where('task_group_id', $group->id)
                ->orderBy('order_index')
                ->get();

            return response()->json(['success' => true, 'data' => $tasks]);
        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── POST /api/work/task-groups/{groupId}/tasks ───────────────────────
    public function store(Request $request, int $groupId)
    {
        $group = ProdTaskGroup::with('deliverable')->findOrFail($groupId);

        $request->validate([
            'title'       => 'required|string|max:255',
            'status'      => 'nullable|in:pending,in_progress,in-progress,review,completed,done,cancelled',
            'priority'    => 'nullable|in:low,medium,high,urgent',
            'assignee_id' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
            'type'        => 'nullable|string|max:50',
        ]);

        $maxOrder = ProdTask::where('task_group_id', $groupId)->max('order_index') ?? -1;

        $task = ProdTask::create([
            'prod_deliverable_id' => $group->prod_deliverable_id,
            'crm_contract_id'     => $group->deliverable?->crm_contract_id,
            'task_group_id'       => $group->id,
            'title'               => $request->input('title'),
            'status'              => $request->input('status', 'pending'),
            'priority'            => $request->input('priority', 'medium'),
            'assignee_id'         => $request->input('assignee_id'),
            'due_date'            => $request->input('due_date'),
            'type'                => $request->input('type'),
            'order_index'         => $maxOrder + 1,
        ]);

        $this->syncDeliverableStatusFromTasks((int) $group->prod_deliverable_id);

        return response()->json(['success' => true, 'data' => $task->load('assignee:id,name')], 201);
    }

    // ─── PATCH /api/work/prod-tasks/{id} ──────────────────────────────────
    public function update(Request $request, int $id)
    {
        $task = ProdTask::findOrFail($id);

        $request->validate([
            'title'       => 'sometimes|string|max:255',
            'status'      => 'sometimes|in:pending,in_progress,in-progress,review,completed,done,cancelled',
            'priority'    => 'sometimes|in:low,medium,high,urgent',
            'assignee_id' => 'nullable|exists:users,id',
            'due_date'    => 'nullable|date',
            'order_index' => 'nullable|integer',
        ]);

        $task->update($request->only('title', 'status', 'priority', 'assignee_id', 'due_date', 'order_index', 'description', 'type'));

        $this->syncDeliverableStatusFromTasks((int) $task->prod_deliverable_id);

        return response()->json(['success' => true, 'data' => $task->fresh('assignee:id,name')]);
    }

    // ─── DELETE /api/work/prod-tasks/{id} ─────────────────────────────────
    public function destroy(int $id)
    {
        $task = ProdTask::findOrFail($id);
        $deliverableId = (int) $task->prod_deliverable_id;
        $task->delete();
        $this->syncDeliverableStatusFromTasks($deliverableId);
        return response()->json(['success' => true]);
    }

    // ─── PATCH /api/work/prod-tasks/{id}/status ───────────────────────────
    public function updateStatus(Request $request, int $id)
    {
        $task = ProdTask::findOrFail($id);

        $request->validate(['status' => 'required|in:pending,in_progress,in-progress,review,completed,done,cancelled']);

        $task->update(['status' => $request->input('status')]);

        $this->syncDeliverableStatusFromTasks((int) $task->prod_deliverable_id);

        return response()->json(['success' => true, 'data' => $task]);
    }

    private function syncDeliverableStatusFromTasks(int $deliverableId): void
    {
        $deliverable = ProdDeliverable::find($deliverableId);
        if (!$deliverable) {
            return;
        }
        $deliverable->syncStatusFromTasks();
    }
}
