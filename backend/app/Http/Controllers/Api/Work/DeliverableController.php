<?php

namespace App\Http\Controllers\Api\Work;

use App\Constants\CreditFlow;
use App\Http\Controllers\Controller;
use App\Models\ContractPeriod;
use App\Models\CreditCatalogue;
use App\Models\CreditTopupRequest;
use App\Models\ProdDeliverable;
use App\Services\CreditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Auth;

class DeliverableController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    // ── GET /work/deliverables?contract_id=&month= ────────────────────

    public function index(Request $request)
    {
        $request->validate([
            'contract_id' => 'required|integer|exists:crm_contracts,id',
            'month'       => 'nullable|string|regex:/^\d{4}-\d{2}$/',
        ]);

        $query = ProdDeliverable::with([
                'catalogue:id,name,category,credit_cost,deduct_type',
                'requestedByUser:id,name',
                'period:id,period_month,credits_allocated,credits_rolled_over,credits_topup',
                'overrideBy:id,name',
                'completedBy:id,name',
            ])
            ->where('crm_contract_id', $request->contract_id)
            ->whereNull('deleted_at');

        if ($request->filled('month')) {
            $query->whereHas('period', fn($q) => $q->where('period_month', $request->month));
        }

        $deliverables = $query->orderBy('sort_order')->orderBy('created_at')->get();

        return response()->json([
            'success' => true,
            'data'    => $deliverables->map(fn($d) => $this->format($d)),
        ]);
    }

    // ── POST /work/deliverables ───────────────────────────────────────

    public function store(Request $request)
    {
        $data = $request->validate([
            'crm_contract_id'    => 'required|integer|exists:crm_contracts,id',
            'contract_period_id' => 'required|integer|exists:contract_periods,id',
            'catalogue_id'       => 'nullable|integer|exists:credit_catalogue,id',
            'name'               => 'required|string|max:255',
            'type'               => 'nullable|string|max:100',
            'status'             => 'nullable|string|max:50',
            'due_date'           => 'nullable|date',
            'assigned_team'      => 'nullable|string|max:100',
            'assigned_to'        => 'nullable|integer|exists:users,id',
            'notes'              => 'nullable|string',
            'request_date'       => 'nullable|date',
            'credit_cost'        => 'nullable|integer|min:0',
            'force_override'     => 'nullable|boolean',
            'override_reason'    => 'nullable|string|max:500',
        ]);

        $period    = ContractPeriod::with('contract.package')->findOrFail($data['contract_period_id']);
        $catalogue = $data['catalogue_id'] ? CreditCatalogue::find($data['catalogue_id']) : null;

        $creditCost    = $data['credit_cost'] ?? ($catalogue?->credit_cost ?? 0);
        $deductType    = $catalogue?->deduct_type ?? CreditFlow::DEDUCT_ON_REQUEST;
        $forceOverride = $data['force_override'] ?? false;
        $allowOverdraft = $catalogue?->allow_overdraft ?? false;
        $requiresImmediateDeduction = in_array($deductType, CreditFlow::IMMEDIATE_DEDUCT_TYPES, true);

        $isOverdraft = false;

        // Credit check for deduct types that consume credits at deliverable creation.
        if ($requiresImmediateDeduction && $creditCost > 0) {
            $check = $this->creditService->checkCredits($period, $creditCost);

            if (!$check['can_afford']) {
                if ($forceOverride || $allowOverdraft) {
                    // Proceed — overdraft or staff override
                    $isOverdraft = !$forceOverride && $allowOverdraft;
                } else {
                    // Soft block — return actionable info instead of hard 422
                    return response()->json([
                        'success'        => false,
                        'requires_topup' => true,
                        'message'        => 'Insufficient credits. Request a topup to proceed.',
                        'credit_check'   => $check,
                    ], 200);
                }
            }
        }

        DB::beginTransaction();
        try {
            $deliverable = ProdDeliverable::create([
                'crm_contract_id'    => $data['crm_contract_id'],
                'contract_period_id' => $data['contract_period_id'],
                'catalogue_id'       => $catalogue?->id,
                'name'               => $data['name'],
                'type'               => $data['type'] ?? ($catalogue ? strtolower(str_replace(' ', '_', $catalogue->name)) : 'custom'),
                'status'             => $data['status'] ?? 'pending',
                'due_date'           => $data['due_date'] ?? null,
                'assigned_team'      => $data['assigned_team'] ?? null,
                'assigned_to'        => $data['assigned_to'] ?? null,
                'assigned_at'        => !empty($data['assigned_to']) ? now() : null,
                'assigned_by'        => !empty($data['assigned_to']) ? Auth::id() : null,
                'notes'              => $data['notes'] ?? null,
                'request_date'       => $data['request_date'] ?? today()->toDateString(),
                'requested_by'       => $request->user()->name,
                'requested_by_user_id' => $request->user()->id,
                'credit_cost'        => $creditCost,
                'deduct_type'        => $deductType,
                'credits_deducted'   => false,
            ]);

            // Deduct credits only for immediate-deduct flow types.
            if ($requiresImmediateDeduction && $creditCost > 0) {
                $this->creditService->deductCredits($deliverable);
            }

            // Handle override if needed
            if ($forceOverride && !empty($data['override_reason'])) {
                $deliverable->update([
                    'override_by'     => $request->user()->id,
                    'override_reason' => $data['override_reason'],
                ]);
            }

            // Auto-create a pending top-up request when overdraft is allowed + credits are exhausted
            if ($isOverdraft) {
                CreditTopupRequest::create([
                    'contract_period_id' => $period->id,
                    'deliverable_id'     => $deliverable->id,
                    'requested_by'       => $request->user()->id,
                    'credits_requested'  => $creditCost,
                    'amount_rm'          => round($creditCost * ($period->contract?->package?->topup_rate ?? 2.00), 2),
                    'status'             => 'pending',
                    'reason'             => "Auto-generated: credit exhausted for \"{$deliverable->name}\" (catalogue: allow_overdraft)",
                ]);
            }

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => $e->getMessage()], 500);
        }

        $deliverable->load(['catalogue', 'requestedByUser', 'period', 'overrideBy', 'assignedTo']);

        return response()->json(['success' => true, 'data' => $this->format($deliverable)], 201);
    }

    // ── PATCH /work/deliverables/{id} ─────────────────────────────────

    public function update(Request $request, int $id)
    {
        $deliverable = ProdDeliverable::findOrFail($id);
        $previousStatus = (string) ($deliverable->status ?? '');

        $data = $request->validate([
            'name'          => 'sometimes|required|string|max:255',
            'status'        => 'nullable|string|max:50',
            'due_date'      => 'nullable|date',
            'assigned_team' => 'nullable|string|max:100',
            'assigned_to'   => 'nullable|integer|exists:users,id',
            'notes'         => 'nullable|string',
        ]);

        $normalizedStatus = strtolower(str_replace('-', '_', (string) ($data['status'] ?? $deliverable->status ?? '')));
        if (in_array($normalizedStatus, ['cancelled', 'rejected'], true)) {
            $data['assigned_to'] = null;
            $data['assigned_team'] = null;
            $data['assigned_at'] = null;
            $data['assigned_by'] = null;
        }

        if (array_key_exists('assigned_to', $data)) {
            $previous = $deliverable->assigned_to;
            $next = $data['assigned_to'];
            if ($next && (int) $next !== (int) $previous) {
                $data['assigned_at'] = now();
                $data['assigned_by'] = Auth::id();
            } elseif (!$next) {
                $data['assigned_at'] = null;
                $data['assigned_by'] = null;
            }
        }

        if ($request->filled('due_date')) {
            $contract = $deliverable->contract ?? \App\Models\CrmContract::find($deliverable->crm_contract_id);
            if ($contract) {
                $newPeriod = \App\Models\ContractPeriod::resolvePeriodForDate($contract, $request->input('due_date'), 15, true);
                $data['contract_period_id'] = $newPeriod->id;
            }
        }

        $deliverable->update($data);
        $deliverable->load(['catalogue', 'requestedByUser', 'period', 'overrideBy', 'assignedTo']);

        return response()->json(['success' => true, 'data' => $this->format($deliverable)]);
    }

    // ── DELETE /work/deliverables/{id} ────────────────────────────────

    public function destroy(int $id)
    {
        $deliverable = ProdDeliverable::findOrFail($id);

        // Release credits on delete
        $this->creditService->releaseCredits($deliverable);
        $deliverable->delete();

        return response()->json(['success' => true, 'message' => 'Deleted']);
    }

    // ── Format helper ─────────────────────────────────────────────────

    private function format(ProdDeliverable $d): array
    {
        return [
            'id'                   => $d->id,
            'name'                 => $d->name,
            'type'                 => $d->type,
            'status'               => $d->status,
            'due_date'             => $d->due_date?->toDateString(),
            'assigned_team'        => $d->assigned_team,
            'assigned_to'          => $d->assigned_to,
            'assigned_to_name'     => $d->assignedTo?->name,
            'notes'                => $d->notes,
            'request_date'         => $d->request_date?->toDateString(),
            'completed_at'         => $d->completed_at?->toISOString(),
            'completed_by'         => $d->completed_by,
            'completed_by_name'    => $d->completedBy?->name,
            'completedBy'          => $d->completedBy ? [
                'id'          => $d->completedBy->id,
                'name'        => $d->completedBy->name,
                'displayName' => $d->completedBy->name,
            ] : null,
            'original_due_date'    => $d->original_due_date?->toDateString() ?? $d->due_date?->toDateString(),
            'overdue_reason'       => $d->overdue_reason,
            'is_overdue'           => $d->isOverdue(),
            'overdue_days'         => $d->overdue_days,
            'is_completed_late'    => $d->isCompletedLate(),
            'requested_by'         => $d->requested_by,
            'requested_by_name'    => $d->requestedByUser?->name,
            'contract_period_id'   => $d->contract_period_id,
            'period_month'         => $d->period?->period_month,
            // Credit fields
            'catalogue_id'         => $d->catalogue_id,
            'catalogue_name'       => $d->catalogue?->name,
            'catalogue_category'   => $d->catalogue?->category,
            'credit_cost'          => $d->credit_cost,
            'deduct_type'          => $d->deduct_type,
            'credits_deducted'     => (bool) $d->credits_deducted,
            'is_topup'             => (bool) $d->is_topup,
            'topup_amount'         => $d->topup_amount ? (float) $d->topup_amount : null,
            'override_by'          => $d->override_by,
            'override_by_name'     => $d->overrideBy?->name,
            'override_reason'      => $d->override_reason,
            // Legacy
            'is_extra'             => (bool) $d->is_extra,
            'is_carry_over'        => (bool) $d->is_carry_over,
            'carry_over_note'      => $d->carry_over_note,
        ];
    }
}
