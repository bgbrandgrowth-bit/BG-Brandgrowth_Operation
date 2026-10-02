<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use App\Models\LeaveRequest;
use App\Models\OpsStrategyDecision;
use App\Models\ProdDeliverable;
use App\Models\ProdRequestInbox;
use App\Models\ProdTask;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class OpsStrategyController extends Controller
{
    public function dashboard(Request $request)
    {
        $status     = $request->query('status');
        $source     = $request->query('source');
        $contractId = $request->query('contract_id');
        $search     = $request->query('search');

        $inboxQuery = ProdRequestInbox::with([
            'contract:id,title,client_name,status',
            'service:id,name',
            'strategyDecision.recommendedAssignee:id,name',
        ])->whereNull('deleted_at');

        if ($status) {
            $inboxQuery->where('status', $status);
        }
        if ($source) {
            $inboxQuery->where('source', $source);
        }
        if ($contractId) {
            $inboxQuery->where('crm_contract_id', (int) $contractId);
        }
        if ($search) {
            $inboxQuery->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%")
                  ->orWhere('requested_by', 'like', "%{$search}%");
            });
        }

        $items = $inboxQuery->orderByRaw("FIELD(status,'new','approved','converted','rejected')")
            ->orderBy('created_at', 'desc')
            ->limit(200)
            ->get();

        $staffUsers = User::select('id', 'name')
            ->where('is_active', true)
            ->whereDoesntHave('roles', fn ($q) => $q->whereIn('slug', ['client', 'super_admin']))
            ->orderBy('name')
            ->get();

            $openTaskCount = ProdTask::whereNotIn('status', ['done', 'completed', 'cancelled'])
            ->whereNull('deleted_at')
            ->groupBy('assignee_id')
            ->selectRaw('assignee_id, COUNT(*) as c')
            ->pluck('c', 'assignee_id');

        $today = now()->toDateString();
        $onLeaveUserIds = LeaveRequest::where('status', 'approved')
            ->whereDate('start_date', '<=', $today)
            ->whereDate('end_date', '>=', $today)
            ->pluck('user_id')
            ->all();
        $onLeaveLookup = array_fill_keys($onLeaveUserIds, true);

        $staffCapacity = $staffUsers->map(function ($u) use ($openTaskCount, $onLeaveLookup) {
            $open = (int) ($openTaskCount[$u->id] ?? 0);
            $onLeave = isset($onLeaveLookup[$u->id]);
            $capacityState = $onLeave
                ? 'blocked_by_dependency'
                : ($open >= 12 ? 'overloaded' : ($open >= 9 ? 'at_capacity' : ($open >= 6 ? 'near_full' : 'capacity_available')));

            return [
                'id' => $u->id,
                'name' => $u->name,
                'open_tasks' => $open,
                'on_leave' => $onLeave,
                'capacity_state' => $capacityState,
            ];
        })->values();

        $availableStaff = $staffCapacity->where('on_leave', false)->count();
        $atCapacity     = $staffCapacity->whereIn('capacity_state', ['at_capacity', 'overloaded'])->count();

        $mapped = $items->map(function (ProdRequestInbox $item) use ($staffCapacity) {
            $priorityMap = ['low' => 2, 'medium' => 4, 'high' => 6, 'urgent' => 8];
            $typeMap     = ['design' => 1.0, 'post' => 1.0, 'copy' => 1.0, 'ads' => 1.1, 'video' => 1.5, 'other' => 1.0];

            $priorityBase = $priorityMap[$item->priority ?? 'medium'] ?? 4;
            $typeFactor   = $typeMap[$item->type ?? 'other'] ?? 1.0;
            $workloadPts  = (int) max(1, round($priorityBase * $typeFactor));
            $hours        = round($workloadPts * 1.5, 1);

            $decision = $item->strategyDecision;

            $candidate = $staffCapacity
                ->where('on_leave', false)
                ->sortBy('open_tasks')
                ->first();

            return [
                'id' => $item->id,
                'title' => $item->title,
                'description' => $item->description,
                'status' => $item->status,
                'source' => $item->source,
                'requested_by' => $item->requested_by,
                'priority' => $item->priority,
                'due_date' => $item->due_date?->toDateString(),
                'service_name' => $item->service?->name,
                'contract' => [
                    'id' => $item->crm_contract_id,
                    'title' => $item->contract?->title,
                    'client_name' => $item->contract?->client_name,
                    'status' => $item->contract?->status,
                ],
                'strategy' => [
                    'intake_state' => $decision?->intake_state ?? 'new_intake',
                    'planning_state' => $decision?->planning_state ?? 'unplanned',
                    'capacity_state' => $decision?->capacity_state ?? 'capacity_available',
                    'decision_state' => $decision?->decision_state,
                    'readiness_state' => $decision?->readiness_state ?? 'assignment_pending',
                    'risk_level' => $decision?->risk_level ?? 'low',
                    'risk_flags' => $decision?->risk_flags ?? [],
                    'workload_points' => $decision?->workload_points ?? $workloadPts,
                    'estimated_hours' => (float) ($decision?->estimated_hours ?? $hours),
                    'recommended_assignee_id' => $decision?->recommended_assignee_id,
                    'recommended_assignee_name' => $decision?->recommendedAssignee?->name,
                    'decision_notes' => $decision?->decision_notes,
                ],
                'recommendation' => [
                    'assignee_id' => $candidate['id'] ?? null,
                    'assignee_name' => $candidate['name'] ?? null,
                    'reason' => $candidate
                        ? 'Lowest current open task load among available staff.'
                        : 'No available internal staff found.',
                ],
            ];
        })->values();

        $kpis = [
            'incoming_total' => $mapped->count(),
            'new_intake' => $mapped->where('strategy.intake_state', 'new_intake')->count(),
            'in_planning' => $mapped->where('strategy.planning_state', 'in_planning')->count(),
            'ready_for_execution' => $mapped->where('strategy.readiness_state', 'ready_for_execution')->count(),
            'high_risk' => $mapped->whereIn('strategy.risk_level', ['high', 'critical'])->count(),
            'workload_points' => (int) $mapped->sum('strategy.workload_points'),
            'estimated_hours' => round((float) $mapped->sum('strategy.estimated_hours'), 1),
            'available_staff' => $availableStaff,
            'at_capacity_staff' => $atCapacity,
        ];

        return response()->json([
            'kpis' => $kpis,
            'items' => $mapped,
            'staff_capacity' => $staffCapacity,
            'state_options' => [
                'intake' => ['new_intake', 'under_review', 'waiting_info', 'waiting_approval', 'scope_check', 'ready_for_planning'],
                'planning' => ['unplanned', 'in_planning', 'planned', 'scheduled', 'deferred', 'on_hold', 'rejected', 'cancelled'],
                'capacity' => ['capacity_available', 'near_full', 'at_capacity', 'overloaded', 'unbalanced_load', 'blocked_by_dependency', 'risk_of_delay'],
                'decision' => ['approved', 'approved_with_adjustment', 'escalated', 'deferred', 'split_required', 'reassign_required', 'extra_budget_required', 'out_of_scope', 'rejected'],
                'readiness' => ['ready_for_conversion', 'ready_for_assignment', 'ready_for_execution', 'assignment_pending', 'internal_deadline_set', 'execution_handoff_complete'],
                'risk_level' => ['low', 'medium', 'high', 'critical'],
            ],
        ]);
    }

    public function updateDecision(Request $request, int $id)
    {
        $item = ProdRequestInbox::findOrFail($id);

        $v = Validator::make($request->all(), [
            'intake_state' => 'nullable|string|max:50',
            'planning_state' => 'nullable|string|max:50',
            'capacity_state' => 'nullable|string|max:50',
            'decision_state' => 'nullable|string|max:50',
            'readiness_state' => 'nullable|string|max:50',
            'risk_level' => 'nullable|in:low,medium,high,critical',
            'risk_flags' => 'nullable|array',
            'risk_flags.*' => 'string|max:80',
            'workload_points' => 'nullable|integer|min:0|max:1000',
            'estimated_hours' => 'nullable|numeric|min:0|max:10000',
            'recommended_assignee_id' => 'nullable|exists:users,id',
            'decision_notes' => 'nullable|string|max:5000',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $payload = $request->only([
            'intake_state',
            'planning_state',
            'capacity_state',
            'decision_state',
            'readiness_state',
            'risk_level',
            'risk_flags',
            'workload_points',
            'estimated_hours',
            'recommended_assignee_id',
            'decision_notes',
        ]);

        $payload['crm_contract_id'] = $item->crm_contract_id;

        $decision = OpsStrategyDecision::updateOrCreate(
            ['prod_request_inbox_id' => $item->id],
            $payload
        );

        return response()->json(['data' => $decision->fresh()]);
    }

    public function applyAction(Request $request, int $id)
    {
        $item = ProdRequestInbox::findOrFail($id);

        $v = Validator::make($request->all(), [
            'action' => 'required|in:approve,approve_with_adjustment,defer,escalate,reject,split_required,reassign_required,ready_for_conversion,ready_for_execution,handoff_complete',
            'notes' => 'nullable|string|max:5000',
            'recommended_assignee_id' => 'nullable|exists:users,id',
        ]);

        if ($v->fails()) {
            return response()->json(['error' => $v->errors()->first()], 422);
        }

        $action = $request->input('action');

        $statePatch = [
            'decision_state' => null,
            'readiness_state' => null,
            'planning_state' => null,
        ];

        $inboxStatus = null;

        switch ($action) {
            case 'approve':
                $statePatch['decision_state'] = 'approved';
                $statePatch['planning_state'] = 'planned';
                $statePatch['readiness_state'] = 'ready_for_conversion';
                $inboxStatus = 'approved';
                break;
            case 'approve_with_adjustment':
                $statePatch['decision_state'] = 'approved_with_adjustment';
                $statePatch['planning_state'] = 'planned';
                $statePatch['readiness_state'] = 'ready_for_assignment';
                $inboxStatus = 'approved';
                break;
            case 'defer':
                $statePatch['decision_state'] = 'deferred';
                $statePatch['planning_state'] = 'deferred';
                break;
            case 'escalate':
                $statePatch['decision_state'] = 'escalated';
                break;
            case 'reject':
                $statePatch['decision_state'] = 'rejected';
                $statePatch['planning_state'] = 'rejected';
                $inboxStatus = 'rejected';
                break;
            case 'split_required':
                $statePatch['decision_state'] = 'split_required';
                $statePatch['readiness_state'] = 'assignment_pending';
                break;
            case 'reassign_required':
                $statePatch['decision_state'] = 'reassign_required';
                $statePatch['readiness_state'] = 'ready_for_assignment';
                break;
            case 'ready_for_conversion':
                $statePatch['readiness_state'] = 'ready_for_conversion';
                break;
            case 'ready_for_execution':
                $statePatch['readiness_state'] = 'ready_for_execution';
                break;
            case 'handoff_complete':
                $statePatch['readiness_state'] = 'execution_handoff_complete';
                break;
        }

        DB::transaction(function () use ($item, $request, $statePatch, $inboxStatus) {
            $decision = OpsStrategyDecision::firstOrNew(['prod_request_inbox_id' => $item->id]);
            if (!$decision->exists) {
                $decision->crm_contract_id = $item->crm_contract_id;
            }

            foreach ($statePatch as $field => $value) {
                if ($value !== null) {
                    $decision->{$field} = $value;
                }
            }

            $decision->decision_notes = $request->input('notes', $decision->decision_notes);
            $decision->recommended_assignee_id = $request->input('recommended_assignee_id', $decision->recommended_assignee_id);
            $decision->decided_by = $request->user()->id;
            $decision->decided_at = now();
            $decision->save();

            if ($inboxStatus) {
                $item->status = $inboxStatus;
                $item->save();

                // Return reserved credits if this request is rejected before conversion.
                if ($inboxStatus === 'rejected' && $item->converted_deliverable_id) {
                    $reserved = ProdDeliverable::find($item->converted_deliverable_id);
                    if ($reserved && $reserved->credits_deducted) {
                        $reserved->update(['credits_deducted' => false]);
                    }
                }
            }
        });

        return response()->json(['success' => true]);
    }
}
