<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\DeliverableTemplate;
use App\Models\TaskGroupTemplate;
use App\Models\TplTaskItem;
use App\Models\ProdDeliverable;
use App\Models\ProdTaskGroup;
use App\Models\ProdTask;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

class DeliverableTemplateController extends Controller
{
    // ─── GET /api/work/deliverable-templates ──────────────────────────────
    public function index()
    {
        try {
            $templates = DeliverableTemplate::with([
                'groups.tasks.subtasks',
            ])->orderBy('name')->get();

            return response()->json(['success' => true, 'data' => $templates]);
        } catch (\Exception $e) {
            Log::error('DeliverableTemplateController::index', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── GET /api/work/deliverable-templates/{id} ─────────────────────────
    public function show(int $id)
    {
        $tpl = DeliverableTemplate::with(['groups.tasks.subtasks'])->findOrFail($id);
        return response()->json(['success' => true, 'data' => $tpl]);
    }

    // ─── POST /api/work/deliverable-templates ─────────────────────────────
    public function store(Request $request)
    {
        $request->validate([
            'name'          => 'required|string|max:255',
            'category'      => 'required|string|max:100',
            'description'   => 'nullable|string',
            'delivery_days' => 'nullable|integer|min:1|max:365',
            'groups'        => 'nullable|array',
        ]);

        DB::beginTransaction();
        try {
            $tpl = DeliverableTemplate::create($request->only('name', 'category', 'description', 'is_active', 'delivery_days'));

            foreach ($request->input('groups', []) as $gi => $group) {
                $g = TaskGroupTemplate::create([
                    'deliverable_template_id' => $tpl->id,
                    'name'             => $group['name'],
                    'responsible_role' => $group['responsible_role'] ?? null,
                    'order_index'      => $gi,
                ]);

                foreach ($group['tasks'] ?? [] as $ti => $task) {
                    $t = TplTaskItem::create([
                        'task_group_template_id' => $g->id,
                        'parent_tpl_task_id'     => null,
                        'title'                  => $task['title'],
                        'responsible_role'       => $task['responsible_role'] ?? null,
                        'estimated_hours'        => $task['estimated_hours'] ?? null,
                        'order_index'            => $ti,
                    ]);

                    foreach ($task['subtasks'] ?? [] as $si => $sub) {
                        TplTaskItem::create([
                            'task_group_template_id' => $g->id,
                            'parent_tpl_task_id'     => $t->id,
                            'title'                  => $sub['title'],
                            'responsible_role'       => $sub['responsible_role'] ?? null,
                            'estimated_hours'        => $sub['estimated_hours'] ?? null,
                            'order_index'            => $si,
                        ]);
                    }
                }
            }

            DB::commit();
            return response()->json(['success' => true, 'data' => $tpl->load(['groups.tasks.subtasks'])], 201);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('DeliverableTemplateController::store', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── PUT /api/work/deliverable-templates/{id} ─────────────────────────
    public function update(Request $request, int $id)
    {
        $tpl = DeliverableTemplate::findOrFail($id);

        $request->validate([
            'name'          => 'sometimes|string|max:255',
            'category'      => 'sometimes|string|max:100',
            'delivery_days' => 'nullable|integer|min:1|max:365',
            'groups'        => 'nullable|array',
        ]);

        DB::beginTransaction();
        try {
            $tpl->update($request->only('name', 'category', 'description', 'is_active', 'delivery_days'));

            if ($request->has('groups')) {
                // Delete existing tree and rebuild
                $groupIds = $tpl->groups()->pluck('id');
                TplTaskItem::whereIn('task_group_template_id', $groupIds)->delete();
                TaskGroupTemplate::whereIn('id', $groupIds)->delete();

                foreach ($request->input('groups', []) as $gi => $group) {
                    $g = TaskGroupTemplate::create([
                        'deliverable_template_id' => $tpl->id,
                        'name'             => $group['name'],
                        'responsible_role' => $group['responsible_role'] ?? null,
                        'order_index'      => $gi,
                    ]);
                    foreach ($group['tasks'] ?? [] as $ti => $task) {
                        $t = TplTaskItem::create([
                            'task_group_template_id' => $g->id,
                            'parent_tpl_task_id'     => null,
                            'title'                  => $task['title'],
                            'responsible_role'       => $task['responsible_role'] ?? null,
                            'estimated_hours'        => $task['estimated_hours'] ?? null,
                            'order_index'            => $ti,
                        ]);
                        foreach ($task['subtasks'] ?? [] as $si => $sub) {
                            TplTaskItem::create([
                                'task_group_template_id' => $g->id,
                                'parent_tpl_task_id'     => $t->id,
                                'title'                  => $sub['title'],
                                'responsible_role'       => $sub['responsible_role'] ?? null,
                                'estimated_hours'        => $sub['estimated_hours'] ?? null,
                                'order_index'            => $si,
                            ]);
                        }
                    }
                }
            }

            DB::commit();
            return response()->json(['success' => true, 'data' => $tpl->load(['groups.tasks.subtasks'])]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }

    // ─── DELETE /api/work/deliverable-templates/{id} ──────────────────────
    public function destroy(int $id)
    {
        $tpl = DeliverableTemplate::findOrFail($id);
        $tpl->delete();  // soft-delete only; groups/tasks remain intact for restore
        return response()->json(['success' => true]);
    }

    // ─── GET /api/work/deliverable-templates/trashed ──────────────────────
    public function trashed()
    {
        $templates = DeliverableTemplate::onlyTrashed()
            ->with(['groups.tasks'])
            ->orderBy('deleted_at', 'desc')
            ->get();
        return response()->json(['success' => true, 'data' => $templates]);
    }

    // ─── POST /api/work/deliverable-templates/{id}/restore ────────────────
    public function restore(int $id)
    {
        $tpl = DeliverableTemplate::onlyTrashed()->findOrFail($id);
        $tpl->restore();
        return response()->json(['success' => true, 'data' => $tpl->load(['groups.tasks'])]);
    }

    // ─── POST /api/work/deliverables/{deliverableId}/apply-template/{templateId}
    public function applyToDeliverable(Request $request, int $deliverableId, int $templateId)
    {
        $deliverable = ProdDeliverable::findOrFail($deliverableId);
        $template    = DeliverableTemplate::with(['groups.tasks.subtasks'])->findOrFail($templateId);

        // Optional assignment config from request body
        $defaultAssigneeId = $request->input('default_assignee_id');
        $defaultDueDate    = $request->input('default_due_date');

        // Per-group overrides: array of { group_index, assignee_id, due_date }
        $overrideMap = [];
        foreach ($request->input('group_overrides', []) as $ov) {
            if (isset($ov['group_index'])) {
                $overrideMap[(int)$ov['group_index']] = $ov;
            }
        }

        // ── Auto due-date distribution ────────────────────────────────────────
        // Priority: group override > auto-calculated schedule > fallback default_due_date.
        // Auto schedule anchors to the request/client due date and uses template
        // delivery_days + estimated_hours weighting.
        $autoGroupDueDates = [];
        $deliverableDue    = $deliverable->due_date ? \Carbon\Carbon::parse($deliverable->due_date) : null;
        $totalGroups       = $template->groups->count();

        $scheduleEndDate = $defaultDueDate
            ? \Carbon\Carbon::parse($defaultDueDate)
            : $deliverableDue;

        if ($scheduleEndDate && $totalGroups > 0) {
            $deliveryDays = (int) ($template->delivery_days ?? 0);

            if ($deliveryDays > 0) {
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

        DB::beginTransaction();
        try {
            foreach ($template->groups as $gi => $groupTpl) {
                $override   = $overrideMap[$gi] ?? [];
                $assigneeId = $override['assignee_id'] ?? $defaultAssigneeId ?: null;
                $dueDate    = $override['due_date'] ?? ($autoGroupDueDates[$gi] ?? ($defaultDueDate ?: null));

                $group = ProdTaskGroup::create([
                    'prod_deliverable_id' => $deliverable->id,
                    'name'             => $groupTpl->name,
                    'responsible_role' => $groupTpl->responsible_role,
                    'order_index'      => $gi,
                    'status'           => 'pending',
                ]);

                foreach ($groupTpl->tasks as $ti => $taskTpl) {
                    $task = ProdTask::create([
                        'prod_deliverable_id' => $deliverable->id,
                        'crm_contract_id'     => $deliverable->crm_contract_id,
                        'task_group_id'       => $group->id,
                        'title'               => $taskTpl->title . ' #' . $deliverable->id . ' ' . $deliverable->name,
                        'type'                => $deliverable->type,
                        'status'              => 'pending',
                        'priority'            => 'medium',
                        'order_index'         => $ti,
                        'from_template'       => true,
                        'assignee_id'         => $assigneeId,
                        'due_date'            => $dueDate,
                    ]);

                    // Sync assignee into the pivot table so 'assignees' relation is consistent
                    if ($assigneeId) {
                        $task->assignees()->sync([
                            $assigneeId => [
                                'assigned_at' => now(),
                                'assigned_by' => \Illuminate\Support\Facades\Auth::id(),
                            ],
                        ]);
                    }

                    foreach ($taskTpl->subtasks as $si => $subTpl) {
                        \App\Models\ProdSubtask::create([
                            'prod_task_id' => $task->id,
                            'title'        => $subTpl->title,
                            'completed'    => false,
                            'sort_order'   => $subTpl->order_index ?? $si,
                        ]);
                    }
                }
            }

            DB::commit();
            return response()->json(['success' => true, 'message' => 'Template applied successfully.']);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('applyToDeliverable failed', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }
    }
}
