<?php

namespace App\Http\Controllers\Api\Work;

use App\Constants\CreditFlow;
use App\Http\Controllers\Controller;
use App\Models\ContractPeriod;
use App\Models\CrmContract;
use App\Models\CreditTopupRequest;
use App\Models\ProdDeliverable;
use App\Services\CreditService;
use Illuminate\Http\Request;

class ContractCreditController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    // ── GET /work/contracts/{id}/wallet ───────────────────────────────

    public function wallet(Request $request, int $id)
    {
        $contract = CrmContract::with('package')->findOrFail($id);

        $month  = $request->get('month', now()->format('Y-m'));
        $period = ContractPeriod::where('crm_contract_id', $id)
            ->where('period_month', $month)
            ->with(['deliverables', 'topupRequests.requestedByUser'])
            ->first();

        if (!$period) {
            return response()->json([
                'success' => true,
                'data'    => null,
                'message' => "No period found for {$month}. Generate periods first.",
            ], 200);
        }

        $wallet = $this->creditService->walletSummary($period);

        // Enrich with auto vs on-request breakdown
        $autoUsed = $period->deliverables()
            ->where('credits_deducted', true)
            ->where('deduct_type', CreditFlow::DEDUCT_AUTO_MONTHLY)
            ->sum('credit_cost');

        $requestUsed = $period->deliverables()
            ->where('credits_deducted', true)
            ->whereIn('deduct_type', [
                CreditFlow::DEDUCT_ON_REQUEST,
                CreditFlow::DEDUCT_AUTO_ON_DELIVERY_CREATE,
            ])
            ->sum('credit_cost');

        $pendingTopups = $period->topupRequests()
            ->where('status', 'pending')
            ->with('requestedByUser')
            ->get()
            ->map(fn($t) => [
                'id'                => $t->id,
                'credits_requested' => $t->credits_requested,
                'amount_rm'         => $t->amount_rm,
                'reason'            => $t->reason,
                'requested_by_name' => $t->requestedByUser?->name,
                'created_at'        => $t->created_at->format('Y-m-d H:i'),
            ]);

        return response()->json([
            'success' => true,
            'data'    => [
                'contract_id'    => $contract->id,
                'contract_name'  => $contract->title ?? "Contract #{$contract->id}",
                'period_id'      => $period->id,
                'period_month'   => $period->period_month,
                'package_name'   => $contract->package?->name,
                'topup_rate'     => $contract->package?->topup_rate ?? 2.00,
                'rollover'       => $contract->package?->credit_rollover ?? false,
                'wallet'         => $wallet,
                'auto_used'      => $autoUsed,
                'request_used'   => $requestUsed,
                'auto_deducted'  => $period->auto_deducted,
                'pending_topups' => $pendingTopups,
            ],
        ]);
    }

    // ── POST /work/contracts/{id}/credit-check ────────────────────────

    public function creditCheck(Request $request, int $id)
    {
        $request->validate([
            'month'       => 'required|string|regex:/^\d{4}-\d{2}$/',
            'credit_cost' => 'required|integer|min:0',
        ]);

        $period = ContractPeriod::where('crm_contract_id', $id)
            ->where('period_month', $request->month)
            ->firstOrFail();

        $result = $this->creditService->checkCredits($period, (int) $request->credit_cost);

        return response()->json(['success' => true, 'data' => $result]);
    }

    // ── POST /work/contracts/{id}/topup ───────────────────────────────

    public function requestTopup(Request $request, int $id)
    {
        $request->validate([
            'month'          => 'required|string|regex:/^\d{4}-\d{2}$/',
            'credits'        => 'required|integer|min:1',
            'deliverable_id' => 'nullable|integer|exists:prod_deliverables,id',
            'reason'         => 'nullable|string|max:500',
        ]);

        $period = ContractPeriod::where('crm_contract_id', $id)
            ->where('period_month', $request->month)
            ->firstOrFail();

        $topup = $this->creditService->requestTopup(
            $period,
            (int) $request->credits,
            $request->user()->id,
            $request->deliverable_id,
            $request->reason
        );

        return response()->json(['success' => true, 'data' => $topup], 201);
    }

    // ── POST /admin/topup/{id}/approve ────────────────────────────────

    public function approveTopup(Request $request, int $id)
    {
        $topup = CreditTopupRequest::with('period')->findOrFail($id);

        if ($topup->status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'Already processed'], 422);
        }

        $this->creditService->approveTopup($topup, $request->user()->id);

        return response()->json(['success' => true, 'message' => 'Top-up approved', 'data' => $topup->fresh()]);
    }

    // ── POST /admin/topup/{id}/reject ─────────────────────────────────

    public function rejectTopup(Request $request, int $id)
    {
        $request->validate(['rejection_note' => 'nullable|string|max:500']);
        $topup = CreditTopupRequest::findOrFail($id);

        if ($topup->status !== 'pending') {
            return response()->json(['success' => false, 'message' => 'Already processed'], 422);
        }

        $this->creditService->rejectTopup($topup, $request->user()->id, $request->rejection_note);

        return response()->json(['success' => true, 'message' => 'Top-up rejected']);
    }

    // ── POST /work/deliverables/{id}/override ─────────────────────────

    public function overrideCredit(Request $request, int $id)
    {
        $request->validate(['reason' => 'required|string|max:500']);
        $deliverable = ProdDeliverable::findOrFail($id);

        $this->creditService->overrideCredit($deliverable, $request->user()->id, $request->reason);

        return response()->json(['success' => true, 'message' => 'Credit override applied']);
    }

    // ── POST /work/contracts/{id}/auto-deduct ─────────────────────────

    public function triggerAutoDeduct(Request $request, int $id)
    {
        $request->validate(['month' => 'required|string|regex:/^\d{4}-\d{2}$/']);

        $period = ContractPeriod::where('crm_contract_id', $id)
            ->where('period_month', $request->month)
            ->firstOrFail();

        $result = $this->creditService->autoDeductForPeriod($period);

        return response()->json(['success' => true, 'data' => $result]);
    }
}
