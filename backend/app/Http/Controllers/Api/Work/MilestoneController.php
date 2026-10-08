<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ProdMilestone;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class MilestoneController extends Controller
{
    /**
     * GET /work/production/contracts/{contractId}/milestones
     * List milestones for a contract ordered by sort_order.
     */
    public function index(Request $request, int $contractId): JsonResponse
    {
        $targetMonth = null;
        if ($request->filled('month') && $request->query('month') !== 'all') {
            $m = $request->query('month');
            if ($m === 'unscheduled' || preg_match('/^\d{4}-\d{2}$/', $m)) {
                $targetMonth = $m;
            } elseif ($request->filled('year')) {
                $targetMonth = sprintf('%04d-%02d', (int) $request->query('year'), (int) $m);
            }
        } elseif ($request->filled('year') && $request->filled('month_num')) {
            $targetMonth = sprintf('%04d-%02d', (int) $request->query('year'), (int) $request->query('month_num'));
        }

        $query = ProdMilestone::where('crm_contract_id', $contractId)
            ->whereNull('deleted_at');

        if ($targetMonth) {
            if ($targetMonth === 'unscheduled') {
                $query->whereNull('due_date');
            } else {
                $query->whereRaw("DATE_FORMAT(due_date, '%Y-%m') = ?", [$targetMonth]);
            }
        }

        $milestones = $query->orderBy('sort_order')
            ->orderBy('due_date')
            ->get();

        return response()->json($milestones);
    }

    /**
     * POST /work/production/contracts/{contractId}/milestones
     */
    public function store(Request $request, int $contractId): JsonResponse
    {
        $validated = $request->validate([
            'title'       => 'required|string|max:255',
            'due_date'    => 'nullable|date_format:Y-m-d',
            'status'      => 'nullable|in:pending,in_progress,completed,blocked',
            'description' => 'nullable|string|max:2000',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        $autOrder = ProdMilestone::where('crm_contract_id', $contractId)->max('sort_order') + 1;

        $milestone = ProdMilestone::create([
            'crm_contract_id' => $contractId,
            'title'           => $validated['title'],
            'due_date'        => $validated['due_date'] ?? null,
            'status'          => $validated['status'] ?? 'pending',
            'description'     => $validated['description'] ?? null,
            'sort_order'      => $validated['sort_order'] ?? $autOrder,
        ]);

        ActivityLog::record('created', $milestone);

        return response()->json($milestone, 201);
    }

    /**
     * PUT /work/production/milestones/{id}
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $milestone = ProdMilestone::findOrFail($id);

        $validated = $request->validate([
            'title'       => 'sometimes|required|string|max:255',
            'due_date'    => 'nullable|date_format:Y-m-d',
            'status'      => 'sometimes|in:pending,in_progress,completed,blocked',
            'description' => 'nullable|string|max:2000',
            'sort_order'  => 'nullable|integer|min:0',
        ]);

        $before = $milestone->toArray();
        $milestone->update($validated);

        ActivityLog::record('updated', $milestone, $before, $milestone->fresh()->toArray());

        return response()->json($milestone->fresh());
    }

    /**
     * DELETE /work/production/milestones/{id}
     */
    public function destroy(int $id): JsonResponse
    {
        $milestone = ProdMilestone::findOrFail($id);
        $user      = Auth::user();

        if (!$user->hasPermission('work.milestones.manage')) {
            return response()->json(['message' => 'Only managers can delete milestones.'], 403);
        }

        $milestone->delete();

        return response()->json(['message' => 'Milestone deleted.']);
    }

    /**
     * PATCH /work/production/contracts/{contractId}/milestones/reorder
     * Bulk-update sort_order via [{id, sort_order}, ...].
     */
    public function reorder(Request $request, int $contractId): JsonResponse
    {
        $request->validate([
            'items'             => 'required|array',
            'items.*.id'        => 'required|integer|exists:prod_milestones,id',
            'items.*.sort_order'=> 'required|integer|min:0',
        ]);

        foreach ($request->items as $item) {
            ProdMilestone::where('id', $item['id'])
                ->where('crm_contract_id', $contractId)
                ->update(['sort_order' => $item['sort_order']]);
        }

        return response()->json(['message' => 'Reordered.']);
    }
}
