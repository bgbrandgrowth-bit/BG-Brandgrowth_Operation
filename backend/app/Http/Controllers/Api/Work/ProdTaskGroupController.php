<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ProdDeliverable;
use App\Models\ProdTaskGroup;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ProdTaskGroupController extends Controller
{
    // ─── GET /api/work/deliverables/{id}/task-groups ──────────────────────
    public function index(int $deliverableId)
    {
        try {
            $deliverable = ProdDeliverable::findOrFail($deliverableId);

            $groups = ProdTaskGroup::with(['tasks.assignee:id,name', 'tasks.subtasks.assignee:id,name'])
                ->where('prod_deliverable_id', $deliverable->id)
                ->orderBy('order_index')
                ->get()
                ->map(function ($group) {
                    $group->append(['progress', 'tasks_count_done', 'tasks_count_total']);
                    return $group;
                });

            return response()->json(['success' => true, 'data' => $groups]);
        } catch (\Exception $e) {
            Log::error('ProdTaskGroupController::index', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── POST /api/work/deliverables/{id}/task-groups ─────────────────────
    public function store(Request $request, int $deliverableId)
    {
        $deliverable = ProdDeliverable::findOrFail($deliverableId);

        $request->validate([
            'name'             => 'required|string|max:255',
            'responsible_role' => 'nullable|string|max:100',
            'due_date'         => 'nullable|date',
        ]);

        $maxOrder = ProdTaskGroup::where('prod_deliverable_id', $deliverable->id)->max('order_index') ?? -1;

        $group = ProdTaskGroup::create([
            'prod_deliverable_id' => $deliverable->id,
            'name'             => $request->input('name'),
            'responsible_role' => $request->input('responsible_role'),
            'due_date'         => $request->input('due_date'),
            'status'           => 'pending',
            'order_index'      => $maxOrder + 1,
        ]);

        return response()->json(['success' => true, 'data' => $group], 201);
    }

    // ─── PUT /api/work/task-groups/{id} ───────────────────────────────────
    public function update(Request $request, int $id)
    {
        $group = ProdTaskGroup::findOrFail($id);

        $request->validate([
            'name'             => 'sometimes|string|max:255',
            'responsible_role' => 'nullable|string|max:100',
            'due_date'         => 'nullable|date',
            'status'           => 'nullable|in:pending,in_progress,done',
            'order_index'      => 'nullable|integer',
        ]);

        $group->update($request->only('name', 'responsible_role', 'due_date', 'status', 'order_index'));

        return response()->json(['success' => true, 'data' => $group]);
    }

    // ─── DELETE /api/work/task-groups/{id} ────────────────────────────────
    public function destroy(int $id)
    {
        $group = ProdTaskGroup::findOrFail($id);
        // Null out the task_group_id for any orphaned tasks instead of cascade
        $group->tasks()->update(['task_group_id' => null]);
        $group->delete();

        return response()->json(['success' => true]);
    }

    // ─── PATCH /api/work/task-groups/reorder ──────────────────────────────
    public function reorder(Request $request)
    {
        $request->validate(['order' => 'required|array', 'order.*.id' => 'required|integer', 'order.*.order_index' => 'required|integer']);

        foreach ($request->input('order') as $item) {
            ProdTaskGroup::where('id', $item['id'])->update(['order_index' => $item['order_index']]);
        }

        return response()->json(['success' => true]);
    }
}
